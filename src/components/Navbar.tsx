import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { PageRoute } from '../types';
import { useMentor } from '../context/MentorContext';

interface NavbarProps {
  activeRoute: PageRoute;
  onNavigate: (route: PageRoute) => void;
}

const NAV_ITEMS: { route: PageRoute; label: string }[] = [
  { route: 'home', label: 'Home' },
  { route: 'reviewer', label: 'Code Reviewer' },
  { route: 'study', label: 'Study Assistant' },
  { route: 'practice', label: 'Practice Arena' },
  { route: 'progress', label: 'My Progress' },
  { route: 'settings', label: 'Settings' },
];

export function Navbar({ activeRoute, onNavigate }: NavbarProps) {
  const { user, profile, signInWithGoogle, signingIn } = useMentor();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (route: PageRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#F3EBDD]/95 backdrop-blur-sm border-b border-[#171717]/10">
      <div className="max-w-[1380px] mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="font-display text-xl font-bold tracking-tight text-[#171717] whitespace-nowrap shrink-0 cursor-pointer"
        >
          Codexa
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-[#171717] border-[#E87532]'
                    : 'text-[#858078] border-transparent hover:text-[#171717]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {user ? (
            <button
              type="button"
              onClick={() => handleNav('progress')}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium bg-[#292929] text-[#FAF7F0] rounded-lg hover:bg-[#171717] transition-colors whitespace-nowrap shrink-0 max-w-[160px] truncate cursor-pointer"
            >
              {profile.displayName}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => signInWithGoogle()}
              disabled={signingIn}
              className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium bg-[#171717] text-[#FAF7F0] rounded-lg hover:bg-[#292929] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {signingIn ? 'Signing in...' : 'Sign In'}
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="lg:hidden p-2 rounded-lg text-[#171717] hover:bg-[#171717]/5 transition-colors"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#171717]/10 bg-[#FAF7F0] px-5 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`block w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#171717] text-[#FAF7F0]'
                    : 'text-[#171717] hover:bg-[#F3EBDD]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          {!user && (
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                signInWithGoogle();
              }}
              className="mt-2 w-full px-3 py-2.5 rounded-lg text-sm font-medium bg-[#E87532] text-[#FAF7F0] text-center"
            >
              Sign in with Google
            </button>
          )}
        </div>
      )}
    </header>
  );
}
