'use client';
import { useEffect, useRef } from 'react';
import { levelSvg } from '@/lib/levels';

/** A microscope lens showing one zoom level, blurred by `blur` px. Zooms in when the level changes. */
export default function Lens({ level, blur, small, className }: { level: number; blur: number; small?: boolean; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const shown = useRef<number | null>(null);
  useEffect(() => {
    const el = box.current!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const apply = () => {
      const s = el.querySelector('svg') as SVGElement | null;
      if (s) s.style.filter = `blur(${blur}px)`;
    };
    if (shown.current === level) { apply(); return; }
    const first = shown.current === null;
    shown.current = level;
    const old = el.querySelector('svg');
    const swap = () => {
      el.innerHTML = levelSvg(level);
      const s = el.querySelector('svg') as SVGElement;
      s.style.transition = 'none';
      s.style.filter = `blur(${blur}px)`;
      requestAnimationFrame(() => { s.style.transition = ''; });
      if (!reduce && !first) s.animate([{ transform: 'scale(.45)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,1,.3,1)' });
    };
    if (old && !reduce && !first) {
      old.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }], { duration: 420, easing: 'ease-in' }).finished.then(swap, swap);
    } else swap();
  }, [level, blur]);
  return <div className={`lens${small ? ' sm' : ''}${className ? ' ' + className : ''}`}><div ref={box} /></div>;
}

/** Static mini lens (no animation) for strips and lists. */
export function MiniLens({ level, blur }: { level: number; blur: number }) {
  return (
    <div className="lens sm">
      <div dangerouslySetInnerHTML={{ __html: levelSvg(level).replace('<svg ', `<svg style="filter:blur(${blur}px)" `) }} />
    </div>
  );
}
