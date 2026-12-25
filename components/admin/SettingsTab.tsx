'use client';
import { useCallback, useEffect, useState } from 'react';
import { rpc } from '@/lib/supabase';
import EmailSettings from './EmailSettings';

const ZONES = ['Africa/Cairo', 'Asia/Riyadh', 'Asia/Dubai', 'Asia/Kuwait', 'Asia/Qatar', 'Asia/Karachi', 'Europe/London', 'UTC'];
type S = { per_day: number; secs: number; tz: string };

export default function SettingsTab() {
  const [s, setS] = useState<S | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const load = useCallback(async () => {
    setErr('');
    try {
      const d = await rpc<S>('get_settings');
      if (!d) setErr('No settings found. Run supabase/patch-settings.sql in the Supabase SQL editor.'); else setS(d);
    } catch (e) { setErr((e as Error).message || 'Could not load settings'); }
  }, []);
  useEffect(() => { load(); }, [load]);
  async function save(e: React.FormEvent) {
    e.preventDefault(); if (!s) return;
    try { await rpc('save_settings', { p_per_day: s.per_day, p_secs: s.secs, p_tz: s.tz }); setMsg('Saved. Changes apply to days nobody has played yet.'); }
    catch (er) { setMsg('Couldn’t save: ' + (er as Error).message); }
  }
  if (err) return <div className="card paper" style={{ maxWidth: 640 }}><p className="errmsg">{err}</p><p className="muted">If this says the function doesn’t exist, run <code>supabase/patch-settings.sql</code> in the Supabase SQL editor, then retry.</p><button className="mini" onClick={load}>Retry</button></div>;
  if (!s) return <p className="muted">Loading…</p>;
  return (
    <>
    <form onSubmit={save} className="card paper" style={{ maxWidth: 640 }}>
      <h2 style={{ fontSize: 26 }}>Settings</h2>
      <div className="grid2">
        <div><label className="lbl" htmlFor="pd">Questions per daily game</label>
          <select id="pd" className="field" value={s.per_day} onChange={(e) => setS({ ...s, per_day: +e.target.value })}><option value={5}>5</option><option value={7}>7</option></select></div>
        <div><label className="lbl" htmlFor="sc">Seconds per question</label>
          <select id="sc" className="field" value={s.secs} onChange={(e) => setS({ ...s, secs: +e.target.value })}>{[15, 20, 25, 30, 45, 60].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
        <div><label className="lbl" htmlFor="tz">Time zone (when the new day starts)</label>
          <select id="tz" className="field" value={s.tz} onChange={(e) => setS({ ...s, tz: e.target.value })}>{[...new Set([s.tz, ...ZONES])].map((z) => <option key={z}>{z}</option>)}</select></div>
      </div>
      <div className="ctas" style={{ marginTop: 20 }}><button className="big">Save settings</button></div>
      {msg && <p className="okmsg">{msg}</p>}
    </form>
    <EmailSettings />
    </>
  );
}
