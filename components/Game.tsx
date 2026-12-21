'use client';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import { rpc } from '@/lib/supabase';
import { LEVELS, levelIdx } from '@/lib/levels';
import { blurOf, fmt, fmtMag, magOf, nice, offBy, parseNum, sci, shareText, tierOf, withU, type Scale } from '@/lib/num';
import { sfx, shake, confetti, unlockAudio } from '@/lib/sfx';
import Lens, { MiniLens } from './Lens';
import { SetupNotice } from './Chrome';

type Q = { idx: number; prompt: string; unit: string; scale: Scale; category: string };
type A = { idx: number; guess: number | null; points: number; ms: number; answer: number; explanation: string; tol: number; scale: Scale };
type R = { d: string; total: number; max: number; squares: number[]; live: boolean };
type Daily = { d: string; today: string; num: number; secs: number; questions: Q[]; attempts: A[]; result: R | null };

const RING = 150.8; // 2πr, r = 24

export default function Game() {
  const params = useSearchParams();
  const want = params.get('d');
  const { ready, user, error, refreshStats } = useAuth();
  const [data, setData] = useState<Daily | null>(null);
  const [loadErr, setLoadErr] = useState('');
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<'ask' | 'checking' | 'reveal' | 'done'>('ask');
  const [guess, setGuess] = useState('');
  const [left, setLeft] = useState(1);
  const [secLeft, setSecLeft] = useState(25);
  const [netErr, setNetErr] = useState('');
  const [shown, setShown] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const card = useRef<HTMLElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const pending = useRef<{ g: number | null; ms: number } | null>(null);
  const lastTick = useRef(-1);

  // ---------- load ----------
  useEffect(() => {
    if (!ready || !user) return;
    setData(null); setLoadErr('');
    rpc<Daily>('get_daily', { p_d: want }).then((d) => {
      setData(d);
      const first = d.questions.findIndex((q) => !d.attempts.some((a) => a.idx === q.idx));
      if (d.result || first < 0) { setPhase('done'); setIdx(d.questions.length - 1); }
      else { setIdx(first); setPhase('ask'); }
    }, (e) => setLoadErr(e.message));
  }, [ready, user, want]);

  const q = data?.questions[idx];
  const att = data?.attempts.find((a) => a.idx === idx);
  const n = data?.questions.length || 7;
  const L = levelIdx(idx, n);
  const t0Key = data ? `zoomology-t0:${data.d}:${idx}` : '';

  // ---------- timer ----------
  const lock = useCallback(async (timeout: boolean) => {
    if (!data || !q || phase !== 'ask') return;
    const g = parseNum(guess);
    if (!timeout && !isFinite(g)) { shake(document.getElementById('inrow'), 'soft'); setNetErr('Type a number first'); return; }
    const t0 = Number(localStorage.getItem(t0Key)) || Date.now();
    pending.current = { g: isFinite(g) ? g : null, ms: Date.now() - t0 };
    if (timeout) sfx.timeUp(); else sfx.lock();
    setPhase('checking');
    await submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, q, phase, guess, t0Key]);

  async function submit() {
    if (!data || !pending.current) return;
    setNetErr('');
    try {
      const r = await rpc<A & { result: R | null }>('submit_guess', { p_d: data.d, p_idx: idx, p_guess: pending.current.g, p_ms: pending.current.ms });
      const a: A = { idx, guess: r.guess, points: r.points, ms: r.ms, answer: r.answer, explanation: r.explanation, tol: r.tol, scale: r.scale };
      setData((d) => d && { ...d, attempts: [...d.attempts.filter((x) => x.idx !== idx), a], result: r.result ?? d.result });
      localStorage.removeItem(t0Key);
      setPhase('reveal');
      celebrate(a.points);
    } catch (e) {
      setNetErr((e as Error).message + ' — check your connection and try again.');
    }
  }

  function celebrate(p: number) {
    sfx.result(p);
    const el = card.current;
    if (p >= 95) {
      shake(stage.current, 'hard'); confetti(1.3);
      const f = document.createElement('div'); f.className = 'flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 800);
    } else if (p >= 75) { shake(stage.current, 'soft'); confetti(0.35); }
    if (el && p >= 50) { el.classList.remove('glow'); void el.offsetWidth; el.classList.add('glow'); }
    // count-up
    const start = performance.now();
    const step = (now: number) => { const k = Math.min(1, (now - start) / 700); setShown(Math.round(p * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(step); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setShown(p); else requestAnimationFrame(step);
    setTimeout(() => nextBtn.current?.focus({ preventScroll: true }), 300);
  }

  useEffect(() => {
    if (!data || phase !== 'ask' || !q) return;
    let t0 = Number(localStorage.getItem(t0Key));
    if (!t0) { t0 = Date.now(); localStorage.setItem(t0Key, String(t0)); }
    const T = (data.secs || 25) * 1000;
    lastTick.current = -1;
    const upd = () => {
      const l = Math.max(0, T - (Date.now() - t0));
      const s = Math.ceil(l / 1000);
      setLeft(l / T); setSecLeft(s);
      if (s !== lastTick.current && l > 0) { if (lastTick.current !== -1) sfx.tick(s <= 5); lastTick.current = s; }
      if (l <= 0) { clearInterval(iv); lock(true); }
    };
    upd();
    const iv = setInterval(upd, 100);
    setTimeout(() => input.current?.focus({ preventScroll: true }), 250);
    return () => clearInterval(iv);
  }, [data?.d, idx, phase, lock]); // eslint-disable-line react-hooks/exhaustive-deps

  function next() {
    unlockAudio();
    setGuess(''); setNetErr(''); setShown(0);
    if (!data) return;
    if (idx >= n - 1) {
      setPhase('done');
      const r = data.result;
      if (r) { sfx.finish(r.total / r.max); if (r.total / r.max >= 0.7) confetti(0.9); }
      refreshStats();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setIdx(idx + 1); setPhase('ask');
  }

  const read = useMemo(() => {
    const v = guess.trim(), g = parseNum(v);
    if (!v) return { t: q?.scale === 'log' ? 'Tip: type 40 million, 4e7 or 40,000,000' : '', bad: false };
    if (!isFinite(g)) return { t: 'Hmm — try a number like 2.5, 40 000 or 3 billion', bad: true };
    return { t: '= ' + fmt(g) + (g >= 1e5 ? '  ·  ' + sci(g) : ''), bad: false };
  }, [guess, q]);

  if (error === 'setup') return <SetupNotice />;
  if (loadErr) return <main className="wrap" style={{ padding: '40px 0' }}><div className="card paper"><h2>Hmm.</h2><p className="err">{loadErr}</p><Link className="big" href="/">Back home</Link></div></main>;
  if (!data || !q) return <main className="wrap" style={{ padding: '40px 0' }}><p className="hand">Focusing the microscope…</p></main>;

  const archive = data.d !== data.today;
  if (phase === 'done' && data.result) return <Results data={data} />;

  const showA = phase === 'reveal' && att;
  const [offTxt, pos] = showA ? offBy({ scale: att.scale, tol: att.tol, answer: att.answer, unit: q.unit }, att.guess) : ['', null];
  const t = showA ? tierOf(att.points) : null;

  return (
    <main>
      {archive && <div className="archbar">Archive · slide #{data.num} from {nice(data.d, { weekday: 'long', day: 'numeric', month: 'long' })} · doesn’t count for your streak</div>}
      <div className="wrap stage" ref={stage}>
        <div className="lensCol">
          <Lens level={L} blur={showA ? blurOf(att.points) : 16} />
          <div className="lvl"><b>{LEVELS[L].n}</b><span>{LEVELS[L].m}</span></div>
          <div className="dots" aria-label="Progress">
            {data.questions.map((x) => {
              const a = data.attempts.find((y) => y.idx === x.idx);
              return <i key={x.idx} className={x.idx === idx ? 'now' : ''} style={a ? { background: tierOf(a.points).c } : undefined} title={`Question ${x.idx + 1}`} />;
            })}
          </div>
        </div>
        <section className="card paper tape" ref={card} aria-live="polite">
          <div className="qmeta">
            <span>{idx + 1} of {n}</span><span className="cat">{q.category}</span>
            <div className={`timer${phase === 'ask' && secLeft <= 5 ? ' urgent' : ''}`} aria-label={`${secLeft} seconds left`}>
              <svg viewBox="0 0 56 56"><circle cx="28" cy="28" r="24" fill="none" stroke="var(--line)" strokeWidth="6" /><circle cx="28" cy="28" r="24" fill="none" strokeWidth="6" strokeLinecap="round" strokeDasharray={RING} strokeDashoffset={phase === 'ask' ? RING * (1 - left) : RING} style={{ stroke: left < 0.25 ? '#ff5a0a' : left < 0.5 ? '#e8b82a' : 'var(--ink)', transition: 'stroke-dashoffset .1s linear' }} /></svg>
              <b>{phase === 'ask' ? secLeft : '✓'}</b>
            </div>
          </div>
          <h2 className="qtext">{q.prompt}</h2>

          {!showA ? (
            <form onSubmit={(e) => { e.preventDefault(); unlockAudio(); lock(false); }} autoComplete="off">
              <label htmlFor="guess" className="sr">Your guess</label>
              <div className="inrow" id="inrow">
                <input id="guess" ref={input} inputMode="decimal" placeholder="Your guess" value={guess} disabled={phase !== 'ask'} onChange={(e) => { setGuess(e.target.value); setNetErr(''); }} />
                <span>{q.unit}</span>
              </div>
              {q.scale === 'log' && (
                <div className="chips">
                  {['thousand', 'million', 'billion', 'trillion'].map((w) => (
                    <button key={w} type="button" disabled={phase !== 'ask'} onClick={() => { const v = guess.trim().replace(/\s*[a-z]+$/i, '') || '1'; setGuess(v + ' ' + w); input.current?.focus(); }}>{w}</button>
                  ))}
                </div>
              )}
              <p className={`readout${read.bad || netErr ? ' bad' : ''}`}>{netErr || read.t}</p>
              {phase === 'checking' && netErr ? (
                <button type="button" className="big" onClick={submit}>Try again</button>
              ) : (
                <button className="big" disabled={phase !== 'ask'}>{phase === 'checking' ? 'Checking…' : 'Lock it in'}</button>
              )}
            </form>
          ) : (
            <div>
              <div className="pts"><b className="popin">{shown}</b><small>/ 100 points</small><span className="tier" style={{ background: t!.c, color: t!.f }}>{t!.n}</span></div>
              <div className="track" aria-hidden="true"><i className="zone" /><span className="tgt" />{pos != null && <span className="gu" style={{ left: 50 + pos * 46 + '%' }} />}</div>
              <div className="tlabels" aria-hidden="true"><span>Too low</span><span>Target</span><span>Too high</span></div>
              <p className="off">{offTxt}</p>
              <dl className="cmp">
                <div><dt>Your guess</dt><dd>{att.guess == null ? 'Time ran out' : withU(att.guess, q.unit)}</dd></div>
                <div><dt>Answer</dt><dd>{withU(att.answer, q.unit)}</dd></div>
              </dl>
              {att.explanation && <p className="why"><b>Why?</b>{att.explanation}</p>}
              <button ref={nextBtn} className="big" onClick={next}>{idx === n - 1 ? 'See my slide' : 'Next question'}</button>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}

function Results({ data }: { data: Daily }) {
  const r = data.result!;
  const { guest, signInGoogle } = useAuth();
  const [msg, setMsg] = useState('');
  const mag = magOf(r.total, r.max), lv = Math.floor(Math.log10(mag) + 1e-9) - 1;
  const t = tierOf(Math.round(r.total / data.questions.length));
  async function share() {
    const txt = shareText({ ...r, num: data.num }, window.location.origin);
    try { await navigator.clipboard.writeText(txt); setMsg('Copied! Paste it in your class chat.'); } catch { setMsg(txt); }
  }
  return (
    <main>
      {!r.live && <div className="archbar">Archive slide — doesn’t count for your streak</div>}
      <section className="wrap res">
        <div>
          <p className="kicker">Slide #{data.num} · {nice(data.d, { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <div className="total">{r.total}<small>/{r.max}</small></div>
          <p className="magline">You zoomed to <b>{fmtMag(mag)}</b> {lv >= 0 ? `— the ${LEVELS[Math.min(6, lv)].n} level.` : '— still at naked-eye level.'} <span style={{ color: 'var(--eo)' }}>{t.n} overall.</span></p>
          <div className="ctas">
            <button className="big" onClick={share}>Copy my result</button>
            <Link className="pill" href="/">See your parties</Link>
            <Link className="pill" href="/archive">Play a past day</Link>
          </div>
          <p className="okmsg" role="status" style={{ whiteSpace: 'pre-wrap' }}>{msg}</p>
          {guest && <p className="small muted">Playing as a guest. <button className="mini" onClick={() => signInGoogle()}>Sign in with Google</button> to keep your streak on every device.</p>}
        </div>
        <div className="strip">
          {data.questions.map((q, i) => {
            const a = data.attempts.find((x) => x.idx === q.idx);
            const L = levelIdx(i, data.questions.length);
            return <figure key={q.idx}><MiniLens level={L} blur={blurOf(a?.points ?? 0)} /><figcaption>{a?.points ?? 0}<small>{LEVELS[L].n}</small></figcaption></figure>;
          })}
        </div>
      </section>
      <section className="wrap" style={{ paddingBottom: 56 }}>
        <h2 className="scrib" style={{ display: 'inline-block', marginBottom: 16 }}>Your answers</h2>
        {data.questions.map((q) => {
          const a = data.attempts.find((x) => x.idx === q.idx);
          const tt = tierOf(a?.points ?? 0);
          return (
            <div key={q.idx} className="rc">
              <span className="sw" style={{ background: tt.c, color: tt.f }}>{a?.points ?? 0}</span>
              <div><p>{q.prompt}</p><small>You: {a?.guess == null ? 'no answer' : withU(a.guess, q.unit)} · Answer: {a ? withU(a.answer, q.unit) : '—'}</small>{a?.explanation && <small style={{ marginTop: 4 }}>{a.explanation}</small>}</div>
              <em>{tt.n}</em>
            </div>
          );
        })}
      </section>
    </main>
  );
}
