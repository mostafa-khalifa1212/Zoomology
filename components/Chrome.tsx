'use client';
import Link from 'next/link';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { isMuted, setMuted, unlockAudio, sfx } from '@/lib/sfx';
import { useEmailPref } from '@/lib/emails';
import { BADGES, earned, BadgeCard } from './Badges';
import Socials from './Socials';

export const COURSE_URL = 'https://mostafakhalifabio.vercel.app/';

const Ico = {
  flame: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#ff5a0a" d="M12 2c.6 3.4 4.6 5.6 4.6 10.3A4.6 4.6 0 0 1 12 22a5 5 0 0 1-5-5c0-2.6 1.6-3.7 2.3-6 .9 1 1.3 2.2 1.3 3.4C12.4 11 12.6 6.6 12 2z" /></svg>,
  cal: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="2.2" d="M4 6h16v14H4zM4 10h16M8 3v5M16 3v5" /></svg>,
  star: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2l3 6.5 7 .7-5.3 4.7 1.6 7.1L12 17.4 5.7 21l1.6-7.1L2 9.2l7-.7z" /></svg>,
  on: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z" /><path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11" /></svg>,
  off: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 9h4l5-4v14l-5-4H3z" /><path stroke="currentColor" strokeWidth="2" strokeLinecap="round" d="M16 9l6 6M22 9l-6 6" /></svg>,
  moon: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>,
  sun: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" /></svg>,
  g: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4z" /></svg>,
};
export { Ico };

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal paper" role="dialog" aria-modal="true" aria-label={title} style={wide ? { width: 'min(900px,100%)' } : undefined}>
        <div className="modal-h"><h2>{title}</h2><button className="x" onClick={onClose} aria-label="Close">×</button></div>
        <div className="modal-b">{children}</div>
      </div>
    </div>
  );
}

/** `focus` is the pared-back header for the question-of-the-day page; `quiet` hides the guest banner during a game. */
export function Header({ focus, quiet }: { focus?: boolean; quiet?: boolean } = {}) {
  const mail = useEmailPref();
  const { stats, guest, email, avatar, signInGoogle, signOut, ready, error } = useAuth();
  const [mute, setMute] = useState(false);
  const [menu, setMenu] = useState(false);
  const [badges, setBadges] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => { setMute(isMuted()); setDark(document.documentElement.dataset.theme === 'dark'); }, []);
  const flipTheme = () => {
    const v = !dark; setDark(v);
    document.documentElement.dataset.theme = v ? 'dark' : 'light';
    try { localStorage.setItem('zoomology-theme', v ? 'dark' : 'light'); } catch {}
  };
  const toggle = () => { const v = !mute; setMuted(v); setMute(v); if (!v) { unlockAudio(); sfx.pop(); } };
  return (
    <>
      <header className="hdr torn-b">
        <div className="wrap top">
          <Link className="logo" href={focus ? '/qotd' : '/'} aria-label={focus ? 'Question of the day' : 'Zoomology home'}>
            <img src="/logo.png" alt="" width={42} height={42} style={{ borderRadius: 10 }} />
            <b>Zoomology<small>by Mostafa Khalifa</small></b>
          </Link>
          <nav aria-label="Main">
            {!focus && <>
              <span className="pill ghost" title="Days in a row you’ve played">{Ico.flame}<span>{stats?.streak ?? 0}</span><span className="lbl">day streak</span></span>
              <Link className="pill" href="/archive" title="Past days">{Ico.cal}<span className="lbl">Past days</span></Link>
              <button className="pill" onClick={() => setBadges(true)} title="Badges">{Ico.star}<span className="lbl">Badges</span></button>
            </>}
            <button className="pill" onClick={toggle} aria-pressed={!mute} aria-label={mute ? 'Sound is off' : 'Sound is on'}>{mute ? Ico.off : Ico.on}</button>
            <button className="pill" onClick={flipTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>{dark ? Ico.sun : Ico.moon}</button>
            {ready && !error && (guest ? (
              <button className="pill" onClick={() => signInGoogle()}>{Ico.g}<span className="lbl">Sign in</span></button>
            ) : (
              <div className="menu">
                <button className="pill" onClick={() => setMenu((m) => !m)} aria-expanded={menu}>
                  {avatar ? <img className="avatar" src={avatar} alt="" referrerPolicy="no-referrer" /> : Ico.g}<span className="lbl">Account</span>
                </button>
                {menu && (
                  <div className="menu-pop">
                    <p>Signed in as {email}</p>
                    {mail.available && mail.on !== null && <label className="sw2" style={{ padding: 10 }}><input type="checkbox" checked={mail.on} onChange={(e) => mail.toggle(e.target.checked)} />Daily question emails</label>}
                    <button onClick={() => { setMenu(false); signOut(); }}>Sign out</button>
                  </div>
                )}
              </div>
            ))}
          </nav>
        </div>
      </header>
      {ready && !error && guest && !focus && !quiet && (
        <div className="banner">
          <div className="wrap">
            <span>You’re playing as a guest. Your progress is saved on this device only.</span>
            <button className="mini" onClick={() => signInGoogle()}>Sign in with Google to keep it everywhere</button>
          </div>
        </div>
      )}
      {error && error !== 'setup' && <div className="banner"><div className="wrap err">Sign-in problem: {error}</div></div>}
      {badges && (
        <Modal title="Badges" onClose={() => setBadges(false)}>
          <p className="muted small" style={{ margin: '0 0 14px' }}>
            {BADGES.filter((b) => earned(b.id, stats)).length} of {BADGES.length} unlocked · best streak {stats?.best ?? 0} day{stats?.best === 1 ? '' : 's'}
            {guest ? ' · sign in to keep them on every device' : ''}
          </p>
          <div className="bgrid">{BADGES.map((b) => <BadgeCard key={b.id} b={b} got={earned(b.id, stats)} />)}</div>
        </Modal>
      )}
    </>
  );
}

export function Footer() {
  return (
    <footer className="foot torn-t">
      <div className="wrap fin">
        <div><b>Zoomology</b> by Mostafa Khalifa<Socials /></div>
        <a className="big" href={COURSE_URL} target="_blank" rel="noopener">Visit the full course</a>
      </div>
      <p className="wrap fine">Numbers are typical textbook values. Questions of the day are set by your teacher.</p>
    </footer>
  );
}

export function SetupNotice() {
  return (
    <main className="wrap setup">
      <div className="card paper">
        <h1 style={{ fontSize: 36 }}>Almost there</h1>
        <p>Zoomology can’t reach its database yet. Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code> in Vercel → Project → Settings → Environment Variables, then redeploy. The README has every step.</p>
      </div>
    </main>
  );
}
