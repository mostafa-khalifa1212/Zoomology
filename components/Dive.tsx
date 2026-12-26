'use client';
import { useEffect, useRef, useState } from 'react';
import { LEVELS, LENS_MIN, levelSvg } from '@/lib/levels';
import { MiniLens } from './Lens';
import { useScroll, Words } from './Motion';

const pts = (i: number) => (i < 6 ? `${LENS_MIN[i]} to ${LENS_MIN[i + 1] - 1}` : '95 to 100');
const SAY = [
  'A wild guess. You can just about make out the tissue.',
  'Right idea. Single cells come into view.',
  'Getting warmer. Now you’re looking at a nucleus.',
  'Good guess. The chromosomes show their bands.',
  'Very close. There’s the double helix.',
  'So close you can read the letters.',
  'Spot on. You can count the atoms.',
];
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Scroll to zoom: the page pins, and scrolling carries you through all seven lenses, from tissue down to atoms. */
export default function Dive() {
  const box = useRef<HTMLElement>(null);
  const eye = useRef<HTMLDivElement>(null);
  const layers = useRef<(HTMLDivElement | null)[]>([]);
  const [on, setOn] = useState(0);
  const [flat, setFlat] = useState(false);
  useEffect(() => { setFlat(matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);
  useEffect(() => { // the drawings are big, so they're only made in the browser, just before they're needed
    const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { layers.current.forEach((l, i) => { if (l) l.innerHTML = levelSvg(i); }); io.disconnect(); } }, { rootMargin: '120% 0px' });
    if (box.current) io.observe(box.current);
    return () => io.disconnect();
  }, [flat]);
  useScroll(box, (r, vh) => {
    if (r.top > vh || r.bottom < 0) return;
    const raw = clamp(-r.top / Math.max(1, r.height - vh)) * 6.7 - 0.35, x = Math.min(6, Math.max(0, raw)), i = Math.floor(x), p = i + ease(clamp((x - i - 0.12) / 0.76));
    layers.current.forEach((l, k) => {
      if (!l) return;
      const t = p - k;
      if (t <= -1 || t >= 1) { l.style.visibility = 'hidden'; return; }
      l.style.visibility = 'visible';
      l.style.zIndex = String(k);
      if (t < 0) { l.style.transform = `scale(${(0.12 + 0.88 * (1 + t) ** 1.7).toFixed(4)}) rotate(${(t * 16).toFixed(2)}deg)`; l.style.opacity = clamp((1 + t) * 2.6 - 0.5).toFixed(3); }
      else { l.style.transform = `scale(${(1 + 4.2 * t ** 1.8).toFixed(4)}) rotate(${(t * 10).toFixed(2)}deg)`; l.style.opacity = clamp(1.9 - 2 * t).toFixed(3); }
    });
    eye.current?.style.setProperty('--p', p.toFixed(3));
    setOn(Math.round(p));
  });
  const l = LEVELS[on];
  if (flat) return (
    <section className="dive flat night" ref={box}><div className="wrap sect">
      <h2>The closer you guess, the deeper you zoom.</h2><p className="sub">Every answer scores 0 to 100. Your score decides how far in you go.</p>
      <div className="path">{LEVELS.map((v, i) => <figure key={v.n}><MiniLens level={i} /><figcaption>{v.n} {v.m}<br /><small>{pts(i)} points</small></figcaption></figure>)}</div>
    </div></section>
  );
  return (
    <section className="dive night" ref={box} aria-label="How scoring works">
      <div className="dive-in">
        <div className="dive-l">
          <Words>The closer you guess, the deeper you zoom.</Words>
          <p className="sub">Every answer scores 0 to 100. Your score decides how far in the microscope takes you. Keep scrolling to try it.</p>
        </div>
        <div className="eye" ref={eye} aria-hidden="true"><div className="fov">{LEVELS.map((v, i) => <div key={v.n} className="layer" ref={(e) => { layers.current[i] = e; }} />)}</div></div>
        <div className="dive-r">
          <div className="dive-mag"><span key={on}><i>×</i>{l.m.slice(1).replace(' million', '')}{l.m.includes('million') && <em> million</em>}<small>{l.n}, {pts(on)} points</small></span></div>
          <p className="dive-line">{SAY[on]}</p>
          <ul className="ladder">{LEVELS.map((v, i) => <li key={v.n} className={i === on ? 'on' : ''}><span>{v.n}</span><span>{pts(i)}</span></li>)}</ul>
          <div className="dive-dots" aria-hidden="true">{LEVELS.map((v, i) => <i key={v.n} className={i === on ? 'on' : ''} />)}</div>
        </div>
      </div>
    </section>
  );
}
