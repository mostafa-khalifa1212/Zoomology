'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { rpc } from '@/lib/supabase';
import { addDays, nice } from '@/lib/num';
import { sfx, confetti, unlockAudio } from '@/lib/sfx';
import { Header, Footer, SetupNotice, Modal } from '@/components/Chrome';
import { BoardRows, ShareButton, partyUrl, type Board, type Member } from '@/components/Parties';

type Info = { id: string; code: string; name: string; members: number; is_member: boolean; my_name: string | null; is_owner: boolean } | null;

export default function PartyPage() {
  const { code } = useParams<{ code: string }>();
  const [fresh, setFresh] = useState(false);
  const router = useRouter();
  const { ready, user, stats, error } = useAuth();
  const [info, setInfo] = useState<Info | undefined>(undefined);
  const [board, setBoard] = useState<Board | null>(null);
  const [day, setDay] = useState<string | null>(null);
  const [mode, setMode] = useState<'day' | 'week'>('day');
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [settings, setSettings] = useState(false);
  const [kick, setKick] = useState<Member | null>(null);

  const load = useCallback(async () => {
    try {
      const i = await rpc<Info>('party_info', { p_code: code });
      setInfo(i);
      if (i?.is_member) setBoard(await rpc<Board>('party_board', { p_party: i.id, p_d: day }));
    } catch (e) { setErr((e as Error).message); setInfo(null); }
  }, [code, day]);

  useEffect(() => { setFresh(new URLSearchParams(window.location.search).get('new') === '1'); }, []);
  useEffect(() => { if (ready && user) load(); }, [ready, user, load]);
  useEffect(() => { setName((n) => n || stats?.name || localStorage.getItem('zoomology-name') || ''); }, [stats]);

  async function join(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setErr(''); unlockAudio();
    try {
      await rpc('join_party', { p_code: code, p_display: name });
      localStorage.setItem('zoomology-name', name.trim());
      rpc('set_my_name', { p_name: name }).catch(() => {});
      sfx.right(); confetti(0.6);
      await load();
    } catch (e) { setErr((e as Error).message); }
    finally { setBusy(false); }
  }
  async function leave() {
    if (!info) return;
    await rpc('leave_party', { p_party: info.id });
    router.push('/');
  }

  if (error === 'setup') return <SetupNotice />;
  return (
    <>
      <Header />
      <main className="wrap" style={{ paddingBlock: '60px 72px', maxWidth: 900 }}>
        {info === undefined ? <p className="hand">Finding the party…</p> : info === null ? (
          <div className="card paper"><h1 style={{ fontSize: 36 }}>Party not found</h1><p>That invite link doesn’t match any party. Ask for a fresh link.</p><Link className="big" href="/">Go to Zoomology</Link></div>
        ) : !info.is_member ? (
          <div className="card paper tape">
            <p className="kicker">You’re invited</p>
            <h1 style={{ fontSize: 'clamp(44px,6.4vw,80px)' }}>{info.name}</h1>
            <p className="hand">{info.members} player{info.members === 1 ? '' : 's'} already in. Pick a name and you’re in, no account needed.</p>
            <form onSubmit={join} style={{ maxWidth: 420 }}>
              <label className="lbl" htmlFor="nm">Your name</label>
              <input id="nm" className="field" maxLength={24} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Omar A" />
              {err && <p className="err">{err}</p>}
              <div className="ctas" style={{ marginTop: 18 }}><button className="big" disabled={busy}>{busy ? 'Joining…' : 'Join the party'}</button></div>
            </form>
          </div>
        ) : board && (
          <>
            {fresh && (
              <div className="card paper tape" style={{ marginBottom: 28 }}>
                <p className="kicker">Party created</p>
                <p style={{ margin: '0 0 12px' }}>Send this link to your friends. They type a name and they’re in:</p>
                <p style={{ fontWeight: 700, overflowWrap: 'anywhere', margin: '0 0 12px' }}>{partyUrl(board.code)}</p>
                <ShareButton code={board.code} name={board.name} />
              </div>
            )}
            <div className="sec-h">
              <div><p className="kicker" style={{ marginBottom: 6 }}>Party</p><h1 style={{ fontSize: 'clamp(44px,6.4vw,80px)' }}>{board.name}</h1></div>
              <div className="ctas"><ShareButton code={board.code} name={board.name} /><button className="mini" onClick={() => setSettings(true)}>Settings</button></div>
            </div>
            <div className="tabs" role="tablist">
              <button role="tab" aria-selected={mode === 'day'} onClick={() => setMode('day')}>Daily</button>
              <button role="tab" aria-selected={mode === 'week'} onClick={() => setMode('week')}>Last 7 days</button>
            </div>
            {mode === 'day' && (
              <div className="ctas" style={{ marginBottom: 14 }}>
                <button className="mini" onClick={() => setDay(addDays(board.d, -1))}>← Previous day</button>
                <b>{board.d === board.today ? 'Today' : nice(board.d, { weekday: 'long', day: 'numeric', month: 'long' })}</b>
                {board.d !== board.today && <button className="mini" onClick={() => setDay(addDays(board.d, 1) === board.today ? null : addDays(board.d, 1))}>Next day →</button>}
              </div>
            )}
            <div className="card paper"><BoardRows b={board} mode={mode} onKick={board.is_owner ? setKick : undefined} /></div>
            <div className="ctas" style={{ marginTop: 28 }}><Link className="big" href="/play">Play today’s game</Link><Link className="pill" href="/">Home</Link></div>
          </>
        )}
      </main>
      {settings && info && (
        <Modal title="Party settings" onClose={() => setSettings(false)}>
          <form onSubmit={async (e) => { await join(e); setSettings(false); }}>
            <label className="lbl" htmlFor="rn">Your name in this party</label>
            <input id="rn" className="field" maxLength={24} required value={name} onChange={(e) => setName(e.target.value)} />
            <div className="ctas" style={{ marginTop: 16 }}><button className="big">Save name</button></div>
          </form>
          <hr style={{ border: 0, borderTop: '2px dashed var(--line)', margin: '26px 0' }} />
          <button className="mini warn" onClick={leave}>Leave this party</button>
        </Modal>
      )}
      {kick && info && (
        <Modal title="Remove player?" onClose={() => setKick(null)}>
          <p>Remove <b>{kick.name}</b> from {info.name}? They can rejoin with the link.</p>
          <div className="ctas"><button className="big" onClick={async () => { await rpc('kick_member', { p_party: info.id, p_member: kick.mid }); setKick(null); load(); }}>Remove</button><button className="pill" onClick={() => setKick(null)}>Cancel</button></div>
        </Modal>
      )}
      <Footer />
    </>
  );
}
