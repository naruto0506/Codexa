import { FormEvent, useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Compass,
  HelpCircle,
  Send,
} from 'lucide-react';
import { StudyAssistantResponse, StudyMessage } from '../types';
import { useMentor } from '../context/MentorContext';
import { LANGUAGE_META } from '../data/samples';
import { postJson } from '../lib/api';

const STARTER_TOPICS = [
  "I don't understand nested loops.",
  'Why does a recursive function need a base case?',
  'How do pointers and memory addresses work in C?',
  'What is the difference between O(n) and O(n log n)?',
  'Why do off-by-one errors happen in arrays?',
];

export function StudyAssistantPage() {
  const { profile, recordStudySession } = useMentor();

  const [messages, setMessages] = useState<StudyMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [revealedCheckHints, setRevealedCheckHints] = useState<Record<string, boolean>>({});

  const askMentor = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || loading) return;

    setError(null);
    const userMsg: StudyMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestampMs: Date.now(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const structured = await postJson<StudyAssistantResponse>('/api/study', {
        message: trimmed,
        history: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        preferredLanguage: profile.preferredLanguage,
        skillLevel: profile.skillLevel,
      });

      const mentorMsg: StudyMessage = {
        id: `m_${Date.now()}`,
        role: 'mentor',
        content: structured.reply,
        structured,
        timestampMs: Date.now(),
      };

      const updatedMessages = [...nextHistory, mentorMsg];
      setMessages(updatedMessages);

      try {
        const sessionTopic = nextHistory[0]?.content ?? trimmed;
        const savedId = await recordStudySession({
          sessionId: activeSessionId,
          topic: sessionTopic,
          conceptTag: structured.conceptTag || 'Concept Study',
          lastSummary: structured.reply,
          messageCount: updatedMessages.length,
          understood: Boolean(structured.understoodConfirmation),
        });
        setActiveSessionId(savedId);
      } catch (saveErr) {
        console.error('Failed to persist study session:', saveErr);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach Study Assistant.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    askMentor(input);
  };

  const handleNewTopic = () => {
    setMessages([]);
    setActiveSessionId(null);
    setRevealedCheckHints({});
    setError(null);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-5 sm:px-8 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#171717]/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
            Study Assistant
          </h1>
          <p className="text-sm text-[#858078] mt-1">
            Explore concepts through real-world analogies, line-by-line breakdowns, and prediction checks.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={handleNewTopic}
            className="px-4 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-xs font-semibold text-[#171717] hover:border-[#171717] transition-colors cursor-pointer self-start sm:self-auto"
          >
            Start New Topic
          </button>
        )}
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Rail: Guided Prompts & Learning Rules */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-5">
            <p className="text-xs font-semibold text-[#171717] mb-3">
              Try Asking About
            </p>
            <div className="space-y-2">
              {STARTER_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => askMentor(topic)}
                  disabled={loading}
                  className="w-full text-left px-3.5 py-2.5 bg-[#F3EBDD]/70 hover:bg-[#171717] hover:text-[#FAF7F0] text-xs font-medium text-[#171717] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-5">
            <p className="text-xs font-semibold text-[#E87532] mb-2">
              How This Assistant Teaches
            </p>
            <ul className="space-y-2 text-xs text-[#858078] leading-relaxed">
              <li>
                <span className="font-semibold text-[#171717]">1. Analogy First:</span>{' '}
                Abstract code concepts are anchored to everyday mental models.
              </li>
              <li>
                <span className="font-semibold text-[#171717]">2. Misconception Check:</span>{' '}
                Share how you think something works—your mentor will gently spot flawed assumptions.
              </li>
              <li>
                <span className="font-semibold text-[#171717]">3. Attempt Before Answers:</span>{' '}
                Every explanation ends with a prediction check so you test your understanding right away.
              </li>
            </ul>
            <p className="mt-4 pt-3 border-t border-[#171717]/10 text-xs text-[#858078]">
              Example language: <span className="font-semibold text-[#171717]">{LANGUAGE_META[profile.preferredLanguage].label}</span> ·{' '}
              Level: <span className="font-semibold text-[#171717] capitalize">{profile.skillLevel}</span>
            </p>
          </div>
        </aside>

        {/* Right Main Study Thread */}
        <section className="lg:col-span-8 space-y-5">
          {messages.length === 0 ? (
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-8">
              <div className="flex items-center gap-2 text-xs font-medium text-[#E87532] mb-2">
                <BookOpen className="w-4 h-4" />
                <span>Interactive Concept Mentor</span>
              </div>
              <h2 className="font-display text-2xl font-bold text-[#171717] mb-3">
                What concept or code snippet feels unclear today?
              </h2>
              <p className="text-sm text-[#858078] leading-relaxed max-w-xl">
                Ask a question, paste a confusing loop or function, or explain how you think an
                algorithm works. Your mentor will break it down step by step and give you a quick
                check question to confirm mastery.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {messages.map((msg) => {
                if (msg.role === 'user') {
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex justify-end"
                    >
                      <div className="max-w-xl bg-[#292929] text-[#FAF7F0] px-5 py-3.5 rounded-xl text-sm leading-relaxed">
                        {msg.content}
                      </div>
                    </motion.div>
                  );
                }

                const s = msg.structured;
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 space-y-5"
                  >
                    <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#171717]/10">
                      <span className="text-xs font-semibold text-[#E87532]">
                        {s?.conceptTag || 'Concept Explanation'}
                      </span>
                      {s?.understoodConfirmation && (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#059669]">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Reasoning Verified</span>
                        </span>
                      )}
                    </div>

                    {s?.misconceptionDetected && (
                      <div className="p-4 bg-[#F3EBDD] border border-[#E87532]/35 rounded-lg flex items-start gap-3">
                        <AlertTriangle className="w-4 h-4 text-[#E87532] shrink-0 mt-0.5" />
                        <div>
                          <p className="text-xs font-semibold text-[#171717] mb-0.5">
                            Misconception Spotted
                          </p>
                          <p className="text-xs text-[#858078] leading-relaxed">
                            {s.misconceptionDetected}
                          </p>
                        </div>
                      </div>
                    )}

                    <p className="text-sm text-[#171717] leading-relaxed whitespace-pre-line">
                      {msg.content}
                    </p>

                    {s?.analogy && (
                      <div className="p-4 bg-[#F3EBDD]/70 rounded-lg">
                        <p className="text-xs font-semibold text-[#171717] flex items-center gap-1.5 mb-1">
                          <Compass className="w-3.5 h-3.5 text-[#E87532]" />
                          <span>Real-World Analogy</span>
                        </p>
                        <p className="text-xs sm:text-sm text-[#171717]/90 leading-relaxed">
                          {s.analogy}
                        </p>
                      </div>
                    )}

                    {s?.codeExample?.hasExample && s.codeExample.code && (
                      <div className="rounded-lg overflow-hidden border border-[#171717]/15">
                        <div className="bg-[#292929] text-[#FAF7F0] px-4 py-2 text-xs font-mono flex items-center justify-between">
                          <span>Example · {s.codeExample.language || profile.preferredLanguage}</span>
                        </div>
                        <pre className="bg-[#1E1E1E] text-[#FAF7F0] p-4 font-mono text-xs leading-6 overflow-x-auto">
                          {s.codeExample.code
                            .split('\n')
                            .map((line, idx) => `${idx + 1}  ${line}`)
                            .join('\n')}
                        </pre>
                        {s.codeExample.lineExplanations?.length > 0 && (
                          <div className="bg-[#F3EBDD]/60 p-4 space-y-1.5 border-t border-[#171717]/10">
                            <p className="text-xs font-semibold text-[#171717] mb-1">
                              Line-by-Line Walkthrough
                            </p>
                            {s.codeExample.lineExplanations.map((le, i) => (
                              <p key={i} className="text-xs text-[#171717] leading-relaxed">
                                <span className="font-mono font-semibold text-[#E87532] mr-2 tabular-nums">
                                  L{le.line}:
                                </span>
                                {le.explanation}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {s?.checkQuestion?.prompt && (
                      <div className="p-4 border border-[#171717]/15 rounded-lg bg-[#FAF7F0]">
                        <p className="text-xs font-semibold text-[#E87532] mb-1">
                          Your Turn · Check Understanding
                        </p>
                        <p className="text-sm font-medium text-[#171717] leading-relaxed mb-3">
                          {s.checkQuestion.prompt}
                        </p>
                        <div className="flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedCheckHints((prev) => ({
                                ...prev,
                                [msg.id]: !prev[msg.id],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#858078] hover:text-[#171717] cursor-pointer"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>
                              {revealedCheckHints[msg.id] ? 'Hide hint' : 'Need a hint?'}
                            </span>
                          </button>
                          <span className="text-xs text-[#858078]">
                            Reply below with your prediction or reasoning
                          </span>
                        </div>
                        {revealedCheckHints[msg.id] && s.checkQuestion.hint && (
                          <p className="mt-2.5 pt-2.5 border-t border-[#171717]/10 text-xs text-[#171717]">
                            {s.checkQuestion.hint}
                          </p>
                        )}
                      </div>
                    )}
                  </motion.div>
                );
              })}
            </div>
          )}

          {loading && (
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 space-y-3">
              <div className="h-4 w-40 bg-[#F3EBDD] rounded animate-pulse" />
              <div className="h-16 w-full bg-[#F3EBDD]/70 rounded animate-pulse" />
            </div>
          )}

          {error && (
            <div className="p-4 bg-[#FAF7F0] border border-[#DC2626]/40 rounded-xl text-sm text-[#171717] flex items-center justify-between gap-4">
              <span>{error}</span>
              {messages.length > 0 && messages[messages.length - 1].role === 'user' && (
                <button
                  type="button"
                  onClick={() => {
                    const lastUser = messages[messages.length - 1].content;
                    setMessages((prev) => prev.slice(0, -1));
                    askMentor(lastUser);
                  }}
                  className="px-3 py-1.5 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg shrink-0 cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="bg-[#FAF7F0] border border-[#171717]/15 rounded-xl p-4"
          >
            <label htmlFor="study-input" className="sr-only">
              Ask a programming question or answer the mentor check
            </label>
            <textarea
              id="study-input"
              rows={3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about any concept, paste code for a line-by-line walkthrough, or answer the check question above..."
              className="w-full bg-transparent text-sm text-[#171717] placeholder:text-[#858078] resize-none focus:outline-none"
            />
            <div className="mt-3 pt-3 border-t border-[#171717]/10 flex items-center justify-between gap-4">
              <span className="text-xs text-[#858078]">
                Explains concepts first without giving away complete homework solutions
              </span>
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="inline-flex items-center gap-2 px-5 py-2 bg-[#E87532] text-[#FAF7F0] text-xs font-semibold rounded-lg hover:bg-[#d36424] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{loading ? 'Thinking...' : 'Ask Mentor'}</span>
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
