import { FormEvent, useEffect, useState } from 'react';
import { CheckCircle2, LogOut, Trash2, UserCheck } from 'lucide-react';
import { useMentor } from '../context/MentorContext';
import { HintStyle, SkillLevel, SupportedLanguage } from '../types';
import { LANGUAGE_META } from '../data/samples';

export function SettingsPage() {
  const {
    user,
    authError,
    signingIn,
    profile,
    signInWithGoogle,
    signOutUser,
    updatePreferences,
    clearLocalData,
  } = useMentor();

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [preferredLanguage, setPreferredLanguage] = useState<SupportedLanguage>(
    profile.preferredLanguage
  );
  const [skillLevel, setSkillLevel] = useState<SkillLevel>(profile.skillLevel);
  const [hintStyle, setHintStyle] = useState<HintStyle>(profile.hintStyle);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    setDisplayName(profile.displayName);
    setPreferredLanguage(profile.preferredLanguage);
    setSkillLevel(profile.skillLevel);
    setHintStyle(profile.hintStyle);
  }, [profile]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    setSaveError(null);
    try {
      await updatePreferences({
        displayName,
        preferredLanguage,
        skillLevel,
        hintStyle,
      });
      setSavedNotice(true);
    } catch (err: unknown) {
      setSaveError(
        err instanceof Error ? err.message : 'Unable to save preferences right now.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[920px] mx-auto px-5 sm:px-8 py-8 space-y-8">
      <div className="pb-6 border-b border-[#171717]/10">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717]">
          Settings
        </h1>
        <p className="text-sm text-[#858078] mt-1">
          Configure your mentorship style, preferred language, and cloud progress sync.
        </p>
      </div>

      {/* Account Sync Card */}
      <section className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6">
        <h2 className="font-display text-lg font-bold text-[#171717] mb-1">
          Account &amp; Progress Sync
        </h2>
        <p className="text-xs text-[#858078] mb-5">
          Sign in with Google to save your code reviews, practice history, and dashboard streak across devices.
        </p>

        {user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#F3EBDD]/70 rounded-lg">
            <div className="flex items-center gap-3">
              <UserCheck className="w-5 h-5 text-[#059669]" />
              <div>
                <p className="text-sm font-semibold text-[#171717]">
                  Signed in as {user.displayName || profile.displayName}
                </p>
                <p className="text-xs text-[#858078]">{user.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FAF7F0] border border-[#171717]/15 rounded-lg text-xs font-semibold text-[#171717] hover:border-[#171717] transition-colors cursor-pointer self-start sm:self-auto"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-[#F3EBDD]/70 rounded-lg">
              <div>
                <p className="text-sm font-semibold text-[#171717]">
                  Using Local Browser Mode
                </p>
                <p className="text-xs text-[#858078] mt-0.5">
                  Progress is stored locally on this browser until you connect a Google account.
                </p>
              </div>
              <button
                type="button"
                disabled={signingIn}
                onClick={() => signInWithGoogle()}
                className="px-4 py-2.5 bg-[#171717] text-[#FAF7F0] text-xs font-semibold rounded-lg hover:bg-[#292929] transition-colors cursor-pointer shrink-0"
              >
                {signingIn ? 'Signing in...' : 'Sign in with Google'}
              </button>
            </div>
            {authError && (
              <p className="text-xs text-[#DC2626]">{authError}</p>
            )}
          </div>
        )}
      </section>

      {/* Mentor Preferences Form */}
      <form
        onSubmit={handleSave}
        className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 space-y-5"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#171717]">
            Mentorship Preferences
          </h2>
          <p className="text-xs text-[#858078] mt-0.5">
            Tailors explanation depth and progressive hint tone across the platform.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="pref-name"
              className="block text-xs font-semibold text-[#171717] mb-1.5"
            >
              Display Name
            </label>
            <input
              id="pref-name"
              type="text"
              maxLength={80}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg text-sm text-[#171717]"
            />
          </div>

          <div>
            <label
              htmlFor="pref-lang"
              className="block text-xs font-semibold text-[#171717] mb-1.5"
            >
              Default Programming Language
            </label>
            <select
              id="pref-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as SupportedLanguage)}
              className="w-full px-3.5 py-2.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg text-sm text-[#171717]"
            >
              {(Object.keys(LANGUAGE_META) as SupportedLanguage[]).map((k) => (
                <option key={k} value={k}>
                  {LANGUAGE_META[k].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-level"
              className="block text-xs font-semibold text-[#171717] mb-1.5"
            >
              Current Skill Level
            </label>
            <select
              id="pref-level"
              value={skillLevel}
              onChange={(e) => setSkillLevel(e.target.value as SkillLevel)}
              className="w-full px-3.5 py-2.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg text-sm text-[#171717]"
            >
              <option value="beginner">Beginner (plain-language fundamentals)</option>
              <option value="intermediate">Intermediate (edge cases &amp; Big-O)</option>
              <option value="advanced">Advanced (systems &amp; algorithmic rigor)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="pref-hint-style"
              className="block text-xs font-semibold text-[#171717] mb-1.5"
            >
              Mentor Hint Style
            </label>
            <select
              id="pref-hint-style"
              value={hintStyle}
              onChange={(e) => setHintStyle(e.target.value as HintStyle)}
              className="w-full px-3.5 py-2.5 bg-[#F3EBDD]/60 border border-[#171717]/15 rounded-lg text-sm text-[#171717]"
            >
              <option value="socratic">Socratic (guiding questions)</option>
              <option value="conceptual">Conceptual (principle clues)</option>
              <option value="step-by-step">Step-by-step (trace-oriented)</option>
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-[#171717]/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs">
            {saveError && <span className="text-[#DC2626]">{saveError}</span>}
            {savedNotice && !saveError && (
              <span className="inline-flex items-center gap-1.5 text-[#059669]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Preferences saved</span>
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 bg-[#E87532] text-[#FAF7F0] text-sm font-semibold rounded-lg hover:bg-[#d36424] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Local Data Reset (when signed out) */}
      {!user && (
        <section className="bg-[#FAF7F0] border border-[#171717]/12 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-bold text-[#171717]">
              Reset Local Session History
            </h2>
            <p className="text-xs text-[#858078] mt-0.5">
              Clears locally stored reviews, study sessions, and practice stats in this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={() => clearLocalData()}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#171717]/20 rounded-lg text-xs font-semibold text-[#171717] hover:border-[#DC2626] hover:text-[#DC2626] transition-colors cursor-pointer self-start sm:self-auto"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Local Data</span>
          </button>
        </section>
      )}
    </div>
  );
}
