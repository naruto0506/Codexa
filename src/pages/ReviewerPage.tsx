import { useEffect, useRef, useState } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import type * as MonacoType from 'monaco-editor';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Code2,
  Gauge,
  HelpCircle,
  Lightbulb,
  Play,
  RefreshCw,
  RotateCcw,
} from 'lucide-react';
import {
  CodeMistake,
  CodeReviewAnalysis,
  SavedCodeReview,
  SupportedLanguage,
} from '../types';
import { LANGUAGE_META, SAMPLE_REVIEW_SNIPPETS } from '../data/samples';
import { useMentor } from '../context/MentorContext';
import { postJson } from '../lib/api';

interface ReviewerPageProps {
  initialLanguage?: SupportedLanguage;
  initialReview?: SavedCodeReview | null;
}

type AnalysisTab = 'understanding' | 'mistakes' | 'hints' | 'quality';

const ANALYSIS_STAGES = [
  'Reading syntax and variable declarations...',
  'Tracing control flow and loop boundaries...',
  'Checking edge cases and time/space complexity...',
  'Preparing progressive mentor hints...',
];

export function ReviewerPage({ initialLanguage, initialReview }: ReviewerPageProps) {
  const { profile, recordCodeReview, updateHintsRevealed } = useMentor();

  const startLang =
    initialReview?.language ?? initialLanguage ?? profile.preferredLanguage ?? 'python';
  const starter = SAMPLE_REVIEW_SNIPPETS[startLang];

  const [language, setLanguage] = useState<SupportedLanguage>(startLang);
  const [code, setCode] = useState<string>(initialReview?.codeSnippet ?? starter.code);
  const [sampleInput, setSampleInput] = useState<string>(
    initialReview?.sampleInput ?? starter.sampleInput
  );
  const [expectedOutput, setExpectedOutput] = useState<string>(
    initialReview?.expectedOutput ?? starter.expectedOutput
  );
  const [usePlainEditor, setUsePlainEditor] = useState(false);

  const [analyzing, setAnalyzing] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const [analysis, setAnalysis] = useState<CodeReviewAnalysis | null>(null);
  const [previousAnalysis, setPreviousAnalysis] = useState<CodeReviewAnalysis | null>(null);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(
    initialReview?.id ?? null
  );
  const [revisionNumber, setRevisionNumber] = useState(
    initialReview?.revisionNumber ?? 1
  );

  const [activeTab, setActiveTab] = useState<AnalysisTab>('mistakes');
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [expandedMistakeId, setExpandedMistakeId] = useState<string | null>(null);
  const [hintsRevealed, setHintsRevealed] = useState<number>(1);

  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof MonacoType | null>(null);
  const decorationsRef = useRef<MonacoType.editor.IEditorDecorationsCollection | null>(null);
  const latestAnalysisRef = useRef<CodeReviewAnalysis | null>(null);

  useEffect(() => {
    latestAnalysisRef.current = analysis;
  }, [analysis]);

  useEffect(() => {
    if (initialReview) {
      setLanguage(initialReview.language);
      setCode(initialReview.codeSnippet);
      setSampleInput(initialReview.sampleInput);
      setExpectedOutput(initialReview.expectedOutput);
      setActiveReviewId(initialReview.id);
      setRevisionNumber(initialReview.revisionNumber);
      setAnalysis(null);
      setPreviousAnalysis(null);
      setSelectedLine(null);
      setError(null);
      return;
    }
    if (initialLanguage) {
      const next = SAMPLE_REVIEW_SNIPPETS[initialLanguage];
      setLanguage(initialLanguage);
      setCode(next.code);
      setSampleInput(next.sampleInput);
      setExpectedOutput(next.expectedOutput);
      setAnalysis(null);
      setPreviousAnalysis(null);
      setActiveReviewId(null);
      setRevisionNumber(1);
    }
  }, [initialLanguage, initialReview]);

  useEffect(() => {
    if (!analyzing) return;
    setStageIndex(0);
    const interval = setInterval(() => {
      setStageIndex((prev) => (prev + 1) % ANALYSIS_STAGES.length);
    }, 1100);
    return () => clearInterval(interval);
  }, [analyzing]);

  // Update Monaco line decorations whenever analysis mistakes or selectedLine change
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    if (!decorationsRef.current) {
      decorationsRef.current = editor.createDecorationsCollection([]);
    }

    if (!analysis || analysis.mistakes.length === 0) {
      decorationsRef.current.clear();
      return;
    }

    const model = editor.getModel();
    const lineCount = model ? model.getLineCount() : 1;

    const newDecorations: MonacoType.editor.IModelDeltaDecoration[] = analysis.mistakes
      .filter((m) => m.line >= 1 && m.line <= lineCount)
      .map((m) => {
        const isSelected = selectedLine === m.line;
        return {
          range: new monaco.Range(m.line, 1, m.line, 1),
          options: {
            isWholeLine: true,
            className: isSelected ? 'mentor-line-selected' : 'mentor-line-flagged',
            glyphMarginClassName: 'mentor-glyph-dot',
            hoverMessage: {
              value: `**Line ${m.line} · ${m.category}**\n\n${m.whyIncorrect}`,
            },
          },
        };
      });

    decorationsRef.current.set(newDecorations);
  }, [analysis, selectedLine]);

  const handleEditorMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    editor.onMouseDown((e) => {
      const lineNum = e.target?.position?.lineNumber;
      if (!lineNum) return;
      setSelectedLine(lineNum);
      const currentAnalysis = latestAnalysisRef.current;
      if (currentAnalysis?.mistakes?.length) {
        const match = currentAnalysis.mistakes.find((m) => m.line === lineNum);
        if (match) {
          setExpandedMistakeId(match.id);
          setActiveTab('mistakes');
        }
      }
    });
  };

  const handleLanguageChange = (nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    const isUnmodifiedSample =
      code.trim() === '' ||
      Object.values(SAMPLE_REVIEW_SNIPPETS).some((s) => s.code === code);
    if (isUnmodifiedSample) {
      const next = SAMPLE_REVIEW_SNIPPETS[nextLang];
      setCode(next.code);
      setSampleInput(next.sampleInput);
      setExpectedOutput(next.expectedOutput);
      setAnalysis(null);
      setPreviousAnalysis(null);
      setActiveReviewId(null);
      setRevisionNumber(1);
      setSelectedLine(null);
    }
  };

  const handleLoadSample = () => {
    const sample = SAMPLE_REVIEW_SNIPPETS[language];
    setCode(sample.code);
    setSampleInput(sample.sampleInput);
    setExpectedOutput(sample.expectedOutput);
    setAnalysis(null);
    setPreviousAnalysis(null);
    setActiveReviewId(null);
    setRevisionNumber(1);
    setError(null);
  };

  const handleClear = () => {
    setCode('');
    setSampleInput('');
    setExpectedOutput('');
    setAnalysis(null);
    setPreviousAnalysis(null);
    setActiveReviewId(null);
    setRevisionNumber(1);
    setSelectedLine(null);
    setError(null);
  };

  const focusMistakeLine = (mistake: CodeMistake) => {
    setSelectedLine(mistake.line);
    setExpandedMistakeId((prev) => (prev === mistake.id ? null : mistake.id));
    if (editorRef.current && mistake.line >= 1) {
      editorRef.current.revealLineInCenter(mistake.line);
      editorRef.current.setPosition({ lineNumber: mistake.line, column: 1 });
    }
  };

  const runAnalysis = async (isRevision = false) => {
    if (!code.trim()) {
      setError('Please enter or load some code before analyzing.');
      return;
    }

    setError(null);
    setAnalyzing(true);

    try {
      const nextAnalysis = await postJson<CodeReviewAnalysis>('/api/review', {
        code,
        language,
        sampleInput,
        expectedOutput,
        hintStyle: profile.hintStyle,
        skillLevel: profile.skillLevel,
        previousSummary: isRevision && analysis ? analysis.verdictSummary : '',
        previousIssueCount: isRevision && analysis ? analysis.mistakes.length : undefined,
      });

      if (isRevision && analysis) {
        setPreviousAnalysis(analysis);
      } else {
        setPreviousAnalysis(null);
      }

      const nextRevision = isRevision ? revisionNumber + 1 : 1;
      setRevisionNumber(nextRevision);
      setAnalysis(nextAnalysis);
      setHintsRevealed(1);

      if (nextAnalysis.mistakes.length > 0) {
        setActiveTab('mistakes');
        setExpandedMistakeId(nextAnalysis.mistakes[0].id);
        setSelectedLine(nextAnalysis.mistakes[0].line);
      } else {
        setActiveTab('understanding');
        setExpandedMistakeId(null);
        setSelectedLine(null);
      }

      try {
        const savedId = await recordCodeReview({
          existingReviewId: isRevision ? activeReviewId : null,
          language,
          codeSnippet: code,
          sampleInput,
          expectedOutput,
          analysis: nextAnalysis,
          hintsRevealed: 1,
          revisionNumber: nextRevision,
        });
        setActiveReviewId(savedId);
      } catch (saveErr) {
        console.error('Review saved locally/sync failed:', saveErr);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to complete code review.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleRevealNextHint = async () => {
    if (!analysis) return;
    const next = Math.min(analysis.progressiveHints.length, hintsRevealed + 1);
    setHintsRevealed(next);
    if (activeReviewId) {
      try {
        await updateHintsRevealed(activeReviewId, next);
      } catch (err) {
        console.error('Failed to persist hint progress:', err);
      }
    }
  };

  const selectedLineMistake =
    analysis && selectedLine
      ? analysis.mistakes.find((m) => m.line === selectedLine) ?? null
      : null;

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-8">
      {/* Inline Monaco Line Highlight Styles */}
      <style>{`
        .mentor-line-flagged {
          background-color: rgba(232, 117, 50, 0.14);
        }
        .mentor-line-selected {
          background-color: rgba(232, 117, 50, 0.28);
        }
        .mentor-glyph-dot {
          background-color: #E87532;
          width: 6px !important;
          height: 6px !important;
          border-radius: 9999px;
          margin-left: 8px;
          margin-top: 7px;
        }
      `}</style>

      {/* Workspace Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#171717]/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
            Code Review Workspace
          </h1>
          <p className="text-sm text-[#858078] mt-1">
            Submit code for guided diagnostics, line-by-line explanations, and progressive hints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Select programming language"
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value as SupportedLanguage)}
            className="px-3.5 py-2 bg-[#FAF7F0] border border-[#171717]/20 rounded-lg text-sm font-medium text-[#171717] cursor-pointer"
          >
            {(Object.keys(LANGUAGE_META) as SupportedLanguage[]).map((langKey) => (
              <option key={langKey} value={langKey}>
                {LANGUAGE_META[langKey].label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-sm font-medium text-[#171717] hover:border-[#171717] transition-colors cursor-pointer"
          >
            <Code2 className="w-4 h-4 text-[#858078]" />
            <span>Load Sample</span>
          </button>

          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-sm font-medium text-[#858078] hover:text-[#171717] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Clear Code</span>
          </button>

          {analysis && (
            <button
              type="button"
              disabled={analyzing}
              onClick={() => runAnalysis(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#292929] text-[#FAF7F0] rounded-lg text-sm font-semibold hover:bg-[#171717] disabled:opacity-60 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Re-evaluate Update</span>
            </button>
          )}

          <button
            type="button"
            disabled={analyzing}
            onClick={() => runAnalysis(false)}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#E87532] text-[#FAF7F0] rounded-lg text-sm font-semibold hover:bg-[#d36424] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>{analyzing ? 'Analyzing...' : 'Analyze Code'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5 p-4 bg-[#FAF7F0] border border-[#DC2626]/40 rounded-xl flex items-start gap-3 text-sm text-[#171717]">
          <AlertCircle className="w-5 h-5 text-[#DC2626] shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to complete review</p>
            <p className="text-[#858078] mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Main Split: Monaco Editor (Left) + Guided Analysis Deck (Right) */}
      <div className="mt-6 grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column: Editor + Input/Expected Output */}
        <div className="xl:col-span-6 space-y-4">
          <div className="bg-[#1E1E1E] rounded-xl overflow-hidden border border-[#171717]/20">
            <div className="px-4 py-2.5 bg-[#292929] border-b border-white/10 flex items-center justify-between text-xs text-[#FAF7F0]/80 gap-2">
              <span className="font-mono">
                solution.{LANGUAGE_META[language].extension} · {LANGUAGE_META[language].label}
              </span>
              <div className="flex items-center gap-3">
                {analysis && analysis.mistakes.length > 0 && (
                  <span className="text-[#E87532] hidden sm:inline">
                    Click highlighted lines to inspect
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setUsePlainEditor((prev) => !prev)}
                  className="text-[11px] text-[#FAF7F0]/70 hover:text-[#FAF7F0] underline cursor-pointer"
                >
                  {usePlainEditor ? 'Use Monaco Editor' : 'Plain Editor'}
                </button>
              </div>
            </div>

            <div className="h-[430px] w-full">
              {usePlainEditor ? (
                <textarea
                  aria-label="Code editor"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  spellCheck={false}
                  className="w-full h-full bg-[#1E1E1E] text-[#FAF7F0] p-4 font-mono text-[13.5px] leading-[22px] resize-none focus:outline-none"
                />
              ) : (
                <Editor
                  height="100%"
                  language={LANGUAGE_META[language].monacoId}
                  value={code}
                  theme="vs-dark"
                  loading={
                    <div className="h-full w-full flex flex-col items-center justify-center bg-[#1E1E1E] text-[#FAF7F0]/75 text-xs gap-3">
                      <span>Loading code editor...</span>
                      <button
                        type="button"
                        onClick={() => setUsePlainEditor(true)}
                        className="px-3 py-1.5 border border-white/20 rounded text-xs hover:bg-white/10 cursor-pointer"
                      >
                        Switch to Plain Editor
                      </button>
                    </div>
                  }
                  onChange={(val) => setCode(val ?? '')}
                  onMount={handleEditorMount}
                  options={{
                    fontFamily: 'JetBrains Mono, monospace',
                    fontSize: 13.5,
                    lineHeight: 22,
                    minimap: { enabled: false },
                    scrollBeyondLastLine: false,
                    glyphMargin: true,
                    padding: { top: 14, bottom: 14 },
                    smoothScrolling: true,
                    tabSize: 4,
                  }}
                />
              )}
            </div>

            {selectedLineMistake && (
              <div className="px-4 py-3 bg-[#292929] border-t border-white/10 text-xs text-[#FAF7F0] flex items-center justify-between gap-4">
                <div className="truncate">
                  <span className="font-mono text-[#E87532] mr-2">
                    Line {selectedLineMistake.line}
                  </span>
                  <span>{selectedLineMistake.category}: {selectedLineMistake.whyIncorrect}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('mistakes')}
                  className="text-[#E87532] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Inspect
                </button>
              </div>
            )}
          </div>

          {/* Sample Input & Expected Output */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-4">
              <label
                htmlFor="sample-input"
                className="block text-xs font-semibold text-[#171717] mb-2"
              >
                Sample Input (Optional)
              </label>
              <textarea
                id="sample-input"
                rows={3}
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                placeholder="e.g. nums = [-12, -4, -19]"
                className="w-full bg-[#F3EBDD]/60 border border-[#171717]/12 rounded-lg p-2.5 font-mono text-xs text-[#171717] resize-none"
              />
            </div>

            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-4">
              <label
                htmlFor="expected-output"
                className="block text-xs font-semibold text-[#171717] mb-2"
              >
                Expected Output (Optional)
              </label>
              <textarea
                id="expected-output"
                rows={3}
                value={expectedOutput}
                onChange={(e) => setExpectedOutput(e.target.value)}
                placeholder="e.g. -4"
                className="w-full bg-[#F3EBDD]/60 border border-[#171717]/12 rounded-lg p-2.5 font-mono text-xs text-[#171717] resize-none"
              />
            </div>
          </div>
        </div>

        {/* Right Column: Analysis Panel */}
        <div className="xl:col-span-6">
          {analyzing ? (
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-8">
              <p className="text-xs font-medium text-[#E87532] mb-2">
                Mentor Analysis in Progress
              </p>
              <h2 className="font-display text-xl font-bold text-[#171717] mb-4">
                {ANALYSIS_STAGES[stageIndex]}
              </h2>
              <div className="w-full h-2 bg-[#F3EBDD] rounded-full overflow-hidden mb-6">
                <motion.div
                  className="h-full bg-[#E87532]"
                  initial={{ width: '15%' }}
                  animate={{ width: `${((stageIndex + 1) / ANALYSIS_STAGES.length) * 100}%` }}
                  transition={{ duration: 0.45 }}
                />
              </div>
              <div className="space-y-3">
                {[1, 2, 3].map((row) => (
                  <div
                    key={row}
                    className="h-12 bg-[#F3EBDD]/80 rounded-lg animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : !analysis ? (
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-8">
              <p className="text-xs font-medium text-[#E87532] mb-2">
                Ready for Review
              </p>
              <h2 className="font-display text-2xl font-bold text-[#171717] mb-3">
                Submit your code to receive structured mentorship.
              </h2>
              <p className="text-sm text-[#858078] leading-relaxed mb-6">
                Codexa will explain what your code currently does, flag syntax, runtime,
                or logical mistakes with line numbers, and guide you with 4 progressive hints
                without spoiling the complete answer.
              </p>

              <div className="border-t border-[#171717]/10 pt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="font-semibold text-[#171717]">A. Code Understanding</p>
                  <p className="text-xs text-[#858078] mt-1">
                    Plain-English walkthrough of variables, loops, functions, and execution trace.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#171717]">B. Mistake Detection</p>
                  <p className="text-xs text-[#858078] mt-1">
                    Line-linked issues explaining why it fails and what happens at runtime.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#171717]">C. 4-Level Hint System</p>
                  <p className="text-xs text-[#858078] mt-1">
                    Unlock clues one by one so you practice independent debugging.
                  </p>
                </div>
                <div>
                  <p className="font-semibold text-[#171717]">D. Complexity &amp; Revisions</p>
                  <p className="text-xs text-[#858078] mt-1">
                    Inspect Big-O complexity, edge cases, and compare revisions side by side.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl overflow-hidden">
              {/* Verdict Header */}
              <div className="p-6 border-b border-[#171717]/10">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="text-xs text-[#858078] tabular-nums">
                    Revision {revisionNumber} · {LANGUAGE_META[language].label} ·{' '}
                    {analysis.mistakes.length} {analysis.mistakes.length === 1 ? 'issue' : 'issues'}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      analysis.isCorrect ? 'text-[#059669]' : 'text-[#E87532]'
                    }`}
                  >
                    {analysis.isCorrect ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Logic Verified</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="w-4 h-4" />
                        <span>Needs Refinement</span>
                      </>
                    )}
                  </span>
                </div>

                <h2 className="font-display text-xl font-bold text-[#171717] mb-1.5">
                  {analysis.title}
                </h2>
                <p className="text-sm text-[#858078] leading-relaxed">
                  {analysis.verdictSummary}
                </p>

                {/* Revision Comparison Banner */}
                {previousAnalysis && analysis.comparisonNote && (
                  <div className="mt-4 p-3.5 bg-[#F3EBDD] rounded-lg border border-[#171717]/10 text-xs text-[#171717]">
                    <p className="font-semibold mb-1">
                      Comparison vs. Revision {revisionNumber - 1} (Issues:{' '}
                      <span className="tabular-nums">{previousAnalysis.mistakes.length}</span> →{' '}
                      <span className="tabular-nums">{analysis.mistakes.length}</span> · Correctness:{' '}
                      <span className="tabular-nums">{previousAnalysis.quality.correctnessScore}%</span> →{' '}
                      <span className="tabular-nums">{analysis.quality.correctnessScore}%</span>)
                    </p>
                    <p className="text-[#858078] leading-relaxed">{analysis.comparisonNote}</p>
                  </div>
                )}

                {/* Segmented Analysis Tabs */}
                <div className="mt-5 flex flex-wrap items-center gap-1 p-1 bg-[#F3EBDD] rounded-lg">
                  {[
                    { id: 'mistakes' as AnalysisTab, label: `Mistakes (${analysis.mistakes.length})`, icon: AlertCircle },
                    { id: 'hints' as AnalysisTab, label: `Hints (${Math.min(hintsRevealed, analysis.progressiveHints.length)}/${analysis.progressiveHints.length})`, icon: Lightbulb },
                    { id: 'understanding' as AnalysisTab, label: 'Understanding', icon: BookOpen },
                    { id: 'quality' as AnalysisTab, label: 'Quality & Big-O', icon: Gauge },
                  ].map((tab) => {
                    const Icon = tab.icon;
                    const active = activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveTab(tab.id)}
                        className={`flex-1 min-w-[110px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#171717] text-[#FAF7F0]'
                            : 'text-[#858078] hover:text-[#171717]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Tab Content */}
              <div className="p-6 max-h-[560px] overflow-y-auto">
                <AnimatePresence mode="wait">
                  {activeTab === 'mistakes' && (
                    <motion.div
                      key="mistakes"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-3"
                    >
                      {analysis.mistakes.length === 0 ? (
                        <div className="p-5 bg-[#F3EBDD]/70 rounded-lg text-sm text-[#171717]">
                          <p className="font-semibold mb-1">No bugs or edge-case defects detected.</p>
                          <p className="text-[#858078]">
                            Check the Quality &amp; Big-O tab to see if time or space efficiency can be tuned further.
                          </p>
                        </div>
                      ) : (
                        analysis.mistakes.map((m) => {
                          const isExpanded = expandedMistakeId === m.id;
                          return (
                            <div
                              key={m.id}
                              className={`border rounded-lg transition-colors ${
                                selectedLine === m.line
                                  ? 'border-[#E87532] bg-[#F3EBDD]/60'
                                  : 'border-[#171717]/12 bg-[#FAF7F0]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => focusMistakeLine(m)}
                                className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#858078] mb-1 tabular-nums">
                                    <span className="font-mono font-semibold text-[#E87532]">
                                      Line {m.line}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-[#171717] capitalize">
                                      {m.errorType} error
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>{m.category}</span>
                                  </div>
                                  <p className="font-mono text-xs text-[#171717] truncate">
                                    {m.writtenCode}
                                  </p>
                                </div>
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-[#858078] shrink-0" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-[#858078] shrink-0" />
                                )}
                              </button>

                              {isExpanded && (
                                <div className="px-4 pb-4 pt-2 border-t border-[#171717]/10 space-y-3 text-sm">
                                  <div>
                                    <p className="text-xs font-semibold text-[#858078] mb-0.5">
                                      Why this is incorrect
                                    </p>
                                    <p className="text-[#171717] leading-relaxed">
                                      {m.whyIncorrect}
                                    </p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-semibold text-[#858078] mb-0.5">
                                      What happens because of this
                                    </p>
                                    <p className="text-[#171717] leading-relaxed">
                                      {m.consequence}
                                    </p>
                                  </div>
                                  <div className="p-3 bg-[#F3EBDD] rounded-lg">
                                    <p className="text-xs font-semibold text-[#E87532] mb-0.5">
                                      Guiding Hint
                                    </p>
                                    <p className="text-xs text-[#171717] leading-relaxed">
                                      {m.guidingHint}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'hints' && (
                    <motion.div
                      key="hints"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-4"
                    >
                      <p className="text-xs text-[#858078] leading-relaxed">
                        Codexa reveals clues progressively so you build debugging intuition instead of copying answers.
                      </p>

                      <div className="space-y-3">
                        {analysis.progressiveHints.slice(0, hintsRevealed).map((hintItem) => (
                          <div
                            key={hintItem.level}
                            className="p-4 bg-[#F3EBDD]/70 border border-[#171717]/10 rounded-lg"
                          >
                            <p className="text-xs font-semibold text-[#E87532] mb-1 tabular-nums">
                              Hint {hintItem.level} · {hintItem.title}
                            </p>
                            <p className="text-sm text-[#171717] leading-relaxed">
                              {hintItem.hint}
                            </p>
                          </div>
                        ))}
                      </div>

                      {hintsRevealed < analysis.progressiveHints.length ? (
                        <button
                          type="button"
                          onClick={handleRevealNextHint}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg hover:bg-[#292929] transition-colors cursor-pointer"
                        >
                          <HelpCircle className="w-4 h-4 text-[#E87532]" />
                          <span>Reveal Hint {hintsRevealed + 1} of {analysis.progressiveHints.length}</span>
                        </button>
                      ) : (
                        <p className="text-xs text-[#858078] pt-1">
                          All conceptual hints revealed. Edit your code on the left and click &ldquo;Re-evaluate Update&rdquo; to test your fix.
                        </p>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'understanding' && (
                    <motion.div
                      key="understanding"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5 text-sm"
                    >
                      <div>
                        <p className="text-xs font-semibold text-[#858078] mb-1">Purpose</p>
                        <p className="text-[#171717] leading-relaxed">
                          {analysis.understanding.purpose}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#858078] mb-1">Main Logic</p>
                        <p className="text-[#171717] leading-relaxed">
                          {analysis.understanding.mainLogic}
                        </p>
                      </div>

                      {analysis.understanding.variables.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#858078] mb-2">
                            Variables &amp; Roles
                          </p>
                          <div className="divide-y divide-[#171717]/10 border border-[#171717]/10 rounded-lg">
                            {analysis.understanding.variables.map((v, i) => (
                              <div key={i} className="px-3.5 py-2.5 flex items-start gap-3">
                                <code className="font-mono text-xs font-semibold text-[#E87532] shrink-0 mt-0.5">
                                  {v.name}
                                </code>
                                <span className="text-xs text-[#171717] leading-relaxed">
                                  {v.role}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {analysis.understanding.controlFlow.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#858078] mb-2">
                            Loops &amp; Conditionals
                          </p>
                          <div className="space-y-2">
                            {analysis.understanding.controlFlow.map((cf, i) => (
                              <div key={i} className="p-3 bg-[#F3EBDD]/60 rounded-lg">
                                <p className="font-mono text-xs font-semibold text-[#171717] mb-0.5">
                                  {cf.construct}
                                </p>
                                <p className="text-xs text-[#858078] leading-relaxed">
                                  {cf.explanation}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {analysis.understanding.functions.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#858078] mb-2">
                            Functions &amp; Responsibilities
                          </p>
                          <div className="space-y-2">
                            {analysis.understanding.functions.map((fn, i) => (
                              <div key={i} className="p-3 border border-[#171717]/10 rounded-lg">
                                <p className="font-mono text-xs font-semibold text-[#171717]">
                                  {fn.name}
                                </p>
                                <p className="text-xs text-[#858078] mt-0.5">{fn.responsibility}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {analysis.understanding.executionTrace.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#858078] mb-2">
                            Step-by-Step Execution Flow
                          </p>
                          <ol className="space-y-1.5 list-decimal list-inside text-xs text-[#171717]">
                            {analysis.understanding.executionTrace.map((step, i) => (
                              <li key={i} className="leading-relaxed">
                                {step}
                              </li>
                            ))}
                          </ol>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {activeTab === 'quality' && (
                    <motion.div
                      key="quality"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="space-y-5"
                    >
                      <div className="grid grid-cols-2 gap-4">
                        {[
                          { label: 'Readability', score: analysis.quality.readabilityScore },
                          { label: 'Logical Correctness', score: analysis.quality.correctnessScore },
                          { label: 'Efficiency', score: analysis.quality.efficiencyScore },
                          { label: 'Code Structure', score: analysis.quality.structureScore },
                        ].map((metric) => (
                          <div
                            key={metric.label}
                            className="p-3.5 border border-[#171717]/10 rounded-lg"
                          >
                            <div className="flex items-center justify-between text-xs mb-2">
                              <span className="text-[#858078] font-medium">{metric.label}</span>
                              <span className="font-mono font-bold text-[#171717] tabular-nums">
                                {metric.score}/100
                              </span>
                            </div>
                            <div className="w-full h-1.5 bg-[#F3EBDD] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#E87532]"
                                style={{ width: `${Math.max(0, Math.min(100, metric.score))}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="p-4 bg-[#F3EBDD]/70 rounded-lg">
                          <p className="text-xs text-[#858078] mb-1">Time Complexity</p>
                          <p className="font-mono text-base font-bold text-[#171717] mb-1.5">
                            {analysis.quality.timeComplexity}
                          </p>
                          <p className="text-xs text-[#858078] leading-relaxed">
                            {analysis.quality.timeComplexityPlain}
                          </p>
                        </div>

                        <div className="p-4 bg-[#F3EBDD]/70 rounded-lg">
                          <p className="text-xs text-[#858078] mb-1">Space Complexity</p>
                          <p className="font-mono text-base font-bold text-[#171717] mb-1.5">
                            {analysis.quality.spaceComplexity}
                          </p>
                          <p className="text-xs text-[#858078] leading-relaxed">
                            {analysis.quality.spaceComplexityPlain}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#858078] mb-1">
                          Code Structure Assessment
                        </p>
                        <p className="text-sm text-[#171717] leading-relaxed">
                          {analysis.quality.codeStructureNotes}
                        </p>
                      </div>

                      {analysis.quality.edgeCasesMissed.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-[#858078] mb-2">
                            Potential Edge Cases to Test
                          </p>
                          <ul className="space-y-1.5 text-xs text-[#171717]">
                            {analysis.quality.edgeCasesMissed.map((ec, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <span className="font-mono text-[#E87532]">•</span>
                                <span>{ec}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
