// The sun's weather icon on the sky dome (skydome.js): an SVG string, no three.js, so the tests can load it.

// The sun's icon with the weather (SVG at x, y): the sun's core (a disc of SUN_R px) with eight rays, and a
// cloud of a fixed size (three lobes on a flat base, the panel's colour inside an ink line) slid over it
// from the right, as high as the core is (its outline included), so centred on it, it hides it. It is
// slid as far as makes it cover the share `cover` of the core's area (the rays not counted).
const SUN_R = 7, LINE = 1; // (the core's radius; the cloud's outline outside its fill)
const LOBES = [[0, 0, 6.6], [-8, 2.1, 4.5], [8.5, 2.1, 4.5]], BASE = [-8, 0, 16.5, 6.6]; // (circles x, y, r; the base x, y, w, h: the fill)
// the cloud's left edge (outline included) on the row y from its centre; each row of it is one run
function cloudLeft(y) {
  let L = Infinity;
  for (const [x, cy, r] of LOBES) { const d = (r + LINE) ** 2 - (y - cy) ** 2; if (d > 0) L = Math.min(L, x - Math.sqrt(d)); }
  if (y >= BASE[1] - LINE && y <= BASE[1] + BASE[3] + LINE) L = Math.min(L, BASE[0] - LINE);
  return L;
}
// the share of the core's area the cloud covers, slid dx (>= 0) right of it: row by row, the core's run
// from the cloud's left edge on (the cloud reaches past the core's right on every row)
export function coverAt(dx) {
  let a = 0, all = 0;
  for (let k = 0, n = 40; k < n; k++) {
    const y = -SUN_R + ((k + 0.5) * 2 * SUN_R) / n, w = Math.sqrt(SUN_R * SUN_R - y * y);
    all += 2 * w; a += Math.max(0, Math.min(2 * w, w - (cloudLeft(y) + dx)));
  }
  return a / all;
}
// how far right the cloud sits to cover a share (to the hundredth; coverAt falls as dx grows)
const SHIFT = new Map();
export function cloudShift(cover) {
  const k = Math.round(Math.max(0, Math.min(1, cover)) * 100);
  if (!SHIFT.has(k)) { let lo = 0, hi = 30; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (coverAt(m) > k / 100) lo = m; else hi = m; } SHIFT.set(k, k === 100 ? 0 : (lo + hi) / 2); }
  return SHIFT.get(k);
}
export function weatherIcon(x, y, cover) {
  const rays = Array.from({ length: 8 }, (_, k) => { const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a); return `M${(x + c * 9.5).toFixed(1)},${(y + s * 9.5).toFixed(1)}L${(x + c * 13).toFixed(1)},${(y + s * 13).toFixed(1)}`; }).join('');
  const out = [`<path d="${rays}" stroke="var(--sun)" stroke-width="1.8" stroke-linecap="round"/>`, `<circle cx="${x}" cy="${y}" r="${SUN_R}" fill="var(--sun)" stroke="var(--panel)" stroke-width="1.2"/>`];
  if (cover >= 0.005) {
    // drawn twice: outlined, then filled over without, so only its outer outline shows
    const shapes = (a) => LOBES.map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${a}/>`).join('') + `<rect x="${BASE[0]}" y="${BASE[1]}" width="${BASE[2]}" height="${BASE[3]}" ${a}/>`;
    out.push(`<g transform="translate(${(x + cloudShift(cover)).toFixed(2)},${y})">${shapes(`fill="var(--panel)" stroke="var(--ink2)" stroke-width="${2 * LINE}"`)}${shapes('fill="var(--panel)"')}</g>`);
  }
  return `<g class="wxicon">${out.join('')}</g>`;
}
