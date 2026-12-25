'use client';
import { useEffect, useRef, useState } from 'react';
import { parseNum, scoreOf } from '@/lib/num';
import { focusOf, reachOf, LEVELS } from '@/lib/levels';
import { sfx, confetti, unlockAudio } from '@/lib/sfx';
import Scope from './Scope';

const Q = { answer: 7, scale: 'abs' as const, tol: 9 };

/** Hero microscope with one free question, so visitors see how the game works before pressing play. */
export default function TryIt() {
  const [idle, setIdle] = useState(0);
  const [pts, setPts] = useState<number | null>(null);
  const [v, setV] = useState('');
  const [msg, setMsg] = useState('');
  const [touched, setTouched] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (touched || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => !document.hidden && setIdle((l) => (l + 1) % 7), 2800);
    return () => clearInterval(t);
  }, [touched]);

  function go(e: React.FormEvent) {
    e.preventDefault(); unlockAudio();
    const g = parseNum(v);
    if (!isFinite(g)) { setMsg('Type a number first, any guess will do.'); return; }
    setMsg(''); setTouched(true); setIdle(0); setPts(null);
    // back to the lowest lens, then climb
    setTimeout(() => { setPts(scoreOf(Q, g)); wrap.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, touched || idle ? 800 : 60);
  }
  function done() {
    if (pts === null) return;
    sfx.result(pts); if (pts >= 95) confetti(0.8);
    const lens = LEVELS[reachOf(pts)];
    setMsg(pts >= 95 ? `Spot on: 7, the same as you! ${pts}/100, all the way to ${lens.m}.`
      : `${pts}/100. ${pts >= 20 ? `You zoomed to ${lens.m}, ${lens.n} level.` : 'Still a blur!'} The answer is 7, the same as you.`);
  }
  return (
    <div className="scopeWrap" ref={wrap}>
      <img className="doo" src="/art/spiral.webp" alt="" style={{ width: 62, left: -6, top: '2%' }} />
      <img className="doo" src="/art/burst.webp" alt="" style={{ width: 66, right: -4, top: '3%', transform: 'rotate(28deg)' }} />
      <Scope target={touched ? (pts === null ? 0 : reachOf(pts)) : idle} blur={touched ? (pts === null ? 5 : focusOf(pts)) : 0} hot={pts !== null} silent={!touched} onDone={done} />
      <div className="tryit paper">
        <span className="tag">Try one!</span>
        <p>How many bones are in a giraffe’s neck?</p>
        <form onSubmit={go} autoComplete="off">
          <label className="sr" htmlFor="try">Your guess</label>
          <input id="try" className="field-in" inputMode="decimal" placeholder="Your guess" value={v} onChange={(e) => setV(e.target.value)} />
          <button className="pill hot">Zoom in</button>
        </form>
        <p className="out" role="status">{msg || 'Watch the microscope: the closer you get, the further it climbs.'}</p>
      </div>
    </div>
  );
}
