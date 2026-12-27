'use client';
import { useCallback, useEffect, useState } from 'react';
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

function Row({ s }: { s: S }) {
  return (
    <li>
      <span className="who">{s.avatar ? <img src={s.avatar} alt="" referrerPolicy="no-referrer" loading="lazy" /> : <i aria-hidden="true">{s.name[0]?.toUpperCase()}</i>}{s.online && <em aria-hidden="true" />}</span>
      <span className="nm"><b>{s.name}</b>{s.teacher && <span className="chip">teacher</span>}<small>{s.email}</small></span>
      <span className="seen">{s.online ? 'online now' : ago(s.seen)}</span>
      <span className="pts" title="Blue points"><BlueDot />{s.points}</span>
    </li>
  );
}

export default function Students() {
  const [list, setList] = useState<S[] | null>(null);
  const [err, setErr] = useState('');
  const load = useCallback(() => { rpc<S[]>('admin_students').then((l) => { setList(l); setErr(''); }, (e) => setErr(e.message)); }, []);
  useEffect(() => {
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 15000);
    return () => clearInterval(t);
  }, [load]);
  if (err && !list) return <div className="card paper" style={{ maxWidth: 640 }}><h2 style={{ fontSize: 26 }}>Students</h2><p className="muted">To switch this on, run <code>supabase/update-2026-12-27.sql</code> in the Supabase SQL Editor, then reload this page.</p><p className="small errmsg">{err}</p></div>;
  if (!list) return <p className="muted">Loading…</p>;
  const on = list.filter((s) => s.online), off = list.filter((s) => !s.online);
  return (
    <section className="studs">
      <h2><span className="live" aria-hidden="true" />{on.length} online now</h2>
      {on.length ? <ul>{on.map((s) => <Row key={s.email} s={s} />)}</ul> : <p className="muted">Nobody signed in has the site open right now.</p>}
      <p className="small muted">Updates by itself. Google accounts only, guests don’t show. Someone who leaves drops off within 2 minutes.</p>
      {!!off.length && <><h2>Everyone else</h2><ul>{off.map((s) => <Row key={s.email} s={s} />)}</ul></>}
    </section>
  );
}
