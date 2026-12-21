export type Scale = 'log' | 'rel' | 'abs';

export const TIERS = [
  { m: 95, n: 'Cryo-EM sharp', d: 'Bang on — within a whisker', c: '#ff5a0a', f: '#1c1b18', e: '🟧' },
  { m: 75, n: 'Electron sharp', d: 'Very close', c: '#1f7f76', f: '#ffffff', e: '🟩' },
  { m: 50, n: 'Light microscope', d: 'In the right range', c: '#3f6fbf', f: '#ffffff', e: '🟦' },
  { m: 20, n: 'Hand lens', d: 'Ballpark', c: '#e8b82a', f: '#1c1b18', e: '🟨' },
  { m: 0, n: 'Naked eye', d: 'Way off — read the why', c: '#bdb5a8', f: '#1c1b18', e: '⬜' },
];
export const tierOf = (p: number) => TIERS.find((t) => p >= t.m)!;

const MULT: Record<string, number> = {
  '': 1, k: 1e3, thousand: 1e3, thousands: 1e3, m: 1e6, mn: 1e6, mil: 1e6, million: 1e6, millions: 1e6,
  b: 1e9, bn: 1e9, billion: 1e9, billions: 1e9, t: 1e12, tn: 1e12, trillion: 1e12, trillions: 1e12,
};

export function parseNum(str: unknown): number {
  const s = String(str ?? '').toLowerCase().replace(/[,\s_]/g, '').replace(/×|\*/g, 'x');
  if (!s) return NaN;
  const m = s.match(/^(\d*\.?\d+)(?:e([+-]?\d+))?(?:x10\^?([+-]?\d+))?([a-z]*)$/);
  if (!m || !Object.prototype.hasOwnProperty.call(MULT, m[4])) return NaN;
  return parseFloat(m[1]) * 10 ** +(m[2] || 0) * 10 ** +(m[3] || 0) * MULT[m[4]];
}

export const trim = (v: number) => Number(v.toPrecision(3)).toLocaleString('en-GB', { maximumFractionDigits: 2 });

export function fmt(n: number | null | undefined): string {
  if (n == null || !isFinite(n)) return '—';
  const a = Math.abs(n);
  for (const [v, w] of [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']] as const) if (a >= v) return trim(n / v) + ' ' + w;
  return n.toLocaleString('en-GB', { maximumFractionDigits: a < 1 ? 3 : a < 100 ? 2 : 0 });
}

const SUP: Record<string, string> = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
export const sci = (n: number) => {
  const e = Math.floor(Math.log10(n));
  return trim(n / 10 ** e) + ' × 10' + String(e).split('').map((c) => SUP[c]).join('');
};
export const withU = (n: number | null | undefined, u: string) => fmt(n) + (u ? ' ' + u : '');

/** Same formula as the database's zscore(), used for the teacher's "try a guess" preview. */
export function scoreOf(q: { scale: Scale; tol: number; answer: number }, g: number): number {
  if (g == null || !isFinite(g)) return 0;
  let x: number;
  if (q.scale === 'log') {
    if (g <= 0 || q.answer <= 0) return 0;
    x = Math.abs(Math.log10(g / q.answer)) / Math.log10(Math.max(1.01, q.tol));
  } else if (q.scale === 'abs') x = Math.abs(g - q.answer) / q.tol;
  else x = Math.abs(g - q.answer) / Math.max(Math.abs(q.answer), 1e-12) / q.tol;
  return Math.round(100 * Math.pow(Math.max(0, 1 - x), 1.4));
}

/** Human sentence for how far off the guess was, plus marker position −1…1. */
export function offBy(q: { scale: Scale; tol: number; answer: number; unit: string }, g: number | null): [string, number | null] {
  if (g == null || !isFinite(g)) return ['No answer locked in', null];
  const cl = (v: number) => Math.max(-1, Math.min(1, v));
  if (g === q.answer) return ['Exactly right', 0];
  if (q.scale === 'abs') {
    const d = g - q.answer;
    return [`${fmt(Math.abs(d))}${q.unit ? ' ' + q.unit : ''} too ${d > 0 ? 'high' : 'low'}`, cl(d / q.tol)];
  }
  const r = g / q.answer;
  const pos = q.scale === 'log' && g > 0 ? cl(Math.log10(r) / Math.log10(q.tol)) : cl((g - q.answer) / (q.answer * q.tol));
  if (g > 0 && (r >= 2 || r <= 0.5)) return [r > 1 ? `${trim(r)}× too high` : `${trim(1 / r)}× too low`, pos];
  return [`${Math.round(Math.abs(r - 1) * 100)}% too ${r > 1 ? 'high' : 'low'}`, pos];
}

export const fmtMag = (m: number) => (m < 1e3 ? '×' + Math.round(m) : m < 1e6 ? '×' + trim(m / 1e3) + 'k' : '×' + trim(m / 1e6) + 'M');
export const magOf = (total: number, max: number) => 10 ** ((7 * total) / Math.max(1, max));

export const blurOf = (p: number) => +(((100 - p) / 100) * 13).toFixed(1);

/** Dates are plain YYYY-MM-DD strings from the server (already in the school's time zone). */
export const dparse = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const dstr = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const addDays = (s: string, n: number) => {
  const d = dparse(s);
  d.setDate(d.getDate() + n);
  return dstr(d);
};
export const nice = (s: string, opts: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
  dparse(s).toLocaleDateString('en-GB', opts);

export function shareText(r: { d: string; num?: number; total: number; max: number; squares: number[]; live?: boolean }, origin: string) {
  const sq = r.squares.map((p) => tierOf(p).e).join('');
  return `Zoomology ${r.num ? '#' + r.num : nice(r.d)}${r.live === false ? ' (archive)' : ''} · ${r.total}/${r.max}\n${sq}\nZoomed to ${fmtMag(magOf(r.total, r.max))}\n${origin}`;
}
