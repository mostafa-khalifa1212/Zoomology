'use client';
import { useEffect, useRef, useState } from 'react';
import { rpc } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { nice } from '@/lib/num';
import { BlueDot } from './Chrome';
import { sfx, shake, confetti, unlockAudio } from '@/lib/sfx';

type Reveal = { choice: string; correct: boolean; correct_key: string; explanation: string; whys: Record<string, string>; stats: { n: number; right: number; by: Record<string, number> }; point?: boolean };
type Q = { d: string; stem: string; image_url: string | null; source: string; options: { key: string; text: string }[]; answered: Reveal | null };

export default function QotdCard({ d, onAnswered }: { d?: string; onAnswered?: () => void }) {
  const { ready, user, guest, refreshStats, signInGoogle } = useAuth();
  const [q, setQ] = useState<Q | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [showWhys, setShowWhys] = useState(false);
  const card = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ready || !user) return;
    setQ(undefined);
    rpc<Q | null>('get_qotd', { p_d: d ?? null }).then(setQ, (e) => { setErr(e.message); setQ(null); });
  }, [ready, user, d]);

  async function pick(key: string) {
    if (!q || q.answered || busy) return;
    unlockAudio();
    setBusy(true); setErr('');
    try {
      const r = await rpc<Reveal>('answer_qotd', { p_d: q.d, p_choice: key });
      setQ({ ...q, answered: r });
      if (r.correct) { sfx.right(); confetti(0.5); shake(card.current, 'soft'); }
      else { sfx.wrong(); shake(card.current, 'soft'); setShowWhys(true); }
      refreshStats(); onAnswered?.();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }

  if (q === undefined) return <div className="card paper tape qotd loading"><p className="muted">Loading…</p></div>;
  if (q === null) return (
    <div className="card paper tape qotd">
      <p className="hand" style={{ marginTop: 0 }}>No question set for {d ? nice(d) : 'today'} yet. Check back later!</p>
      {err && <p className="err">{err}</p>}
    </div>
  );
  const a = q.answered;
  const total = a?.stats.n || 0;
  return (
    <div className="card paper tape qotd" ref={card}>
      <p className="kicker">{nice(q.d, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      <h3>{q.stem}</h3>
      {q.image_url && <img src={q.image_url} alt="Diagram for this question" loading="lazy" />}
      <div className="opts" role="group" aria-label="Answer options">
        {q.options.map((o) => {
          const isRight = a && o.key === a.correct_key, isPicked = a && o.key === a.choice;
          const why = a && !isRight && (showWhys || isPicked) ? a.whys[o.key] : '';
          const pct = a && total ? Math.round(((a.stats.by[o.key] || 0) / total) * 100) : 0;
          return (
            <button key={o.key} className={`opt${isRight ? ' right' : ''}${isPicked && !isRight ? ' wrong' : ''}`} disabled={!!a || busy} onClick={() => pick(o.key)} aria-pressed={!!isPicked}>
              <b>{o.key}</b>
              <span>{o.text}</span>
              {why && <span className="owhy">✗ {why}</span>}
              {a && <span className="bar" title={`${pct}% chose ${o.key}`}><i style={{ width: pct + '%' }} /></span>}
            </button>
          );
        })}
      </div>
      {a && (
        <div className="verdict">
          <b>{a.correct ? 'Nailed it!' : `Not quite, it’s ${a.correct_key}`}</b>
          {a.point && <p className="gotpt"><BlueDot />+1 blue point{guest && <button className="linkish" onClick={() => signInGoogle()}>sign in to keep it</button>}</p>}
          {a.explanation}
          <p className="small muted" style={{ margin: '8px 0 0' }}>
            {a.stats.right} of {total} player{total === 1 ? '' : 's'} got this right{total ? ` (${Math.round((a.stats.right / total) * 100)}%)` : ''}.
            {a.correct && !showWhys && <> <button className="mini" style={{ marginLeft: 6 }} onClick={() => setShowWhys(true)}>Why are the others wrong?</button></>}
          </p>
        </div>
      )}
      {q.source && <p className="src">Source: {q.source}</p>}
      {err && <p className="err">{err}</p>}
    </div>
  );
}
