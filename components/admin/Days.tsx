'use client';
import { useEffect, useState } from 'react';
import { rpc } from '@/lib/supabase';
import { addDays, nice, withU } from '@/lib/num';

type P = { d: string; frozen: boolean; players: number; questions: { id: string; prompt: string; answer: number; unit: string; category: string; pin_date: string | null }[] };

export default function Days({ today }: { today: string }) {
  const [d, setD] = useState(today);
  const [p, setP] = useState<P | null>(null);
  const [msg, setMsg] = useState('');
  const load = (x: string) => { setP(null); rpc<P>('admin_preview', { p_d: x }).then(setP, (e) => setMsg(e.message)); };
  useEffect(() => load(d), [d]);
  async function reset() {
    try { await rpc('admin_reset_day', { p_d: d }); setMsg('Set unlocked — it will be rebuilt from the current bank.'); load(d); }
    catch (e) { setMsg((e as Error).message); }
  }
  return (
    <section>
      <div className="ctas" style={{ marginBottom: 16 }}>
        <button className="mini" onClick={() => setD(addDays(d, -1))}>← Previous</button>
        <input type="date" className="field" style={{ width: 'auto' }} value={d} onChange={(e) => e.target.value && setD(e.target.value)} aria-label="Day" />
        <button className="mini" onClick={() => setD(addDays(d, 1))}>Next →</button>
        <button className="mini" onClick={() => setD(today)}>Today</button>
      </div>
      <h2 style={{ fontSize: 28, marginBottom: 6 }}>{nice(d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</h2>
      {p && <p className="hand" style={{ marginBottom: 14 }}>
        {p.frozen ? `Locked · ${p.players} player${p.players === 1 ? '' : 's'} so far` : 'Preview — this set isn’t locked yet. Editing, pinning or switching questions changes it.'}
        {p.frozen && p.players === 0 && <> <button className="mini" onClick={reset}>Unlock & rebuild</button></>}
      </p>}
      {msg && <p className="okmsg">{msg}</p>}
      {!p ? <p className="muted">Loading…</p> : p.questions.length === 0 ? <p className="empty">No questions are switched on.</p> : p.questions.map((q, i) => (
        <div key={q.id} className="qrow"><div><b>{i + 1}. {q.prompt}</b><small>{withU(q.answer, q.unit)} · {q.category}{q.pin_date ? ' · pinned' : ''}</small></div></div>
      ))}
    </section>
  );
}
