// A roof selected in the 3D view (Tab steps to it from the roof's surfaces): a grip on each corner of its
// eave boundary, at the eave's height, and of its ridge or deck, at the ridge's, and a diamond at the
// middle of each edge. A corner dragged moves across its own height, snapping to the zones' corners and
// the roof's own (10 px); an edge dragged moves square to itself (a ridge line: whole, any way), in
// 10 mm steps. Let go, the roof is made again (roofMove, roofMoveEdge) and the zones under it trimmed.

import * as THREE from 'three';
import { gripMark, line, CLICK_PX, handlesOn } from './handles.js';
import { turnPlan } from '../src/model/massing.js';

export class RoofGrips3D {
  // view: the View3D; massing() -> the massing or null; roofs() -> the roofs (app/import.js roofList);
  // selected() -> the selection's name; roofMove(id, which, k, p); roofMoveEdge(id, which, k, v);
  // snaps(z) -> plan points to snap to; tools: the ModelTools (P3, snapMark)
  constructor(view, { massing, roofs, selected, roofMove, roofMoveEdge, snaps, tools }) {
    Object.assign(this, { view, massing, roofs, selected, roofMove, roofMoveEdge, snaps, tools });
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'mhandles roofgrips');
    view.container.appendChild(this.svg);
    this.svg.addEventListener('pointerdown', (e) => this.down(e));
    this.drag = null;
  }
  roof() {
    const n = String(this.selected() || '');
    if (!n.startsWith('roof:')) return null;
    const r = this.roofs().find((x) => x.id === Number(n.slice(5)));
    return r && r.fits !== false ? r : null;
  }
  // the point under the pointer on the level plane at height z (the plan's own axes)
  pointAt(e, z) {
    const v = this.view, r = v.renderer.domElement.getBoundingClientRect(), o = v.origin || [0, 0, 0], m = this.massing();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -(z - o[2])), new THREE.Vector3());
    return hit ? turnPlan([hit.x + o[0], hit.y + o[1]], -(m?.rot || 0)) : null;
  }
  // the grips: corners { which, idx, p, z } and edges { which, edge, p (middle), z }
  grips(r) {
    const out = [];
    for (const [which, pts, z] of [['eave', r.eave, r.z0], ['ridge', r.ridge.line || r.ridge.poly, r.z1]]) {
      pts.forEach((p, i) => out.push({ which, idx: i, p, z }));
      const n = which === 'ridge' && r.ridge.line ? 1 : pts.length;
      for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; out.push({ which, edge: k, p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], z }); }
    }
    return out;
  }
  // the roof's outline as the drag would leave it
  moved(r) {
    const d = this.drag, P = (which) => (which === 'eave' ? r.eave : r.ridge.line || r.ridge.poly);
    if (!d || (!d.q && !d.v)) return null;
    const pts = P(d.which), k2 = d.edge !== undefined ? (d.edge + 1) % pts.length : -1, whole = d.which === 'ridge' && r.ridge.line;
    return pts.map((q, i) => (d.edge === undefined ? (i === d.idx ? d.q : q) : whole || i === d.edge || i === k2 ? [q[0] + d.v[0], q[1] + d.v[1]] : q));
  }
  draw() {
    const r = this.roof(), v = this.view;
    const canvas = v.renderer.domElement, cr = canvas.getBoundingClientRect(), kr = v.container.getBoundingClientRect();
    Object.assign(this.svg.style, { left: `${cr.left - kr.left}px`, top: `${cr.top - kr.top}px`, width: `${cr.width}px`, height: `${cr.height}px` });
    if (!r || this.tools.tool || !handlesOn()) { this.svg.innerHTML = ''; return; }
    const d = this.drag, P = (p, z) => this.tools.P3([p[0], p[1], z]);
    let g = '';
    const now = this.moved(r);
    if (now) {
      const z = d.which === 'eave' ? r.z0 : r.z1, closedRing = !(d.which === 'ridge' && r.ridge.line);
      for (let i = 0; i < now.length - (closedRing ? 0 : 1); i++) { const A = P(now[i], z), B = P(now[(i + 1) % now.length], z); g += line(A[0], A[1], B[0], B[1], { stroke: 'var(--glass)', w: 2 }); }
      if (d.kind && d.q) g += this.tools.snapMark(P(d.q, z), d.kind);
    }
    this.grips(r).forEach((c, i) => {
      const A = P(c.p, c.z);
      g += c.edge === undefined
        ? `<g data-k="${i}" style="pointer-events:auto;cursor:move">${gripMark(A[0], A[1], 5)}</g>`
        : `<g data-k="${i}" style="pointer-events:auto;cursor:move"><rect x="${(A[0] - 4).toFixed(1)}" y="${(A[1] - 4).toFixed(1)}" width="8" height="8" transform="rotate(45 ${A[0].toFixed(1)} ${A[1].toFixed(1)})" fill="var(--panel)" stroke="var(--glass)" stroke-width="1.4"/></g>`;
    });
    this.svg.innerHTML = g;
  }
  down(e) {
    const el = e.target.closest('[data-k]'), r = this.roof();
    if (!el || !r || e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    const c = this.grips(r)[Number(el.dataset.k)], x0 = e.clientX, y0 = e.clientY, start = this.pointAt(e, c.z);
    this.drag = { which: c.which, idx: c.idx, edge: c.edge, q: null, v: null, kind: null };
    const move = (ev) => {
      if (!this.drag.q && !this.drag.v && Math.hypot(ev.clientX - x0, ev.clientY - y0) < CLICK_PX) return;
      const raw = this.pointAt(ev, c.z);
      if (!raw) return;
      if (c.edge !== undefined) {
        const pts = c.which === 'eave' ? r.eave : r.ridge.line || r.ridge.poly, a = pts[c.edge], b = pts[(c.edge + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const d = [raw[0] - start[0], raw[1] - start[1]], step = (x) => Math.round(x / 0.01) * 0.01;
        if (c.which === 'ridge' && r.ridge.line) this.drag.v = d.map(step);
        else { const n = [-(b[1] - a[1]) / L, (b[0] - a[0]) / L], t = step(d[0] * n[0] + d[1] * n[1]); this.drag.v = [n[0] * t, n[1] * t]; }
        this.draw();
        return;
      }
      const rect = this.view.renderer.domElement.getBoundingClientRect(), px = [ev.clientX - rect.left, ev.clientY - rect.top];
      let best = null;
      for (const q of [...this.snaps(c.z), ...this.grips(r).filter((x) => x.edge === undefined).map((x) => x.p)]) { const A = this.tools.P3([q[0], q[1], c.z]), dd = Math.hypot(A[0] - px[0], A[1] - px[1]); if (dd < 10 && (!best || dd < best.dd)) best = { q, dd }; }
      Object.assign(this.drag, best ? { q: [...best.q], kind: 'end' } : { q: raw.map((t) => Math.round(t / 0.01) * 0.01), kind: null });
      this.draw();
    };
    const up = () => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', up);
      const d = this.drag;
      this.drag = null;
      if (d.edge !== undefined && d.v && Math.hypot(...d.v) > 1e-6) this.roofMoveEdge(r.id, d.which, d.edge, d.v);
      else if (d.edge === undefined && d.q) this.roofMove(r.id, d.which, d.idx, d.q);
      this.draw();
    };
    addEventListener('pointermove', move); addEventListener('pointerup', up);
  }
}
