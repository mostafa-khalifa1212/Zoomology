'use client';
import Link from 'next/link';
import { Suspense, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { useEmailPref } from '@/lib/emails';
import { nice } from '@/lib/num';
import Doodle from '@/components/Doodle';
import QotdCard from '@/components/QotdCard';
import { Header, Footer, SetupNotice, Ico } from '@/components/Chrome';

function Inner() {
  const d = useSearchParams().get('d') || undefined;
  const { stats, guest, ready, error, signInGoogle } = useAuth();
  const mail = useEmailPref();
  const dates = stats?.qotd_dates || [];
  const past = new Map((stats?.qotd_history || []).map((h) => [h.d, h.correct]));
  const old = !!d && d !== stats?.today;
  const loaded = !!stats;
  useEffect(() => { if (loaded && window.location.hash === '#past') document.getElementById('past')?.scrollIntoView(); }, [loaded]);
  if (error === 'setup') return <SetupNotice />;
  return (
    <main className="wrap qpage">
      <h1 className="scrib" data-in>{old ? 'A past question' : 'Question of the day'}</h1>
      <p className="hand">{old ? 'Good shout, going back over the old ones.' : 'One exam-style question. A new one every day.'}</p>
      {old && <p><Link className="pill" href="/qotd">Go to today’s question</Link></p>}
      <QotdCard key={d || 'today'} d={d} />

      {ready && !error && mail.available && (guest ? (
        <div className="nudge"><span>Want an email when the next question is up?</span><button className="pill" onClick={() => signInGoogle('/qotd')}>{Ico.g} Sign in with Google</button></div>
      ) : mail.on !== null && (
        <div className="nudge"><span>{mail.on ? 'We’ll email you when the next question is up.' : 'Daily question emails are off.'}</span><label className="sw2"><input type="checkbox" checked={mail.on} onChange={(e) => mail.toggle(e.target.checked)} />Email me daily</label></div>
      ))}

      {dates.length > 1 && (
        <section id="past" style={{ marginTop: 48, scrollMarginTop: 20 }}>
          <h2 className="scrib s3" data-in style={{ display: 'inline-block', marginBottom: 24, fontSize: 'clamp(34px,4vw,50px)' }}>Past questions</h2>
          <div className="cal">
            {dates.map((x) => {
              const c = past.get(x);
              return <Link key={x} href={x === stats?.today ? '/qotd' : `/qotd?d=${x}`} className="pill" style={{ justifyContent: 'space-between' }} scroll>{x === stats?.today ? 'Today' : nice(x)} <span aria-label={c === undefined ? 'not answered' : c ? 'right' : 'wrong'}>{c === undefined ? '•' : c ? '✓' : '✗'}</span></Link>;
            })}
          </div>
        </section>
      )}

      <div className="card paper promo">
        <Doodle name="cell" size={84} />
        <p><b>Got 3 more minutes?</b><br />Zoomology is a daily game where every biology answer is a number.</p>
        <Link className="pill hot" href="/">Try the game</Link>
      </div>
    </main>
  );
}

export default function QotdPage() {
  return (
    <>
      <Header focus />
      <Suspense fallback={<p className="wrap muted">Loading…</p>}><Inner /></Suspense>
      <Footer />
    </>
  );
}
