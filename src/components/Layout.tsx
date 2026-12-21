import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { cardRefs } from '../content';
import { todayISO } from '../lib/date';
import { countDue } from '../lib/session';
import { computeStreak } from '../lib/stats';
import { useStore } from '../state/store';

const NAV = [
  { to: '/', label: 'Today', end: true },
  { to: '/daily', label: 'Story' },
  { to: '/feed', label: 'Feed' },
  { to: '/dilemmas', label: 'Dilemmas' },
  { to: '/study', label: 'Study' },
  { to: '/exam', label: 'Exams' },
  { to: '/library', label: 'Library' },
  { to: '/timeline', label: 'Timeline' },
  { to: '/tracker', label: 'Tracker' },
  { to: '/data', label: 'Data' },
];

function Logo({ className = 'h-9 w-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill="#141B24" stroke="#2E3C4C" />
      <path
        d="M32 11c-8 0-13 5-13 11 0 7 7 9 7 15 0 3-2 5-5 6h22c-3-1-5-3-5-6 0-6 7-8 7-15 0-6-5-11-13-11Z"
        fill="none"
        stroke="#D4954A"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path d="M20 47h24" stroke="#7FB3A2" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="22" r="3" fill="#D4954A" />
    </svg>
  );
}

function navClass({ isActive }: { isActive: boolean }) {
  return [
    'rounded-lg px-2.5 py-1.5 text-[13px] transition-colors',
    isActive
      ? 'bg-ink-800 text-parchment-100'
      : 'text-parchment-300 hover:bg-ink-850 hover:text-parchment-100',
  ].join(' ');
}

export function Layout({ children }: { children: ReactNode }) {
  const { state } = useStore();
  const today = todayISO();
  const { due, fresh } = countDue(cardRefs, state.progress, today);
  const streak = computeStreak(state.days, today);

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-brass-500 focus:px-4 focus:py-2 focus:text-ink-950"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-ink-700/70 bg-ink-950/85 backdrop-blur">
        <div className="mx-auto flex w-full max-w-content items-center gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5 rounded-lg">
            <Logo />
            <span className="leading-tight">
              <span className="block font-serif text-lg">History Lab</span>
              <span className="block text-[10px] uppercase tracking-[0.22em] text-parchment-400 max-[380px]:hidden">
                offline study
              </span>
            </span>
          </Link>

          <nav aria-label="Main" className="ml-auto hidden items-center gap-0.5 xl:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 xl:ml-4">
            <Link
              to="/tracker"
              className="chip"
              title={`${streak}-day streak`}
              aria-label={`${streak}-day study streak — open tracker`}
            >
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 text-brass-400" aria-hidden="true">
                <path
                  d="M12 3c1 3-2 4-2 7a4 4 0 0 0 8 0c0-2-1-3-1-3 2 2 3 4 3 6a8 8 0 1 1-16 0c0-4 3-7 8-10Z"
                  fill="currentColor"
                />
              </svg>
              <span className="tabular-nums">{streak}</span>
              <span className="hidden sm:inline">day{streak === 1 ? '' : 's'}</span>
            </Link>
            <Link
              to="/study"
              className="chip border-brass-500/40 text-brass-300"
              title={`${due} due, ${fresh} new`}
              aria-label={`${due} cards due, ${fresh} new — start studying`}
            >
              <span className="tabular-nums">{due + fresh}</span>
              <span className="hidden sm:inline">to study</span>
            </Link>
          </div>
        </div>

        <nav
          aria-label="Main (mobile)"
          className="flex gap-1 overflow-x-auto border-t border-ink-800 px-3 py-2 xl:hidden"
        >
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `${navClass({ isActive })} whitespace-nowrap`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main id="main" className="mx-auto w-full max-w-content flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-ink-800">
        <div className="mx-auto flex w-full max-w-content flex-col gap-2 px-4 py-6 text-xs text-parchment-400 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            History Lab — an offline-first study tool. No accounts, no analytics, no tracking.
          </p>
          <p>
            Progress is saved in this browser.{' '}
            <Link to="/data" className="link">
              Back it up
            </Link>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
