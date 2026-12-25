'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/lib/auth';
import { rpc } from '@/lib/supabase';
import { LEVELS, LENS_MIN } from '@/lib/levels';
import { unlockAudio } from '@/lib/sfx';
import { MiniLens } from '@/components/Lens';
import TryIt from '@/components/TryIt';
import Socials from '@/components/Socials';
import QotdCard from '@/components/QotdCard';
import { MyParties } from '@/components/Parties';
import { Header, Footer, SetupNotice, COURSE_URL } from '@/components/Chrome';

type Daily = { d: string; num: number; secs: number; questions: unknown[]; attempts: unknown[]; result: { total: number; max: number } | null };
const ink = (f: string) => ({ '--m': `url('/art/${f}.avif')` }) as React.CSSProperties;

export default function Home() {
  const { ready, user, error, stats, version } = useAuth();
  const [daily, setDaily] = useState<Daily | null>(null);
  const [dErr, setDErr] = useState('');

  useEffect(() => {
    if (!ready || !user) return;
    rpc<Daily>('get_daily').then(setDaily, (e) => setDErr(e.message));
  }, [ready, user, version]);

  if (error === 'setup') return <SetupNotice />;

  const n = daily?.questions.length || 7;
  const done = daily?.attempts.length || 0;
  let cta = 'Play today’s game', status = 'Takes about 3 minutes. No account needed.';
  if (dErr) status = dErr;
  else if (daily?.result) { cta = 'See today’s result'; status = `You scored ${daily.result.total}/${daily.result.max} today. New questions at midnight.`; }
  else if (daily && done) { cta = `Continue: question ${done + 1} of ${n}`; status = 'Your answers so far are saved.'; }
  else if (stats?.streak) status = `You’re on a ${stats.streak}-day streak. Keep it alive!`;

  return (
    <>
      <Header />
      <section className="sheet torn-b">
        <div className="wrap hero">
          <div>
            <p className="kicker">The free daily biology guessing game</p>
            <h1>Guess the number. <span className="circ">Zoom</span> into the cell.</h1>
            <p className="lede">Every day you get {n} biology questions where <b>the answer is always a number</b>. Nobody knows them all, so guess! The closer you are, the deeper the microscope zooms.</p>
            <div className="ctas">
              <Link className="big alt" href="/play" onClick={unlockAudio}>{cta}</Link>
              <Link className="pill" href="/qotd">Question of the day</Link>
            </div>
            <p className="statusline" role="status">{status}</p>
          </div>
          <TryIt />
        </div>
      </section>

      <section className="wrap steps" aria-label="How it works">
        <div className="step paper"><span className="ink" style={ink('chart')} /><h2>1. Read it</h2><p>“How many times does your heart beat in a day?” Seven of those, new every day.</p></div>
        <div className="step paper"><span className="ink" style={ink('pencil')} /><h2>2. Guess it</h2><p>Type any number before the {daily?.secs || 25} seconds run out. A rough guess still scores.</p></div>
        <div className="step paper"><span className="ink" style={ink('rocket')} /><h2>3. Zoom in</h2><p>Closer guesses reach stronger lenses. Then see the real answer and why.</p></div>
      </section>

      <div className="wrap today">
        <section id="qotd">
          <div className="sec-h"><h2 className="scrib">Question of the day</h2><Link className="pill ghost" href="/qotd#past">Past questions</Link></div>
          <QotdCard />
        </section>
        <MyParties />
      </div>

      <section className="band torn-t torn-b">
        <div className="wrap">
          <h2 className="scrib s2">The closer you guess, the deeper you zoom</h2>
          <p className="sub">Every answer scores 0 to 100. Your score decides which lens the microscope climbs to.</p>
          <div className="path">
            {LEVELS.map((l, i) => <figure key={l.n}><MiniLens level={i} /><figcaption>{l.n}<small>{l.m}</small></figcaption><em>{i < 6 ? `${LENS_MIN[i]}–${LENS_MIN[i + 1] - 1}` : '95–100'} pts</em></figure>)}
          </div>
        </div>
      </section>

      <section className="wrap teach">
        <div style={{ position: 'relative' }}>
          <p className="kicker">Made by your teacher</p>
          <h2 className="scrib s3">Mostafa Khalifa</h2>
          <p className="hand">Biology AL is hard yea? Well, not anymore.</p>
          <p>I teach AS and A2 Biology, and I built Zoomology so revising feels less like revising.</p>
          <Socials />
          <div className="ctas" style={{ marginTop: 22 }}><a className="pill hot" href={COURSE_URL} target="_blank" rel="noopener">See my full course</a></div>
        </div>
        <div className="card paper tape">
          <ul className="creds">
            <li><div><b>A* in A Level Biology</b><span>My students and I, November 2024 and June 2025</span></div></li>
            <li><div><b>99% student success rate</b><span>Across my A2 Biology students</span></div></li>
            <li><div><b>Worked as an assistant for Dr Nihal Gabr</b><span><a href="https://www.instagram.com/drnihalgabr.bioteam" target="_blank" rel="noopener">See her bio team on Instagram</a></span></div></li>
            <li><div><b>Long experience teaching biology</b><span>Breaking down complex concepts, and easy to reach on WhatsApp</span></div></li>
          </ul>
        </div>
      </section>
      <Footer />
    </>
  );
}
