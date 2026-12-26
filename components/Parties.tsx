'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { rpc } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { tierOf, nice } from '@/lib/num';
import { Modal } from './Chrome';
import { Words } from './Motion';

export type Member = { mid: string; name: string; me: boolean; total: number | null; max: number | null; squares: number[] | null; qotd: boolean | null; streak: number; week: number };
export type Board = { id: string; code: string; name: string; d: string; today: string; is_owner: boolean; members: Member[] };

export const partyUrl = (code: string) => (typeof window !== 'undefined' ? window.location.origin : '') + '/p/' + code;

export function ShareButton({ code, name }: { code: string; name: string }) {
  const [msg, setMsg] = useState('');
  async function share() {
    const url = partyUrl(code);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: `Join ${name} on Zoomology`, url }); return; }
      await navigator.clipboard.writeText(url);
      setMsg('Link copied!');
    } catch { setMsg(url); }
    setTimeout(() => setMsg(''), 4000);
  }
  return (
    <>
      <button className="mini" onClick={share}>Share invite link</button>
      {msg && <span className="small okmsg" style={{ overflowWrap: 'anywhere' }}>{msg}</span>}
    </>
  );
}

export function BoardRows({ b, mode = 'day', onKick }: { b: Board; mode?: 'day' | 'week'; onKick?: (m: Member) => void }) {
  const rows = mode === 'week' ? [...b.members].sort((x, y) => y.week - x.week) : b.members;
  return (
    <div className="lb">
      {rows.map((m, i) => (
        <div key={m.mid} className={`lr${m.me ? ' me' : ''}`}>
          <span className="rk">{mode === 'week' || m.total != null ? i + 1 : '·'}</span>
          <span className="nm">
            {m.name}{m.me ? ' (you)' : ''}
            {m.streak > 1 && <small> · {m.streak}-day streak</small>}
            {m.qotd != null && <> <span className={`chip ${m.qotd ? 'ok' : 'bad'}`} title="Question of the day">QOTD {m.qotd ? '✓' : '✗'}</span></>}
          </span>
          {mode === 'day' && m.squares ? <span className="sq">{m.squares.map((p, j) => <i key={j} style={{ background: tierOf(p).c }} />)}</span> : <span className="sq" />}
          <span className={`v${mode === 'day' && m.total == null ? ' wait' : ''}`}>
            {mode === 'week' ? m.week : m.total == null ? 'not yet' : `${m.total}`}
            {onKick && !m.me && <> <button className="mini warn" style={{ minHeight: 30, padding: '0 8px', fontSize: 12 }} onClick={() => onKick(m)}>Remove</button></>}
          </span>
        </div>
      ))}
    </div>
  );
}

export function CreatePartyModal({ onClose }: { onClose: () => void }) {
  const { stats } = useAuth();
  const router = useRouter();
  const [name, setName] = useState('');
  const [me, setMe] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { setMe(stats?.name || localStorage.getItem('zoomology-name') || ''); }, [stats]);
  async function create(e: React.FormEvent) {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      const p = await rpc<{ code: string }>('create_party', { p_name: name, p_display: me });
      localStorage.setItem('zoomology-name', me.trim());
      rpc('set_my_name', { p_name: me }).catch(() => {});
      router.push('/p/' + p.code + '?new=1');
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }
  return (
    <Modal title="Start a party" onClose={onClose}>
      <form onSubmit={create}>
        <p className="muted" style={{ marginTop: 0 }}>Give it a name, then share the link. Friends just type a name to join, no account needed. Everyone’s daily scores show up on each other’s home screens.</p>
        <label className="lbl" htmlFor="pn">Party name</label>
        <input id="pn" className="field" maxLength={40} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Year 13 Bio squad" />
        <label className="lbl" htmlFor="me">Your name in the party</label>
        <input id="me" className="field" maxLength={24} required value={me} onChange={(e) => setMe(e.target.value)} placeholder="e.g. Sara K" />
        {err && <p className="err">{err}</p>}
        <div className="ctas" style={{ marginTop: 20 }}><button className="big" disabled={busy}>{busy ? 'Creating…' : 'Create party'}</button></div>
      </form>
    </Modal>
  );
}

/** Home-screen section: every party you're in, with today's results. */
export function MyParties() {
  const { ready, user, version } = useAuth();
  const [boards, setBoards] = useState<Board[] | null>(null);
  const [creating, setCreating] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(() => { rpc<Board[]>('my_parties_today').then(setBoards, (e) => setErr(e.message)); }, []);
  useEffect(() => {
    if (!ready || !user) return;
    load();
    const t = setInterval(() => document.visibilityState === 'visible' && load(), 30000);
    const f = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [ready, user, version, load]);
  return (
    <section>
      <div className="sec-h">
        <Words>Your parties</Words>
        <button className="pill" onClick={() => setCreating(true)}>+ Start a party</button>
      </div>
      {err && <p className="err">{err}</p>}
      {boards === null ? <p className="muted">Loading…</p> : boards.length === 0 ? (
        <div className="empty">
          <p style={{ margin: '0 auto 18px', maxWidth: '46ch' }}>A party is a private scoreboard for you and your friends. Start one, share the link, and everyone’s daily scores show up here.</p>
          <button className="big" onClick={() => setCreating(true)}>Start a party</button>
        </div>
      ) : boards.map((b) => (
        <div key={b.id} className="party card paper">
          <div className="party-h">
            <h3><Link href={'/p/' + b.code}>{b.name}</Link></h3>
            <span className="small muted">{b.members.filter((m) => m.total != null).length}/{b.members.length} played · {nice(b.d)}</span>
            <ShareButton code={b.code} name={b.name} />
          </div>
          <BoardRows b={b} />
        </div>
      ))}
      {creating && <CreatePartyModal onClose={() => setCreating(false)} />}
    </section>
  );
}
