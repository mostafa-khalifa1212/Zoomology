// Hand-drawn microscope "slides" for each zoom level, as SVG strings.
const rng = (seed: number) => () => {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const f1 = (v: number) => v.toFixed(1);
const wrap = (inner: string, bg: string) =>
  `<svg viewBox="0 0 200 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="200" height="200" fill="${bg}"/>${inner}</svg>`;

function tissue() {
  const r = rng(11), F = ['#f59fc0', '#ee88b2', '#f8b9d0', '#f2a6c7'];
  let s = '';
  for (let i = 0; i < 81; i++) {
    const row = (i / 9) | 0, x = (i % 9) * 25 + r() * 12 - 8 + (row % 2) * 12, y = row * 25 + r() * 10 - 6;
    const rx = 12 + r() * 5, ry = 10 + r() * 4, a = r() * 180;
    s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}" transform="rotate(${a | 0} ${f1(x)} ${f1(y)})" fill="${F[i % 4]}" stroke="#c9548a" stroke-width="1.4"/><circle cx="${f1(x + r() * 4 - 2)}" cy="${f1(y + r() * 4 - 2)}" r="${f1(3.4 + r() * 2.6)}" fill="#4b2a92"/>`;
  }
  s += `<path d="M-10 150C40 118 100 176 210 126" stroke="#fbe1ea" stroke-width="26" fill="none"/>`;
  for (let k = 0; k < 9; k++) {
    const t = k / 8, x = -5 + t * 210, y = 150 - 32 * t + Math.sin(t * 6) * 12;
    s += `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="7" ry="5" fill="#e33c5c" stroke="#a81f3d" stroke-width="1.2"/>`;
  }
  return wrap(s, '#fbd3e1');
}
function cell() {
  let s = `<ellipse cx="100" cy="100" rx="94" ry="82" fill="#f8c4d7" stroke="#b8407a" stroke-width="4"/>`;
  for (let k = 0; k < 3; k++) s += `<circle cx="96" cy="98" r="${42 + k * 8}" fill="none" stroke="#c35d9d" stroke-width="3" stroke-dasharray="20 9" opacity=".65"/>`;
  s += `<circle cx="96" cy="98" r="32" fill="#6c47c9" stroke="#3b1f8f" stroke-width="4"/><circle cx="104" cy="91" r="10" fill="#2c1470"/>`;
  for (const [x, y, a] of [[152, 62, 20], [42, 138, -30], [150, 146, 60], [56, 52, -55]])
    s += `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="18" ry="9.5" fill="#ff8b5e" stroke="#c4502a" stroke-width="2.5"/><path d="M-11 0l3-6 3 12 3-12 3 12 3-12 3 6" fill="none" stroke="#c4502a" stroke-width="1.8"/></g>`;
  for (const [x, y, r] of [[128, 36, 5], [30, 96, 4], [118, 168, 6], [172, 102, 4], [78, 168, 4.5], [160, 124, 3.5]])
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff3a6" stroke="#b8407a" stroke-width="1.5"/>`;
  return wrap(s, '#ffe6ef');
}
function nucleus() {
  const r = rng(5);
  let s = `<circle cx="100" cy="100" r="88" fill="#8a66db" stroke="#3b1f8f" stroke-width="5"/><circle cx="100" cy="100" r="80" fill="none" stroke="#3b1f8f" stroke-width="2.5"/>`;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    s += `<circle cx="${f1(100 + 84 * Math.cos(a))}" cy="${f1(100 + 84 * Math.sin(a))}" r="4.2" fill="#ffd6e5"/>`;
  }
  for (let i = 0; i < 46; i++) {
    const a = r() * 6.283, d = Math.sqrt(r()) * 68;
    s += `<circle cx="${f1(100 + d * Math.cos(a))}" cy="${f1(100 + d * Math.sin(a))}" r="${f1(2 + r() * 6)}" fill="#3f2186" opacity="${(0.45 + r() * 0.5).toFixed(2)}"/>`;
  }
  return wrap(s + `<circle cx="114" cy="86" r="21" fill="#25105f"/>`, '#f4b3cc');
}
function chromosome() {
  const arm = (a: number) =>
    `<g transform="rotate(${a} 100 100)"><rect x="85" y="12" width="30" height="176" rx="15" fill="#4b2a92"/>${[34, 50, 64, 82, 116, 134, 150, 166]
      .map((y, i) => `<rect x="85" y="${y}" width="30" height="${i % 2 ? 5 : 8}" fill="#a184f2"/>`)
      .join('')}</g>`;
  return wrap(arm(-24) + arm(24) + `<ellipse cx="100" cy="100" rx="14" ry="9" fill="#25105f"/>`, '#fde3ec');
}
function helix() {
  const P = [['#ff4f8b', '#f2e600'], ['#2fa8ff', '#a98bff']];
  let a = '', b = '', g = '';
  for (let x = -10; x <= 210; x += 4) {
    a += (x < -9 ? 'M' : 'L') + x + ' ' + f1(100 + 46 * Math.sin(x / 22));
    b += (x < -9 ? 'M' : 'L') + x + ' ' + f1(100 - 46 * Math.sin(x / 22));
  }
  let i = 0;
  for (let x = 2; x <= 200; x += 11) {
    const y1 = 100 + 46 * Math.sin(x / 22), y2 = 100 - 46 * Math.sin(x / 22), c = P[i++ % 2], f = i % 3 ? c : [c[1], c[0]];
    g += `<line x1="${x}" y1="${f1(y1)}" x2="${x}" y2="100" stroke="${f[0]}" stroke-width="5"/><line x1="${x}" y1="100" x2="${x}" y2="${f1(y2)}" stroke="${f[1]}" stroke-width="5"/>`;
  }
  return wrap(g + `<path d="${a}" fill="none" stroke="#ff9fc0" stroke-width="9" stroke-linecap="round"/><path d="${b}" fill="none" stroke="#c9b8ff" stroke-width="9" stroke-linecap="round"/>`, '#1c0d38');
}
function bases() {
  const P = [['A', 'T'], ['G', 'C'], ['T', 'A'], ['C', 'G'], ['A', 'T'], ['G', 'C']];
  const C: Record<string, string> = { A: '#ff4f8b', T: '#f2e600', G: '#2fa8ff', C: '#a98bff' };
  let s = `<rect x="32" y="-5" width="16" height="210" rx="8" fill="#3b1f8f"/><rect x="152" y="-5" width="16" height="210" rx="8" fill="#3b1f8f"/>`;
  P.forEach(([l, r], i) => {
    const y = 12 + i * 31;
    s += `<rect x="48" y="${y}" width="49" height="22" rx="6" fill="${C[l]}"/><rect x="103" y="${y}" width="49" height="22" rx="6" fill="${C[r]}"/><path d="M97 ${y + 7}h6M97 ${y + 15}h6" stroke="#1c1b18" stroke-width="2" stroke-dasharray="2 1"/><text x="72" y="${y + 16}" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="14" fill="#1c1b18">${l}</text><text x="128" y="${y + 16}" text-anchor="middle" font-family="Georgia,serif" font-weight="800" font-size="14" fill="#1c1b18">${r}</text>`;
  });
  return wrap(s, '#fff0f6');
}
function atoms() {
  const H: number[][] = [];
  for (let k = 0; k < 6; k++) {
    const a = ((30 + 60 * k) * Math.PI) / 180;
    H.push([80 + 34 * Math.cos(a), 108 + 34 * Math.sin(a)]);
  }
  const A = H[5], B = H[0];
  const pts = [...H, [A[0] + 32.3, A[1] - 10.5], [A[0] + 52.3, B[1] - 17], [B[0] + 32.3, B[1] + 10.5], [H[4][0], H[4][1] - 30], [H[4][0] - 16, H[4][1] - 46], [H[4][0] + 16, H[4][1] - 46]];
  const bonds = [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 0], [5, 6], [6, 7], [7, 8], [8, 0], [4, 9], [9, 10], [9, 11]];
  const col = ['#3d3550', '#2f6bff', '#3d3550', '#2f6bff', '#3d3550', '#3d3550', '#2f6bff', '#3d3550', '#2f6bff', '#2f6bff', '#f2f0f7', '#f2f0f7'];
  let s = bonds.map(([i, j]) => `<line x1="${f1(pts[i][0])}" y1="${f1(pts[i][1])}" x2="${f1(pts[j][0])}" y2="${f1(pts[j][1])}" stroke="#d9cdf5" stroke-width="5" stroke-linecap="round"/>`).join('');
  s += pts
    .map((p, i) => {
      const r = i > 9 ? 7 : 11;
      return `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${r}" fill="${col[i]}" stroke="#0e0620" stroke-width="2"/><circle cx="${f1(p[0] - r * 0.35)}" cy="${f1(p[1] - r * 0.35)}" r="${f1(r * 0.3)}" fill="#fff" opacity=".55"/>`;
    })
    .join('');
  return wrap(s, '#160a29');
}

const DEFS: [string, string, () => string][] = [
  ['Tissue', '×10', tissue], ['Cell', '×100', cell], ['Nucleus', '×1,000', nucleus], ['Chromosome', '×10,000', chromosome],
  ['DNA helix', '×100,000', helix], ['Base pairs', '×1 million', bases], ['Atoms', '×10 million', atoms],
];
const cache: string[] = [];
export const LEVELS = DEFS.map(([n, m]) => ({ n, m }));
export const levelSvg = (i: number) => cache[i] || (cache[i] = DEFS[i][2]());

/** The objective lenses on the turret, with colour bands like the ones on real objectives. */
export const LENS = [
  { s: '×10', c: '#d9412f' }, { s: '×100', c: '#eebd2b' }, { s: '×1k', c: '#2f9e5b' }, { s: '×10k', c: '#5bb3e6' },
  { s: '×100k', c: '#2b4fd6' }, { s: '×1M', c: '#ffffff' }, { s: '×10M', c: '#ff5a0a' },
];
/** Points needed to reach each lens. */
export const LENS_MIN = [0, 20, 35, 50, 62, 75, 95];
export const reachOf = (points: number) => LENS_MIN.reduce((r, m, i) => (points >= m ? i : r), 0);
/** Under 20 points the slide never comes into focus. */
export const focusOf = (points: number) => (points >= 20 ? 0 : 6);
