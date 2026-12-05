// People and lights in the 3D view (src/model/occupancy.js): low-poly figures, seated on a simple chair
// or standing, with small idle movements so a held hour is not frozen (weight shifting, the head
// turning, a slow sway, each at its own pace); and light fittings - a ceiling panel, a suspended
// fitting on its cables, a floor lamp - glowing; and furniture: a table's top on four legs, a chair at
// each of its seats.
//
// Over the cuts: a clipping plane does not cut them. Each person or fitting shows whole until all of it
// lies beyond a plane (within the plane's bounds), and then goes. They are drawn over the air on the
// cuts: each part is drawn twice, first as usual (behind walls where walls are in front, and marking
// the stencil where it is seen), then again after the cuts' fills, without the depth test, only where
// it was marked - so a fill in front of a person does not hide them, a wall still does.
//
// new OccupancyView(view) ; .update(state, peopleOf(crowd), selected, ghost) ; .dispose()

import * as THREE from 'three';
import { fittings, LIGHT_TYPES, seatsOf } from '../src/model/occupancy.js';
import { removes } from './sections.js';

const SKIN = '#E7DDD2', CLOTH = '#5E6F73', CHAIR = '#9A8F84', LIT = '#FFF4C8', METAL = '#6E6A66', WOOD = '#C9B79C';
const SEL = '#2F6F68', GHOST = '#8FB3AE';

// shared low-poly parts (m): a body is a few boxes and a faceted head
const G = {
  head: new THREE.IcosahedronGeometry(0.11, 0),
  torso: new THREE.BoxGeometry(0.36, 0.22, 0.55),
  pelvis: new THREE.BoxGeometry(0.32, 0.2, 0.16),
  limbV: new THREE.BoxGeometry(0.12, 0.12, 0.84), // a standing leg
  arm: new THREE.BoxGeometry(0.085, 0.085, 0.58),
  thigh: new THREE.BoxGeometry(0.13, 0.44, 0.13),
  shin: new THREE.BoxGeometry(0.12, 0.12, 0.46),
  seat: new THREE.BoxGeometry(0.44, 0.44, 0.05),
  back: new THREE.BoxGeometry(0.44, 0.05, 0.42),
  chairLeg: new THREE.BoxGeometry(0.035, 0.035, 0.42),
  pole: new THREE.CylinderGeometry(0.012, 0.012, 1, 6),
  base: new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10),
};
const shared = new Set(Object.values(G));

// the first drawing: as usual, marking the stencil where it is seen
const firstPass = (m) => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
// the second: over the cuts' fills, only where the first was seen
const secondPass = (m) => {
  const t = m.clone();
  return Object.assign(t, { depthTest: false, depthWrite: false, transparent: true, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
};

export class OccupancyView {
  constructor(view) {
    this.view = view;
    this.group = new THREE.Group();
    this.group.userData.noPick = true;
    view.scene.add(this.group);
    const lam = (color, o = {}) => firstPass(new THREE.MeshLambertMaterial({ color, flatShading: true, ...o }));
    this.mat = {
      skin: lam(SKIN), cloth: lam(CLOTH), chair: lam(CHAIR), metal: lam(METAL), wood: lam(WOOD), sel: lam(SEL), ghost: lam(GHOST, { transparent: true, opacity: 0.55 }),
      lit: firstPass(new THREE.MeshBasicMaterial({ color: LIT })), shade: firstPass(new THREE.MeshBasicMaterial({ color: LIT, side: THREE.DoubleSide })),
      cable: firstPass(new THREE.LineBasicMaterial({ color: METAL })),
    };
    this.twin = new Map(Object.values(this.mat).map((m) => [m, secondPass(m)]));
    this.objects = []; // { g, box (view coordinates, unmoved), figure? }
    this.timer = 0;
  }

  // a part drawn twice (see above), the second a child of the first so it follows it
  part(geo, mat, x, y, z, parent) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.renderOrder = 1;
    o.castShadow = !mat.transparent;
    const t = new THREE.Mesh(geo, this.twin.get(mat));
    t.renderOrder = 4;
    o.add(t);
    parent.add(o);
    return o;
  }

  // A figure: a group whose parts the idle movement turns. Seated on a chair facing +y, or standing.
  figure(seated, look, withChair = true) {
    const m = this.mat, cloth = look === 'sel' ? m.sel : look === 'ghost' ? m.ghost : m.cloth, skin = look === 'ghost' ? m.ghost : m.skin, chair = look === 'ghost' ? m.ghost : m.chair;
    const g = new THREE.Group(), upper = new THREE.Group(), add = (geo, mat, x, y, z, parent = g) => this.part(geo, mat, x, y, z, parent);
    g.add(upper);
    if (seated) {
      if (withChair) {
        add(G.seat, chair, 0, 0, 0.43); add(G.back, chair, 0, -0.2, 0.67);
        for (const [x, y] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) add(G.chairLeg, chair, x, y, 0.21);
      }
      add(G.pelvis, cloth, 0, -0.04, 0.53);
      for (const s of [-1, 1]) { add(G.thigh, cloth, s * 0.09, 0.17, 0.53); add(G.shin, cloth, s * 0.09, 0.38, 0.24); }
      upper.position.set(0, -0.06, 0.6);
      add(G.torso, cloth, 0, 0, 0.27, upper);
      for (const s of [-1, 1]) add(G.arm, cloth, s * 0.23, 0.12, 0.2, upper).rotation.x = -0.9;
      return { g, upper, head: add(G.head, skin, 0, 0, 0.66, upper), seated };
    }
    add(G.pelvis, cloth, 0, 0, 0.92);
    for (const s of [-1, 1]) add(G.limbV, cloth, s * 0.09, 0, 0.43);
    upper.position.set(0, 0, 0.98);
    add(G.torso, cloth, 0, 0, 0.28, upper);
    for (const s of [-1, 1]) add(G.arm, cloth, s * 0.24, 0, 0.22, upper);
    return { g, upper, head: add(G.head, skin, 0, 0, 0.68, upper), seated };
  }

  // Fittings: a ceiling panel just under the ceiling; a suspended one hung on two cables; a floor lamp.
  fitting(L, x, y, look) {
    const o = this.view.origin || [0, 0, 0], g = new THREE.Group(), t = LIGHT_TYPES[L.type] || LIGHT_TYPES.ceiling;
    g.position.set(x - o[0], y - o[1], L.z - o[2]);
    g.rotation.z = Math.atan2(L.box.u[1], L.box.u[0]);
    const glow = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : this.mat.lit;
    if (L.type === 'floor') {
      const h = L.height ?? t.height, pole = this.part(G.pole, this.mat.metal, 0, 0, h / 2, g);
      pole.rotation.x = Math.PI / 2; pole.scale.y = h;
      this.part(G.base, this.mat.metal, 0, 0, 0.015, g).rotation.x = Math.PI / 2;
      this.part(new THREE.CylinderGeometry(0.12, Math.max(0.15, L.w / 2), 0.25, 10, 1, true), look ? glow : this.mat.shade, 0, 0, h, g).rotation.x = Math.PI / 2;
      return g;
    }
    const zc = L.ceiling - L.z, drop = L.type === 'suspended' ? L.drop ?? t.drop : 0.03;
    this.part(new THREE.BoxGeometry(L.w, L.d, 0.04), glow, 0, 0, zc - drop, g);
    if (L.type === 'suspended') {
      const pts = [];
      for (const s of [-1, 1]) pts.push(new THREE.Vector3(s * L.w * 0.4, 0, zc - drop), new THREE.Vector3(s * L.w * 0.4, 0, zc));
      const geo = new THREE.BufferGeometry().setFromPoints(pts), c = new THREE.LineSegments(geo, this.mat.cable), c2 = new THREE.LineSegments(geo, this.twin.get(this.mat.cable));
      c.renderOrder = 1; c2.renderOrder = 4; c.add(c2); g.add(c);
    }
    return g;
  }

  // A piece of furniture at (x, y): a table's top and legs, and a chair at each seat facing its way (a
  // chair alone is its own seat, sized to its preset).
  piece(F, x, y, look) {
    const o = this.view.origin || [0, 0, 0], g = new THREE.Group();
    g.position.set(x - o[0], y - o[1], F.z - o[2]);
    g.rotation.z = Math.atan2(F.box.u[1], F.box.u[0]);
    const wood = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : this.mat.wood, chair = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : this.mat.chair;
    if (F.kind === 'table') {
      const h = F.h || 0.74;
      this.part(new THREE.BoxGeometry(F.w, F.d, 0.03), wood, 0, 0, h - 0.015, g);
      const leg = new THREE.BoxGeometry(0.04, 0.04, h - 0.03);
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.part(leg, wood, a * (F.w / 2 - 0.06), b * (F.d / 2 - 0.06), (h - 0.03) / 2, g);
    }
    for (const s of seatsOf(F)) {
      // the chair faces +y as drawn (its back at -y): turned to face the seat's way
      const c = new THREE.Group(), k = F.kind === 'chair' ? F.w / 0.44 : 1, sh = F.kind === 'chair' ? (F.h || 0.45) / 0.45 : 1;
      c.position.set(s.x, s.y, 0); c.rotation.z = s.a - Math.PI / 2; c.scale.set(k, k, sh);
      this.part(G.seat, chair, 0, 0, 0.43, c); this.part(G.back, chair, 0, -0.2, 0.67, c);
      for (const [a, b] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) this.part(G.chairLeg, chair, a, b, 0.21, c);
      g.add(c);
    }
    return g;
  }

  // state: what is drawn; figures(state): the people present ({ x, y, z, yaw, seated, chair, phase,
  // name }); ghost: { crowds, lights } shown pale (a paste being placed), or null
  update(state, figures, selected = null, ghost = null) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((x) => { if (x.geometry && !shared.has(x.geometry)) x.geometry.dispose(); }); }
    this.objects = [];
    const o = this.view.origin || [0, 0, 0];
    const put = (g, figure = null) => { this.group.add(g); g.updateMatrixWorld(true); this.objects.push({ g, box: new THREE.Box3().setFromObject(g), figure }); };
    const draw = (st, lookOf) => {
      for (const p of figures(st)) {
        const f = this.figure(p.seated, lookOf(p.name), p.chair !== false);
        f.g.position.set(p.x - o[0], p.y - o[1], p.z - o[2]);
        f.g.rotation.z = p.yaw;
        f.yaw = p.yaw; f.phase = p.phase;
        put(f.g, f);
      }
      for (const L of st.lights) { const look = lookOf(`light:${L.id}`); for (const [x, y] of fittings(L)) put(this.fitting(L, x, y, look)); }
      for (const F of st.furniture || []) { const look = lookOf(`furn:${F.id}`); for (const [x, y] of fittings(F)) put(this.piece(F, x, y, look)); }
    };
    draw(state, (n) => (n === selected ? 'sel' : null));
    if (ghost) draw(ghost, () => 'ghost');
    this.clip();
    this.animate(this.objects.length > 0);
    this.view.render();
  }

  // Each person or fitting hidden once all of it lies beyond a clipping plane (within its bounds).
  clip() {
    const planes = (this.view.sections?.planes || []).filter((p) => !p.off);
    const corner = new THREE.Vector3();
    for (const ob of this.objects) {
      let gone = false;
      for (const p of planes) {
        let all = true;
        for (let k = 0; k < 8 && all; k++) {
          corner.set(k & 1 ? ob.box.max.x : ob.box.min.x, k & 2 ? ob.box.max.y : ob.box.min.y, k & 4 ? ob.box.max.z : ob.box.min.z);
          if (!removes(p, corner)) all = false;
        }
        if (all) { gone = true; break; }
      }
      ob.g.visible = !gone;
    }
  }

  // Idle movement, about 12 frames a second while anything is shown, each person at their own pace; the
  // clipping test again about four times a second (planes move).
  animate(on) {
    if (!on) { cancelAnimationFrame(this.timer); this.timer = 0; return; }
    if (this.timer) return;
    let last = 0, lastClip = 0;
    const frame = (now) => {
      this.timer = requestAnimationFrame(frame);
      if (now - last < 80 || document.hidden || !this.group.visible) return;
      last = now;
      if (now - lastClip > 250) { lastClip = now; this.clip(); }
      const t = now / 1000;
      for (const { figure: f } of this.objects) {
        if (!f) continue;
        const p = f.phase;
        f.head.rotation.z = 0.35 * Math.sin(t * 0.37 + p) * Math.sin(t * 0.11 + 2 * p); // looking about
        f.upper.rotation.y = 0.04 * Math.sin(t * 0.8 + p); // a slow sway
        if (f.seated) f.upper.rotation.x = 0.06 * Math.sin(t * 0.23 + p); // leaning in and back
        else { f.upper.position.x = 0.02 * Math.sin(t * 0.3 + p); f.g.rotation.z = f.yaw + 0.08 * Math.sin(t * 0.07 + p); } // weight shifting
      }
      this.view.render();
    };
    this.timer = requestAnimationFrame(frame);
  }

  setVisible(on) { this.group.visible = on; this.view.render(); }
  dispose() { this.animate(false); this.view.scene.remove(this.group); }
}
