import { useMemo } from 'react';
import { ArrowRight, Award, BookOpen, Code2, Flame } from 'lucide-react';
import { PageRoute, SavedCodeReview, SupportedLanguage } from '../types';
import { useMentor } from '../context/MentorContext';
import { LANGUAGE_META } from '../data/samples';

interface DashboardPageProps {
  onNavigate: (route: PageRoute) => void;
  onOpenReview: (review: SavedCodeReview) => void;
}

export function DashboardPage({ onNavigate, onOpenReview }: DashboardPageProps) {
  const {
    user,
    signInWithGoogle,
    signingIn,
    profile,
    reviews,
    studySessions,
    practiceAttempts,
  } = useMentor();

  // Compute frequently encountered mistakes
  const topMistakes = useMemo(() => {
    const counts = new Map<string, number>();
    reviews.forEach((r) => {
      r.mistakeCategories.forEach((cat) => {
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      });
    });
    practiceAttempts.forEach((a) => {
      if (a.mistakeCategory && a.mistakeCategory !== 'None') {
        counts.set(a.mistakeCategory, (counts.get(a.mistakeCategory) ?? 0) + 1);
      }
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [reviews, practiceAttempts]);

  // Compute language distribution across reviews + practice
  const languageProgress = useMemo(() => {
    const map: Record<SupportedLanguage, number> = {
      python: 0,
      java: 0,
      c: 0,
      cpp: 0,
      javascript: 0,
    };
    reviews.forEach((r) => {
      if (map[r.language] !== undefined) map[r.language] += 1;
    });
    practiceAttempts.forEach((p) => {
      if (map[p.language] !== undefined) map[p.language] += 1;
    });
    const maxVal = Math.max(1, ...Object.values(map));
    return (Object.keys(LANGUAGE_META) as SupportedLanguage[]).map((lang) => ({
      lang,
      label: LANGUAGE_META[lang].label,
      count: map[lang],
      pct: Math.round((map[lang] / maxVal) * 100),
    }));
  }, [reviews, practiceAttempts]);

  // Combine recent activity timeline
  const recentActivity = useMemo(() => {
    const items: {
      id: string;
      type: 'Code Review' | 'Study Session' | 'Practice';
      title: string;
      meta: string;
      timestampMs: number;
      route: PageRoute;
      review?: SavedCodeReview;
    }[] = [];

    reviews.forEach((r) => {
      items.push({
        id: r.id,
        type: 'Code Review',
        title: r.title,
        meta: `${LANGUAGE_META[r.language].label} · ${
          r.status === 'resolved' ? 'Resolved' : `${r.issueCount} issues`
        }`,
        timestampMs: r.updatedAtMs,
        route: 'reviewer',
        review: r,
      });
    });

    studySessions.forEach((s) => {
      items.push({
        id: s.id,
        type: 'Study Session',
        title: s.conceptTag,
        meta: `${s.messageCount} turns · ${s.understood ? 'Mastered' : 'In progress'}`,
        timestampMs: s.updatedAtMs,
        route: 'study',
      });
    });

    practiceAttempts.forEach((p) => {
      items.push({
        id: p.id,
        type: 'Practice',
        title: p.challengeTitle,
        meta: `${LANGUAGE_META[p.language].label} · ${
          p.passed ? 'Passed' : `Attempt ${p.attemptsCount}`
        }`,
        timestampMs: p.updatedAtMs,
        route: 'practice',
      });
    });

    return items.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 8);
  }, [reviews, studySessions, practiceAttempts]);

  const maxMistakeCount = Math.max(1, ...topMistakes.map((m) => m[1]));

  return (
    <div className="max-w-[1380px] mx-auto px-5 sm:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#171717]/10">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
            My Progress
          </h1>
          <p className="text-sm text-[#858078] mt-1">
            Welcome back, {profile.displayName}. Track your debugging habits, concepts, and practice streak.
          </p>
        </div>

        {!user && (
          <button
            type="button"
            disabled={signingIn}
            onClick={() => signInWithGoogle()}
            className="px-4 py-2.5 bg-[#E87532] text-[#FAF7F0] text-xs font-semibold rounded-lg hover:bg-[#d36424] transition-colors cursor-pointer self-start sm:self-auto"
          >
            {signingIn ? 'Connecting...' : 'Sign in with Google to Sync Cloud Progress'}
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Total Code Reviews',
            value: profile.totalReviews,
            sub: 'Submitted snippets analyzed',
            icon: Code2,
          },
          {
            label: 'Problems Solved',
            value: profile.problemsSolved,
            sub: 'Verified logic & practice',
            icon: Award,
          },
          {
            label: 'Concepts Learned',
            value: profile.conceptsLearned,
            sub: 'Study Assistant sessions',
            icon: BookOpen,
          },
          {
            label: 'Practice Streak',
            value: `${profile.streakDays}d`,
            sub: `Active ${profile.lastActiveDate}`,
            icon: Flame,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-5"
            >
              <div className="flex items-center justify-between text-xs text-[#858078] mb-3">
                <span>{kpi.label}</span>
                <Icon className="w-4 h-4 text-[#E87532]" />
              </div>
              <p className="font-display text-3xl font-bold text-[#171717] tabular-nums">
                {kpi.value}
              </p>
              <p className="text-xs text-[#858078] mt-1">{kpi.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Middle Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Frequent Mistakes */}
        <div className="lg:col-span-6 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-[#171717] mb-1">
            Frequently Encountered Mistakes
          </h2>
          <p className="text-xs text-[#858078] mb-5">
            Patterns spotted across your code reviews and practice attempts
          </p>

          {topMistakes.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-[#858078] mb-4">
                No mistake patterns logged yet. Analyze a code snippet to start building your diagnostic profile.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('reviewer')}
                className="px-4 py-2 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Review First Snippet
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {topMistakes.map(([category, count]) => (
                <div key={category}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-[#171717]">{category}</span>
                    <span className="font-mono text-[#858078] tabular-nums">
                      {count} {count === 1 ? 'time' : 'times'}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[#F3EBDD] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#E87532]"
                      style={{ width: `${Math.round((count / maxMistakeCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Learning Progress by Language */}
        <div className="lg:col-span-6 bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6">
          <h2 className="font-display text-lg font-bold text-[#171717] mb-1">
            Learning Progress by Language
          </h2>
          <p className="text-xs text-[#858078] mb-5">
            Combined activity across Code Reviewer and Practice Arena
          </p>

          <div className="space-y-4">
            {languageProgress.map((item) => (
              <div key={item.lang}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-medium text-[#171717]">{item.label}</span>
                  <span className="font-mono text-[#858078] tabular-nums">
                    {item.count} {item.count === 1 ? 'session' : 'sessions'}
                  </span>
                </div>
                <div className="w-full h-2 bg-[#F3EBDD] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#292929]"
                    style={{ width: `${item.count === 0 ? 0 : Math.max(8, item.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#171717]">
              Recent Activity
            </h2>
            <p className="text-xs text-[#858078]">
              Latest code reviews, study topics, and practice exercises
            </p>
          </div>
        </div>

        {recentActivity.length === 0 ? (
          <div className="py-8 text-center border-t border-[#171717]/10">
            <p className="text-sm text-[#858078] mb-4">
              Your learning log is empty. Start a review, ask the Study Assistant, or try a Practice Arena drill.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('reviewer')}
                className="px-4 py-2 bg-[#E87532] text-[#FAF7F0] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Open Code Reviewer
              </button>
              <button
                type="button"
                onClick={() => onNavigate('practice')}
                className="px-4 py-2 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg cursor-pointer"
              >
                Open Practice Arena
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#171717]/10 border-t border-[#171717]/10">
            {recentActivity.map((item) => (
              <div
                key={item.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <p className="text-xs text-[#858078]">
                    <span className="font-semibold text-[#E87532]">{item.type}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{item.meta}</span>
                  </p>
                  <p className="text-sm font-semibold text-[#171717] mt-0.5">
                    {item.title}
                  </p>
                </div>

                <div className="flex items-center gap-4">
                  <span className="font-mono text-xs text-[#858078] tabular-nums">
                    {new Date(item.timestampMs).toLocaleDateString()}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      item.review ? onOpenReview(item.review) : onNavigate(item.route)
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#171717] hover:text-[#E87532] cursor-pointer"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
