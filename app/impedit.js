// An imported model's (an .epJSON's own geometry, no massing) handles in the 3D view, drawn as an SVG
// over it, as the massing's (massedit.js):
//  - a wall selected: a square grip on it; dragged, the wall moves square to itself (50 mm steps,
//    100 mm with Shift), the zones sharing it with it; a click types how far;
//  - a zone selected: a grip on each of its walls turned toward the eye, the same, and a round grip on
//    each corner of its floor where its outline turns; dragged, the corner moves across its level, for
//    the zones standing on that level (refused where a sloping roof would have to bend).
// Each drag is one edit (src/model/editgeo.js), made when the pointer is let go; while dragging, the
// wall or the floor's outline is drawn where it will be.

import * as THREE from 'three';
import { gripMark, line, label, poly, screenDir, CLICK_PX, handlesOn } from './handles.js';
import { askNumber } from './sections.js';

const STEP = 0.05;

export class ImportedHandles3D {
  // view: the View3D; on() -> an imported model is open; model() -> it; selected() -> the selection's
  // name; tools: the ModelTools (none drawn while one is on); pushable(name) -> whether a wall can be
  // pushed; push(name, d); moveCorner(from, to) (plan points, building coordinates)
  constructor(view, { on, model, selected, tools, pushable, push, moveCorner }) {
    Object.assign(this, { view, on, model, selected, tools, pushable, push, moveCorner });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'mhandles');
    view.container.appendChild(this.svg);
    this.svg.addEventListener('pointerdown', (e) => this.down(e));
    this.grips = [];
    this.drag = null;
  }
  // a model point (building coordinates) on the sheet
  P = (p) => {
    const o = this.view.origin || [0, 0, 0], s = this.view.sections.screen(new THREE.Vector3(p[0] - o[0], p[1] - o[1], p[2] - o[2]));
    return [s.x, s.y];
  };
  facing(at, n) {
    const c = this.view.camera, o = this.view.origin || [0, 0, 0];
    const eye = c.isOrthographicCamera ? c.getWorldDirection(new THREE.Vector3()).negate() : c.position.clone().sub(new THREE.Vector3(at[0] - o[0], at[1] - o[1], at[2] - o[2]));
    return eye.normalize().dot(new THREE.Vector3(n[0], n[1], 0)) > 0.05;
  }
  // the walls whose grips show, and the corners: { walls: [{ name, poly, n, at }], corners: [{ p, z, nb }] }
  targets() {
    const m = this.model(), sel = this.selected();
    if (!this.on() || !m || !sel || this.tools.tool) return null;
    const wall = (name) => { const w = this.pushable(name) && m.surfaces[name]; if (!w) return null; const P = w.vertices; return { name, poly: P, n: normalOf(P), at: [0, 1, 2].map((k) => P.reduce((t, p) => t + p[k], 0) / P.length) }; };
    if (m.surfaces[sel]) { const w = wall(sel); return w ? { walls: [w], corners: [] } : null; }
    const z = m.zones[sel];
    if (!z) return null;
    const walls = z.surfaces.map(wall).filter(Boolean).filter((w) => this.facing(w.at, w.n));
    const floors = z.surfaces.map((n) => m.surfaces[n]).filter((s) => s?.surfaceType === 'Floor');
    const z0 = Math.min(...floors.flatMap((s) => s.vertices.map((p) => p[2])));
    return { walls, corners: cornersOf(floors.filter((s) => s.vertices.every((p) => Math.abs(p[2] - z0) < 0.01)).map((s) => s.vertices.map((p) => [p[0], p[1]]))).map((c) => ({ ...c, z: z0 })) };
  }
  draw() {
    const v = this.view, canvas = v.renderer.domElement, cr = canvas.getBoundingClientRect(), kr = v.container.getBoundingClientRect();
    Object.assign(this.svg.style, { left: `${cr.left - kr.left}px`, top: `${cr.top - kr.top}px`, width: `${cr.width}px`, height: `${cr.height}px` });
    const t = this.targets(), d = this.drag, P = this.P;
    this.grips = [];
    if (!t || !handlesOn()) { if (this.shown !== '') this.svg.innerHTML = this.shown = ''; return; }
    let g = '';
    if (d?.wall && d.moved) {
      const w = d.wall, at = (p) => P([p[0] + w.n[0] * d.d, p[1] + w.n[1] * d.d, p[2]]);
      g += poly(w.poly.map(P), { stroke: 'var(--glass)', w: 1.2, dash: '4 3' }) + poly(w.poly.map(at), { fill: 'var(--glass)', op: 0.18 }) + poly(w.poly.map(at), { stroke: 'var(--glass)', w: 2 });
      const q = at(w.at);
      g += label(q[0], q[1] - 14, `${d.d > 0 ? '+' : ''}${Math.round(d.d * 1000)} mm`, { size: 9, fill: 'var(--glass)' });
    }
    if (d?.corner && d.moved) {
      const c = d.corner, to = [c.p[0] + d.dv[0], c.p[1] + d.dv[1], c.z], A = P(to);
      for (const q of c.nb) { const B = P([q[0], q[1], c.z]); g += line(A[0], A[1], B[0], B[1], { stroke: 'var(--glass)', w: 2.4 }); }
      g += label(A[0], A[1] - 14, `${Math.round(Math.hypot(...d.dv) * 1000)} mm`, { size: 9, fill: 'var(--glass)' });
    }
    for (const w of t.walls) {
      const p = P(w.at);
      this.grips.push({ p, wall: w, dir: screenDir(P, w.at, [w.n[0], w.n[1], 0]) });
      if (!(d?.wall?.name === w.name && d.moved)) g += `<g data-grip="${this.grips.length - 1}" style="pointer-events:auto;cursor:move">${gripMark(p[0], p[1], 5)}</g>`;
    }
    for (const c of t.corners) {
      const p = P([c.p[0], c.p[1], c.z]);
      this.grips.push({ p, corner: c });
      g += `<g data-grip="${this.grips.length - 1}" style="pointer-events:auto;cursor:move"><circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="var(--panel)" stroke="var(--glass)" stroke-width="1.6"/></g>`;
    }
    if (this.shown !== g) this.svg.innerHTML = this.shown = g;
  }
  // the point under the pointer on the level plane at height z (building coordinates)
  pointAt(e, z) {
    const v = this.view, r = v.renderer.domElement.getBoundingClientRect(), o = v.origin || [0, 0, 0], ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -(z - o[2])), new THREE.Vector3());
    return hit ? [hit.x + o[0], hit.y + o[1]] : null;
  }
  down(e) {
    const el = e.target.closest('[data-grip]'), g = el && this.grips[Number(el.dataset.grip)];
    if (!g || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, y0 = e.clientY, q0 = g.corner && this.pointAt(e, g.corner.z);
    this.drag = { wall: g.wall, corner: g.corner, d: 0, dv: [0, 0], moved: false };
    const move = (ev) => {
      const r = this.drag;
      if (!r.moved && Math.hypot(ev.clientX - x0, ev.clientY - y0) < CLICK_PX) return;
      r.moved = true;
      const step = ev.shiftKey ? 0.1 : STEP;
      if (r.wall) { const l2 = g.dir[0] ** 2 + g.dir[1] ** 2 || 1; r.d = Math.round((((ev.clientX - x0) * g.dir[0] + (ev.clientY - y0) * g.dir[1]) / l2) / step) * step; }
      else { const q = this.pointAt(ev, r.corner.z); if (q && q0) r.dv = [q[0] - q0[0], q[1] - q0[1]].map((x) => Math.round(x / step) * step); }
      this.draw();
      this.view.render();
    };
    const up = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const r = this.drag;
      this.drag = null;
      if (r.wall && !r.moved) askNumber(this.view.container, ev, 'push out (+) or in (−), mm', (x) => this.push(r.wall.name, x / 1000), true);
      else if (r.wall && r.d) this.push(r.wall.name, r.d);
      else if (r.corner && (r.dv[0] || r.dv[1])) this.moveCorner(r.corner.p, [r.corner.p[0] + r.dv[0], r.corner.p[1] + r.dv[1]], r.corner.z + 0.1);
      this.draw();
      this.view.render();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
}

// a wall's outward normal in plan (Newell's)
function normalOf(P) {
  let nx = 0, ny = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); });
  const l = Math.hypot(nx, ny) || 1;
  return [nx / l, ny / l];
}
// The corners of a floor's outline (its pieces as one) where it turns: { p, nb (the corners either side) }.
function cornersOf(polys) {
  const key = (p) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`, all = polys.flat(), count = new Map();
  // each edge split where another piece's corner lies on it, so pieces meeting part way match
  for (const P of polys) P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], d = [b[0] - a[0], b[1] - a[1]], L2 = d[0] ** 2 + d[1] ** 2;
    if (!L2) return;
    const cut = all.map((q) => [((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / L2, q]).filter(([t, q]) => t > 1e-4 && t < 1 - 1e-4 && Math.hypot(a[0] + d[0] * t - q[0], a[1] + d[1] * t - q[1]) < 0.002).sort((x, y) => x[0] - y[0]).map((c) => c[1]);
    const pts = [a, ...cut, b];
    for (let k = 0; k + 1 < pts.length; k++) {
      const ka = key(pts[k]), kb = key(pts[k + 1]), id = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`, e = count.get(id);
      if (ka === kb) continue;
      if (e) e.n++; else count.set(id, { a: pts[k], b: pts[k + 1], n: 1 });
    }
  });
  const at = new Map();
  for (const { a, b, n } of count.values()) {
    if (n !== 1) continue;
    for (const [p, q] of [[a, b], [b, a]]) { if (!at.has(key(p))) at.set(key(p), { p, nb: [] }); at.get(key(p)).nb.push(q); }
  }
  return [...at.values()].filter(({ p, nb }) => {
    if (nb.length !== 2) return true;
    const u = [nb[0][0] - p[0], nb[0][1] - p[1]], v = [nb[1][0] - p[0], nb[1][1] - p[1]];
    return Math.abs(u[0] * v[1] - u[1] * v[0]) > 0.02 * Math.hypot(...u) * Math.hypot(...v);
  });
}
