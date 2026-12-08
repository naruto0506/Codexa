import { useState } from 'react';
import Editor from '@monaco-editor/react';
import { motion } from 'motion/react';
import {
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  Play,
  Plus,
  RefreshCw,
} from 'lucide-react';
import {
  PracticeChallenge,
  PracticeEvaluation,
  PracticeMode,
  SkillLevel,
  SupportedLanguage,
} from '../types';
import { LANGUAGE_META, STARTER_PRACTICE_CHALLENGES } from '../data/samples';
import { useMentor } from '../context/MentorContext';
import { postJson } from '../lib/api';

const MODE_LABELS: Record<PracticeMode, string> = {
  coding: 'Coding Challenge',
  output_prediction: 'Output Prediction',
  debugging: 'Debugging',
  logic: 'Logic Exercise',
};

const LEVEL_LABELS: Record<SkillLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export function PracticeArenaPage() {
  const { recordPracticeAttempt } = useMentor();

  const [challenges, setChallenges] = useState<PracticeChallenge[]>(
    STARTER_PRACTICE_CHALLENGES
  );
  const [filterLevel, setFilterLevel] = useState<SkillLevel | 'all'>('all');
  const [filterLang, setFilterLang] = useState<SupportedLanguage | 'all'>('all');
  const [filterMode, setFilterMode] = useState<PracticeMode | 'all'>('all');

  const [activeChallenge, setActiveChallenge] = useState<PracticeChallenge>(
    STARTER_PRACTICE_CHALLENGES[0]
  );
  const [answerText, setAnswerText] = useState<string>(
    STARTER_PRACTICE_CHALLENGES[0].starterCode
  );
  const [reasoningText, setReasoningText] = useState<string>('');

  const [evaluating, setEvaluating] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [evaluation, setEvaluation] = useState<PracticeEvaluation | null>(null);
  const [hintsShown, setHintsShown] = useState(1);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [attemptsCount, setAttemptsCount] = useState(0);

  const filteredChallenges = challenges.filter((c) => {
    if (filterLevel !== 'all' && c.difficulty !== filterLevel) return false;
    if (filterLang !== 'all' && c.language !== filterLang) return false;
    if (filterMode !== 'all' && c.mode !== filterMode) return false;
    return true;
  });

  const selectChallenge = (ch: PracticeChallenge) => {
    setActiveChallenge(ch);
    setAnswerText(
      ch.mode === 'output_prediction' || ch.mode === 'logic' ? '' : ch.starterCode
    );
    setReasoningText('');
    setEvaluation(null);
    setHintsShown(1);
    setAttemptId(null);
    setAttemptsCount(0);
    setError(null);
  };

  const handleGenerateChallenge = async () => {
    const targetLang: SupportedLanguage =
      filterLang === 'all' ? 'python' : filterLang;
    const targetLevel: SkillLevel =
      filterLevel === 'all' ? 'beginner' : filterLevel;
    const targetMode: PracticeMode =
      filterMode === 'all' ? 'debugging' : filterMode;

    setGenerating(true);
    setError(null);
    try {
      const created = await postJson<PracticeChallenge>('/api/practice/generate', {
        language: targetLang,
        difficulty: targetLevel,
        mode: targetMode,
      });
      setChallenges((prev) => [created, ...prev]);
      selectChallenge(created);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to generate exercise.');
    } finally {
      setGenerating(false);
    }
  };

  const handleEvaluate = async () => {
    if (!answerText.trim()) {
      setError('Please enter your solution or output prediction before submitting.');
      return;
    }

    setEvaluating(true);
    setError(null);
    try {
      const evalResult = await postJson<PracticeEvaluation>('/api/practice/evaluate', {
        challengeTitle: activeChallenge.title,
        challengePrompt: activeChallenge.prompt,
        challengeCode: activeChallenge.starterCode,
        mode: activeChallenge.mode,
        language: activeChallenge.language,
        difficulty: activeChallenge.difficulty,
        studentAnswer: answerText,
        studentReasoning: reasoningText,
      });

      const nextCount = attemptsCount + 1;
      setAttemptsCount(nextCount);
      setEvaluation(evalResult);
      setHintsShown(1);

      try {
        const savedId = await recordPracticeAttempt({
          existingAttemptId: attemptId,
          challengeId: activeChallenge.id,
          challengeTitle: activeChallenge.title,
          language: activeChallenge.language,
          difficulty: activeChallenge.difficulty,
          mode: activeChallenge.mode,
          submittedAnswer: answerText,
          passed: evalResult.passed,
          attemptsCount: nextCount,
          mistakeCategory: evalResult.mistakeCategory || 'None',
        });
        setAttemptId(savedId);
      } catch (saveErr) {
        console.error('Failed to persist practice attempt:', saveErr);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate your attempt.');
    } finally {
      setEvaluating(false);
    }
  };

  const usesCodeEditor =
    activeChallenge.mode === 'coding' || activeChallenge.mode === 'debugging';

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-8">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-[#171717]/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
            Practice Arena
          </h1>
          <p className="text-sm text-[#858078] mt-1">
            Build problem-solving stamina with guided debugging, output tracing, and logic drills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by difficulty"
            value={filterLevel}
            onChange={(e) => setFilterLevel(e.target.value as SkillLevel | 'all')}
            className="px-3 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-xs font-medium text-[#171717]"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <select
            aria-label="Filter by language"
            value={filterLang}
            onChange={(e) => setFilterLang(e.target.value as SupportedLanguage | 'all')}
            className="px-3 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-xs font-medium text-[#171717]"
          >
            <option value="all">All Languages</option>
            {(Object.keys(LANGUAGE_META) as SupportedLanguage[]).map((k) => (
              <option key={k} value={k}>
                {LANGUAGE_META[k].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by practice mode"
            value={filterMode}
            onChange={(e) => setFilterMode(e.target.value as PracticeMode | 'all')}
            className="px-3 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-xs font-medium text-[#171717]"
          >
            <option value="all">All Modes</option>
            <option value="coding">Coding</option>
            <option value="debugging">Debugging</option>
            <option value="output_prediction">Output Prediction</option>
            <option value="logic">Logic Building</option>
          </select>

          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateChallenge}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#171717] text-[#FAF7F0] rounded-lg text-xs font-semibold hover:bg-[#292929] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#E87532]" />
            <span>{generating ? 'Generating...' : 'Generate AI Challenge'}</span>
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Challenge List */}
        <aside className="lg:col-span-4 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
          {filteredChallenges.length === 0 ? (
            <div className="p-5 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl text-sm text-[#858078]">
              No starter challenges match these filters. Click &ldquo;Generate AI Challenge&rdquo; to create one right now.
            </div>
          ) : (
            filteredChallenges.map((ch) => {
              const active = ch.id === activeChallenge.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => selectChallenge(ch)}
                  className={`w-full text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#292929] text-[#FAF7F0] border-[#292929]'
                      : 'bg-[#FAF7F0] text-[#171717] border-[#171717]/12 hover:border-[#171717]/40'
                  }`}
                >
                  <p
                    className={`text-xs mb-1 ${
                      active ? 'text-[#E87532]' : 'text-[#858078]'
                    }`}
                  >
                    {LANGUAGE_META[ch.language].label} · {LEVEL_LABELS[ch.difficulty]} ·{' '}
                    {MODE_LABELS[ch.mode]}
                  </p>
                  <p className="font-display font-semibold text-sm">{ch.title}</p>
                  <p
                    className={`text-xs mt-1 ${
                      active ? 'text-[#FAF7F0]/70' : 'text-[#858078]'
                    }`}
                  >
                    {ch.concept}
                  </p>
                </button>
              );
            })
          )}
        </aside>

        {/* Active Challenge Workspace */}
        <section className="lg:col-span-8 space-y-5">
          <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2 text-xs text-[#858078]">
              <span>
                {LANGUAGE_META[activeChallenge.language].label} ·{' '}
                {LEVEL_LABELS[activeChallenge.difficulty]} ·{' '}
                {MODE_LABELS[activeChallenge.mode]}
              </span>
              <span className="font-medium text-[#E87532]">
                {activeChallenge.concept}
              </span>
            </div>

            <h2 className="font-display text-2xl font-bold text-[#171717] mb-2">
              {activeChallenge.title}
            </h2>
            <p className="text-sm text-[#171717]/90 leading-relaxed mb-4">
              {activeChallenge.prompt}
            </p>

            {(activeChallenge.sampleInput || activeChallenge.expectedOutput) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[#F3EBDD]/70 rounded-lg text-xs">
                <div>
                  <span className="font-semibold text-[#858078] block mb-0.5">
                    Input / Case
                  </span>
                  <code className="font-mono text-[#171717]">
                    {activeChallenge.sampleInput || '(none)'}
                  </code>
                </div>
                <div>
                  <span className="font-semibold text-[#858078] block mb-0.5">
                    Target Goal
                  </span>
                  <code className="font-mono text-[#171717]">
                    {activeChallenge.expectedOutput || '(verify reasoning)'}
                  </code>
                </div>
              </div>
            )}

            {/* Show Read-Only Code Snippet for Output Prediction / Logic Modes */}
            {!usesCodeEditor && activeChallenge.starterCode && (
              <div className="mt-4 rounded-lg overflow-hidden border border-[#171717]/15">
                <div className="px-4 py-2 bg-[#292929] text-[#FAF7F0]/80 text-xs font-mono">
                  Inspect snippet ({LANGUAGE_META[activeChallenge.language].label})
                </div>
                <pre className="bg-[#1E1E1E] text-[#FAF7F0] p-4 font-mono text-xs leading-6 overflow-x-auto">
                  {activeChallenge.starterCode}
                </pre>
              </div>
            )}
          </div>

          {/* Student Attempt Area */}
          <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-[#171717]">
                {usesCodeEditor ? 'Your Code Attempt' : 'Your Answer & Trace'}
              </p>
              {attemptsCount > 0 && (
                <span className="text-xs text-[#858078] tabular-nums">
                  Attempt {attemptsCount}
                </span>
              )}
            </div>

            {usesCodeEditor ? (
              <div className="h-[290px] rounded-lg overflow-hidden border border-[#171717]/20">
                <Editor
                  height="100%"
                  language={LANGUAGE_META[activeChallenge.language].monacoId}
                  value={answerText}
                  theme="vs-dark"
                  onChange={(val) => setAnswerText(val ?? '')}
                  options={{
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 13.5,
                    lineHeight: 22,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    padding: { top: 12, bottom: 12 },
                  }}
                />
              </div>
            ) : (
              <textarea
                rows={4}
                value={answerText}
                onChange={(e) => setAnswerText(e.target.value)}
                placeholder="Write the exact predicted output or your proposed fix..."
                className="w-full p-3.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg font-mono text-sm text-[#171717]"
              />
            )}

            <div>
              <label
                htmlFor="reasoning-input"
                className="block text-xs font-semibold text-[#858078] mb-1.5"
              >
                Explain your reasoning (Optional — helps Codexa check for hidden misconceptions)
              </label>
              <input
                id="reasoning-input"
                type="text"
                value={reasoningText}
                onChange={(e) => setReasoningText(e.target.value)}
                placeholder="e.g. I changed the loop condition because..."
                className="w-full px-3.5 py-2.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg text-sm text-[#171717]"
              />
            </div>

            {error && (
              <div className="p-3 bg-[#F3EBDD] border border-[#DC2626]/40 rounded-lg text-xs text-[#171717]">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => selectChallenge(activeChallenge)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#858078] hover:text-[#171717] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Challenge</span>
              </button>

              <button
                type="button"
                disabled={evaluating}
                onClick={handleEvaluate}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#E87532] text-[#FAF7F0] text-sm font-semibold rounded-lg hover:bg-[#d36424] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Play className="w-4 h-4" />
                <span>{evaluating ? 'Evaluating...' : 'Submit Attempt'}</span>
              </button>
            </div>
          </div>

          {/* Evaluation Feedback */}
          {evaluation && (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#171717]/10">
                <div className="flex items-center gap-2">
                  {evaluation.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-[#059669]" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-[#E87532]" />
                  )}
                  <h3 className="font-display text-lg font-bold text-[#171717]">
                    {evaluation.passed
                      ? 'Great reasoning — Challenge Solved'
                      : 'Not quite yet — Let’s refine the logic'}
                  </h3>
                </div>
                {evaluation.mistakeCategory && evaluation.mistakeCategory !== 'None' && (
                  <span className="text-xs font-medium text-[#858078]">
                    Focus: {evaluation.mistakeCategory}
                  </span>
                )}
              </div>

              <p className="text-sm text-[#171717] leading-relaxed">
                {evaluation.evaluationSummary}
              </p>

              {evaluation.logicGap && (
                <div className="p-4 bg-[#F3EBDD]/70 rounded-lg">
                  <p className="text-xs font-semibold text-[#E87532] mb-1">
                    Where the Logic Went Wrong
                  </p>
                  <p className="text-xs sm:text-sm text-[#171717] leading-relaxed">
                    {evaluation.logicGap}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs font-semibold text-[#858078] mb-1">
                  Underlying Concept
                </p>
                <p className="text-sm text-[#171717] leading-relaxed">
                  {evaluation.underlyingConcept}
                </p>
              </div>

              {!evaluation.passed && evaluation.progressiveHints.length > 0 && (
                <div className="pt-2 space-y-2.5">
                  <p className="text-xs font-semibold text-[#171717]">
                    Progressive Hints ({hintsShown}/{evaluation.progressiveHints.length})
                  </p>
                  {evaluation.progressiveHints.slice(0, hintsShown).map((h, i) => (
                    <div
                      key={i}
                      className="p-3.5 bg-[#F3EBDD] rounded-lg text-xs text-[#171717] leading-relaxed"
                    >
                      <span className="font-semibold text-[#E87532] mr-1.5 tabular-nums">
                        Hint {i + 1}:
                      </span>
                      {h}
                    </div>
                  ))}
                  {hintsShown < evaluation.progressiveHints.length && (
                    <button
                      type="button"
                      onClick={() => setHintsShown((p) => p + 1)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg hover:bg-[#292929] cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-[#E87532]" />
                      <span>Reveal Next Hint</span>
                    </button>
                  )}
                </div>
              )}

              <p className="text-xs text-[#858078] pt-2 border-t border-[#171717]/10">
                {evaluation.nextStepPrompt}
              </p>
            </motion.div>
          )}
        </section>
      </div>
    </div>
  );
}
