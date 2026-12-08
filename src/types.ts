export type SupportedLanguage = 'python' | 'java' | 'c' | 'cpp' | 'javascript';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type HintStyle = 'socratic' | 'conceptual' | 'step-by-step';
export type PracticeMode = 'coding' | 'output_prediction' | 'debugging' | 'logic';
export type PageRoute = 'home' | 'reviewer' | 'study' | 'practice' | 'progress' | 'settings';

export interface CodeMistake {
  id: string;
  line: number;
  category: string;
  errorType: 'syntax' | 'runtime' | 'logical' | 'efficiency' | string;
  severity: 'high' | 'medium' | 'low' | string;
  writtenCode: string;
  whyIncorrect: string;
  consequence: string;
  guidingHint: string;
}

export interface ProgressiveHint {
  level: number;
  title: string;
  hint: string;
}

export interface CodeUnderstanding {
  purpose: string;
  mainLogic: string;
  variables: { name: string; role: string }[];
  controlFlow: { construct: string; explanation: string }[];
  functions: { name: string; responsibility: string }[];
  executionTrace: string[];
}

export interface CodeQuality {
  readabilityScore: number;
  correctnessScore: number;
  efficiencyScore: number;
  structureScore: number;
  timeComplexity: string;
  timeComplexityPlain: string;
  spaceComplexity: string;
  spaceComplexityPlain: string;
  codeStructureNotes: string;
  edgeCasesMissed: string[];
}

export interface CodeReviewAnalysis {
  title: string;
  isCorrect: boolean;
  verdictSummary: string;
  understanding: CodeUnderstanding;
  mistakes: CodeMistake[];
  progressiveHints: ProgressiveHint[];
  quality: CodeQuality;
  comparisonNote: string;
}

export interface SavedCodeReview {
  id: string;
  ownerId: string;
  language: SupportedLanguage;
  title: string;
  codeSnippet: string;
  sampleInput: string;
  expectedOutput: string;
  understandingSummary: string;
  issueCount: number;
  mistakeCategories: string[];
  readabilityScore: number;
  correctnessScore: number;
  efficiencyScore: number;
  structureScore: number;
  timeComplexity: string;
  spaceComplexity: string;
  hintsRevealed: number;
  revisionNumber: number;
  status: 'in_progress' | 'resolved';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StudyAssistantResponse {
  conceptTag: string;
  reply: string;
  analogy: string;
  misconceptionDetected: string;
  codeExample: {
    hasExample: boolean;
    language: string;
    code: string;
    lineExplanations: { line: number; explanation: string }[];
  };
  checkQuestion: {
    prompt: string;
    hint: string;
  };
  understoodConfirmation: boolean;
}

export interface StudyMessage {
  id: string;
  role: 'user' | 'mentor';
  content: string;
  structured?: StudyAssistantResponse;
  timestampMs: number;
}

export interface SavedStudySession {
  id: string;
  ownerId: string;
  topic: string;
  conceptTag: string;
  lastSummary: string;
  messageCount: number;
  understood: boolean;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PracticeChallenge {
  id: string;
  title: string;
  language: SupportedLanguage;
  difficulty: SkillLevel;
  mode: PracticeMode;
  concept: string;
  prompt: string;
  starterCode: string;
  sampleInput: string;
  expectedOutput: string;
}

export interface PracticeEvaluation {
  passed: boolean;
  evaluationSummary: string;
  logicGap: string;
  mistakeCategory: string;
  underlyingConcept: string;
  progressiveHints: string[];
  nextStepPrompt: string;
}

export interface SavedPracticeAttempt {
  id: string;
  ownerId: string;
  challengeId: string;
  challengeTitle: string;
  language: SupportedLanguage;
  difficulty: SkillLevel;
  mode: PracticeMode;
  submittedAnswer: string;
  passed: boolean;
  attemptsCount: number;
  mistakeCategory: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface StudentProfile {
  uid: string;
  displayName: string;
  preferredLanguage: SupportedLanguage;
  skillLevel: SkillLevel;
  hintStyle: HintStyle;
  totalReviews: number;
  problemsSolved: number;
  conceptsLearned: number;
  streakDays: number;
  lastActiveDate: string;
}
