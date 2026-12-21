/** Local-date helpers. All study dates are local, so a streak matches the user's day. */

const pad = (n: number) => String(n).padStart(2, '0');

/** Local date → YYYY-MM-DD (never UTC, so evenings don't roll over early). */
export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO(now: Date = new Date()): string {
  return toISODate(now);
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`Invalid ISO date: ${iso}`);
  return new Date(y, m - 1, d);
}

/** Add (or subtract) whole days, using UTC maths to stay DST-proof. */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const a = Date.UTC(fy, fm - 1, fd);
  const b = Date.UTC(ty, tm - 1, td);
  return Math.round((b - a) / 86_400_000);
}

export function formatHumanDate(iso: string): string {
  const date = parseISODate(iso);
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** -3500 → "3500 BCE", 1856 → "1856 CE". */
export function formatYear(year: number): string {
  return year < 0 ? `${Math.abs(year)} BCE` : `${year} CE`;
}

/** -3500 → "4th millennium BCE"; useful for century rails. */
export function centuryLabel(year: number): string {
  const abs = Math.abs(year);
  const century = Math.max(1, Math.ceil(abs / 100));
  const suffix = ordinalSuffix(century);
  return `${century}${suffix} century ${year < 0 ? 'BCE' : 'CE'}`;
}

function ordinalSuffix(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return 'th';
  switch (n % 10) {
    case 1:
      return 'st';
    case 2:
      return 'nd';
    case 3:
      return 'rd';
    default:
      return 'th';
  }
}

/** Group a year into a coarse bucket used by the timeline filter. */
export function eraBucket(year: number): 'ancient' | 'medieval' | 'modern' {
  if (year < 500) return 'ancient';
  if (year < 1500) return 'medieval';
  return 'modern';
}
