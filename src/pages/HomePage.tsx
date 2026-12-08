import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, CheckCircle2, ChevronRight, Code2, Lightbulb } from 'lucide-react';
import { PageRoute, SupportedLanguage } from '../types';
import { LANGUAGE_META } from '../data/samples';

interface HomePageProps {
  onNavigate: (route: PageRoute) => void;
  onStartLanguageReview: (lang: SupportedLanguage) => void;
}

const PREVIEW_CODE_LINES = [
  { num: 1, text: 'def find_max(nums):', issue: false },
  { num: 2, text: '    max_val = 0', issue: true },
  { num: 3, text: '    for i in range(1, len(nums)):', issue: true },
  { num: 4, text: '        if nums[i] > max_val:', issue: false },
  { num: 5, text: '            max_val = nums[i]', issue: false },
  { num: 6, text: '    return max_val', issue: false },
];

const PREVIEW_HINTS = [
  {
    level: 1,
    label: 'Hint 1 · Logic Clue',
    text: 'Look closely at lines 2 and 3 when every number in the list is negative, such as [-12, -4, -19].',
  },
  {
    level: 2,
    label: 'Hint 2 · Concept Check',
    text: 'Initializing a running maximum to 0 assumes at least one number is non-negative. Also check which index your loop skips.',
  },
  {
    level: 3,
    label: 'Hint 3 · Guiding Question',
    text: 'What if you started max_val with an actual element already inside nums before checking the rest of the list?',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01. Identify',
    title: 'Spot the exact line and defect class',
    detail:
      'Codexa separates syntax mistakes, runtime crashes, loop-boundary bugs, and overlooked edge cases line by line.',
  },
  {
    step: '02. Explain',
    title: 'Understand why the bug happens',
    detail:
      'Every issue is unpacked in plain language: what you wrote, why it breaks, and what happens during execution.',
  },
  {
    step: '03. Hint',
    title: 'Unlock clues one layer at a time',
    detail:
      'Instead of handing you corrected code to copy, four progressive hints nudge you toward discovering the fix yourself.',
  },
  {
    step: '04. Guide',
    title: 'Inspect complexity and structure',
    detail:
      'Review readability, time and space complexity with beginner-friendly examples, and edge cases you have not tested yet.',
  },
  {
    step: '05. Re-evaluate',
    title: 'Revise and compare improvements',
    detail:
      'Edit your code directly in the editor and re-submit to verify what improved and track your mastery over time.',
  },
];

export function HomePage({ onNavigate, onStartLanguageReview }: HomePageProps) {
  const [previewHintIdx, setPreviewHintIdx] = useState(0);
  const [deskImgFailed, setDeskImgFailed] = useState(false);
  const [diagramImgFailed, setDiagramImgFailed] = useState(false);

  return (
    <div className="pb-20">
      {/* Hero Section */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Hero Copy */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between py-2"
          >
            <div>
              <p className="text-xs font-medium tracking-wide text-[#858078] mb-5">
                Interactive Programming Mentorship · Python, Java, C, C++, JavaScript
              </p>

              <h1
                className="font-display font-bold tracking-tight text-[#171717] leading-[1.06] mb-6"
                style={{ fontSize: 'clamp(2.35rem, 4.3vw, 3.85rem)', textWrap: 'balance' }}
              >
                Don&apos;t just write code. Understand it.
              </h1>

              <p className="text-base sm:text-lg text-[#858078] leading-relaxed max-w-xl mb-9">
                Your personal AI coding mentor that helps you identify mistakes, understand
                programming concepts, and become a better problem solver.
              </p>

              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => onNavigate('reviewer')}
                  className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#E87532] text-[#FAF7F0] text-sm font-semibold rounded-lg hover:bg-[#d36424] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Start Reviewing Code</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('study')}
                  className="inline-flex items-center gap-2 px-6 py-3.5 bg-[#FAF7F0] border border-[#171717]/20 text-[#171717] text-sm font-medium rounded-lg hover:border-[#171717] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Explore Learning Assistant</span>
                </button>
              </div>
            </div>

            <div className="mt-12 pt-8 border-t border-[#171717]/10 grid grid-cols-3 gap-6 max-w-lg">
              <div>
                <p className="font-display text-2xl font-bold text-[#171717] tabular-nums">4 Tiers</p>
                <p className="text-xs text-[#858078] mt-1">Progressive hint scaffolding</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#171717] tabular-nums">5 Languages</p>
                <p className="text-xs text-[#858078] mt-1">Syntax &amp; logic diagnostics</p>
              </div>
              <div>
                <p className="font-display text-2xl font-bold text-[#171717] tabular-nums">0 Spoilers</p>
                <p className="text-xs text-[#858078] mt-1">Guided reasoning first</p>
              </div>
            </div>
          </motion.div>

          {/* Right Hero Interactive Code + AI Mentor Preview */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 flex flex-col justify-between bg-[#292929] text-[#FAF7F0] rounded-xl border border-[#171717]/20 overflow-hidden"
          >
            <div className="px-5 py-3.5 bg-[#171717] border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs text-[#FAF7F0]/75 font-mono">
                <Code2 className="w-4 h-4 text-[#E87532]" />
                <span>find_max.py</span>
                <span aria-hidden="true">·</span>
                <span>Sample Review Preview</span>
              </div>
              <span className="text-xs text-[#E87532] font-medium">
                2 logical issues detected
              </span>
            </div>

            <div className="p-5 font-mono text-[13px] leading-6 overflow-x-auto">
              {PREVIEW_CODE_LINES.map((line) => (
                <div
                  key={line.num}
                  className={`flex items-start px-3 py-0.5 rounded ${
                    line.issue ? 'bg-[#E87532]/15 text-[#FAF7F0]' : 'text-[#FAF7F0]/80'
                  }`}
                >
                  <span className="w-7 shrink-0 select-none text-[#858078] tabular-nums">
                    {line.num}
                  </span>
                  <pre className="whitespace-pre">{line.text}</pre>
                  {line.issue && (
                    <span className="ml-auto pl-3 text-[11px] font-sans font-medium text-[#E87532] whitespace-nowrap">
                      Line {line.num} review
                    </span>
                  )}
                </div>
              ))}
            </div>

            {/* Interactive Mentor Analysis Preview */}
            <div className="bg-[#FAF7F0] text-[#171717] m-4 mt-0 rounded-lg p-5 border border-[#171717]/10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <span className="text-xs font-semibold text-[#171717] flex items-center gap-1.5">
                  <Lightbulb className="w-3.5 h-3.5 text-[#E87532]" />
                  Mentor Diagnostic Preview
                </span>
                <div className="flex items-center gap-1 bg-[#F3EBDD] p-1 rounded-md">
                  {PREVIEW_HINTS.map((h, idx) => (
                    <button
                      key={h.level}
                      type="button"
                      onClick={() => setPreviewHintIdx(idx)}
                      className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                        previewHintIdx === idx
                          ? 'bg-[#171717] text-[#FAF7F0]'
                          : 'text-[#858078] hover:text-[#171717]'
                      }`}
                    >
                      Hint {h.level}
                    </button>
                  ))}
                </div>
              </div>

              <p className="text-xs font-medium text-[#E87532] mb-1">
                {PREVIEW_HINTS[previewHintIdx].label}
              </p>
              <p className="text-sm text-[#171717] leading-relaxed mb-4">
                {PREVIEW_HINTS[previewHintIdx].text}
              </p>

              <div className="pt-3 border-t border-[#171717]/10 flex items-center justify-between text-xs text-[#858078]">
                <span>Complexity: O(n) time · O(1) space</span>
                <button
                  type="button"
                  onClick={() => onStartLanguageReview('python')}
                  className="font-semibold text-[#171717] hover:text-[#E87532] inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>Try this snippet</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* How It Works + Editorial Photography */}
      <section className="border-t border-[#171717]/10 bg-[#FAF7F0]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium text-[#E87532] mb-3">
                Pedagogical Method
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171717] mb-5 leading-tight" style={{ textWrap: 'balance' }}>
                Built like an instructor sitting beside you.
              </h2>
              <p className="text-sm sm:text-base text-[#858078] leading-relaxed mb-8">
                Instant answer generators rob you of the moment where debugging clicks.
                Codexa guides you from recognizing a broken assumption to verifying your own fix.
              </p>

              <div className="rounded-xl overflow-hidden border border-[#171717]/10 aspect-video bg-[#F3EBDD]">
                {!deskImgFailed ? (
                  <img
                    src="/src/assets/images/editorial_mentor_desk_1796722359989.jpg"
                    alt="Minimalist programmer study desk with mechanical keyboard and open notebook"
                    referrerPolicy="no-referrer"
                    onError={() => setDeskImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                    <Code2 className="w-8 h-8 text-[#E87532] mb-2" />
                    <p className="font-display font-semibold text-sm text-[#171717]">
                      Deliberate Practice Environment
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-7 divide-y divide-[#171717]/10 border-t border-b border-[#171717]/10">
              {WORKFLOW_STEPS.map((item) => (
                <div key={item.step} className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-6 items-baseline">
                  <span className="sm:col-span-3 font-mono text-xs font-semibold text-[#E87532] tabular-nums">
                    {item.step}
                  </span>
                  <div className="sm:col-span-9">
                    <h3 className="font-display text-lg font-semibold text-[#171717] mb-1.5">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#858078] leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Grid */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 py-16 lg:py-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div>
            <p className="text-xs font-medium text-[#E87532] mb-2">
              Three Integrated Modes
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#171717]">
              Everything you need to master logic and debugging.
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('practice')}
            className="text-sm font-semibold text-[#171717] hover:text-[#E87532] inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
          >
            <span>Open Practice Arena</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Primary Wide Card */}
          <div className="lg:col-span-7 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-7 flex flex-col justify-between">
            <div>
              <p className="text-xs text-[#858078] mb-3">
                Code Review Workspace · Interactive Monaco Diagnostics
              </p>
              <h3 className="font-display text-2xl font-bold text-[#171717] mb-3">
                Line-by-line code understanding, mistake categorization, and complexity coaching
              </h3>
              <p className="text-sm text-[#858078] leading-relaxed mb-6 max-w-xl">
                Click any flagged line in the editor to inspect why it fails, compare syntax vs.
                runtime vs. logical errors, unlock progressive hints, and re-test revisions against your expected output.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-[#171717]/10">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#E87532] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#171717]">Off-by-one &amp; boundary checks</p>
                  <p className="text-xs text-[#858078] mt-0.5">Pinpoints loop bounds and array indexing errors</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-[#E87532] shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#171717]">Plain-English Big-O</p>
                  <p className="text-xs text-[#858078] mt-0.5">Explains time and space trade-offs clearly</p>
                </div>
              </div>
            </div>
          </div>

          {/* Diagram / Algorithmic Thinking Card */}
          <div className="lg:col-span-5 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl overflow-hidden flex flex-col">
            <div className="aspect-[4/3] bg-[#F3EBDD] border-b border-[#171717]/10 overflow-hidden">
              {!diagramImgFailed ? (
                <img
                  src="/src/assets/images/concept_logic_diagram_1796722359528.jpg"
                  alt="Isometric architectural illustration of structured algorithmic reasoning pathways"
                  referrerPolicy="no-referrer"
                  onError={() => setDiagramImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center p-6">
                  <p className="font-display font-semibold text-sm text-[#171717]">
                    Structured Algorithmic Reasoning
                  </p>
                </div>
              )}
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between">
              <div>
                <p className="text-xs text-[#858078] mb-2">
                  Study Assistant · Socratic Dialogue
                </p>
                <h3 className="font-display text-xl font-bold text-[#171717] mb-2">
                  Real-world analogies &amp; output prediction checks
                </h3>
                <p className="text-sm text-[#858078] leading-relaxed">
                  Ask about nested loops, recursion, or pointers and test your mental model before seeing the answer.
                </p>
              </div>
            </div>
          </div>

          {/* Bottom Secondary Row */}
          <div className="lg:col-span-6 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-7">
            <p className="text-xs text-[#858078] mb-2">
              Practice Arena · Beginner, Intermediate, Advanced
            </p>
            <h3 className="font-display text-xl font-bold text-[#171717] mb-2">
              Debugging, output tracing, and logic drills
            </h3>
            <p className="text-sm text-[#858078] leading-relaxed mb-5">
              Practice with curated exercises or generate fresh language-specific challenges.
              Your reasoning is evaluated alongside your code so misconceptions are caught early.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('practice')}
              className="text-xs font-semibold text-[#171717] hover:text-[#E87532] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Launch Practice Arena</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="lg:col-span-6 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-7">
            <p className="text-xs text-[#858078] mb-2">
              My Progress · Personalized Growth Log
            </p>
            <h3 className="font-display text-xl font-bold text-[#171717] mb-2">
              Track recurring mistakes and concept streaks
            </h3>
            <p className="text-sm text-[#858078] leading-relaxed mb-5">
              See which mistake categories show up most often across your submissions, monitor your
              practice streak, and revisit past reviews anytime.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('progress')}
              className="text-xs font-semibold text-[#171717] hover:text-[#E87532] inline-flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>View Student Dashboard</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* Supported Languages Quick Launch */}
      <section className="border-t border-b border-[#171717]/10 bg-[#FAF7F0]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-14">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#171717]">
                Supported Languages
              </h2>
              <p className="text-sm text-[#858078] mt-1">
                Select a language to open the reviewer with a sample debugging exercise.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {(Object.keys(LANGUAGE_META) as SupportedLanguage[]).map((lang) => {
              const meta = LANGUAGE_META[lang];
              return (
                <button
                  key={lang}
                  type="button"
                  onClick={() => onStartLanguageReview(lang)}
                  className="group text-left p-5 bg-[#F3EBDD]/60 hover:bg-[#171717] border border-[#171717]/12 rounded-xl transition-colors cursor-pointer"
                >
                  <p className="font-mono text-xs text-[#858078] group-hover:text-[#E87532] mb-2">
                    .{meta.extension}
                  </p>
                  <p className="font-display text-lg font-bold text-[#171717] group-hover:text-[#FAF7F0]">
                    {meta.label}
                  </p>
                  <p className="text-xs text-[#858078] group-hover:text-[#FAF7F0]/70 mt-2 inline-flex items-center gap-1">
                    <span>Review sample</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="max-w-[1380px] mx-auto px-5 sm:px-8 pt-16">
        <div className="bg-[#292929] text-[#FAF7F0] rounded-xl p-8 sm:p-12 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <p className="text-xs font-medium text-[#E87532] mb-2">
              Ready to practice?
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight mb-3" style={{ textWrap: 'balance' }}>
              Bring your trickiest function or bug.
            </h2>
            <p className="text-sm sm:text-base text-[#FAF7F0]/75 leading-relaxed">
              Paste any snippet into the Code Reviewer or ask the Study Assistant to walk you through a concept step by step.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('reviewer')}
              className="px-6 py-3.5 bg-[#E87532] text-[#FAF7F0] text-sm font-semibold rounded-lg hover:bg-[#d36424] transition-colors cursor-pointer whitespace-nowrap"
            >
              Start Reviewing Code
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
