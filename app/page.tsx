'use client';
import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { useAuth } from '@/lib/auth';
import { unlockAudio } from '@/lib/sfx';
import { rpc } from '@/lib/supabase';
import { Header, Footer, SetupNotice, COURSE_URL } from '@/components/Chrome';
import Dive from '@/components/Dive';
import Doodle from '@/components/Doodle';
import { InkBox, SheetBg, Words } from '@/components/Motion';
import { MyParties } from '@/components/Parties';
import QotdCard from '@/components/QotdCard';
import Socials from '@/components/Socials';
import TryIt from '@/components/TryIt';

const ASK = ['How many times does your heart beat in a day?', 'How long is all the DNA in one cell?', 'How fast does a nerve impulse travel?', 'How many alveoli are in your lungs?', 'How many bones does a newborn have?', 'How many litres does a kidney filter in a day?'];
const STEPS = [
  ['card', 'Read it', 'Seven questions, new every day. The answer to every single one is a number.', -16],
  ['pencil', 'Guess it', 'Type any number before the 25 seconds run out. Nobody knows them all, and a rough guess still scores.', 13],
  ['scope', 'Zoom in', 'The closer you are, the stronger the lens you reach. Then you see the real answer, and why.', -11],
] as const;

type Daily = { d: string; num: number; secs: number; questions: unknown[]; attempts: unknown[]; result: { total: number; max: number } | null };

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
  let cta = 'Play today’s game', status = 'takes 3 minutes, no account needed';
  if (dErr) status = dErr;
  else if (daily?.result) { cta = 'See today’s result'; status = `you scored ${daily.result.total}/${daily.result.max} today. New questions at midnight.`; }
  else if (daily && done) { cta = `Continue: question ${done + 1} of ${n}`; status = 'your answers so far are saved'; }
  else if (stats?.streak) status = `you’re on a ${stats.streak}-day streak. Keep it alive!`;

  return (
    <>
      <Header />
      <main>
        <section className="hero sheet">
          <SheetBg />
          <div className="hero-t">
            <span className="dash" aria-hidden="true" />
            <Doodle name="phage" size={86} className="hd1" delay={500} />
            <Doodle name="helix" size={72} className="hd2" delay={650} />
            <p className="tagbox ibx" data-in><InkBox />the free daily biology guessing game</p>
            <Words as="h1" d={120}>Guess the number. <br /><span className="circ">Zoom</span> into the cell.</Words>
            <p className="lede rise" data-in style={{ '--d': '520ms' } as CSSProperties}>Every day you get {n} biology questions where the answer is always a number. The closer you guess, the deeper the microscope zooms.</p>
            <div className="ctas rise" data-in style={{ '--d': '640ms' } as CSSProperties}>
              <Link className="big" href="/play" onClick={unlockAudio}>{cta}</Link>
              <span className="jump"><a className="linkish" href="#today">question of the day</a><a className="linkish" href="#parties">your parties</a></span>
            </div>
            <p className="statusline" role="status">{status}</p>
          </div>
          <TryIt />
        </section>

        <section className="wrap today" id="today" aria-label="Today">
          <div className="tcard tq">
            <div className="tcard-h"><h2>Question of the day</h2><Link className="linkish" href="/qotd#past">past ones</Link></div>
            <QotdCard />
          </div>
          <MyParties />
        </section>

        <section className="ticker rip" aria-label="The kind of thing we ask">
          <p><Doodle name="arrow" size={54} />things you’ll be asked to guess<Doodle name="arrow" size={54} style={{ scale: '-1 1' }} /></p>
          <div className="tick">{[0, 1].map((k) => <span key={k} aria-hidden={k === 1}>{ASK.map((a) => [<b key={a} style={{ fontWeight: 400 }}>{a}</b>, <i key={a + 'i'} />])}</span>)}</div>
        </section>

        <section className="wrap sect cen" id="how">
          <p className="kicker rise" data-in>how it works</p>
          <Words>Three minutes. Seven guesses.</Words>
          <div className="notes">
            <Doodle name="loopR" size={104} className="n-ar l" delay={300} />
            <Doodle name="arrow" size={92} className="n-ar r" delay={500} style={{ scale: '-1 1' }} />
            {STEPS.map(([art, h, p, from], i) => (
              <article key={h} className="note drop" data-in style={{ textAlign: 'left', '--d': `${i * 130}ms`, '--from': `${from}deg` } as CSSProperties}>
                <span className="tapeb">0{i + 1}</span>
                <Doodle name={art} size={168} delay={250 + i * 160} weight={3} />
                <h3>{h}</h3>
                <p>{p}</p>
              </article>
            ))}
          </div>
        </section>

        <Dive />

        <section className="teach sheet">
          <SheetBg />
          <div className="photo drop" data-in style={{ '--from': '-22deg' } as CSSProperties}><img src="/logo-light.png" alt="" width={300} height={300} loading="lazy" /><p>@mostafakhalifaaa</p></div>
          <div>
            <p className="kicker">made by your teacher</p>
            <Words>Mostafa Khalifa</Words>
            <p className="hand">Biology AL is hard yea? Well, not anymore.</p>
            <p className="sub">I teach AS and A2 Biology. Zoomology is a quick daily warm-up you can play against your friends.</p>
            <Socials />
            <a className="big" href={COURSE_URL} target="_blank" rel="noopener">See my full course</a>
          </div>
        </section>
      </main>
      <Footer bare />
    </>
  );
}
