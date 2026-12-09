// The sign over a person's head: a face for how they feel, in five steps (hottest, hot, comfortable,
// cold, coldest), and beside it a thermometer as tall as the face, filled to their comfort in the
// colour their value has on the legend. The faces are drawn in the tool's own line style (not the
// system's emoji, which differ from one computer to the next): outlined, filled with that colour too,
// so the faces blend from one step to the next along the gradient. No background. Drawn from one set of paths in a
// W x H box: as SVG in the plans, on a canvas (Path2D) for the 3D view's sprites; placed by the
// bottom of the face (ANCHOR), so the face is centred over the head.
//
// The fill: never below the top of the bulb (the bulb is always full), half way up the tube at 0 (the
// comfort temperature, or PMV 0), full at the warmer or colder end of the range, whichever is further
// from 0 (so full is the hottest the range shows).

const INK = '#2B2B2B', WHITE = '#FFFFFF';
export const BOX = [38, 26]; // the box, W x H
export const FACE_H = 23; // the face's height in it (its diameter), which a sign's size gives
// the bottom of the face, as a share of the box from its left and its top
export const ANCHOR = [12 / 38, 24.5 / 26];
export const KINDS = ['coldest', 'cold', 'ok', 'hot', 'hottest'];

// the face: a circle at (12, 13), r 11.5
const FACE = 'M23.5 13 A11.5 11.5 0 1 1 0.5 13 A11.5 11.5 0 1 1 23.5 13 Z';
const dot = (x, y, r) => `M${x + r} ${y} A${r} ${r} 0 1 1 ${x - r} ${y} A${r} ${r} 0 1 1 ${x + r} ${y} Z`;
const EYES = dot(8, 11, 1.4) + dot(16, 11, 1.4);
const drop = (x, y, r) => `M${x} ${y - 2 * r} C${x} ${y - 2 * r} ${x - r} ${y - 0.6 * r} ${x - r} ${y} A${r} ${r} 0 0 0 ${x + r} ${y} C${x + r} ${y - 0.6 * r} ${x} ${y - 2 * r} ${x} ${y - 2 * r} Z`;
// worried brows (their inner ends raised)
const BROWS = 'M5.5 7.8 L9.6 6.4 M18.5 7.8 L14.4 6.4';
// gritted teeth: a white bar, its teeth in lines
const TEETH = [{ d: 'M7.5 15.2 H16.5 A1.6 1.6 0 0 1 16.5 19.6 H7.5 A1.6 1.6 0 0 1 7.5 15.2 Z', fill: WHITE, stroke: INK, w: 1.1 },
  { d: 'M6 17.4 H18 M9.6 15.2 V19.6 M12 15.2 V19.6 M14.4 15.2 V19.6', stroke: INK, w: 0.8 }];
// frost along the top of the face, hanging in icicles
const FROST = 'M2.4 7 Q12 -4 21.6 7 L20.2 8.6 L18.6 7.2 L17 9.2 L15.2 7.4 L13.4 9.6 L11.6 7.4 L9.8 9.4 L8 7.4 L6.2 9 L4.4 7.4 Z';
const FACES = {
  // 🙂 a slight smile
  ok: (hex) => [{ d: FACE, fill: hex, stroke: INK, w: 1.3 }, { d: EYES, fill: INK }, { d: 'M7.2 15.8 Q12 20.6 16.8 15.8', stroke: INK, w: 1.3 }],
  // 😥 worried, a sweat drop at the temple
  hot: (hex) => [{ d: FACE, fill: hex, stroke: INK, w: 1.3 }, { d: EYES, fill: INK }, { d: BROWS, stroke: INK, w: 1.2 },
    { d: 'M8.6 19.2 Q12 16.2 15.4 19.2', stroke: INK, w: 1.3 }, { d: drop(19.6, 8.8, 2.1), fill: WHITE, stroke: INK, w: 1 }],
  // 🥵 flushed: droopy eyes, panting, two drops
  hottest: (hex) => [{ d: FACE, fill: hex, stroke: INK, w: 1.3 }, { d: BROWS, stroke: INK, w: 1.2 },
    // droopy eyes: half shut, the lids straight
    { d: 'M6.1 10.6 A1.9 1.9 0 0 0 9.9 10.6 Z M14.1 10.6 A1.9 1.9 0 0 0 17.9 10.6 Z', fill: INK }, { d: 'M5.8 10.6 H10.2 M13.8 10.6 H18.2', stroke: INK, w: 1.2 },
    // panting, the tongue out
    { d: 'M15.6 16.6 A3.6 2.7 0 1 1 8.4 16.6 A3.6 2.7 0 1 1 15.6 16.6 Z', fill: INK }, { d: 'M10.1 17.4 V19.6 A1.9 1.9 0 0 0 13.9 19.6 V17.4 Z', fill: WHITE, stroke: INK, w: 1 },
    { d: drop(19.6, 8.6, 2.2), fill: WHITE, stroke: INK, w: 1 }, { d: drop(4.4, 7.4, 1.4), fill: WHITE, stroke: INK, w: 0.9 }],
  // 😬 grimacing
  cold: (hex) => [{ d: FACE, fill: hex, stroke: INK, w: 1.3 }, { d: EYES, fill: INK }, ...TEETH],
  // 🥶 frozen: frost on the head, teeth gritted
  coldest: (hex) => [{ d: FACE, fill: hex, stroke: INK, w: 1.3 }, { d: FROST, fill: WHITE, stroke: INK, w: 1 }, { d: dot(8, 12, 1.4) + dot(16, 12, 1.4), fill: INK }, ...TEETH],
};

// the thermometer beside the face, as tall: the tube from y 3.5, its bulb's top at 17, bottom at 25.5
const TUBE = [30, 32], TUBE_BOTTOM = 17, TUBE_TOP = 4.6;
const OUTLINE = 'M28.5 17 V4 A2.5 2.5 0 0 1 33.5 4 V17 A4.6 4.6 0 1 1 28.5 17 Z';

// How full: 0 (top of the bulb) to 1, from a value x and the range [lo, hi] it is shown over.
export function thermoLevel(x, [lo, hi]) {
  const M = Math.max(Math.abs(lo), Math.abs(hi)) || 1;
  return Math.min(1, Math.max(0, 0.5 + (0.5 * x) / M));
}

// The parts, in drawing order: { d, fill?, stroke?, w? } in the box. kind: one of KINDS.
export function thermoParts(kind, level, hex) {
  const y = TUBE_BOTTOM - level * (TUBE_BOTTOM - TUBE_TOP);
  const ticks = [0.25, 0.5, 0.75].map((f) => { const ty = (TUBE_BOTTOM - f * (TUBE_BOTTOM - TUBE_TOP)).toFixed(2); return `M33.5 ${ty} H${f === 0.5 ? 36.6 : 35.4}`; }).join(' ');
  return [
    ...(FACES[kind] || FACES.ok)(hex),
    { d: OUTLINE, fill: WHITE },
    { d: `M${TUBE[0]} ${y.toFixed(2)} H${TUBE[1]} V20 H${TUBE[0]} Z ${dot(31, 20.9, 3.3)}`, fill: hex },
    { d: OUTLINE, stroke: INK, w: 1.2 },
    { d: ticks, stroke: INK, w: 0.9 },
  ];
}

// As SVG, size px the face's height, the bottom of the face at (x, y).
export function thermoSvg(kind, level, hex, x, y, size) {
  const k = size / FACE_H;
  return `<g transform="translate(${(x - ANCHOR[0] * BOX[0] * k).toFixed(1)},${(y - ANCHOR[1] * BOX[1] * k).toFixed(1)}) scale(${k.toFixed(3)})" pointer-events="none">${thermoParts(kind, level, hex).map((p) => `<path d="${p.d}" fill="${p.fill || 'none'}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.w}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`).join('')}</g>`;
}

// On a canvas (for a sprite's texture), px to a unit of the box, its background clear.
export function thermoCanvas(kind, level, hex, px = 6) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(BOX[0] * px); cv.height = Math.round(BOX[1] * px);
  const c = cv.getContext('2d');
  c.scale(px, px);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const p of thermoParts(kind, level, hex)) {
    const path = new Path2D(p.d);
    if (p.fill) { c.fillStyle = p.fill; c.fill(path); }
    if (p.stroke) { c.strokeStyle = p.stroke; c.lineWidth = p.w; c.stroke(path); }
  }
  return cv;
}
