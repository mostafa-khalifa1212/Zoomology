'use client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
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
  more: <svg viewBox="0 0 24 24" aria-hidden="true"><path stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" d="M4 7h16M4 12h16M4 17h11" /></svg>,
  moon: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" /></svg>,
  sun: <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1" /></svg>,
  g: <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.5 12.3c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2.1-1.9 3.3-4.7 3.3-8z" /><path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.5-2.7c-1 .7-2.3 1.1-3.8 1.1-2.9 0-5.4-2-6.3-4.6H2.1v2.8A11 11 0 0 0 12 23z" /><path fill="#FBBC05" d="M5.7 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.1a11 11 0 0 0 0 9.8z" /><path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.1-3.1A11 11 0 0 0 2.1 7.1l3.6 2.8C6.6 7.4 9.1 5.4 12 5.4z" /></svg>,
};
export { Ico };
export const BlueDot = () => <svg className="bdot" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#2f74e0" /><path d="M7.2 10.4c.5-2 1.8-3.3 3.8-3.8" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" opacity=".75" /></svg>;

/** A sheet of paper that flops down onto the page, and slides off again when closed. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const cb = useRef(onClose); cb.current = onClose;
  const [out, setOut] = useState(false);
  const close = useCallback(() => {
    setOut(true); sfx.paper(false);
    setTimeout(() => cb.current(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 170);
  }, []);
  useEffect(() => {
    const root = document.documentElement, was = document.activeElement as HTMLElement | null;
    const bar = window.innerWidth - root.clientWidth;
    root.style.overflow = 'hidden'; if (bar) root.style.paddingRight = bar + 'px';
    if (!box.current?.contains(document.activeElement)) box.current?.focus({ preventScroll: true });
    sfx.paper(true);
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { close(); return; }
      if (e.key !== 'Tab' || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>('a[href],button:not(:disabled),input:not(:disabled),select,textarea')];
      if (!f.length) return;
      const edge = e.shiftKey ? f[0] : f[f.length - 1];
      if (document.activeElement === edge || document.activeElement === box.current) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
    };
    addEventListener('keydown', k);
    return () => { removeEventListener('keydown', k); root.style.overflow = ''; root.style.paddingRight = ''; was?.focus?.({ preventScroll: true }); };
  }, [close]);
  return createPortal(
    <div className={`modal-bg${out ? ' out' : ''}`} onClick={(e) => e.target === e.currentTarget && close()}>
      <div ref={box} tabIndex={-1} className="modal paper" role="dialog" aria-modal="true" aria-label={title} style={wide ? { width: 'min(900px,100%)' } : undefined}>
        <div className="modal-h"><h2>{title}</h2><button className="x" onClick={close} aria-label="Close">×</button></div>
        <div className="modal-b">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

/** Logo that follows the theme: pencil on white in light mode, the original in dark mode. */
export const Logo = () => (
  <>
    <img className="lg-l" src="/logo-light.png" alt="" width={42} height={42} />
    <img className="lg-d" src="/logo.png" alt="" width={42} height={42} />
  </>
);

/** A small paper menu that unfolds from its button. Closes on outside click, Escape, or picking something. */
function PopMenu({ button, label, className, children }: { button: ReactNode; label: string; className?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    sfx.paper(true);
    const off = (e: PointerEvent) => !el.current?.contains(e.target as Node) && setOpen(false);
    const k = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', off); addEventListener('keydown', k);
    return () => { document.removeEventListener('pointerdown', off); removeEventListener('keydown', k); };
  }, [open]);
  return (
    <div className={`menu${className ? ' ' + className : ''}`} ref={el}>
      <button className="pill" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label={label}>{button}</button>
      {open && <div className="menu-pop">{children(() => setOpen(false))}</div>}
    </div>
  );
}

/** `focus` is the pared-back header for the question-of-the-day page; `quiet` hides the guest banner during a game. */
export function Header({ focus, quiet }: { focus?: boolean; quiet?: boolean } = {}) {
  const mail = useEmailPref();
  const { stats, points, guest, email, avatar, signInGoogle, signOut, ready, error } = useAuth();
  const [mute, setMute] = useState(false);
  const [badges, setBadges] = useState(false);
  const [dark, setDark] = useState(false);
  useEffect(() => { setMute(isMuted()); setDark(document.documentElement.dataset.theme === 'dark'); }, []);
  const flipTheme = () => {
    const v = !dark; setDark(v);
    document.documentElement.dataset.theme = v ? 'dark' : 'light';
    try { localStorage.setItem('zoomology-theme', v ? 'dark' : 'light'); } catch {}
  };
  const toggle = () => { const v = !mute; setMuted(v); setMute(v); if (!v) { unlockAudio(); sfx.pop(); } };
  const account = <>
    <p>Signed in as {email}</p>
    {mail.available && mail.on !== null && <label className="sw2"><input type="checkbox" checked={mail.on} onChange={(e) => mail.toggle(e.target.checked)} />Daily question emails</label>}
  </>;
  return (
    <>
      <header className={`hdr${quiet ? ' still' : ''}`}>
        <div className="wrap top">
          <Link className="logo" href={focus ? '/qotd' : '/'} aria-label={focus ? 'Question of the day' : 'Zoomology home'}>
            <Logo />
            <b>Zoomology<small>by Mostafa Khalifa</small></b>
          </Link>
          <nav aria-label="Main">
            {!focus && <span className="pill ghost" title="Days in a row you’ve played">{Ico.flame}<span>{stats?.streak ?? 0}</span><span className="lbl">day streak</span></span>}
            {points !== null && <span className="pill ghost" title="Blue points: one for every question of the day you get right on the day"><BlueDot /><span>{points}</span><span className="lbl">point{points === 1 ? '' : 's'}</span></span>}
            {!focus && <Link className="linkish wide" href="/archive">past days</Link>}
            {!focus && <button className="linkish wide" onClick={() => setBadges(true)}>badges</button>}
            <button className="icon wide" onClick={toggle} aria-pressed={!mute} aria-label={mute ? 'Turn sound on' : 'Turn sound off'} title={mute ? 'Sound is off' : 'Sound is on'}>{mute ? Ico.off : Ico.on}</button>
            <button className="icon wide" onClick={flipTheme} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>{dark ? Ico.sun : Ico.moon}</button>
            {ready && !error && (guest ? (
              <button className="pill wide" onClick={() => signInGoogle()}>{Ico.g}Sign in</button>
            ) : (
              <PopMenu className="wide" label="Your account" button={<>{avatar ? <img className="avatar" src={avatar} alt="" referrerPolicy="no-referrer" /> : Ico.g}Account</>}>
                {(close) => <>{account}<button onClick={() => { close(); signOut(); }}>Sign out</button></>}
              </PopMenu>
            ))}
            <PopMenu className="narrow" label="Menu" button={Ico.more}>
              {(close) => <>
                {!focus && <Link href="/archive" onClick={close}>{Ico.cal}Past days</Link>}
                {!focus && <button onClick={() => { close(); setBadges(true); }}>{Ico.star}Badges</button>}
                <button onClick={toggle}>{mute ? Ico.off : Ico.on}{mute ? 'Turn sound on' : 'Turn sound off'}</button>
                <button onClick={flipTheme}>{dark ? Ico.sun : Ico.moon}{dark ? 'Light mode' : 'Dark mode'}</button>
                {ready && !error && <hr />}
                {ready && !error && (guest ? <button onClick={() => { close(); signInGoogle(); }}>{Ico.g}Sign in with Google</button>
                  : <>{account}<button onClick={() => { close(); signOut(); }}>Sign out</button></>)}
              </>}
            </PopMenu>
          </nav>
        </div>
      </header>
      {ready && !error && guest && !focus && !quiet && (
        <div className="banner">
          <div className="wrap">
            <span>Guest mode: your progress stays on this device.</span>
            <button className="linkish" onClick={() => signInGoogle()}>sign in to keep it</button>
          </div>
        </div>
      )}
      {error && error !== 'setup' && <div className="banner"><div className="wrap err">Sign-in problem: {error}</div></div>}
      {badges && (
        <Modal wide title="Badges" onClose={() => setBadges(false)}>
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

/** `bare` leaves the social and course links out, for pages that already show them. */
export function Footer({ bare }: { bare?: boolean } = {}) {
  return (
    <footer className="foot">
      <div className="wrap fin">
        <div><b>Zoomology</b>by Mostafa Khalifa{!bare && <Socials />}</div>
        {!bare && <a className="big" href={COURSE_URL} target="_blank" rel="noopener">Visit the full course</a>}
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
