'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { rpc } from '@/lib/supabase';
import { LEVELS } from '@/lib/levels';
import { TIERS, nice } from '@/lib/num';
import { unlockAudio } from '@/lib/sfx';
import Lens, { MiniLens } from '@/components/Lens';
import QotdCard from '@/components/QotdCard';
import { MyParties } from '@/components/Parties';
import { Header, Footer, SetupNotice } from '@/components/Chrome';

type Daily = { d: string; num: number; questions: unknown[]; attempts: unknown[]; result: { total: number; max: number } | null };

export default function Home() {
  const { ready, user, error, stats, version } = useAuth();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [dErr, setDErr] = useState('');
  const [lvl, setLvl] = useState(0);

  useEffect(() => {
    if (!ready || !user) return;
    rpc<Daily>('get_daily').then(setDaily, (e) => setDErr(e.message));
  }, [ready, user, version]);

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => !document.hidden && setLvl((l) => (l + 1) % 7), 3200);
    return () => clearInterval(t);
  }, []);

  if (error === 'setup') return <SetupNotice />;

  const n = daily?.questions.length || 7;
  const done = daily?.attempts.length || 0;
  let cta = 'Loading today’s slide…', status = '';
  if (dErr) { cta = 'Start today’s slide'; status = dErr; }
  else if (daily?.result) { cta = 'See today’s result'; status = `You scored ${daily.result.total}/${daily.result.max} today. A new slide drops at midnight.`; }
  else if (daily && done) cta = `Continue — question ${done + 1} of ${n}`;
  else if (daily) { cta = 'Start today’s slide'; status = stats?.streak ? `You’re on a ${stats.streak}-day streak. Keep it alive!` : ''; }

  return (
    <>
      <Header />
      <section className="sheet paper torn-b">
        <div className="wrap hero">
          <div>
            <p className="kicker">Daily slide {daily ? '#' + daily.num : ''} · {daily ? nice(daily.d, { weekday: 'long', day: 'numeric', month: 'long' }) : 'today'}</p>
            <h1>How far can you <span className="circ">zoom<svg viewBox="0 0 120 70" preserveAspectRatio="none" aria-hidden="true"><path d="M70 6C38 2 6 14 5 36s34 30 62 28 50-12 48-32S82 0 46 9" fill="none" stroke="#ff5a0a" strokeWidth="3" strokeLinecap="round" /></svg></span>?</h1>
            <p className="hand">Oh hey!! Today’s slide is ready — how close can you get?</p>
            <p className="lede">Seven biology numbers a day, against the clock. You won’t know most of them exactly — so get as close as you can. The closer you are, the sharper your slide comes into focus.</p>
            <div className="ctas">
              <Link className="big" href="/play" onClick={unlockAudio} aria-disabled={!daily}>{cta}</Link>
              <Link className="pill" href="/archive">Play past days</Link>
            </div>
            <p className="statusline" role="status">{status}</p>
          </div>
          <div className="lensWrap">
            <svg className="doo" style={{ width: 54, left: -10, top: '4%' }} viewBox="0 0 60 60" aria-hidden="true"><path d="M30 30c0-4 6-4 6 0s-8 9-12 1 4-15 13-11 11 18 1 24-26 2-24-12" fill="none" stroke="#ff5a0a" strokeWidth="2.4" strokeLinecap="round" /></svg>
            <svg className="doo" style={{ width: 84, right: -4, bottom: '2%', transform: 'rotate(-8deg)' }} viewBox="0 0 90 30" aria-hidden="true"><path d="M3 22l9-14 8 14 9-14 8 14 9-14 8 14 9-14 8 14 9-14" fill="none" stroke="#ff5a0a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <Lens level={lvl} blur={0} />
            <div className="lensTag">{LEVELS[lvl].m} · {LEVELS[lvl].n}</div>
          </div>
        </div>
      </section>

      <div className="wrap today">
        <section>
          <div className="sec-h"><h2 className="scrib">Question of the day</h2><Link className="pill ghost" href="/archive#qotd">Past questions</Link></div>
          <QotdCard />
        </section>
        <MyParties />
      </div>

      <section className="band torn-t torn-b">
        <div className="wrap">
          <h2 className="scrib">One question, one zoom level</h2>
          <p className="sub">Each answer moves the microscope one step deeper, from tissue down to atoms. A perfect answer is worth ×10 magnification. Seven perfect answers takes you to ×10 million.</p>
          <div className="path">
            {LEVELS.map((l, i) => <figure key={l.n}><MiniLens level={i} blur={0} /><figcaption>{l.n}<small>{l.m}</small></figcaption></figure>)}
          </div>
        </div>
      </section>

      <section className="wrap how">
        <div>
          <h2 className="scrib">Scoring: closer is sharper</h2>
          <div className="tiers">
            {TIERS.map((t, i) => (
              <div key={t.n} className="tierRow"><span className="sw" style={{ background: t.c }} /><div><b>{t.n}</b><span>{t.d}</span></div><em>{t.m}–{i ? TIERS[i - 1].m - 1 : 100}</em></div>
            ))}
          </div>
        </div>
        <div>
          <h2 className="scrib">Quick tips</h2>
          <ul className="tips">
            <li>Huge numbers are fine. <code>37 trillion</code>, <code>3.7e13</code> and <code>3.7 x 10^13</code> all work.</li>
            <li>For numbers that span huge ranges (cells, genes, bacteria), being 2× off still scores well. Getting the <b>order of magnitude</b> right is what matters.</li>
            <li>When the timer runs out, whatever you’ve typed is locked in. Every answer comes with a short explanation.</li>
            <li>Missed a day? Play it from the archive. Archive games don’t count towards your streak.</li>
          </ul>
        </div>
      </section>
      <Footer />
    </>
  );
}
