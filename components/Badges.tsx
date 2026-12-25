'use client';
type Stats = { bull?: boolean; fast?: boolean; sharp?: boolean; club?: boolean; best?: number; live_days?: number; played?: number; qotd_right?: number } | null;

const IC: Record<string, string> = {
  lens: '<circle cx="11" cy="10" r="6.5" fill="none" stroke="#fff" stroke-width="2.6"/><path d="M15.5 14.5l5 5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
  target: '<circle cx="12" cy="12" r="8.5" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="4.6" fill="none" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="1.6" fill="#fff"/>',
  bolt: '<path d="M13.5 2 5 13.5h6.2L10 22l9-12h-6.3z" fill="#fff"/>',
  eye: '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="12" cy="12" r="3.2" fill="#fff"/>',
  star: '<path d="M12 2.5l2.9 6.2 6.8.7-5.1 4.6 1.5 6.7L12 17.3l-6.1 3.4 1.5-6.7L2.3 9.4l6.8-.7z" fill="#fff"/>',
  flame: '<path d="M12 2c.6 3.4 4.6 5.6 4.6 10.3A4.6 4.6 0 0 1 12 22a5 5 0 0 1-5-5c0-2.6 1.6-3.7 2.3-6 .9 1 1.3 2.2 1.3 3.4C12.4 11 12.6 6.6 12 2z" fill="#fff"/>',
  helix: '<path d="M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10" fill="none" stroke="#fff" stroke-width="2.3"/><path d="M8.5 5h7M8.5 19h7M10 9.3h4M10 14.7h4" stroke="#fff" stroke-width="1.8"/>',
  stack: '<rect x="4" y="4" width="16" height="4" rx="1.5" fill="#fff"/><rect x="4" y="10" width="16" height="4" rx="1.5" fill="#fff"/><rect x="4" y="16" width="16" height="4" rx="1.5" fill="#fff"/>',
  check: '<path d="M4 12.5l5 5L20 6.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
};
export const BADGES = [
  { id: 'first', n: 'First game', d: 'Finish your first daily game.', i: 'lens', c: '#1c1b18' },
  { id: 'bull', n: 'Bullseye', d: 'Score 95+ on a single question.', i: 'target', c: '#ff5a0a' },
  { id: 'fast', n: 'Reflex arc', d: 'Score 80+ in under 5 seconds.', i: 'bolt', c: '#e8b82a' },
  { id: 'sharp', n: 'Pin-sharp', d: 'Score 50+ on every question in one game.', i: 'eye', c: '#1f7f76' },
  { id: 'club', n: 'Cryo-EM club', d: 'Average 86+ across a whole game.', i: 'star', c: '#3f6fbf' },
  { id: 's3', n: 'Three-day culture', d: 'Keep a 3-day streak.', i: 'flame', c: '#ff5a0a' },
  { id: 's7', n: 'Week-long culture', d: 'Keep a 7-day streak.', i: 'flame', c: '#1c1b18' },
  { id: 's30', n: 'Immortal cell line', d: 'Keep a 30-day streak.', i: 'helix', c: '#1f7f76' },
  { id: 'p10', n: 'Lab regular', d: 'Finish 10 daily games on the day.', i: 'stack', c: '#3f6fbf' },
  { id: 'q10', n: 'Paper 1 pro', d: 'Get 10 questions of the day right.', i: 'check', c: '#e8b82a' },
];
export function earned(id: string, s: Stats): boolean {
  if (!s) return false;
  switch (id) {
    case 'first': return (s.played || 0) > 0;
    case 'bull': return !!s.bull;
    case 'fast': return !!s.fast;
    case 'sharp': return !!s.sharp;
    case 'club': return !!s.club;
    case 's3': return (s.best || 0) >= 3;
    case 's7': return (s.best || 0) >= 7;
    case 's30': return (s.best || 0) >= 30;
    case 'p10': return (s.live_days || 0) >= 10;
    case 'q10': return (s.qotd_right || 0) >= 10;
  }
  return false;
}
export function BadgeCard({ b, got }: { b: (typeof BADGES)[number]; got: boolean }) {
  return (
    <div className={`badge${got ? '' : ' lock'}`}>
      <svg viewBox="0 0 64 64" aria-hidden="true" dangerouslySetInnerHTML={{ __html: `<path d="M32 3l25 14.5v29L32 61 7 46.5v-29z" fill="${b.c}" stroke="#1c1b18" stroke-width="3"/><g transform="translate(18 18) scale(1.17)">${IC[b.i]}</g>` }} />
      <b>{b.n}</b>
      <span>{b.d}</span>
    </div>
  );
}
