'use client';
import { memo, useId, useMemo, type CSSProperties } from 'react';
import { brush, curve, ring, spin, type P } from '@/lib/ink';

type S = { p: P[]; w?: number; loop?: boolean; hot?: boolean };
type D = { w: number; h: number; wash?: P[][]; s: S[] };
const L = (...p: P[]): S => ({ p });
const thin = (...p: P[]): S => ({ p, w: 1.5 });
const O = (p: P[], hot?: boolean): S => ({ p, loop: true, hot });
/** a run of short shading strokes between two edges */
const shade = (a: P, b: P, len: P, n: number): S[] => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, k = 1 - 0.45 * t * (i % 2 ? 1 : 0.7); return thin([x, y], [x + len[0] * k, y + len[1] * k]); });
const helixS = (s: 1 | -1): P[] => Array.from({ length: 23 }, (_, i) => [50 + s * 25 * Math.sin(i / 3.5), 8 + i * 5.6] as P);

const ART: Record<string, D> = {
  cell: { w: 130, h: 116, wash: [ring(60, 56, 19, 18)], s: [O([[12, 58], [22, 26], [52, 10], [90, 12], [118, 36], [120, 70], [100, 100], [62, 108], [26, 94]]), O(ring(60, 56, 19, 18)), O(ring(65, 51, 5)), O(spin(ring(96, 48, 13, 7), 32, 96, 48)), thin([88, 44], [92, 50], [94, 43], [98, 52], [101, 47], [104, 54]), O(spin(ring(38, 84, 11, 6), -20, 38, 84)), thin([30, 87], [35, 81], [38, 88], [42, 80], [46, 83]), thin([84, 78], [94, 84], [104, 76]), thin([82, 85], [93, 91], [104, 84]), ...shade([46, 62], [70, 70], [-3, -13], 6)] },
  helix: { w: 100, h: 140, s: [L(...helixS(1)), L(...helixS(-1)), ...Array.from({ length: 12 }, (_, i) => { const k = 1.6 + i * 1.75, y = 8 + k * 5.6, d = 25 * Math.sin(k / 3.5); return Math.abs(d) > 7 ? { p: [[50 + d, y], [50 - d, y]] as P[], w: 2, hot: i % 2 === 0 } : null; }).filter(Boolean) as S[]] },
  phage: { w: 110, h: 140, wash: [[[55, 8], [80, 22], [80, 48], [55, 62], [30, 48], [30, 22]]], s: [L([55, 8], [80, 22]), L([80, 22], [80, 48]), L([80, 48], [55, 62]), L([55, 62], [30, 48]), L([30, 48], [30, 22]), L([30, 22], [55, 8]), thin([30, 22], [55, 34]), thin([80, 22], [55, 34]), thin([55, 34], [55, 62]), L([48, 62], [48, 102]), L([62, 62], [62, 102]), ...Array.from({ length: 6 }, (_, i) => thin([48, 68 + i * 6], [62, 66 + i * 6])), L([42, 102], [68, 102]), L([46, 103], [28, 84], [12, 130]), L([64, 103], [82, 84], [98, 130]), L([50, 104], [40, 94], [32, 134]), L([60, 104], [70, 94], [78, 134]), ...shade([34, 44], [52, 56], [0, -14], 5)] },
  flask: { w: 116, h: 130, wash: [[[33, 80], [58, 84], [83, 79], [98, 112], [90, 120], [26, 120], [18, 112]]], s: [L([46, 10], [70, 10]), L([49, 11], [49, 46], [18, 110], [26, 120]), L([67, 11], [67, 46], [98, 110], [90, 120]), L([26, 120], [58, 122], [90, 120]), L([33, 80], [46, 84], [58, 79], [72, 84], [83, 79]), O(ring(50, 100, 4)), O(ring(66, 94, 2.6)), O(ring(60, 64, 3)), O(ring(56, 32, 2.2)), ...shade([70, 116], [90, 110], [-5, -18], 6)] },
  card: { w: 150, h: 130, s: [L([20, 26], [116, 14]), L([116, 14], [128, 98]), L([128, 98], [32, 112]), L([32, 112], [20, 26]), L([58, 46], [62, 34], [76, 32], [82, 42], [74, 54], [71, 64]), O(ring(73, 74, 2.4), true), thin([44, 92], [108, 83]), thin([46, 99], [90, 93]), ...shade([106, 22], [118, 90], [-9, 7], 8), L([126, 22], [138, 24], [144, 104], [60, 118], [48, 114])] },
  pencil: { w: 150, h: 130, wash: [[[52, 74], [102, 18], [122, 36], [72, 92]]], s: [L([52, 74], [102, 18]), L([72, 92], [122, 36]), thin([62, 83], [112, 27]), L([102, 18], [112, 12], [124, 22], [122, 36]), thin([98, 23], [118, 41]), L([52, 74], [38, 106], [72, 92]), L([44, 92], [52, 100]), L([38, 106], [47, 102]), L([52, 74], [58, 80], [64, 82], [70, 86], [72, 92]), L([16, 116], [24, 108], [28, 118], [36, 110], [44, 118], [58, 114], [96, 116]), ...shade([76, 84], [114, 42], [-6, -7], 9)] },
  scope: { w: 150, h: 160, wash: [spin([[54, 40], [82, 40], [82, 92], [54, 92]], 24, 68, 66)], s: [
    ...([[[58, 12], [78, 12]], [[78, 12], [78, 38]], [[58, 38], [58, 12]], [[52, 39], [84, 39]], [[84, 39], [83, 93]], [[83, 93], [53, 93]], [[53, 93], [52, 39]], [[60, 94], [62, 108]], [[62, 108], [74, 108]], [[74, 108], [76, 94]], [[58, 20], [78, 20]]] as P[][]).map((q) => L(...spin(q, 24, 68, 66))),
    L([88, 44], [116, 58], [126, 90], [112, 128]), L([82, 58], [100, 68], [108, 92], [97, 126]), L([22, 118], [84, 116]), L([22, 124], [84, 123]), L([22, 118], [22, 124]), L([14, 148], [132, 147]), L([14, 148], [24, 133], [120, 131], [132, 147]), O(ring(113, 94, 9)), O(ring(113, 94, 3.4), true), ...shade([44, 88], [66, 98], [11, -26], 6)] },
  loopR: { w: 120, h: 76, s: [L([6, 18], [28, 12], [48, 26], [44, 50], [26, 52], [24, 34], [46, 26], [78, 34], [108, 58]), L([90, 60], [109, 59], [106, 41])] },
  loopL: { w: 120, h: 76, s: [L([114, 18], [92, 12], [72, 26], [76, 50], [94, 52], [96, 34], [74, 26], [42, 34], [12, 58]), L([30, 60], [11, 59], [14, 41])] },
  arrow: { w: 90, h: 50, s: [L([6, 14], [34, 10], [62, 20], [82, 38]), L([64, 40], [83, 39], [79, 21])] },
  leaf: { w: 120, h: 110, wash: [[[22, 88], [20, 50], [48, 20], [102, 14], [96, 60], [68, 90], [34, 92]]], s: [L([22, 88], [18, 52], [46, 20], [102, 14]), L([102, 14], [98, 60], [68, 90], [22, 88]), L([10, 102], [40, 72], [102, 14]), ...[[40, 72], [54, 58], [68, 45], [81, 33]].flatMap(([x, y]) => [thin([x, y], [x + 1, y - 22]), thin([x, y], [x + 21, y + 2])]), ...shade([44, 82], [84, 58], [6, -6], 8)] },
  star: { w: 60, h: 60, s: [L([30, 6], [30, 54]), L([8, 20], [52, 42]), L([9, 42], [51, 19])] },
};
export type DoodleName = keyof typeof ART;

/** An ink sketch that draws itself when it scrolls into view, then keeps gently wobbling like hand-drawn animation. */
export default memo(function Doodle({ name, size, className = '', delay = 0, style, weight = 2.6 }: { name: string; size?: number; className?: string; delay?: number; style?: CSSProperties; weight?: number }) {
  const id = 'd' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const a = ART[name];
  const { frames, lines } = useMemo(() => ({
    lines: a.s.map((s) => 'M' + curve(s.p, 6, s.loop).map((q) => q.map((v) => Math.round(v)).join(' ')).join('L')),
    frames: [0, 1, 2].map((f) => a.s.map((s, i) => brush(curve(s.p, s.w ? 5 : Math.min(5, s.loop ? 3 : 5), s.loop), s.w ?? weight, i * 5 + f * 101 + 3, s.w ? 0.5 : 0.85))),
  }), [a, weight]);
  return (
    <svg data-in className={`doodle ${className}`} viewBox={`0 0 ${a.w} ${a.h}`} width={size} height={size && (size * a.h) / a.w} style={{ '--d': `${delay}ms`, ...style } as CSSProperties} aria-hidden="true">
      <defs>
        <mask id={id} maskUnits="userSpaceOnUse" x="-10" y="-10" width={a.w + 20} height={a.h + 20}>
          {lines.map((d, i) => <path key={i} d={d} pathLength={1} className="pen" style={{ '--i': i } as CSSProperties} />)}
        </mask>
      </defs>
      {a.wash?.map((w, i) => <path key={i} className="wash" d={'M' + curve(w, 6, true).map((q) => (q[0] + 3).toFixed(0) + ' ' + (q[1] + 2).toFixed(0)).join('L')} />)}
      <g mask={`url(#${id})`}>
        {frames.map((f, k) => <g key={k} className={`fr f${k}`}>{f.map((d, i) => <path key={i} d={d} className={a.s[i].hot ? 'hotline' : undefined} />)}</g>)}
      </g>
    </svg>
  );
});
