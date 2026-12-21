import type { ReactNode } from 'react';

export function ProgressBar({
  value,
  label,
  className = '',
}: {
  /** 0–100 */
  value: number;
  label: string;
  className?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full bg-ink-800 ${className}`}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-brass-600 to-brass-400 transition-[width] duration-500"
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

const TONES = {
  brass: 'border-brass-500/30 bg-brass-500/10 text-brass-300',
  sage: 'border-sage-400/30 bg-sage-400/10 text-sage-300',
  clay: 'border-clay-400/30 bg-clay-400/10 text-clay-400',
  muted: 'border-ink-600 bg-ink-800 text-parchment-300',
} as const;

export function Badge({
  children,
  tone = 'muted',
}: {
  children: ReactNode;
  tone?: keyof typeof TONES;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: ReactNode;
  hint?: string;
}) {
  return (
    <div className="panel p-4">
      <p className="label">{label}</p>
      <p className="mt-1 font-serif text-2xl text-parchment-100">{value}</p>
      {hint ? <p className="mt-0.5 text-xs text-parchment-400">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow?: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? <p className="label mb-2">{eyebrow}</p> : null}
        <h1 className="text-3xl sm:text-4xl">{title}</h1>
        {children ? <div className="mt-3 max-w-2xl text-sm text-parchment-300">{children}</div> : null}
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center gap-3 px-6 py-12 text-center">
      <div className="grid h-12 w-12 place-items-center rounded-full border border-ink-600 bg-ink-850 text-brass-400">
        <svg viewBox="0 0 24 24" className="h-6 w-6" aria-hidden="true">
          <path
            d="M5 4h11l3 3v13H5V4Zm3 6h8M8 13h8M8 16h5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </div>
      <h2 className="text-xl">{title}</h2>
      {children ? <div className="max-w-md text-sm text-parchment-300">{children}</div> : null}
      {action}
    </div>
  );
}
