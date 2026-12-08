import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import {
  CodeReviewAnalysis,
  HintStyle,
  SavedCodeReview,
  SavedPracticeAttempt,
  SavedStudySession,
  SkillLevel,
  StudentProfile,
  SupportedLanguage,
} from '../types';

interface LocalStore {
  profile: StudentProfile;
  reviews: SavedCodeReview[];
  studySessions: SavedStudySession[];
  practiceAttempts: SavedPracticeAttempt[];
}

const LOCAL_STORAGE_KEY = 'codementor_local_progress_v1';

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function defaultProfile(uid = 'guest', displayName = 'Student'): StudentProfile {
  return {
    uid,
    displayName,
    preferredLanguage: 'python',
    skillLevel: 'beginner',
    hintStyle: 'socratic',
    totalReviews: 0,
    problemsSolved: 0,
    conceptsLearned: 0,
    streakDays: 1,
    lastActiveDate: todayIsoDate(),
  };
}

function loadLocalStore(): LocalStore {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as LocalStore;
      if (parsed && parsed.profile) {
        return parsed;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  return {
    profile: defaultProfile(),
    reviews: [],
    studySessions: [],
    practiceAttempts: [],
  };
}

function saveLocalStore(store: LocalStore) {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore storage quota errors
  }
}

function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function computeNextStreak(lastActive: string, currentStreak: number): number {
  const today = todayIsoDate();
  if (lastActive === today) return Math.max(1, currentStreak);
  const last = new Date(`${lastActive}T00:00:00Z`).getTime();
  const now = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Math.round((now - last) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return currentStreak + 1;
  return 1;
}

interface MentorContextValue {
  authReady: boolean;
  user: User | null;
  authError: string | null;
  signingIn: boolean;
  profile: StudentProfile;
  reviews: SavedCodeReview[];
  studySessions: SavedStudySession[];
  practiceAttempts: SavedPracticeAttempt[];
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  updatePreferences: (prefs: {
    displayName: string;
    preferredLanguage: SupportedLanguage;
    skillLevel: SkillLevel;
    hintStyle: HintStyle;
  }) => Promise<void>;
  recordCodeReview: (params: {
    existingReviewId?: string | null;
    language: SupportedLanguage;
    codeSnippet: string;
    sampleInput: string;
    expectedOutput: string;
    analysis: CodeReviewAnalysis;
    hintsRevealed: number;
    revisionNumber: number;
  }) => Promise<string>;
  updateHintsRevealed: (reviewId: string, hintsRevealed: number) => Promise<void>;
  recordStudySession: (params: {
    sessionId?: string | null;
    topic: string;
    conceptTag: string;
    lastSummary: string;
    messageCount: number;
    understood: boolean;
  }) => Promise<string>;
  recordPracticeAttempt: (params: {
    existingAttemptId?: string | null;
    challengeId: string;
    challengeTitle: string;
    language: SupportedLanguage;
    difficulty: SkillLevel;
    mode: 'coding' | 'output_prediction' | 'debugging' | 'logic';
    submittedAnswer: string;
    passed: boolean;
    attemptsCount: number;
    mistakeCategory: string;
  }) => Promise<string>;
  clearLocalData: () => void;
}

const MentorContext = createContext<MentorContextValue | null>(null);

export function MentorProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);

  const initialLocal = loadLocalStore();
  const [profile, setProfile] = useState<StudentProfile>(initialLocal.profile);
  const [reviews, setReviews] = useState<SavedCodeReview[]>(initialLocal.reviews);
  const [studySessions, setStudySessions] = useState<SavedStudySession[]>(
    initialLocal.studySessions
  );
  const [practiceAttempts, setPracticeAttempts] = useState<SavedPracticeAttempt[]>(
    initialLocal.practiceAttempts
  );

  const loadUserFirestoreData = useCallback(async (firebaseUser: User) => {
    const uid = firebaseUser.uid;
    const userPath = `users/${uid}`;
    let loadedProfile: StudentProfile | null = null;

    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const d = snap.data();
        loadedProfile = {
          uid,
          displayName: String(d.displayName || firebaseUser.displayName || 'Student'),
          preferredLanguage: (d.preferredLanguage || 'python') as SupportedLanguage,
          skillLevel: (d.skillLevel || 'beginner') as SkillLevel,
          hintStyle: (d.hintStyle || 'socratic') as HintStyle,
          totalReviews: Number(d.totalReviews || 0),
          problemsSolved: Number(d.problemsSolved || 0),
          conceptsLearned: Number(d.conceptsLearned || 0),
          streakDays: Number(d.streakDays || 1),
          lastActiveDate: String(d.lastActiveDate || todayIsoDate()),
        };
      } else {
        const newProf = defaultProfile(
          uid,
          (firebaseUser.displayName || 'Student').slice(0, 80)
        );
        await setDoc(doc(db, 'users', uid), {
          ...newProf,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        loadedProfile = newProf;
      }
      setProfile(loadedProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, userPath);
    }

    try {
      const reviewsQuery = query(
        collection(db, 'reviews'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const revSnap = await getDocs(reviewsQuery);
      const revList: SavedCodeReview[] = revSnap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId),
            language: d.language as SupportedLanguage,
            title: String(d.title),
            codeSnippet: String(d.codeSnippet),
            sampleInput: String(d.sampleInput || ''),
            expectedOutput: String(d.expectedOutput || ''),
            understandingSummary: String(d.understandingSummary || ''),
            issueCount: Number(d.issueCount || 0),
            mistakeCategories: Array.isArray(d.mistakeCategories)
              ? d.mistakeCategories.map(String)
              : [],
            readabilityScore: Number(d.readabilityScore || 0),
            correctnessScore: Number(d.correctnessScore || 0),
            efficiencyScore: Number(d.efficiencyScore || 0),
            structureScore: Number(d.structureScore || 0),
            timeComplexity: String(d.timeComplexity || 'O(n)'),
            spaceComplexity: String(d.spaceComplexity || 'O(1)'),
            hintsRevealed: Number(d.hintsRevealed || 1),
            revisionNumber: Number(d.revisionNumber || 1),
            status: (d.status === 'resolved' ? 'resolved' : 'in_progress') as
              | 'in_progress'
              | 'resolved',
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      setReviews(revList);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    }

    try {
      const studyQuery = query(
        collection(db, 'studySessions'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const studySnap = await getDocs(studyQuery);
      const studyList: SavedStudySession[] = studySnap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId),
            topic: String(d.topic),
            conceptTag: String(d.conceptTag),
            lastSummary: String(d.lastSummary || ''),
            messageCount: Number(d.messageCount || 1),
            understood: Boolean(d.understood),
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      setStudySessions(studyList);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'studySessions');
    }

    try {
      const practiceQuery = query(
        collection(db, 'practiceAttempts'),
        where('ownerId', '==', uid),
        limit(50)
      );
      const pSnap = await getDocs(practiceQuery);
      const pList: SavedPracticeAttempt[] = pSnap.docs
        .map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: String(d.ownerId),
            challengeId: String(d.challengeId),
            challengeTitle: String(d.challengeTitle),
            language: d.language as SupportedLanguage,
            difficulty: d.difficulty as SkillLevel,
            mode: d.mode as SavedPracticeAttempt['mode'],
            submittedAnswer: String(d.submittedAnswer),
            passed: Boolean(d.passed),
            attemptsCount: Number(d.attemptsCount || 1),
            mistakeCategory: String(d.mistakeCategory || 'None'),
            createdAtMs: d.createdAt?.toMillis?.() ?? Date.now(),
            updatedAtMs: d.updatedAt?.toMillis?.() ?? Date.now(),
          };
        })
        .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
      setPracticeAttempts(pList);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'practiceAttempts');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        loadUserFirestoreData(firebaseUser).catch((err) => {
          console.error('Failed to sync Firestore profile:', err);
        });
      } else {
        const local = loadLocalStore();
        setProfile(local.profile);
        setReviews(local.reviews);
        setStudySessions(local.studySessions);
        setPracticeAttempts(local.practiceAttempts);
      }
    });
    return unsubscribe;
  }, [loadUserFirestoreData]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Browser blocked the sign-in popup. Please allow popups for this site.');
      } else if (code === 'auth/network-request-failed') {
        setAuthError('Network error while connecting to Google sign-in. Please check your connection.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Unable to complete sign-in.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    try {
      await signOut(auth);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign out right now.');
    }
  };

  const updatePreferences = async (prefs: {
    displayName: string;
    preferredLanguage: SupportedLanguage;
    skillLevel: SkillLevel;
    hintStyle: HintStyle;
  }) => {
    const cleanName = prefs.displayName.trim().slice(0, 80) || 'Student';
    const nextProfile: StudentProfile = {
      ...profile,
      displayName: cleanName,
      preferredLanguage: prefs.preferredLanguage,
      skillLevel: prefs.skillLevel,
      hintStyle: prefs.hintStyle,
    };
    setProfile(nextProfile);

    if (user) {
      const path = `users/${user.uid}`;
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          displayName: cleanName,
          preferredLanguage: prefs.preferredLanguage,
          skillLevel: prefs.skillLevel,
          hintStyle: prefs.hintStyle,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    } else {
      saveLocalStore({
        profile: nextProfile,
        reviews,
        studySessions,
        practiceAttempts,
      });
    }
  };

  const bumpUserStats = async (
    delta: {
      reviews?: number;
      solved?: number;
      concepts?: number;
    },
    overrides?: {
      reviews?: SavedCodeReview[];
      studySessions?: SavedStudySession[];
      practiceAttempts?: SavedPracticeAttempt[];
    }
  ) => {
    const nextStreak = computeNextStreak(profile.lastActiveDate, profile.streakDays);
    const updated: StudentProfile = {
      ...profile,
      totalReviews: profile.totalReviews + (delta.reviews ?? 0),
      problemsSolved: profile.problemsSolved + (delta.solved ?? 0),
      conceptsLearned: profile.conceptsLearned + (delta.concepts ?? 0),
      streakDays: nextStreak,
      lastActiveDate: todayIsoDate(),
    };
    setProfile(updated);

    if (user) {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          totalReviews: updated.totalReviews,
          problemsSolved: updated.problemsSolved,
          conceptsLearned: updated.conceptsLearned,
          streakDays: updated.streakDays,
          lastActiveDate: updated.lastActiveDate,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${user.uid}`);
      }
    } else {
      saveLocalStore({
        profile: updated,
        reviews: overrides?.reviews ?? reviews,
        studySessions: overrides?.studySessions ?? studySessions,
        practiceAttempts: overrides?.practiceAttempts ?? practiceAttempts,
      });
    }
  };

  const recordCodeReview = async ({
    existingReviewId,
    language,
    codeSnippet,
    sampleInput,
    expectedOutput,
    analysis,
    hintsRevealed,
    revisionNumber,
  }: {
    existingReviewId?: string | null;
    language: SupportedLanguage;
    codeSnippet: string;
    sampleInput: string;
    expectedOutput: string;
    analysis: CodeReviewAnalysis;
    hintsRevealed: number;
    revisionNumber: number;
  }): Promise<string> => {
    const now = Date.now();
    const existingItem = existingReviewId
      ? reviews.find((r) => r.id === existingReviewId)
      : undefined;
    const canUpdateExisting = Boolean(
      existingItem && existingItem.status !== 'resolved'
    );
    const id = canUpdateExisting ? existingItem!.id : `rev_${now}`;

    const mistakeCategories = Array.from(
      new Set(analysis.mistakes.map((m) => m.category.trim().slice(0, 60)).filter(Boolean))
    ).slice(0, 12);

    const status: 'in_progress' | 'resolved' = analysis.isCorrect
      ? 'resolved'
      : 'in_progress';

    const payloadBase = {
      language,
      title: (analysis.title || 'Code Review').slice(0, 120),
      codeSnippet: codeSnippet.slice(0, 16000),
      sampleInput: sampleInput.slice(0, 2000),
      expectedOutput: expectedOutput.slice(0, 2000),
      understandingSummary: (analysis.understanding?.purpose || analysis.verdictSummary || '').slice(
        0,
        4000
      ),
      issueCount: Math.max(0, Math.min(100, analysis.mistakes.length)),
      mistakeCategories,
      readabilityScore: clampScore(analysis.quality.readabilityScore),
      correctnessScore: clampScore(analysis.quality.correctnessScore),
      efficiencyScore: clampScore(analysis.quality.efficiencyScore),
      structureScore: clampScore(analysis.quality.structureScore),
      timeComplexity: (analysis.quality.timeComplexity || 'O(n)').slice(0, 120),
      spaceComplexity: (analysis.quality.spaceComplexity || 'O(1)').slice(0, 120),
      hintsRevealed: Math.max(0, Math.min(20, hintsRevealed)),
      revisionNumber: Math.max(1, Math.min(500, revisionNumber)),
      status,
    };

    const nextItem: SavedCodeReview = {
      id,
      ownerId: user?.uid ?? 'guest',
      ...payloadBase,
      createdAtMs: canUpdateExisting ? existingItem!.createdAtMs : now,
      updatedAtMs: now,
    };

    const nextReviews = [
      nextItem,
      ...reviews.filter((r) => r.id !== id),
    ].slice(0, 50);
    setReviews(nextReviews);

    if (user) {
      const path = `reviews/${id}`;
      try {
        if (canUpdateExisting) {
          await updateDoc(doc(db, 'reviews', id), {
            codeSnippet: payloadBase.codeSnippet,
            sampleInput: payloadBase.sampleInput,
            expectedOutput: payloadBase.expectedOutput,
            understandingSummary: payloadBase.understandingSummary,
            issueCount: payloadBase.issueCount,
            mistakeCategories: payloadBase.mistakeCategories,
            readabilityScore: payloadBase.readabilityScore,
            correctnessScore: payloadBase.correctnessScore,
            efficiencyScore: payloadBase.efficiencyScore,
            structureScore: payloadBase.structureScore,
            timeComplexity: payloadBase.timeComplexity,
            spaceComplexity: payloadBase.spaceComplexity,
            revisionNumber: payloadBase.revisionNumber,
            status: payloadBase.status,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'reviews', id), {
            ownerId: user.uid,
            ...payloadBase,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          canUpdateExisting ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    } else {
      saveLocalStore({
        profile,
        reviews: nextReviews,
        studySessions,
        practiceAttempts,
      });
    }

    await bumpUserStats(
      {
        reviews: canUpdateExisting ? 0 : 1,
        solved: status === 'resolved' && existingItem?.status !== 'resolved' ? 1 : 0,
      },
      { reviews: nextReviews }
    );

    return id;
  };

  const updateHintsRevealed = async (reviewId: string, hintsRevealed: number) => {
    const existingItem = reviews.find((r) => r.id === reviewId);
    if (!existingItem || existingItem.status === 'resolved') return;
    const clamped = Math.max(0, Math.min(20, hintsRevealed));
    const nextReviews = reviews.map((r) =>
      r.id === reviewId ? { ...r, hintsRevealed: clamped, updatedAtMs: Date.now() } : r
    );
    setReviews(nextReviews);

    if (user) {
      try {
        await updateDoc(doc(db, 'reviews', reviewId), {
          hintsRevealed: clamped,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
      }
    } else {
      saveLocalStore({
        profile,
        reviews: nextReviews,
        studySessions,
        practiceAttempts,
      });
    }
  };

  const recordStudySession = async ({
    sessionId,
    topic,
    conceptTag,
    lastSummary,
    messageCount,
    understood,
  }: {
    sessionId?: string | null;
    topic: string;
    conceptTag: string;
    lastSummary: string;
    messageCount: number;
    understood: boolean;
  }): Promise<string> => {
    const now = Date.now();
    const existingItem = sessionId
      ? studySessions.find((s) => s.id === sessionId)
      : undefined;
    const id = existingItem ? existingItem.id : `study_${now}`;

    const cleanTopic = topic.trim().slice(0, 140) || 'Programming Concept';
    const cleanTag = conceptTag.trim().slice(0, 60) || 'General';
    const cleanSummary = lastSummary.trim().slice(0, 1000);
    const cleanCount = Math.max(1, Math.min(500, messageCount));

    const nextItem: SavedStudySession = {
      id,
      ownerId: user?.uid ?? 'guest',
      topic: cleanTopic,
      conceptTag: cleanTag,
      lastSummary: cleanSummary,
      messageCount: cleanCount,
      understood,
      createdAtMs: existingItem ? existingItem.createdAtMs : now,
      updatedAtMs: now,
    };

    const nextSessions = [
      nextItem,
      ...studySessions.filter((s) => s.id !== id),
    ].slice(0, 50);
    setStudySessions(nextSessions);

    if (user) {
      const path = `studySessions/${id}`;
      try {
        if (existingItem) {
          await updateDoc(doc(db, 'studySessions', id), {
            lastSummary: cleanSummary,
            messageCount: cleanCount,
            understood,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'studySessions', id), {
            ownerId: user.uid,
            topic: cleanTopic,
            conceptTag: cleanTag,
            lastSummary: cleanSummary,
            messageCount: cleanCount,
            understood,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          existingItem ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    } else {
      saveLocalStore({
        profile,
        reviews,
        studySessions: nextSessions,
        practiceAttempts,
      });
    }

    if (!existingItem || (understood && !existingItem.understood)) {
      await bumpUserStats(
        { concepts: !existingItem ? 1 : 0 },
        { studySessions: nextSessions }
      );
    }

    return id;
  };

  const recordPracticeAttempt = async ({
    existingAttemptId,
    challengeId,
    challengeTitle,
    language,
    difficulty,
    mode,
    submittedAnswer,
    passed,
    attemptsCount,
    mistakeCategory,
  }: {
    existingAttemptId?: string | null;
    challengeId: string;
    challengeTitle: string;
    language: SupportedLanguage;
    difficulty: SkillLevel;
    mode: 'coding' | 'output_prediction' | 'debugging' | 'logic';
    submittedAnswer: string;
    passed: boolean;
    attemptsCount: number;
    mistakeCategory: string;
  }): Promise<string> => {
    const now = Date.now();
    const existingItem = existingAttemptId
      ? practiceAttempts.find((a) => a.id === existingAttemptId)
      : undefined;
    const canUpdate = Boolean(existingItem && !existingItem.passed);
    const id = canUpdate ? existingItem!.id : `prac_${now}`;

    const cleanChallengeId =
      challengeId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 64) || `ch-${now}`;
    const cleanTitle = challengeTitle.trim().slice(0, 120) || 'Practice Challenge';
    const cleanAnswer = submittedAnswer.slice(0, 16000) || 'No answer';
    const cleanCat = (mistakeCategory || 'None').slice(0, 60);
    const cleanCount = Math.max(1, Math.min(500, attemptsCount));

    const nextItem: SavedPracticeAttempt = {
      id,
      ownerId: user?.uid ?? 'guest',
      challengeId: cleanChallengeId,
      challengeTitle: cleanTitle,
      language,
      difficulty,
      mode,
      submittedAnswer: cleanAnswer,
      passed,
      attemptsCount: cleanCount,
      mistakeCategory: cleanCat,
      createdAtMs: canUpdate ? existingItem!.createdAtMs : now,
      updatedAtMs: now,
    };

    const nextAttempts = [
      nextItem,
      ...practiceAttempts.filter((a) => a.id !== id),
    ].slice(0, 50);
    setPracticeAttempts(nextAttempts);

    if (user) {
      const path = `practiceAttempts/${id}`;
      try {
        if (canUpdate) {
          await updateDoc(doc(db, 'practiceAttempts', id), {
            submittedAnswer: cleanAnswer,
            passed,
            attemptsCount: cleanCount,
            mistakeCategory: cleanCat,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'practiceAttempts', id), {
            ownerId: user.uid,
            challengeId: cleanChallengeId,
            challengeTitle: cleanTitle,
            language,
            difficulty,
            mode,
            submittedAnswer: cleanAnswer,
            passed,
            attemptsCount: cleanCount,
            mistakeCategory: cleanCat,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (error) {
        handleFirestoreError(
          error,
          canUpdate ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    } else {
      saveLocalStore({
        profile,
        reviews,
        studySessions,
        practiceAttempts: nextAttempts,
      });
    }

    if (passed && (!existingItem || !existingItem.passed)) {
      await bumpUserStats(
        { solved: 1 },
        { practiceAttempts: nextAttempts }
      );
    }

    return id;
  };

  const clearLocalData = () => {
    const fresh: LocalStore = {
      profile: defaultProfile(),
      reviews: [],
      studySessions: [],
      practiceAttempts: [],
    };
    saveLocalStore(fresh);
    if (!user) {
      setProfile(fresh.profile);
      setReviews([]);
      setStudySessions([]);
      setPracticeAttempts([]);
    }
  };

  return (
    <MentorContext.Provider
      value={{
        authReady,
        user,
        authError,
        signingIn,
        profile,
        reviews,
        studySessions,
        practiceAttempts,
        signInWithGoogle,
        signOutUser,
        updatePreferences,
        recordCodeReview,
        updateHintsRevealed,
        recordStudySession,
        recordPracticeAttempt,
        clearLocalData,
      }}
    >
      {children}
    </MentorContext.Provider>
  );
}

export function useMentor() {
  const ctx = useContext(MentorContext);
  if (!ctx) {
    throw new Error('useMentor must be used inside MentorProvider');
  }
  return ctx;
}
