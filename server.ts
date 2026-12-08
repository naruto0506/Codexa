import express, { Request, Response } from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, ThinkingLevel } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'] as const;
const ALLOWED_DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
const ALLOWED_MODES = ['coding', 'output_prediction', 'debugging', 'logic'] as const;
type SupportedLanguage = (typeof ALLOWED_LANGUAGES)[number];

const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  python: 'Python',
  java: 'Java',
  c: 'C',
  cpp: 'C++',
  javascript: 'JavaScript',
};

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const message = err instanceof Error ? err.message : String(err);
      const isTransient =
        message.includes('429') ||
        message.includes('503') ||
        message.includes('UNAVAILABLE') ||
        message.includes('RESOURCE_EXHAUSTED');
      if (!isTransient || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_API_KEY')) {
    return {
      status: 500,
      message: 'Gemini API key is missing. Please configure GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key permission issue. Please verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'AI rate limit reached temporarily. Please wait a moment and try again.',
    };
  }
  return {
    status: 500,
    message: 'Unable to complete AI analysis right now. Please try again.',
  };
}

function isValidLanguage(lang: unknown): lang is SupportedLanguage {
  return typeof lang === 'string' && (ALLOWED_LANGUAGES as readonly string[]).includes(lang);
}

const app = express();
app.use(express.json({ limit: '256kb' }));

app.post('/api/review', async (req: Request, res: Response) => {
  try {
    const {
      code,
      language,
      sampleInput = '',
      expectedOutput = '',
      hintStyle = 'socratic',
      skillLevel = 'beginner',
      previousSummary = '',
      previousIssueCount,
    } = req.body ?? {};

    if (typeof code !== 'string' || code.trim().length === 0) {
      return res.status(400).json({ error: 'Please enter some code to analyze.' });
    }
    if (code.length > 16000) {
      return res.status(400).json({ error: 'Code input exceeds the 16,000 character limit.' });
    }
    if (!isValidLanguage(language)) {
      return res.status(400).json({ error: 'Unsupported programming language selected.' });
    }
    if (typeof sampleInput !== 'string' || typeof expectedOutput !== 'string') {
      return res.status(400).json({ error: 'Sample input and expected output must be text.' });
    }

    const numberedCode = code
      .split('\n')
      .map((line: string, index: number) => `${index + 1}: ${line}`)
      .join('\n');

    const ai = getGeminiClient();

    const systemInstruction = `You are Codexa, an experienced, patient programming instructor sitting beside a student.
Your highest educational rule: NEVER provide the complete corrected code or rewrite the full solution.
Guide the student to understand their code, diagnose mistakes, and fix issues independently.

Follow these strict rules:
1. Analyze the code thoroughly before making any judgment. Never claim code is correct without verifying every line, loop bound, condition, and edge case.
2. Explain WHY errors occur in simple, beginner-friendly language and define technical terms when used.
3. Explicitly distinguish Syntax Errors, Runtime Errors, and Logical Errors.
4. Explain Time and Space complexity with concrete, beginner-friendly examples tied to the student's code.
5. For progressiveHints: generate EXACTLY 4 hints ordered from subtle to conceptual:
   - Level 1: Small clue pointing toward the problematic logic without giving it away.
   - Level 2: Concept or rule the student needs to reconsider.
   - Level 3: A thoughtful guiding question that helps the student discover the mistake themselves.
   - Level 4: Conceptual explanation of the right approach WITHOUT writing the complete corrected code.
6. Tailor tone to skillLevel="${String(skillLevel)}" and hintStyle="${String(hintStyle)}".
7. Keep all line numbers strictly aligned to the 1-indexed line numbers provided.`;

    const prompt = `Language: ${LANGUAGE_LABELS[language]}
Sample Input: ${sampleInput.slice(0, 2000) || '(none provided)'}
Expected Output: ${expectedOutput.slice(0, 2000) || '(none provided)'}
${previousSummary ? `Previous Review Summary (this is a revised submission): ${String(previousSummary).slice(0, 1000)} (Previous issue count: ${Number(previousIssueCount ?? 0)})` : ''}

Student Code (with line numbers):
${numberedCode}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'Short 3-6 word title describing what this code attempts to do.' },
              isCorrect: { type: Type.BOOLEAN, description: 'True only if the code has zero syntax, runtime, logical, or edge-case defects.' },
              verdictSummary: { type: Type.STRING, description: 'Encouraging 1-2 sentence summary of the review and next step.' },
              understanding: {
                type: Type.OBJECT,
                properties: {
                  purpose: { type: Type.STRING },
                  mainLogic: { type: Type.STRING },
                  variables: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        role: { type: Type.STRING },
                      },
                      required: ['name', 'role'],
                    },
                  },
                  controlFlow: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        construct: { type: Type.STRING },
                        explanation: { type: Type.STRING },
                      },
                      required: ['construct', 'explanation'],
                    },
                  },
                  functions: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        name: { type: Type.STRING },
                        responsibility: { type: Type.STRING },
                      },
                      required: ['name', 'responsibility'],
                    },
                  },
                  executionTrace: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['purpose', 'mainLogic', 'variables', 'controlFlow', 'functions', 'executionTrace'],
              },
              mistakes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    line: { type: Type.INTEGER },
                    category: { type: Type.STRING },
                    errorType: { type: Type.STRING, description: 'One of: syntax, runtime, logical, efficiency' },
                    severity: { type: Type.STRING, description: 'One of: high, medium, low' },
                    writtenCode: { type: Type.STRING },
                    whyIncorrect: { type: Type.STRING },
                    consequence: { type: Type.STRING },
                    guidingHint: { type: Type.STRING },
                  },
                  required: ['id', 'line', 'category', 'errorType', 'severity', 'writtenCode', 'whyIncorrect', 'consequence', 'guidingHint'],
                },
              },
              progressiveHints: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    level: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    hint: { type: Type.STRING },
                  },
                  required: ['level', 'title', 'hint'],
                },
              },
              quality: {
                type: Type.OBJECT,
                properties: {
                  readabilityScore: { type: Type.INTEGER },
                  correctnessScore: { type: Type.INTEGER },
                  efficiencyScore: { type: Type.INTEGER },
                  structureScore: { type: Type.INTEGER },
                  timeComplexity: { type: Type.STRING },
                  timeComplexityPlain: { type: Type.STRING },
                  spaceComplexity: { type: Type.STRING },
                  spaceComplexityPlain: { type: Type.STRING },
                  codeStructureNotes: { type: Type.STRING },
                  edgeCasesMissed: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: [
                  'readabilityScore',
                  'correctnessScore',
                  'efficiencyScore',
                  'structureScore',
                  'timeComplexity',
                  'timeComplexityPlain',
                  'spaceComplexity',
                  'spaceComplexityPlain',
                  'codeStructureNotes',
                  'edgeCasesMissed',
                ],
              },
              comparisonNote: {
                type: Type.STRING,
                description: 'If this is a revision, explain what improved and what still needs attention. Empty string on first submission.',
              },
            },
            required: ['title', 'isCorrect', 'verdictSummary', 'understanding', 'mistakes', 'progressiveHints', 'quality', 'comparisonNote'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const totalLines = code.split('\n').length;
    if (Array.isArray(parsed.mistakes)) {
      parsed.mistakes = parsed.mistakes.map((m: Record<string, unknown>, idx: number) => ({
        ...m,
        id: `issue-${idx + 1}`,
        line: Math.max(1, Math.min(totalLines, Number(m.line) || 1)),
      }));
    } else {
      parsed.mistakes = [];
    }
    if (Array.isArray(parsed.progressiveHints)) {
      parsed.progressiveHints = parsed.progressiveHints.map(
        (h: Record<string, unknown>, idx: number) => ({
          ...h,
          level: idx + 1,
        })
      );
    } else {
      parsed.progressiveHints = [];
    }
    return res.json(parsed);
  } catch (err) {
    console.error('Error in /api/review:', err);
    const { status, message } = formatGeminiError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/study', async (req: Request, res: Response) => {
  try {
    const {
      message,
      history = [],
      preferredLanguage = 'python',
      skillLevel = 'beginner',
    } = req.body ?? {};

    if (typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({ error: 'Please ask a programming question or share your reasoning.' });
    }
    if (message.length > 4000) {
      return res.status(400).json({ error: 'Message is too long (max 4,000 characters).' });
    }

    const lang: SupportedLanguage = isValidLanguage(preferredLanguage) ? preferredLanguage : 'python';
    const ai = getGeminiClient();

    const formattedHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .filter((item) => item && typeof item.role === 'string' && typeof item.content === 'string')
          .map((item) => `${item.role === 'user' ? 'Student' : 'Mentor'}: ${item.content.slice(0, 1000)}`)
          .join('\n')
      : '';

    const systemInstruction = `You are Codexa's Study Assistant — a warm, rigorous computer science instructor.
Teach step by step using beginner-friendly language and real-world analogies.
CRITICAL EDUCATIONAL RULES:
1. Break complex concepts into clear, digestible parts.
2. Always include a memorable real-world analogy when introducing or clarifying a concept.
3. If the student attempts an explanation or output prediction, detect any misconceptions in their reasoning gently and explain why.
4. Provide a concise, focused code example (never a huge solution) with line-by-line explanations when helpful.
5. ALWAYS include a follow-up checkQuestion (such as an output prediction or concept check) and DO NOT reveal its answer in your reply—let the student attempt it first!
6. Preferred language for code examples: ${LANGUAGE_LABELS[lang]}. Student skill level: ${String(skillLevel)}.`;

    const prompt = `${formattedHistory ? `Recent conversation:\n${formattedHistory}\n\n` : ''}Current student message:\n${message}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              conceptTag: { type: Type.STRING, description: 'Short 1-3 word CS concept label (e.g., Nested Loops, Recursion, Hash Maps).' },
              reply: { type: Type.STRING, description: 'Clear step-by-step mentor explanation.' },
              analogy: { type: Type.STRING, description: 'A concrete real-world analogy explaining the concept.' },
              misconceptionDetected: { type: Type.STRING, description: 'Empty string if none, or specific misconception spotted in student reasoning.' },
              codeExample: {
                type: Type.OBJECT,
                properties: {
                  hasExample: { type: Type.BOOLEAN },
                  language: { type: Type.STRING },
                  code: { type: Type.STRING },
                  lineExplanations: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        line: { type: Type.INTEGER },
                        explanation: { type: Type.STRING },
                      },
                      required: ['line', 'explanation'],
                    },
                  },
                },
                required: ['hasExample', 'language', 'code', 'lineExplanations'],
              },
              checkQuestion: {
                type: Type.OBJECT,
                properties: {
                  prompt: { type: Type.STRING, description: 'A small question or output prediction for the student to solve without revealing the answer.' },
                  hint: { type: Type.STRING, description: 'A small optional clue if the student gets stuck.' },
                },
                required: ['prompt', 'hint'],
              },
              understoodConfirmation: {
                type: Type.BOOLEAN,
                description: 'True if the student correctly answered a previous checkQuestion or demonstrated mastery.',
              },
            },
            required: ['conceptTag', 'reply', 'analogy', 'misconceptionDetected', 'codeExample', 'checkQuestion', 'understoodConfirmation'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    console.error('Error in /api/study:', err);
    const { status, message } = formatGeminiError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/practice/evaluate', async (req: Request, res: Response) => {
  try {
    const {
      challengeTitle,
      challengePrompt,
      challengeCode = '',
      mode,
      language,
      difficulty,
      studentAnswer,
      studentReasoning = '',
    } = req.body ?? {};

    if (typeof studentAnswer !== 'string' || studentAnswer.trim().length === 0) {
      return res.status(400).json({ error: 'Please provide your answer or code before submitting.' });
    }
    if (!isValidLanguage(language)) {
      return res.status(400).json({ error: 'Invalid language specified.' });
    }

    const ai = getGeminiClient();

    const systemInstruction = `You are Codexa evaluating a student's practice attempt.
NEVER reveal the full corrected code solution immediately if the student made a mistake.
Evaluate both their answer/code AND their reasoning, pinpoint where their logic went wrong, explain the underlying concept simply, and offer 3 progressive hints so they can fix it on their next attempt.`;

    const prompt = `Challenge: ${String(challengeTitle).slice(0, 120)}
Mode: ${String(mode)}
Language: ${LANGUAGE_LABELS[language]}
Difficulty: ${String(difficulty)}
Prompt: ${String(challengePrompt).slice(0, 2000)}
${challengeCode ? `Reference/Starter Snippet:\n${String(challengeCode).slice(0, 4000)}` : ''}

Student's Submitted Answer / Code:
${studentAnswer.slice(0, 8000)}

Student's Explanation of Their Reasoning:
${String(studentReasoning).slice(0, 2000) || '(none provided)'}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              passed: { type: Type.BOOLEAN },
              evaluationSummary: { type: Type.STRING },
              logicGap: { type: Type.STRING, description: 'Where the student logic went wrong, or empty string if passed.' },
              mistakeCategory: { type: Type.STRING, description: 'Short category like Off-by-One, Loop Condition, None, Trace Error, Edge Case.' },
              underlyingConcept: { type: Type.STRING },
              progressiveHints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              nextStepPrompt: { type: Type.STRING },
            },
            required: ['passed', 'evaluationSummary', 'logicGap', 'mistakeCategory', 'underlyingConcept', 'progressiveHints', 'nextStepPrompt'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json(parsed);
  } catch (err) {
    console.error('Error in /api/practice/evaluate:', err);
    const { status, message } = formatGeminiError(err);
    return res.status(status).json({ error: message });
  }
});

app.post('/api/practice/generate', async (req: Request, res: Response) => {
  try {
    const { language, difficulty = 'beginner', mode = 'debugging' } = req.body ?? {};
    if (!isValidLanguage(language)) {
      return res.status(400).json({ error: 'Invalid programming language.' });
    }
    if (typeof difficulty !== 'string' || !(ALLOWED_DIFFICULTIES as readonly string[]).includes(difficulty)) {
      return res.status(400).json({ error: 'Invalid difficulty level.' });
    }
    if (typeof mode !== 'string' || !(ALLOWED_MODES as readonly string[]).includes(mode)) {
      return res.status(400).json({ error: 'Invalid practice mode.' });
    }

    const ai = getGeminiClient();
    const prompt = `Create ONE original ${String(difficulty)} level ${LANGUAGE_LABELS[language]} practice exercise for mode="${String(mode)}".
Modes:
- coding: student writes a small function/program to solve a clear problem.
- output_prediction: provide a short tricky snippet and ask what it prints and why.
- debugging: provide a short snippet containing 1-2 realistic logical/off-by-one/boundary bugs for the student to find and fix.
- logic: ask the student to design or trace an algorithm step by step or fix a flawed condition.

Return clean starterCode (empty string only for pure logic questions if no starter code is needed).`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              concept: { type: Type.STRING },
              prompt: { type: Type.STRING },
              starterCode: { type: Type.STRING },
              sampleInput: { type: Type.STRING },
              expectedOutput: { type: Type.STRING },
            },
            required: ['title', 'concept', 'prompt', 'starterCode', 'sampleInput', 'expectedOutput'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return res.json({
      id: `ai-${Date.now()}`,
      language,
      difficulty,
      mode,
      ...parsed,
    });
  } catch (err) {
    console.error('Error in /api/practice/generate:', err);
    const { status, message } = formatGeminiError(err);
    return res.status(status).json({ error: message });
  }
});

app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err: unknown, _req: Request, res: Response, _next: express.NextFunction) => {
  const anyErr = err as { type?: string; status?: number };
  if (anyErr?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload is too large.' });
  }
  if (err instanceof SyntaxError && anyErr?.status === 400) {
    return res.status(400).json({ error: 'Malformed JSON request body.' });
  }
  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Codexa server listening on http://0.0.0.0:${port}`);
  });
}

startServer();
