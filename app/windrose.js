// A wind rose drawn on the ground around the building, to check the airflow against: petals show how
// often the wind blows from each of 16 directions in a month of the weather file, shaded by speed,
// and an arrow shows the hour being solved, pointing the way the wind blows.

import * as THREE from 'three';

export const SPEED_BANDS = [2, 4, 6, 8, Infinity]; // m/s, upper limits
export const BAND_COLORS = ['#CFE0F2', '#9CC0E6', '#5F97D3', '#2F6DB5', '#173F73'];
const WIND_ARROW = '#6F9CC4'; // this hour's wind: a light blue (the gust's strokes, the pinwheel's line)

// Frequencies by direction (16 sectors, wind coming from) and speed band, for some weather hours.
export function windRoseData(hours) {
  const counts = Array.from({ length: 16 }, () => new Array(SPEED_BANDS.length).fill(0));
  let calm = 0;
  for (const h of hours) {
    if (h.windSpeed < 0.5) { calm++; continue; }
    const s = Math.round(h.windDirection / 22.5) % 16;
    counts[s][SPEED_BANDS.findIndex((b) => h.windSpeed <= b)]++;
  }
  const n = hours.length || 1;
  return { sectors: counts.map((c) => c.map((x) => x / n)), calm: calm / n };
}

function label(text, color, size) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.font = '500 80px "IBM Plex Mono", ui-monospace, monospace';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 68);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false }));
  s.scale.set(size, size, 1);
  return s;
}

// The rose as a three.js group at ground level (z = 0 in the view's coordinates), centred on the
// building. radius: just outside the footprint. northAxis: the model's y axis from true north.
export function windRoseGroup(data, { radius, northAxis = 0, wind = null, ink = '#1D2124' }) {
  const group = new THREE.Group();
  const dirVec = (deg) => { const a = ((deg - northAxis) * Math.PI) / 180; return [Math.sin(a), Math.cos(a)]; };
  const maxFreq = Math.max(...data.sectors.map((s) => s.reduce((a, b) => a + b, 0)), 1e-9);
  const reach = radius * 0.9; // the most frequent direction's petal length
  const z = 0.02;
  // Rings every 5% of hours, labelled.
  const ringMat = new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.25 });
  for (let f = 0.05; f <= maxFreq + 1e-9; f += 0.05) {
    const r = radius + (f / maxFreq) * reach, pts = [];
    for (let k = 0; k <= 96; k++) { const a = (k / 96) * Math.PI * 2; pts.push(new THREE.Vector3(r * Math.cos(a), r * Math.sin(a), z)); }
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat));
  }
  // Petals: a wedge per sector, stacked by speed band from the inside out.
  data.sectors.forEach((bands, s) => {
    const centre = s * 22.5, half = 22.5 * 0.42;
    let r0 = radius;
    bands.forEach((f, b) => {
      if (f <= 0) return;
      const r1 = r0 + (f / maxFreq) * reach, pos = [];
      const steps = 4;
      for (let k = 0; k < steps; k++) {
        const [a0, a1] = [centre - half + (2 * half * k) / steps, centre - half + (2 * half * (k + 1)) / steps];
        const [x0, y0] = dirVec(a0), [x1, y1] = dirVec(a1);
        pos.push(x0 * r0, y0 * r0, z, x1 * r0, y1 * r0, z, x1 * r1, y1 * r1, z, x0 * r0, y0 * r0, z, x1 * r1, y1 * r1, z, x0 * r1, y0 * r1, z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const petal = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: BAND_COLORS[b], side: THREE.DoubleSide, transparent: true, opacity: 0.9, depthWrite: false }));
      petal.userData.petal = { sector: s, band: b, share: f }; // for the hover tip (import.js)
      group.add(petal);
      r0 = r1;
    });
  });
  // North.
  const [nx, ny] = dirVec(0);
  const n = label('N', ink, radius * 0.18);
  n.position.set(nx * (radius + reach + radius * 0.22), ny * (radius + reach + radius * 0.22), radius * 0.1);
  group.add(n);
  const arrow = windArrow(wind, { radius, northAxis });
  if (arrow) group.add(arrow);
  group.renderOrder = 0;
  return group;
}

// This hour's wind (windArrow, below): built on its own so a change of wind redraws only it. Its tail
// (the pinwheel) sits windTail(...) from the centre.
export const WIND_MAX = 20; // m/s at the arrow's longest
export function windTail(speed, radius) {
  const reach = radius * 0.9;
  return radius + reach + windLength(speed, radius);
}
const windLength = (speed, radius) => (Math.min(Math.max(speed, 0), WIND_MAX) / WIND_MAX) * radius * 1.2 + radius * 0.15;
// The speed whose arrow's tail is `d` from the centre: windTail's inverse.
export function windSpeedAt(d, radius) {
  const free = d - radius - radius * 0.9 - radius * 0.15;
  return Math.min(WIND_MAX, Math.max(0, (free / (radius * 1.2)) * WIND_MAX));
}
// The pinwheel the gust blows from: a canvas drawing as a sprite (always facing the view), the handle.
// Four blades round a hub, each a paper triangle from its corner to the hub with its edge folded back
// in a curve (the flap behind it showing), in the wind's light blue line on a pale fill.
let wheelTex = null;
function wheelTexture() {
  if (wheelTex) return wheelTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'), R = 52, P = ([x, y], k) => { const a = (k * Math.PI) / 2, cs = Math.cos(a), sn = Math.sin(a); return [64 + R * (x * cs - y * sn), 64 + R * (x * sn + y * cs)]; };
  Object.assign(g, { strokeStyle: WIND_ARROW, fillStyle: '#F3F7FB', lineWidth: 4, lineJoin: 'round', lineCap: 'round' });
  const shape = (pts, k, curve) => {
    g.beginPath();
    pts.forEach((q, n) => { const [x, y] = P(q, k); if (n) g.lineTo(x, y); else g.moveTo(x, y); });
    if (curve) { const [cx, cy] = P(curve[0], k), [ex, ey] = P(curve[1], k); g.quadraticCurveTo(cx, cy, ex, ey); }
    g.closePath(); g.fill(); g.stroke();
  };
  // (one blade, its tip top left; the others turned a quarter each)
  for (let k = 0; k < 4; k++) shape([[-0.1, -0.92], [0.4, -0.4], [0.12, -0.12]], k); // the flap behind
  for (let k = 0; k < 4; k++) shape([[-0.19, -0.19], [-1, -1], [-0.1, -0.92]], k, [[0.1, -0.6], [0.05, -0.26]]); // the blade, its fold curved
  g.beginPath(); g.arc(64, 64, R * 0.24, 0, Math.PI * 2); g.fill(); g.stroke(); // the hub
  wheelTex = new THREE.CanvasTexture(c);
  wheelTex.colorSpace = THREE.SRGBColorSpace;
  return wheelTex;
}
// A flat ribbon along a polyline on the ground plane (z fixed): w wide.
function ribbon(pts, w, z, material) {
  const pos = [];
  const side = (i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [(-dy / L) * w / 2, (dx / L) * w / 2]; };
  for (let i = 0; i + 1 < pts.length; i++) {
    const [p, q] = [pts[i], pts[i + 1]], [sx, sy] = side(i), [tx, ty] = side(i + 1);
    pos.push(p[0] + sx, p[1] + sy, z, p[0] - sx, p[1] - sy, z, q[0] + tx, q[1] + ty, z, p[0] - sx, p[1] - sy, z, q[0] - tx, q[1] - ty, z, q[0] + tx, q[1] + ty, z);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return new THREE.Mesh(g, material);
}
// This hour's wind as a gust: three strokes from the pinwheel upwind towards the building, the middle
// the longest, each ending in a curl, longer for stronger wind; the pinwheel at its tail is the handle
// (dragged round: the direction; in or out: the speed). Only the pinwheel when calm.
export function windArrow(wind, { radius, northAxis = 0 }) {
  if (!wind) return null;
  const a = ((wind.direction - northAxis) * Math.PI) / 180, ux = Math.sin(a), uy = Math.cos(a);
  const len = windLength(wind.speed, radius), tail = windTail(wind.speed, radius), z = radius * 0.12; // (high enough that the pinwheel, centred on it, clears the ground)
  const group = new THREE.Group();
  const d = [-ux, -uy], n = [-d[1], d[0]], at = (t, s) => [ux * tail + d[0] * t + n[0] * s, uy * tail + d[1] * t + n[1] * s];
  if (wind.speed > 0) {
    const mat = new THREE.MeshBasicMaterial({ color: WIND_ARROW, side: THREE.DoubleSide, transparent: true, depthWrite: false });
    const gap = radius * 0.055, w = radius * 0.011, start = radius * 0.16, rc = gap * 0.45;
    // the outer strokes curl outwards, away from the middle one; the middle one curls towards the
    // shortest (beyond its end) but smaller, its whole height within the gap between them (2 x 0.38 of it, the rest clear of
    // both strokes' widths), so however short a light wind makes them none meets another
    const base = Math.max(0, len - start), lead = radius * 0.06;
    for (const [s, L, side, r] of [[gap, start + lead + 0.72 * base, 1, rc], [0, start + lead * 1.6 + base, -1, gap * 0.38], [-gap, start + lead * 0.6 + 0.55 * base, -1, rc]]) {
      const pts = [];
      for (let t = start; t <= L + 1e-9; t += (L - start) / 12) pts.push(at(t, s));
      // the curl at its far end, turning back over itself
      for (let q = 1; q <= 18; q++) { const th = (q / 18) * Math.PI * 1.35; pts.push(at(L + r * Math.sin(th), s + side * r * (1 - Math.cos(th)))); }
      group.add(ribbon(pts, w, z, mat));
    }
  }
  const knob = new THREE.Sprite(new THREE.SpriteMaterial({ map: wheelTexture(), transparent: true, depthWrite: false }));
  knob.scale.set(radius * 0.22, radius * 0.22, 1);
  knob.position.set(ux * tail, uy * tail, z); // (its centre at the gust's height, in line with the strokes)
  group.add(knob);
  group.userData.windArrow = true;
  group.userData.wind = { ...wind };
  group.userData.knob = knob;
  return group;
}
