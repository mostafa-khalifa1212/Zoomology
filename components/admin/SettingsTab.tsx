'use client';
import { useEffect, useState } from 'react';
import { sb } from '@/lib/supabase';

const ZONES = ['Africa/Cairo', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Karachi', 'Europe/London', 'UTC'];

export default function SettingsTab() {
  const [s, setS] = useState<{ per_day: number; secs: number; tz: string } | null>(null);
  const [msg, setMsg] = useState('');
  useEffect(() => { sb().from('settings').select('per_day,secs,tz').eq('id', 1).single().then(({ data }) => setS(data)); }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!s) return;
    const { error } = await sb().from('settings').update(s).eq('id', 1);
    setMsg(error ? 'Couldn’t save: ' + error.message : 'Saved. Changes apply to days nobody has played yet.');
  }
  if (!s) return <p className="muted">Loading…</p>;
  return (
    <form onSubmit={save} className="card paper" style={{ maxWidth: 640 }}>
      <h2 style={{ fontSize: 26 }}>Settings</h2>
      <div className="grid2">
        <div><label className="lbl" htmlFor="pd">Questions per daily slide</label>
          <select id="pd" className="field" value={s.per_day} onChange={(e) => setS({ ...s, per_day: +e.target.value })}><option value={5}>5</option><option value={7}>7</option></select></div>
        <div><label className="lbl" htmlFor="sc">Seconds per question</label>
          <select id="sc" className="field" value={s.secs} onChange={(e) => setS({ ...s, secs: +e.target.value })}>{[15, 20, 25, 30, 45, 60].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
        <div><label className="lbl" htmlFor="tz">Time zone (when the new day starts)</label>
          <select id="tz" className="field" value={s.tz} onChange={(e) => setS({ ...s, tz: e.target.value })}>{[...new Set([s.tz, ...ZONES])].map((z) => <option key={z}>{z}</option>)}</select></div>
      </div>
      <div className="ctas" style={{ marginTop: 20 }}><button className="big">Save settings</button></div>
      {msg && <p className="okmsg">{msg}</p>}
    </form>
  );
}
