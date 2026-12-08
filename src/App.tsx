/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MentorProvider } from './context/MentorContext';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { ReviewerPage } from './pages/ReviewerPage';
import { StudyAssistantPage } from './pages/StudyAssistantPage';
import { PracticeArenaPage } from './pages/PracticeArenaPage';
import { DashboardPage } from './pages/DashboardPage';
import { SettingsPage } from './pages/SettingsPage';
import { PageRoute, SavedCodeReview, SupportedLanguage } from './types';

function AppShell() {
  const [route, setRoute] = useState<PageRoute>('home');
  const [reviewerLang, setReviewerLang] = useState<SupportedLanguage | undefined>(
    undefined
  );
  const [selectedReview, setSelectedReview] = useState<SavedCodeReview | null>(null);

  const handleNavigate = (next: PageRoute) => {
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartLanguageReview = (lang: SupportedLanguage) => {
    setSelectedReview(null);
    setReviewerLang(lang);
    setRoute('reviewer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenReview = (review: SavedCodeReview) => {
    setSelectedReview(review);
    setReviewerLang(review.language);
    setRoute('reviewer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F3EBDD] text-[#171717]">
      <Navbar activeRoute={route} onNavigate={handleNavigate} />

      <main className="flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={route}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            {route === 'home' && (
              <HomePage
                onNavigate={handleNavigate}
                onStartLanguageReview={handleStartLanguageReview}
              />
            )}
            {route === 'reviewer' && (
              <ReviewerPage
                initialLanguage={reviewerLang}
                initialReview={selectedReview}
              />
            )}
            {route === 'study' && <StudyAssistantPage />}
            {route === 'practice' && <PracticeArenaPage />}
            {route === 'progress' && (
              <DashboardPage
                onNavigate={handleNavigate}
                onOpenReview={handleOpenReview}
              />
            )}
            {route === 'settings' && <SettingsPage />}
          </motion.div>
        </AnimatePresence>
      </main>

      <footer className="border-t border-[#171717]/10 bg-[#FAF7F0]">
        <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#858078]">
          <span className="font-display font-semibold text-[#171717]">
            Codexa
          </span>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => handleNavigate('reviewer')}
              className="hover:text-[#171717] cursor-pointer"
            >
              Code Reviewer
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('study')}
              className="hover:text-[#171717] cursor-pointer"
            >
              Study Assistant
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('practice')}
              className="hover:text-[#171717] cursor-pointer"
            >
              Practice Arena
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('progress')}
              className="hover:text-[#171717] cursor-pointer"
            >
              My Progress
            </button>
          </div>
          <span>Identify · Explain · Hint · Guide · Re-evaluate</span>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MentorProvider>
        <AppShell />
      </MentorProvider>
    </ErrorBoundary>
  );
}
