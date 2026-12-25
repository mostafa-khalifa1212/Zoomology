'use client';
import { useCallback, useEffect, useState } from 'react';
import { rpc, sb } from '@/lib/supabase';

type S = { on: boolean; hour: number; tz: string; site: string; scheduler: boolean; students: number; off: number; sent: number; failed: number; error: string | null; has_qotd: boolean };
const label = (h: number) => `${h % 12 || 12}:00 ${h < 12 ? 'AM' : 'PM'}`;
const authed = async (method: 'GET' | 'POST') => {
  const { data } = await sb().auth.getSession();
  const r = await fetch('/api/qotd-email/test', { method, headers: { authorization: `Bearer ${data.session?.access_token}` } });
  return r.json() as Promise<{ ready?: boolean; to?: string; error?: string }>;
};

export default function EmailSettings() {
  const [s, setS] = useState<S | null>(null);
  const [gmail, setGmail] = useState<boolean | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState<[boolean, string] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(() => {
    rpc<S>('admin_email_status').then(setS, (e) => setErr(e.message));
    authed('GET').then((r) => setGmail(!!r.ready), () => setGmail(false));
  }, []);
  useEffect(load, [load]);

  async function save(on: boolean, hour: number) {
    if (!s) return;
    const was = s; setS({ ...s, on, hour }); setMsg(null);
    try { await rpc('save_email_settings', { p_on: on, p_hour: hour }); setMsg([true, on ? `Saved. Emails go out from ${label(hour)} on days that have a question.` : 'Saved. No emails will be sent.']); }
    catch (e) { setS(was); setMsg([false, 'Couldn’t save: ' + (e as Error).message]); }
  }
  async function test() {
    setBusy(true); setMsg(null);
    try { const r = await authed('POST'); setMsg(r.to ? [true, `Test sent to ${r.to}. Check spam if it isn’t there in a minute.`] : [false, r.error || 'Something went wrong']); }
    catch (e) { setMsg([false, (e as Error).message]); }
    finally { setBusy(false); }
  }
  if (err) return <div className="card paper" style={{ maxWidth: 640, marginTop: 30 }}><h2 style={{ fontSize: 26 }}>Daily emails</h2><p className="muted">To switch this on, run <code>supabase/update-2026-12-26.sql</code> in the Supabase SQL Editor, then reload this page.</p><p className="small errmsg">{err}</p></div>;
  if (!s) return null;
  const ready = gmail && s.scheduler;
  return (
    <section className="card paper" style={{ maxWidth: 640, marginTop: 30 }}>
      <h2 style={{ fontSize: 26 }}>Daily emails</h2>
      <p className="muted" style={{ marginTop: 6 }}>Tells every student who signed in with Google that a new question of the day is up. Skips anyone who already answered it or switched emails off.</p>
      {gmail === false && (
        <div className="verdict" style={{ margin: '0 0 16px' }}><b>Connect your Gmail first</b>
          <ol className="steps-ol">
            <li>Turn on 2-Step Verification for the Gmail you want to send from.</li>
            <li>Create an app password at <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener">myaccount.google.com/apppasswords</a>.</li>
            <li>In Vercel → Settings → Environment Variables add <code>GMAIL_USER</code> (the address) and <code>GMAIL_APP_PASSWORD</code>, then redeploy.</li>
          </ol>
        </div>
      )}
      {!s.scheduler && <p className="errmsg">The timer isn’t running. In Supabase → Database → Extensions switch on pg_cron and pg_net, then run update-2026-12-26.sql again.</p>}
      <label className="sw2" style={{ fontSize: 18 }}><input type="checkbox" checked={s.on} disabled={!ready && !s.on} onChange={(e) => save(e.target.checked, s.hour)} />Email students every day</label>
      <label className="lbl" htmlFor="eh">Send at ({s.tz} time)</label>
      <select id="eh" className="field" style={{ maxWidth: 220 }} value={s.hour} onChange={(e) => save(s.on, +e.target.value)}>{Array.from({ length: 22 }, (_, h) => <option key={h} value={h}>{label(h)}</option>)}</select>
      <p style={{ margin: '16px 0' }}><b>Today:</b> {s.sent} sent{s.failed ? `, ${s.failed} failed` : ''}{s.has_qotd ? '' : ' (no question set for today)'} · {s.students - s.off} of {s.students} signed-in accounts get emails</p>
      {s.failed > 0 && s.error && <p className="small errmsg">Last error: {s.error}</p>}
      <button className="pill" disabled={busy || !gmail} onClick={test}>{busy ? 'Sending…' : 'Send me a test'}</button>
      {msg && <p className={msg[0] ? 'okmsg' : 'errmsg'} role="status">{msg[1]}</p>}
    </section>
  );
}
