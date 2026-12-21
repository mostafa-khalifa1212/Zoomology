'use client';
import { useEffect, useRef } from 'react';

type P = { x: number; y: number; vx: number; vy: number; r: number; vr: number; w: number; h: number; c: string; life: number; round: boolean };
const COLORS = ['#ff5a0a', '#1c1b18', '#fcf9f4', '#1f7f76', '#e8b82a', '#3f6fbf', '#ff8a4c'];

export default function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    let parts: P[] = [], raf = 0;
    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener('resize', resize);
    const loop = () => {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      parts = parts.filter((p) => p.life > 0 && p.y < innerHeight + 40);
      for (const p of parts) {
        p.vy += 0.32; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life -= 1;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
        ctx.fillStyle = p.c; ctx.globalAlpha = Math.min(1, p.life / 30);
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w / 2, 0, 7); ctx.fill(); } else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (p.c === '#fcf9f4') { ctx.strokeStyle = '#1c1b18'; ctx.lineWidth = 1; ctx.strokeRect(-p.w / 2, -p.h / 2, p.w, p.h); }
        ctx.restore();
      }
      raf = parts.length ? requestAnimationFrame(loop) : 0;
    };
    const fire = (e: Event) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const power = Math.max(0.3, Math.min(2, Number((e as CustomEvent).detail) || 1));
      const n = Math.round(150 * power);
      for (const side of [0, 1]) {
        for (let i = 0; i < n / 2; i++) {
          const x = side ? innerWidth + 10 : -10, ang = side ? Math.PI + 0.35 + Math.random() * 0.75 : -0.35 - Math.random() * 0.75;
          const sp = 10 + Math.random() * 13 * power;
          parts.push({ x, y: innerHeight * 0.75, vx: Math.cos(ang) * sp * (side ? 1 : 1), vy: Math.sin(ang) * sp - 6, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3,
            w: 6 + Math.random() * 7, h: 4 + Math.random() * 6, c: COLORS[(Math.random() * COLORS.length) | 0], life: 150 + Math.random() * 60, round: Math.random() < 0.25 });
        }
      }
      if (!raf) raf = requestAnimationFrame(loop);
    };
    addEventListener('zoom:confetti', fire);
    return () => { removeEventListener('zoom:confetti', fire); removeEventListener('resize', resize); cancelAnimationFrame(raf); };
  }, []);
  return <canvas ref={ref} className="confetti" aria-hidden="true" />;
}
