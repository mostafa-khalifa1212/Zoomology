'use client';
import { useEffect, useRef, useState } from 'react';
import { LEVELS, LENS, levelSvg } from '@/lib/levels';
import { sfx } from '@/lib/sfx';

const STEP = 360 / LENS.length;

/** How long each lens change takes: quick flicks at first, slowing right down on the last lens. */
export const climbTimes = (n: number) => Array.from({ length: n }, (_, k) => Math.round(150 + (200 + 140 * n) * ((k + 1) / n) ** 2.2));
export const climbMs = (n: number) => climbTimes(n).reduce((a, b) => a + b, 0);

function Turret() {
  return (
    <>
      {LENS.map((l, i) => (
        <g key={l.s} transform={`rotate(${i * STEP} 200 215)`}>
          <path d="M170 134V84l7-10V60l12-16h22l12 16v14l7 10v50z" fill="#e9e2d6" stroke="#1c1b18" strokeWidth="4" strokeLinejoin="round" />
          <path d="M217 60v14l6 10v48h-13V46z" fill="#1c1b18" opacity=".14" />
          <path d="M172 76h56" stroke="#1c1b18" strokeWidth="3" />
          <rect x="172" y="86" width="56" height="9" fill={l.c} stroke="#1c1b18" strokeWidth="2.5" />
          <text x="200" y="117" textAnchor="middle" fontFamily="var(--tx)" fontWeight="700" fontSize="17" fill="#1c1b18">{l.s}</text>
        </g>
      ))}
      <circle cx="200" cy="215" r="90" fill="#2b2924" stroke="#1c1b18" strokeWidth="4" />
      {Array.from({ length: 42 }, (_, i) => <path key={i} d="M200 129v9" stroke="#6b655b" strokeWidth="3" transform={`rotate(${(i * 360) / 42} 200 215)`} />)}
      <circle cx="200" cy="215" r="70" fill="#3a3731" stroke="#1c1b18" strokeWidth="3" />
    </>
  );
}

/**
 * The microscope: an eyepiece view with a turret of objective lenses under it.
 * Whenever `target` goes up, the turret clicks through every lens on the way, zooming in each time.
 */
export default function Scope({ target, blur = 0, hot, turn = 0, silent, onStep, onDone, className }: {
  target: number; blur?: number; hot?: boolean; turn?: number; silent?: boolean;
  onStep?: (lens: number) => void; onDone?: () => void; className?: string;
}) {
  const view = useRef<HTMLDivElement>(null);
  const shade = useRef<HTMLDivElement>(null);
  const cur = useRef<number | null>(null);
  const run = useRef(0);
  const cb = useRef({ onStep, onDone, silent });
  cb.current = { onStep, onDone, silent };
  const [lens, setLens] = useState(target);
  const [ms, setMs] = useState(0);

  useEffect(() => {
    const el = view.current!, me = ++run.current;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const paint = (i: number, b: number) => {
      el.innerHTML = levelSvg(i);
      const s = el.firstElementChild as SVGElement;
      s.style.filter = `blur(${b}px)`;
      if (i === 0 && turn) s.style.rotate = `${turn * 51}deg`;
      return s;
    };
    const arrive = () => { if (run.current === me) cb.current.onDone?.(); };
    const go = (i: number, d: number, last: boolean, up: boolean) => {
      setMs(d); setLens(i); cb.current.onStep?.(i);
      if (!cb.current.silent) sfx.lens(i, last);
      const old = el.firstElementChild as SVGElement | null;
      old?.animate([{ transform: 'scale(1)' }, { transform: up ? 'scale(2.1)' : 'scale(.6)', filter: 'blur(9px)' }], { duration: d * 0.42, easing: 'ease-in', fill: 'forwards' });
      // the lens barrel sweeps across the light path between objectives
      shade.current?.animate([{ transform: 'translateX(-125%)' }, { transform: 'translateX(0)', offset: 0.42 }, { transform: 'translateX(125%)' }], { duration: d * 0.9, easing: 'ease-in-out' });
      timers.push(setTimeout(() => {
        if (run.current !== me) return;
        cur.current = i;
        const b = last ? blur : 1.5, s = paint(i, b);
        s.animate([{ transform: up ? 'scale(.55)' : 'scale(1.6)', filter: 'blur(12px)' }, { transform: 'scale(1)', filter: `blur(${b}px)` }], { duration: d * (last ? 0.95 : 0.55), easing: 'cubic-bezier(.2,.8,.3,1)' });
      }, d * 0.42));
    };

    if (cur.current === null || reduce) {
      cur.current = target; setMs(0); setLens(target); paint(target, blur); cb.current.onStep?.(target);
      timers.push(setTimeout(arrive, 30));
    } else if (target > cur.current) {
      const from = cur.current, times = climbTimes(target - from);
      let at = 0;
      times.forEach((d, k) => { timers.push(setTimeout(() => go(from + k + 1, d, k === times.length - 1, true), at)); at += d; });
      timers.push(setTimeout(arrive, at + 120));
    } else if (target < cur.current) {
      go(target, 620, true, false);
      timers.push(setTimeout(arrive, 760));
    } else {
      setMs(300); setLens(target); cb.current.onStep?.(target);
      const s = (el.firstElementChild as SVGElement) ?? paint(target, blur);
      const was = s.style.filter; s.style.filter = `blur(${blur}px)`;
      if (blur > 0 && hot) s.animate([{ filter: was }, { filter: `blur(${blur * 0.45}px)` }, { filter: `blur(${blur * 1.3}px)` }, { filter: `blur(${blur}px)` }], { duration: 900, easing: 'ease-in-out' });
      timers.push(setTimeout(arrive, 500));
    }
    return () => { timers.forEach(clearTimeout); };
  }, [target, blur, turn, hot]);

  return (
    <div className={`scope${hot ? ' hot' : ''}${className ? ' ' + className : ''}`}>
      <div className="turret" aria-hidden="true">
        <svg viewBox="0 0 400 172">
          <g style={{ transform: `rotate(${-lens * STEP}deg)`, transformOrigin: '200px 215px', transition: `transform ${Math.round(ms * 0.8)}ms cubic-bezier(.3,1.25,.5,1)` }}><Turret /></g>
        </svg>
      </div>
      <div className="eye">
        <div className="fov">
          <div ref={view} className="view" />
          <div ref={shade} className="shade" />
          <svg className="grat" viewBox="0 0 200 200" aria-hidden="true">
            <path d={'M50 100H150' + Array.from({ length: 21 }, (_, i) => `M${50 + i * 5} 100v${i % 10 === 0 ? -9 : i % 5 === 0 ? -7 : -4}`).join('')} stroke="#120a1c" strokeWidth=".8" fill="none" />
            {[0, 5, 10].map((n) => <text key={n} x={50 + n * 10} y="87" fontSize="6" textAnchor="middle" fill="#120a1c" fontFamily="var(--tx)">{n}</text>)}
          </svg>
        </div>
      </div>
      <div className="mag" role="status"><b key={lens}><i>×</i>{LEVELS[lens].m.slice(1)}</b> {LEVELS[lens].n}</div>
    </div>
  );
}
