'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { rpc } from '@/lib/supabase';
import { SetupNotice, Ico, Logo } from '@/components/Chrome';
import Overview, { type OverviewData } from '@/components/admin/Overview';
import Questions from '@/components/admin/Questions';
import Days from '@/components/admin/Days';
import QotdAdmin from '@/components/admin/QotdAdmin';
import Students from '@/components/admin/Students';
import SettingsTab from '@/components/admin/SettingsTab';

const TABS = [['home', 'Overview'], ['students', 'Students'], ['qotd', 'Question of the day'], ['bank', 'Number questions'], ['days', 'Daily sets'], ['set', 'Settings']] as const;
type Tab = (typeof TABS)[number][0];

export default function Admin() {
  const { ready, guest, email, error, signInGoogle, signOut, user } = useAuth();
  const [ov, setOv] = useState<OverviewData | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('home');

  useEffect(() => {
    if (!ready || !user) return;
    if (guest) { setOv(null); return; }
    rpc<OverviewData | null>('admin_overview').then(setOv, () => setOv(null));
  }, [ready, user, guest]);

  useEffect(() => {
    const h = window.location.hash.slice(1) as Tab;
    if (TABS.some(([k]) => k === h)) setTab(h);
  }, []);
  const go = (t: Tab) => { setTab(t); history.replaceState(null, '', '#' + t); };

  if (error === 'setup') return <SetupNotice />;
  return (
    <>
      <header className="hdr">
        <div className="wrap top">
          <Link className="logo" href="/"><Logo /><b>Zoomology<small>Teacher area</small></b></Link>
          <nav>{!guest && <><span className="small muted">{email}</span><button className="pill" onClick={signOut}>Sign out</button></>}</nav>
        </div>
      </header>
      <main className="wrap admin">
        {!ready || ov === undefined ? <p className="hand">Checking who you are…</p> : guest ? (
          <div className="card paper tape" style={{ maxWidth: 560, margin: '30px auto' }}>
            <h1 style={{ fontSize: 34 }}>Teacher sign in</h1>
            <p className="muted">Sign in with the Google account that’s listed as a teacher.</p>
            <button className="big" onClick={() => signInGoogle('/admin')}>{Ico.g} Sign in with Google</button>
          </div>
        ) : ov === null ? (
          <div className="card paper" style={{ maxWidth: 620, margin: '30px auto' }}>
            <h1 style={{ fontSize: 32 }}>Not a teacher account</h1>
            <p><b>{email}</b> isn’t on the teacher list. Add it in Supabase → SQL Editor:</p>
            <pre style={{ background: 'var(--well)', padding: 12, overflowX: 'auto' }}>insert into public.admins (email) values (&apos;{email}&apos;);</pre>
            <p className="muted">Then reload this page.</p>
            <button className="pill" onClick={signOut}>Use a different account</button>
          </div>
        ) : (
          <>
            <div className="tabs" role="tablist">
              {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => go(k)}>{l}</button>)}
            </div>
            {tab === 'home' && <Overview data={ov} go={go} />}
            {tab === 'students' && <Students />}
            {tab === 'qotd' && <QotdAdmin today={ov.today} />}
            {tab === 'bank' && <Questions />}
            {tab === 'days' && <Days today={ov.today} />}
            {tab === 'set' && <SettingsTab />}
          </>
        )}
      </main>
    </>
  );
}
