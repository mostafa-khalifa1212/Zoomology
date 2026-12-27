'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { rpc } from '@/lib/supabase';
import { BlueDot } from '@/components/Chrome';

type S = { email: string; name: string; avatar: string | null; online: boolean; seen: string | null; points: number; teacher: boolean; emailed: number };

function ago(t: string | null) {
  if (!t) return 'never';
  const m = Math.max(0, Math.round((Date.now() - +new Date(t)) / 60000));
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

type Edit = { email: string; v: string; busy: boolean; err: string };
type RowProps = { s: S; edit: Edit | null; setEdit: (e: Edit | null) => void; save: () => void };

function Row({ s, edit, setEdit, save }: RowProps) {
  const e = edit?.email === s.email ? edit : null;
  return (
    <li>
      <span className="who">{s.avatar ? <img src={s.avatar} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <i aria-hidden="true">{s.name[0]?.toUpperCase()}</i>}{s.online && <em aria-hidden="true" />}</span>
      <span className="nm"><b>{s.name}</b>{s.teacher && <span className="chip">teacher</span>}<small>{s.email}</small></span>
      <span className="seen">{s.online ? 'online now' : ago(s.seen)}</span>
      <span className="pts" title="Blue points"><BlueDot />{s.points}</span>
      {!e ? <button className="linkish" aria-label={`Edit ${s.name}’s points`} onClick={() => setEdit({ email: s.email, v: String(s.points), busy: false, err: '' })}>edit</button> : (
        <form onSubmit={(x) => { x.preventDefault(); save(); }}>
          <label htmlFor="bp">New total</label>
          <input id="bp" className="field" type="number" inputMode="numeric" min={0} max={9999} step={1} required autoFocus value={e.v}
            onFocus={(x) => x.target.select()} onChange={(x) => setEdit({ ...e, v: x.target.value })} onKeyDown={(x) => x.key === 'Escape' && setEdit(null)} />
          <button className="pill hot" disabled={e.busy}>{e.busy ? 'Saving…' : 'Save'}</button>
          <button type="button" className="linkish" onClick={() => setEdit(null)}>cancel</button>
          {e.err && <p className="small errmsg" role="alert">{e.err}</p>}
        </form>
      )}
    </li>
  );
}

export default function Students() {
  const [list, setList] = useState<S[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { rpc<S[]>('admin_students').then((l) => { setList(l); setErr(''); }, (e) => setErr(e.message)); }, []);
  const [edit, setEdit] = useState<Edit | null>(null);
  const editing = useRef(false); editing.current = !!edit;
  async function save() {
    if (!edit || edit.busy) return;
    setEdit({ ...edit, busy: true, err: '' });
    try {
      const points = await rpc<number>('admin_set_points', { p_email: edit.email, p_total: +edit.v });
      setList((l) => l && l.map((s) => (s.email === edit.email ? { ...s, points } : s)));
      setEdit(null);
    } catch (e) { setEdit({ ...edit, busy: false, err: (e as Error).message }); }
  }
  // The list holds still while a total is being typed.
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && !editing.current && load(), 15000);
    return () => clearInterval(t);
  }, [load]);
  if (err && !list) return <div className="card paper" style={{ maxWidth: 640 }}><h2 style={{ fontSize: 26 }}>Students</h2><p className="muted">To switch this on, run <code>supabase/update-2026-12-27.sql</code> in the Supabase SQL Editor, then reload this page.</p><p className="small errmsg">{err}</p></div>;
  if (!list) return <p className="muted">Loading…</p>;
  const on = list.filter((s) => s.online), off = list.filter((s) => !s.online);
  return (
    <section className="studs">
      <h2><span className="live" aria-hidden="true" />{on.length} online now</h2>
      {on.length ? <ul>{on.map((s) => <Row key={s.email} {...{ s, edit, setEdit, save }} />)}</ul> : <p className="muted">Nobody signed in has the site open right now.</p>}
      <p className="small muted">Updates by itself. Google accounts only, guests don’t show. Someone who leaves drops off within 2 minutes.</p>
      <p className="small muted">Press edit to set someone’s total, like points from before the website. That never sends a chocolate email: the next one comes when they reach the next 10 themselves.</p>
      {!!off.length && <><h2>Everyone else</h2><ul>{off.map((s) => <Row key={s.email} {...{ s, edit, setEdit, save }} />)}</ul></>}
    </section>
  );
}
