// People and lights in the 3D view (src/model/occupancy.js): each person a floating torso (a rounded
// box narrowing to the waist), a head, and hands and feet (spheres), white, at a seated or standing
// height (on a simple chair where a crowd sits): seated at a table, hands on it; seated on a chair
// alone, hands on the knees; standing, hands at the sides; feet on the floor, under the knees seated,
// under the body standing, with small idle movements so a held hour is not frozen (a slow sway, leaning, weight shifting,
// each at its own pace) and now and then an action in place (ACTS: standing, turning round to face another
// way, looking round over each shoulder, scratching the head; seated, looking round and scratching the
// head, and at a table mostly typing; between those, when too hot or too cold by their comfort (feel, from
// the page), an episode of panting and wiping the forehead, or of shivering and warming the hands at the
// face, as often and as strong as they are uncomfortable); light fittings - a ceiling panel, a suspended fitting on its cables, a floor
// lamp - glowing; and furniture, white: a table's top on four legs, a chair at each of its seats.
//
// Outlined as drawings are: every part's silhouette a fine dark line (HULL_PX, in CSS pixels: a shell
// seen from inside, swollen that far on the screen along its smoothed normals), and a box's edges
// (where its faces meet at 40 degrees or more) as dark lines too.
//
// Cut by the clipping planes as everything is, and the cut filled white and outlined, as a drawing's
// section through furniture is (each part's cut worked out on the CPU, as caps.js does the walls', for
// what a section plane passes through; a person cut holds still; a plan cut shows each whole until all of
// it is past the cut, then hides it, unless set to cut them as a section does, and a plan cut coloured by the air draws a contour on them where it
// passes, in its cells' colours). They are drawn over the air on the cuts:
// each part is drawn twice, first as usual (behind walls where walls are in front, and marking the
// stencil where it is seen), then again after the cuts' fills, only where it was marked, depth tested
// in a range of its own nearer than everything drawn (nearDepth) - so a fill in front of a person does
// not hide them, a wall still does, and the parts still hide one another as they stand.
//
// new OccupancyView(view) ; .update(state, peopleOf(crowd), selected, ghost, lit) ; .dispose()

import * as THREE from 'three';
import { thermoCanvas, ANCHOR, BOX, FACE_H } from './thermo.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { fittings, LIGHT_TYPES, seatsOf } from '../src/model/occupancy.js';
import { removes, frameOf } from './sections.js';
import { cutSolid, chain, clipPolygon, clipSegment } from './caps.js';

const WHITE = '#FFFFFF', LIT = '#FFF4C8', METAL = '#6E6A66', UNLIT = '#D8D6D0';
const LEVELS = 4; // a fitting's lit level drawn in quarters
const SEL = '#2F6F68', GHOST = '#8FB3AE', EDGE = '#2B2B2B';

// A torso narrowing to the waist: a rounded box (shoulders across x, facing +y) taken in towards its
// bottom, to 80 % across and 90 % deep, from about half its height down.
function waisted() {
  const g = new RoundedBoxGeometry(0.44, 0.24, 0.55, 4, 0.1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = Math.min(1, Math.max(0, (p.getZ(i) + 0.275) / 0.3)), s = t * t * (3 - 2 * t); // 0 at the bottom, 1 from 0.3 m up
    p.setXY(i, p.getX(i) * (0.8 + 0.2 * s), p.getY(i) * (0.9 + 0.1 * s));
  }
  g.computeVertexNormals();
  return g;
}
// shared parts (m): a person is a torso (facing +y), a head, hands and feet
const G = {
  head: new THREE.SphereGeometry(0.1, 16, 12),
  torso: waisted(),
  hand: new THREE.SphereGeometry(0.045, 12, 8),
  foot: new THREE.SphereGeometry(0.06, 12, 8),
  seat: new THREE.BoxGeometry(0.44, 0.44, 0.05),
  back: new THREE.BoxGeometry(0.44, 0.05, 0.42),
  chairLeg: new THREE.BoxGeometry(0.035, 0.035, 0.42),
  pole: new THREE.CylinderGeometry(0.012, 0.012, 1, 6),
  base: new THREE.CylinderGeometry(0.15, 0.15, 0.03, 10),
};
const shared = new Set(Object.values(G));
// the rounded parts: outlined by their silhouette alone (no edges)
const CURVED = new Set([G.head, G.torso, G.hand, G.foot, G.pole, G.base]);

// A person's actions now and then, in place: which, how often (weights) and the pause between them (s,
// from-to), standing, seated at a table and seated alone; each action's length (s).
const ACTS = {
  standing: { gap: [3, 9], kinds: [['turn', 1], ['look', 1], ['scratch', 0.8]] },
  desk: { gap: [0.75, 3], kinds: [['type', 3], ['look', 0.5], ['scratch', 0.5]] },
  seated: { gap: [3, 8], kinds: [['look', 1], ['scratch', 1]] },
};
// Too hot or too cold, an episode now and then between those actions (never in their place): panting, or
// wiping the forehead while panting; shivering, or while shivering warming the hands at the face or
// rubbing each shoulder with the other hand.
const EPISODES = { hot: [['pant', 1], ['wipe', 1]], cold: [['shiver', 1], ['warm', 1], ['rub', 1]] };
const DUR = { turn: [1.6, 2.2], look: [4.5, 6], scratch: [2.6, 3.6], type: [3, 9], pant: [4, 6], wipe: [3, 4], shiver: [3, 5], warm: [3, 5], rub: [3, 5] };
const HOT = new Set(['pant', 'wipe']), COLD = new Set(['shiver', 'warm', 'rub']);
const ease = (x) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
// 0 to 1 over a..b, held, 1 to 0 over c..d (u: the share of the action done)
const env = (u, a, b, c, d) => (u < b ? ease((u - a) / (b - a)) : u < c ? 1 : 1 - ease((u - c) / (d - c)));
// looking round: to one side, held, across to the other, held, back (1, -1: the sides)
const lookCurve = (u) => (u < 0.4 ? ease(u / 0.18) : u < 0.8 ? 1 - 2 * ease((u - 0.4) / 0.2) : -1 + ease((u - 0.8) / 0.2));
const ghostLook = () => 'ghost'; // a paste being placed: drawn pale, never picked
const fwd = new THREE.Vector3(), turn = new THREE.Matrix3(); // (a hand swung out in front)
const within = ([a, b]) => a + Math.random() * (b - a);
const pick = (list) => { let r = Math.random() * list.reduce((s, [, w]) => s + w, 0); for (const [k, w] of list) if ((r -= w) <= 0) return k; return list[0][0]; };
const handAt = new THREE.Vector3(), scratchAt = new THREE.Vector3();
const HULL_PX = 1; // CSS px: the silhouette's line
// Each corner's normal smoothed (the faces meeting there averaged), for the silhouette's shell to swell
// along without opening at a box's edges: the geometry's attribute hullNormal, made once.
function hullNormals(geo) {
  if (geo.attributes.hullNormal) return;
  const pos = geo.attributes.position, nor = geo.attributes.normal, sum = new Map(), key = (i) => `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; s[0] += nor.getX(i); s[1] += nor.getY(i); s[2] += nor.getZ(i); sum.set(k, s); }
  const out = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const s = sum.get(key(i)), l = Math.hypot(...s) || 1; out.set([s[0] / l, s[1] / l, s[2] / l], i * 3); }
  geo.setAttribute('hullNormal', new THREE.BufferAttribute(out, 3));
}
// the silhouettes' size on screen, set as each is drawn
const HULL = { hullRes: { value: new THREE.Vector2(1, 1) }, hullPx: { value: HULL_PX } };
const hullSize = (renderer) => { renderer.getDrawingBufferSize(HULL.hullRes.value); HULL.hullPx.value = HULL_PX * renderer.getPixelRatio(); };
// the shader's change: the shell swollen by HULL_PX on the screen, along its smoothed normals (in the
// view, the size of a pixel where each corner is)
const hullShader = (shader) => {
  Object.assign(shader.uniforms, HULL);
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
attribute vec3 hullNormal;
uniform vec2 hullRes;
uniform float hullPx;`)
    .replace('#include <fog_vertex>', `#include <fog_vertex>
{
  vec4 mvH = modelViewMatrix * vec4(transformed, 1.0);
  float perPx = (isOrthographic ? 1.0 : -mvH.z) * 2.0 / (projectionMatrix[1][1] * hullRes.y);
  mvH.xyz += normalize(normalMatrix * hullNormal) * hullPx * perPx;
  gl_Position = projectionMatrix * mvH;
}`);
};
// the edges of the shared parts, made once
const edgesOf = new Map();

// the first drawing: as usual, marking the stencil where it is seen
const firstPass = (m) => Object.assign(m, { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
// the second: over the cuts' fills, only where the first was seen, and depth tested in a range of its
// own (nearDepth), so the parts still hide one another as they stand
const secondPass = (m) => {
  const t = m.clone();
  return Object.assign(t, { depthTest: true, depthWrite: true, transparent: true, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
};
// Plan cuts (a plane facing up or down) pass people, furniture and lights by unless they are set to cut
// them (Display settings ▸ Objects ▸ Cut by horizontal clipping planes: OCC.occCut, 1): each is shown
// whole, or hidden once all of it is past the cut (clip()); section cuts cut them as all else.
const OCC = { occCut: { value: 0 } };
const keepPlans = (shader) => {
  Object.assign(shader.uniforms, OCC);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nuniform float occCut;')
    .replace(/if \(i == -?\d+\) continue;/, (m) => `${m} if (abs(secN[i].z) > 0.7 && occCut < 0.5) continue;`);
};
// Where a plan cut passes through them, a contour on their surfaces, about three pixels wide, in the colour
// of the cut's cell at each point where the cut shows its data (its slice's texture, slices.js), black
// where it does not, so the cut's height reads on them though they are drawn over it. Worked out in the shader (it follows people as
// they move), for up to CT_N plan cuts (contours()).
const CT_N = 2;
const CT = {};
for (let i = 0; i < CT_N; i++) Object.assign(CT, { [`ctOn${i}`]: { value: 0 }, [`ctK${i}`]: { value: 0 }, [`ctO${i}`]: { value: new THREE.Vector3() }, [`ctN${i}`]: { value: new THREE.Vector3() }, [`ctS${i}`]: { value: new THREE.Vector3() }, [`ctU${i}`]: { value: new THREE.Vector3() }, [`ctV${i}`]: { value: new THREE.Vector3() }, [`ctSize${i}`]: { value: new THREE.Vector2(1, 1) }, [`ctTex${i}`]: { value: null } });
const contourShader = (shader) => {
  Object.assign(shader.uniforms, CT);
  const ids = Array.from({ length: CT_N }, (_, i) => i);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
${ids.map((i) => `uniform float ctOn${i}, ctK${i}; uniform vec3 ctO${i}, ctN${i}, ctS${i}, ctU${i}, ctV${i}; uniform vec2 ctSize${i}; uniform sampler2D ctTex${i};`).join('\n')}`)
    .replace('#include <tonemapping_fragment>', `${ids.map((i) => `if (ctOn${i} > 0.5) {
  float d = dot(vSecW - ctO${i}, ctN${i});
  if (abs(d) < fwidth(d) * 1.5 && ctK${i} > 0.5) gl_FragColor = vec4(vec3(0.11), gl_FragColor.a);
  else if (abs(d) < fwidth(d) * 1.5) {
    vec3 r = vSecW - ctS${i};
    vec2 st = vec2(dot(r, ctU${i}), dot(r, ctV${i})) / ctSize${i};
    vec4 c = texture2D(ctTex${i}, st);
    if (c.a > 0.5 && st.x > 0.0 && st.x < 1.0 && st.y > 0.0 && st.y < 1.0) gl_FragColor = vec4(c.rgb, gl_FragColor.a);
  }
}`).join('\n')}
#include <tonemapping_fragment>`);
};
// The second drawing's depth: the whole depth range squeezed into its nearest twentieth, in front of the
// cuts' fills (drawn before it, at their own depth) while keeping the parts' order among themselves.
const NEAR_K = 0.05;
const nearDepth = (shader) => {
  shader.vertexShader = shader.vertexShader.replace(/\}\s*$/, `  gl_Position.z = gl_Position.z * ${NEAR_K.toFixed(2)} - ${(1 - NEAR_K).toFixed(2)} * gl_Position.w;\n}\n`);
};

const SIGN_AT = new THREE.Vector3();
export class OccupancyView {
  constructor(view) {
    this.view = view;
    this.group = new THREE.Group();
    this.group.userData.noPick = true;
    view.scene.add(this.group);
    // a set of materials for each kind (people, furniture, lights: each its own opacity), and the one in
    // use as they are made (this.mat); pushed back a little in depth, so their edges draw over their faces
    const make = () => {
    const lam = (color, o = {}) => firstPass(new THREE.MeshLambertMaterial({ color, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...o }));
    return {
      white: lam(WHITE, { flatShading: false }), metal: lam(METAL), sel: lam(SEL, { flatShading: false }), ghost: lam(GHOST, { transparent: true, opacity: 0.55, flatShading: false }),
      lit: firstPass(new THREE.MeshBasicMaterial({ color: LIT, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })), shade: firstPass(new THREE.MeshBasicMaterial({ color: LIT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })),
      // a fitting dimmed or off: between unlit and lit, in quarters
      ...Object.fromEntries(Array.from({ length: LEVELS + 1 }, (_, i) => [`lv${i}`, firstPass(new THREE.MeshBasicMaterial({ color: new THREE.Color(UNLIT).lerp(new THREE.Color(LIT), i / LEVELS), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))])),
      cable: firstPass(new THREE.LineBasicMaterial({ color: METAL })),
      edge: firstPass(new THREE.LineBasicMaterial({ color: EDGE })),
      hull: firstPass(new THREE.MeshBasicMaterial({ color: EDGE, side: THREE.BackSide })),
    };
    };
    this.mats = { people: make(), furn: make(), lights: make() };
    this.mat = this.mats.people;
    this.twin = new Map(Object.values(this.mats).flatMap((set) => Object.values(set)).map((m) => [m, secondPass(m)]));
    // cut by the section planes, not the plan ones (keepPlans); the second drawings in their own depth
    // range; the silhouettes' shells pushed out on the screen
    const only = (...f) => (s) => { for (const g of f) g(s); };
    for (const set of Object.values(this.mats)) {
      const hull = set.hull, hull2 = this.twin.get(hull);
      // (both drawings carry the plan cuts' contours: the second is not drawn when not on top)
      for (const m of Object.values(set)) if (m !== hull) { view.sections.patch(m, -1, only(keepPlans, contourShader)); m.customProgramCacheKey = () => 'sec-1occ'; }
      for (const m of Object.values(set)) if (m !== hull) { const t = this.twin.get(m); view.sections.patch(t, -1, only(nearDepth, keepPlans, contourShader)); t.customProgramCacheKey = () => 'sec-1occnear'; }
      view.sections.patch(hull, -1, only(hullShader, keepPlans)); hull.customProgramCacheKey = () => 'sec-1occhull';
      view.sections.patch(hull2, -1, only(hullShader, nearDepth, keepPlans)); hull2.customProgramCacheKey = () => 'sec-1occhullnear';
    }
    // Display settings ▸ Objects: each kind shown or not, at its opacity (times all of theirs); plan cuts
    // hiding them (cutPlans) with their contour, and drawn over the cuts' fills (onTop)
    this.layers = { on: true, op: 1, people: { on: true, op: 1 }, furn: { on: true, op: 1 }, lights: { on: true, op: 1 }, cutPlans: false, contour: true, onTop: true };
    // the cuts: a white fill and its outline in each plane (cut by the others), drawn twice as the parts
    this.capMats = new Map();
    this.capGroup = new THREE.Group();
    this.capGroup.userData.noPick = true;
    view.scene.add(this.capGroup);
    this.capKey = '';
    if (view.caps) view.caps.onUpdate = () => this.clip();
    this.objects = []; // { g, box (view coordinates, unmoved), figure?, name?, kind: people, furn or lights }
    // a person's colour, from their place's key (tintOf: key -> '#rrggbb' or null, set by the page),
    // each colour's own material and its second drawing, made as asked
    this.tintOf = null;
    this.feelOf = null; // key -> -1 (cold) to 1 (hot), 0 comfortable
    // the sign over an uncomfortable person's head (thermo.js): key -> { kind: 'hot' or 'cold', level
    // (0 to 1), hex } or null; a sprite material for each look, made as asked
    this.iconOf = null;
    this.iconMats = new Map();
    this.tints = new Map();
    this.timer = 0;
  }

  // a part drawn twice (see above), the second a child of the first so it follows it
  part(geo, mat, x, y, z, parent) {
    const o = new THREE.Mesh(geo, mat);
    o.position.set(x, y, z);
    o.renderOrder = 1;
    o.castShadow = !mat.transparent;
    o.userData.part = true; // (cut and filled where a plane passes through it)
    // its outline: its silhouette (but a pale one's), and a box's edges (drawn twice, as the part). The
    // second drawings are depth tested among themselves, as the first.
    if (mat !== this.mat.ghost) {
      hullNormals(geo);
      const h = new THREE.Mesh(geo, this.mat.hull), h2 = new THREE.Mesh(geo, this.twin.get(this.mat.hull));
      h.renderOrder = 1; h2.renderOrder = 4; h.onBeforeRender = hullSize; h.add(h2); o.add(h);
    }
    const t = new THREE.Mesh(geo, this.twin.get(mat));
    t.renderOrder = 4;
    o.add(t);
    o.userData.twin = t;
    if (!CURVED.has(geo) && !geo.userData.curved) {
      let eg = edgesOf.get(geo);
      if (!eg) { eg = new THREE.EdgesGeometry(geo, 40); if (shared.has(geo)) { edgesOf.set(geo, eg); shared.add(eg); } }
      const l = new THREE.LineSegments(eg, this.mat.edge), l2 = new THREE.LineSegments(eg, this.twin.get(this.mat.edge));
      l.renderOrder = 1; l2.renderOrder = 5; l.add(l2); o.add(l);
    }
    parent.add(o);
    return o;
  }

  // A figure: a group whose upper part the idle movement turns: a torso floating from 0.95 m standing
  // (0.5 m seated, on a chair facing +y where it brings its own) and a head just above it, on a neck
  // that turns and tilts it; its hands (on a table of height desk in front, else on the knees seated,
  // at the sides standing, moving with the torso) and feet, each placed by pose().
  figure(seated, look, withChair = true, desk = null, tint = null) {
    const m = this.mat, body = look === 'sel' ? m.sel : look === 'ghost' ? m.ghost : tint ? this.tinted(tint) : m.white, chair = look === 'ghost' ? m.ghost : m.white;
    const parts = [], g = new THREE.Group(), upper = new THREE.Group(), add = (geo, mat, x, y, z, parent = g) => { const o = this.part(geo, mat, x, y, z, parent); if (mat === body) parts.push(o); return o; };
    g.add(upper);
    if (seated && withChair) {
      const seat = (geo, x, y, z) => this.part(geo, chair, x, y, z, g); // (not the body's: never tinted)
      seat(G.seat, 0, 0, 0.43); seat(G.back, 0, -0.2, 0.67);
      for (const [x, y] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) seat(G.chairLeg, x, y, 0.21);
    }
    upper.position.set(0, seated ? -0.04 : 0, seated ? 0.5 : 0.95);
    add(G.torso, body, 0, 0, 0.275, upper);
    // the neck: a pivot on the torso's upright axis, the head forward of it, so the head turned swings
    // round it as on a neck
    const neck = new THREE.Group();
    neck.position.set(0, 0, 0.58);
    upper.add(neck);
    const head = add(G.head, body, 0, 0.05, 0.11, neck);
    // hands at rest: standing, hanging at the sides at the hips (in the torso's frame, so they turn with
    // it); seated, on the table 0.12 m in from its edge, or on the knees
    const hands = [-1, 1].map((s) => ({ s, rest: new THREE.Vector3(...(!seated ? [s * 0.27, 0.02, -0.17] : desk ? [s * 0.17, 0.42, desk + 0.045] : [s * 0.13, 0.3, 0.6])), m: add(G.hand, body, 0, 0, 0) }));
    // feet: under the knees seated, under the body standing
    const feet = [-1, 1].map((s) => { const m = add(G.foot, body, s * (seated ? 0.13 : 0.1), seated ? 0.4 : 0.03, 0.06); m.userData.rest = m.position.clone(); return m; });
    const f = { g, upper, uz: upper.position.z, neck, head, hands, feet, seated, desk, yaw: 0, phase: 0, act: null, next: 0, body: parts, bodyMat: body, look };
    this.pose(f, null);
    return f;
  }

  // The figure f at time t (s): its idle movement and the action under way (one begun when its time
  // comes); t null: at rest, the action dropped.
  pose(f, t) {
    const { upper, neck, g } = f, still = t === null, p = f.phase || 0;
    if (still) f.act = null;
    else {
      if (f.act && t > f.act.t0 + f.act.dur) {
        if (f.act.kind === 'turn') f.yaw = f.act.yaw1;
        const was = f.act;
        f.act = null;
        f.next = t + within(this.acts(f).gap);
        // after one of the usual actions, an episode of discomfort, the likelier the less comfortable
        // (feel: -1 cold to 1 hot), soon after it; the next usual action once it is over
        if (!was.ep) this.queue(f, t);
      }
      if (!f.act && t >= f.next) {
        if (!f.next) { f.next = t + Math.random() * within(this.acts(f).gap); this.queue(f, t); } // the first: at a time of its own
        else {
          const kind = f.queued || pick(this.acts(f).kinds), side = Math.random() < 0.5 ? -1 : 1, k = Math.abs(f.feel || 0);
          f.act = { kind, side, t0: t, dur: within(DUR[kind]) * (f.queued ? 1 + k : 1), ep: !!f.queued };
          f.queued = null;
          if (kind === 'turn') f.act.yaw1 = f.yaw + side * (1.2 + Math.random() * 1.9); // 70 to 180 degrees round
        }
      }
    }
    const a = f.act, u = a ? (t - a.t0) / a.dur : 0, k = (n) => (still ? 0 : n);
    // idle: a slow sway; seated, leaning in and back; standing, weight shifting
    // (the feet stay where they stand: the weight shifting turns the torso, not the figure)
    let yaw = f.yaw, twist = k(f.seated ? 0 : 0.08 * Math.sin(t * 0.07 + p)), swing = 0, lift = [0, 0], bob = 0;
    const feetYaw = [0, 0]; // each foot's turn so far (from f.yaw)
    upper.rotation.set(k(f.seated ? 0.06 * Math.sin(t * 0.23 + p) : 0), k(0.04 * Math.sin(t * 0.8 + p)), 0);
    upper.position.x = k(f.seated ? 0 : 0.02 * Math.sin(t * 0.3 + p));
    neck.rotation.set(0, 0, 0);
    if (a?.kind === 'turn') {
      // turning on the spot in two steps, a foot at each: lifted, turned the whole way round and set
      // down, never sliding (the first foot leads, the other follows); the body turning smoothly through
      // it all, a little behind the leading foot
      const dA = a.yaw1 - f.yaw, st = Math.min(1, Math.floor(u * 2)), ph = u * 2 - st;
      for (const i of [0, 1]) feetYaw[i] = dA * (st > i ? 1 : st === i ? ease((ph - 0.2) / 0.6) : 0);
      lift[st] = 0.06 * env(ph, 0, 0.2, 0.8, 1); // up before it moves, down once it has
      bob = 0.015 * Math.sin(Math.PI * ph);
      yaw += dA * ease((u - 0.06) / 0.94);
    } else if (a?.kind === 'look') {
      // the torso turned to look over one shoulder, then the other, the head turning further, the arms
      // swinging with it
      const c = a.side * lookCurve(u);
      twist += c * (f.seated ? 0.5 : 0.6); neck.rotation.z = c * 0.6; swing = c;
    } else if (a?.kind === 'wipe' || a?.kind === 'warm' || a?.kind === 'rub') {
      neck.rotation.x = 0.12 * env(u, 0, 0.2, 0.8, 1);
    } else if (a?.kind === 'scratch') {
      neck.rotation.y = a.side * 0.12 * env(u, 0, 0.25, 0.75, 1); neck.rotation.x = -0.1 * env(u, 0, 0.25, 0.75, 1);
    }
    // too hot (an episode of it): deep breaths, the body rising and falling, faster and deeper the
    // hotter; too cold: a shiver, quick and small, stronger the colder; each eased in and out
    // (each rate set by how uncomfortable, kf, and timed from the episode's start, tau; only its strength
    // eased in and out, so the movement never races)
    const kf = Math.abs(f.feel || 0), w = a?.ep ? env(u, 0, 0.15, 0.85, 1) : 0, tau = a ? t - a.t0 : 0;
    const hot = HOT.has(a?.kind) && f.feel > 0 ? kf * w : 0, cold = COLD.has(a?.kind) && f.feel < 0 ? kf * w : 0; // (none once the other way)
    let shrug = 0;
    if (hot > 0) {
      // slow deep breaths (one every 2.2 s, to 1.25 s the hotter): the shoulders, torso and hands rising
      // and falling, the head held where it is
      const b = 0.5 - 0.5 * Math.cos(tau * Math.PI * 2 * (0.45 + 0.35 * kf));
      shrug = (0.015 + 0.035 * kf) * w * b;
    }
    if (cold > 0) {
      const j = (q) => Math.sin(tau * q + p) * Math.sin(tau * q * 0.73 + 1.3 * p), q = 38 + 20 * kf;
      upper.position.x += (0.002 + 0.006 * cold) * j(q); upper.position.y += (0.001 + 0.004 * cold) * j(q * 0.83);
      twist += 0.02 * cold * j(q * 0.66); neck.rotation.y += 0.035 * cold * j(q * 1.1);
      bob -= 0.02 * cold; // hunched
    }
    upper.rotation.z = twist;
    upper.position.z = f.uz + bob + shrug;
    neck.position.z = 0.58 - shrug;
    g.rotation.z = yaw;
    // the feet: where each has turned to, about the figure's centre, in the figure's (turned) frame
    f.feet.forEach((m, i) => { const r = m.userData.rest, d = f.yaw + feetYaw[i] - yaw, c = Math.cos(d), s = Math.sin(d); m.position.set(r.x * c - r.y * s, r.x * s + r.y * c, r.z + lift[i]); });
    upper.updateMatrix();
    for (const { s, rest, m } of f.hands) {
      // at rest (standing: as the torso holds it, swung forward or back while looking round)
      if (f.seated) { handAt.copy(rest); handAt.z += shrug; }
      else handAt.set(rest.x + Math.abs(swing) * s * 0.03, rest.y - swing * s * 0.14, rest.z + Math.abs(swing) * 0.03).applyMatrix4(upper.matrix);
      if (a?.kind === 'scratch' && s === a.side) {
        // raised to the side of the head, scratching
        scratchAt.set(s * 0.135, 0.05 + 0.01 * Math.sin(t * 13), 0.74 + 0.012 * Math.sin(t * 17)).applyMatrix4(upper.matrix);
        handAt.lerp(scratchAt, env(u, 0, 0.22, 0.78, 1));
      } else if (a?.kind === 'wipe' && s === a.side) {
        // the back of the hand drawn across the forehead, twice, the head bowed a little
        const w = env(u, 0, 0.2, 0.8, 1), q = Math.min(1, Math.max(0, (u - 0.2) / 0.6));
        scratchAt.set(s * 0.09 * Math.cos(q * Math.PI * 2), 0.15, 0.71 + 0.01 * Math.sin(q * Math.PI * 4)).applyMatrix4(upper.matrix);
        handAt.lerp(scratchAt, w);
      } else if (a?.kind === 'warm') {
        // both hands up in front of the mouth, rubbed together, shaking with the cold
        const e = env(u, 0, 0.15, 0.85, 1), r = Math.sin(tau * (10 + 8 * kf) + (s > 0 ? 0 : Math.PI));
        scratchAt.set(s * (0.035 + 0.02 * r), 0.2, 0.6 + 0.012 * r).applyMatrix4(upper.matrix);
        handAt.lerp(scratchAt, e);
      } else if (a?.kind === 'rub') {
        // arms crossed, each hand on the other shoulder's upper arm, rubbing it up and down, the two in turn
        const e = env(u, 0, 0.18, 0.82, 1), r = Math.sin(tau * (7 + 5 * kf) + (s > 0 ? 0 : Math.PI));
        // (at the outside of the other shoulder, the torso being 0.44 m across; swung out in front on the
        // way, never through the body)
        scratchAt.set(-s * 0.255, 0.04 + (s > 0 ? 0.03 : 0), 0.4 + 0.05 * r).applyMatrix4(upper.matrix);
        handAt.lerp(scratchAt, e);
        fwd.set(0, 0.6 * e * (1 - e), 0).applyMatrix3(turn.setFromMatrix4(upper.matrix));
        handAt.add(fwd);
      } else if (a?.kind === 'type') {
        // typing: each hand bouncing on the table at its own beat, drifting along it
        const w = env(u, 0, 0.05, 0.95, 1), b = Math.sin(t * 11 + (s > 0 ? 0 : 2.1)) * (0.6 + 0.4 * Math.sin(t * 2.3 + s));
        handAt.z += 0.035 * Math.max(0, b) * w; handAt.x += 0.025 * Math.sin(t * 0.9 + s * 1.7) * w;
      }
      m.position.copy(handAt);
    }
  }
  // the actions open to f: standing, seated at a table, or seated alone
  acts(f) { return ACTS[!f.seated ? 'standing' : f.desk ? 'desk' : 'seated']; }
  // An episode of discomfort to come next (f.queued), by chance as likely as f is uncomfortable
  // (|feel|, 0 to 1): after a short pause, the usual actions put back until it is over.
  queue(f, t) {
    const k = Math.abs(f.feel || 0);
    f.queued = null;
    if (k < 0.02 || Math.random() >= k) return;
    f.queued = pick(EPISODES[f.feel > 0 ? 'hot' : 'cold']);
    f.next = Math.min(f.next, t + within([0.4, 1.2]));
  }

  // Fittings: a ceiling panel just under the ceiling; a suspended one hung on two cables; a floor lamp.
  fitting(L, x, y, look, level = null) {
    const o = this.view.origin || [0, 0, 0], g = new THREE.Group(), t = LIGHT_TYPES[L.type] || LIGHT_TYPES.ceiling;
    g.position.set(x - o[0], y - o[1], L.z - o[2]);
    g.rotation.z = Math.atan2(L.box.u[1], L.box.u[0]);
    const dim = level == null ? null : this.mat[`lv${Math.round(Math.max(0, Math.min(1, level)) * LEVELS)}`];
    const glow = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : dim || this.mat.lit;
    if (L.type === 'floor') {
      const h = L.height ?? t.height, pole = this.part(G.pole, this.mat.metal, 0, 0, h / 2, g);
      pole.rotation.x = Math.PI / 2; pole.scale.y = h;
      this.part(G.base, this.mat.metal, 0, 0, 0.015, g).rotation.x = Math.PI / 2;
      const shade = new THREE.CylinderGeometry(0.12, Math.max(0.15, L.w / 2), 0.25, 10, 1, true);
      shade.userData.curved = true;
      this.part(shade, look || dim ? glow : this.mat.shade, 0, 0, h, g).rotation.x = Math.PI / 2;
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
    const wood = look === 'sel' ? this.mat.sel : look === 'ghost' ? this.mat.ghost : this.mat.white, chair = wood;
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
  // lit: how lit each fitting is (occupancy.js lightsAt: 'l<id>.<k>' -> 0..1), or null: all lit
  update(state, figures, selected = null, ghost = null, lit = null) {
    for (const c of [...this.group.children]) { this.group.remove(c); c.traverse((x) => { if (x.geometry && !x.isSprite && !shared.has(x.geometry)) x.geometry.dispose(); }); }
    this.objects = [];
    const o = this.view.origin || [0, 0, 0];
    const put = (g, figure = null, name = null, kind = 'people') => { this.group.add(g); g.updateMatrixWorld(true); this.objects.push({ g, box: new THREE.Box3().setFromObject(g), figure, name, kind }); };
    const draw = (st, lookOf) => {
      this.mat = this.mats.people;
      for (const p of figures(st)) {
        const look = lookOf(p.name), f = this.figure(p.seated, look, p.chair !== false, p.desk ?? null, look ? null : this.tintOf?.(p.key) ?? null);
        f.key = p.key;
        f.feel = this.feelOf?.(p.key) ?? 0;
        f.g.position.set(p.x - o[0], p.y - o[1], p.z - o[2]);
        f.g.rotation.z = p.yaw;
        f.yaw = p.yaw; f.phase = p.phase;
        this.pose(f, null);
        put(f.g, f, lookOf === ghostLook ? null : p.name);
        if (!look) this.icon(f); // (after its box is taken: the sign is not part of it)
      }
      this.mat = this.mats.lights;
      for (const L of st.lights) { const look = lookOf(`light:${L.id}`); fittings(L).forEach(([x, y], k) => put(this.fitting(L, x, y, look, st === state ? lit?.get(`l${L.id}.${k}`) ?? null : null), null, st === state ? `light:${L.id}` : null, 'lights')); }
      this.mat = this.mats.furn;
      for (const F of st.furniture || []) { const look = lookOf(`furn:${F.id}`); for (const [x, y] of fittings(F)) put(this.piece(F, x, y, look), null, st === state ? `furn:${F.id}` : null, 'furn'); }
      this.mat = this.mats.people;
    };
    draw(state, (n) => (n === selected ? 'sel' : null));
    if (ghost) draw(ghost, ghostLook);
    this.capKey = '';
    this.clip();
    this.animate(this.objects.length > 0);
    this.view.render();
  }

  // What of the people, furniture and lights is under the pointer (e: a pointer event on the view):
  // { name ('crowd:3', 'furn:1', 'light:2'), distance (along the ray, as View3D.hitAt's) }, the nearest
  // shown (not hidden by a clipping plane, nor cut away), or null.
  hitAt(e) {
    const v = this.view, live = this.objects.filter((ob) => ob.name && ob.g.visible);
    if (!live.length || !this.group.visible) return null;
    const r = v.renderer.domElement.getBoundingClientRect(), ray = (this.ray ||= new THREE.Raycaster());
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), v.camera);
    let best = null;
    for (const ob of live) {
      if (!ray.ray.intersectsBox(ob.box)) continue;
      ob.g.updateMatrixWorld(true); // (as it stands now: moved since it was last drawn)
      for (const h of ray.intersectObject(ob.g, true)) {
        if (best && h.distance >= best.distance) break;
        let shown = true;
        for (let o = h.object; o && o !== ob.g; o = o.parent) if (!o.visible) { shown = false; break; }
        if (!shown || (this.layers.cutPlans ? v.sections.removed(h.point) : v.sections.planes.some((p) => !p.off && Math.abs(frameOf(p).n.z) <= 0.7 && removes(p, h.point)))) continue;
        best = { name: ob.name, distance: h.distance, key: ob.figure?.key ?? null };
        break;
      }
    }
    return best;
  }
  // The places (keys) of the people shown: not those a clipping plane takes away whole.
  shownKeys() { this.clip(); return new Set(this.objects.filter((ob) => ob.figure && ob.g.visible).map((ob) => ob.figure.key)); }
  // The outline of all that is drawn of one (its name): one box about all its pieces shown (a crowd or
  // an array as a whole), and the person pointed at (key) in a box of their own, as segment ends (view
  // coordinates).
  edgesOf(name, key = null, alone = false) { // (alone: the person's box only, not their array's)
    const box = new THREE.Box3(), pos = [];
    const edges = ({ min: a, max: b }) => {
      const c = (k) => [k & 1 ? b.x : a.x, k & 2 ? b.y : a.y, k & 4 ? b.z : a.z];
      for (const [i, j] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) pos.push(...c(i), ...c(j));
    };
    for (const ob of this.objects) if (ob.name === name && ob.g.visible) box.union(ob.box);
    if (box.isEmpty()) return pos;
    if (!alone) edges(box);
    const one = key != null && this.objects.find((ob) => ob.name === name && ob.figure?.key === key);
    if (one) { // (their body as it stands now, not their chair)
      one.g.updateMatrixWorld(true);
      const b = new THREE.Box3();
      for (const m of one.figure.body) b.expandByObject(m);
      if (!b.isEmpty()) edges(b.expandByScalar(0.04));
    }
    return pos;
  }

  // The sign over a figure's head as it is now (iconOf: a face in five steps and a thermometer), the face
  // centred over the head, facing the camera, signSize() metres tall (the face), so it grows as the
  // view comes nearer; hidden behind walls as the figure is, and with it (signShown).
  icon(f) {
    const ic = this.iconOf?.(f.key) ?? null, key = ic ? `${ic.kind}|${Math.round(ic.level * 24)}|${ic.hex}` : '';
    if (key === (f.iconKey || '')) return;
    f.iconKey = key;
    if (f.icon) { f.g.remove(f.icon); f.icon = null; }
    if (!ic) return;
    // Two drawings, as the people have (firstPass, secondPass): the first only marks the stencil where the
    // sign is seen at its own depth (not behind a wall or the poche); the second draws it there, depth
    // tested in the nearest range (nearDepth) with the people, furniture and lights drawn over the cuts,
    // so it hides behind those in front of it and never behind those beyond it.
    let m = this.iconMats.get(key);
    if (!m) {
      const tex = new THREE.CanvasTexture(thermoCanvas(ic.kind, Math.round(ic.level * 24) / 24, ic.hex));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      const mark = new THREE.SpriteMaterial({ map: tex, alphaTest: 0.05, transparent: true, depthTest: true, depthWrite: false, colorWrite: false,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
      const draw = new THREE.SpriteMaterial({ map: tex, alphaTest: 0.05, transparent: true, depthTest: true, depthWrite: true,
        stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.KeepStencilOp, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp });
      draw.onBeforeCompile = nearDepth; draw.customProgramCacheKey = () => 'signnear';
      // (not drawn over the cuts: the first drawn as any other, as the people are then)
      mark.colorWrite = !this.layers.onTop; draw.visible = this.layers.onTop;
      m = [mark, draw];
      this.iconMats.set(key, m);
    }
    const sp = new THREE.Sprite(m[0]), near = new THREE.Sprite(m[1]);
    sp.center.set(ANCHOR[0], 1 - ANCHOR[1]); // (the bottom of its face on the point just over the head)
    near.center.copy(sp.center);
    sp.position.set(0, 0, f.uz + 0.69 + 0.12);
    sp.onBeforeRender = () => {
      const h = ((this.signSize?.() ?? 0.4) * BOX[1]) / FACE_H;
      if (Math.abs(sp.scale.y - h) > 1e-6) { sp.scale.set((h * BOX[0]) / BOX[1], h, 1); sp.updateMatrixWorld(); }
    };
    sp.renderOrder = 1; near.renderOrder = 4; // (marked before the cuts' fills, as the people are, so a fill in front does not hide it; drawn after them, with the people)
    sp.add(near);
    near.raycast = () => {};
    near.userData.noSection = true;
    sp.raycast = () => {}; // (picked by the figure, not its sign)
    sp.userData.noSection = true; // (not cut itself: shown while the head under it is, signShown)
    f.icon = sp;
    f.g.add(sp);
    sp.visible = this.signShown(sp);
  }
  // A sign shows while the head under it does: not where its figure is hidden, nor past a clipping plane
  // that cuts the figure (a section; a plan cut only where they are set to be cut by it).
  signShown(sp) {
    if (!sp.parent?.visible) return false;
    const v = this.view, at = sp.getWorldPosition(SIGN_AT);
    return !(this.layers.cutPlans ? v.sections?.removed?.(at) : (v.sections?.planes || []).some((p) => !p.off && Math.abs(frameOf(p).n.z) <= 0.7 && removes(p, at)));
  }

  // A colour's material for people (and its second drawing), patched as the others are.
  tinted(hex) {
    let m = this.tints.get(hex);
    if (m) return m;
    m = firstPass(new THREE.MeshLambertMaterial({ color: hex, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    const t = secondPass(m);
    this.view.sections.patch(m, -1, (s) => { keepPlans(s); contourShader(s); }); m.customProgramCacheKey = () => 'sec-1occ';
    this.view.sections.patch(t, -1, (s) => { nearDepth(s); keepPlans(s); contourShader(s); }); t.customProgramCacheKey = () => 'sec-1occnear';
    t.visible = this.layers.onTop;
    this.twin.set(m, t);
    this.tints.set(hex, m);
    this.fadeMats(); // (at the people's opacity)
    return m;
  }
  // The people shown in their colours again (tintOf), without drawing them again.
  retint() {
    for (const ob of this.objects) {
      const f = ob.figure;
      if (!f || f.look) continue;
      f.feel = this.feelOf?.(f.key) ?? 0;
      this.icon(f);
      const hex = this.tintOf?.(f.key) ?? null, m = hex ? this.tinted(hex) : this.mats.people.white;
      if (m === f.bodyMat) continue;
      f.bodyMat = m;
      for (const o of f.body) { o.material = m; o.userData.twin.material = this.twin.get(m); }
    }
    this.view.render();
  }

  // Each person or fitting hidden once all of it lies beyond a clipping plane (within its bounds): a plan
  // cut's only way to hide them (keepPlans).
  // The plan cuts coloured by the air (their slices drawn), the first CT_N, given to the contours
  contours() {
    const L = this.layers, list = L.contour ? (this.view.sections?.planes || []).filter((p) => !p.off && Math.abs(frameOf(p).n.z) > 0.7).slice(0, CT_N) : [];
    for (let i = 0; i < CT_N; i++) {
      const p = list[i], s = p?.slice;
      CT[`ctOn${i}`].value = p ? 1 : 0;
      CT[`ctK${i}`].value = s?.texture ? 0 : 1; // (black: the cut shows no data)
      if (!p) { CT[`ctTex${i}`].value = null; continue; }
      const f = frameOf(p);
      CT[`ctO${i}`].value.copy(f.o); CT[`ctN${i}`].value.copy(f.n);
      if (!s?.texture) { CT[`ctTex${i}`].value = null; continue; }
      CT[`ctS${i}`].value.copy(s.start); CT[`ctU${i}`].value.copy(s.u); CT[`ctV${i}`].value.copy(s.v);
      CT[`ctSize${i}`].value.set(s.W * s.step, s.H * s.step); CT[`ctTex${i}`].value = s.texture;
    }
  }

  clip() {
    this.contours();
    const L = this.layers, planes = (this.view.sections?.planes || []).filter((p) => !p.off);
    const corner = new THREE.Vector3();
    for (const ob of this.objects) {
      let gone = !(L.on && L[ob.kind]?.on !== false);
      for (const p of gone ? [] : planes) {
        let all = true;
        for (let k = 0; k < 8 && all; k++) {
          corner.set(k & 1 ? ob.box.max.x : ob.box.min.x, k & 2 ? ob.box.max.y : ob.box.min.y, k & 4 ? ob.box.max.z : ob.box.min.z);
          if (!removes(p, corner)) all = false;
        }
        if (all) { gone = true; break; }
      }
      ob.g.visible = !gone;
      if (ob.figure?.icon) ob.figure.icon.visible = this.signShown(ob.figure.icon);
    }
    this.cut(planes);
  }

  // Where a section plane passes through people, furniture or lights (a plan cut passes them by): each
  // part's cut filled white and outlined (in the plane's bounds), redrawn when the planes or what is
  // drawn change. A person cut holds still.
  cut(on = (this.view.sections?.planes || []).filter((p) => !p.off)) {
    const all = this.view.sections?.planes || [], planes = on.filter((p) => this.layers.cutPlans || Math.abs(frameOf(p).n.z) <= 0.7); // (the plan cuts only where they cut them)
    const key = JSON.stringify(planes.map((p) => [p.o, p.q, p.b, p.flip]));
    if (key === this.capKey) return;
    this.capKey = key;
    for (const o of [...this.capGroup.children]) { o.geometry?.dispose(); this.capGroup.remove(o); }
    for (const ob of this.objects) ob.cut = false;
    const corner = new THREE.Vector3(), tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    for (const p of planes) {
      const i = all.indexOf(p), f = frameOf(p), rect = p.b, fill = [], edges = [];
      for (const ob of this.objects) {
        if (!ob.g.visible) continue;
        // its box on both sides of the plane, and within its bounds
        let lo = Infinity, hi = -Infinity, u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
        for (let k = 0; k < 8; k++) {
          corner.set(k & 1 ? ob.box.max.x : ob.box.min.x, k & 2 ? ob.box.max.y : ob.box.min.y, k & 4 ? ob.box.max.z : ob.box.min.z).sub(f.o);
          const d = corner.dot(f.n), pu = corner.dot(f.u), pv = corner.dot(f.v);
          lo = Math.min(lo, d); hi = Math.max(hi, d); u0 = Math.min(u0, pu); u1 = Math.max(u1, pu); v0 = Math.min(v0, pv); v1 = Math.max(v1, pv);
        }
        if (!(lo < 0 && hi > 0) || u1 < rect[0] || u0 > rect[1] || v1 < rect[2] || v0 > rect[3]) continue;
        const fg = ob.figure;
        if (fg && !ob.cut) this.pose(fg, null);
        ob.cut = true;
        ob.g.updateMatrixWorld(true);
        ob.g.traverse((m) => {
          if (!m.isMesh || !m.userData.part) return;
          const geo = m.geometry, pos = geo.attributes.position, idx = geo.index, n = idx ? idx.count : pos.count, tris = new Float32Array(n * 3);
          for (let t = 0; t < n; t += 3) for (let c = 0; c < 3; c++) { tri[c].fromBufferAttribute(pos, idx ? idx.getX(t + c) : t + c).applyMatrix4(m.matrixWorld); tris.set([tri[c].x, tri[c].y, tri[c].z], (t + c) * 3); }
          const segs = cutSolid(tris, f);
          if (!segs.length) return;
          for (const loop of chain(segs)) {
            if (loop.length < 3) continue;
            let faces;
            try { faces = THREE.ShapeUtils.triangulateShape(loop, []); } catch { continue; }
            for (const t of faces) for (const piece of clipPolygon(t.map((k) => loop[k]), rect)) fill.push(piece);
          }
          for (const [a, b] of segs) { const c = clipSegment(a, b, rect); if (c) edges.push(c); }
        });
      }
      if (!fill.length && !edges.length) continue;
      const m = this.capMaterials(i), to3 = (q) => f.o.clone().addScaledVector(f.u, q.x).addScaledVector(f.v, q.y);
      const add = (o, mat, order) => { const t = new (o.isMesh ? THREE.Mesh : THREE.LineSegments)(o.geometry, mat); o.renderOrder = order[0]; t.renderOrder = order[1]; o.add(t); this.capGroup.add(o); };
      if (fill.length) {
        const pts = [];
        for (const poly of fill) for (let k = 1; k + 1 < poly.length; k++) pts.push(to3(poly[0]), to3(poly[k]), to3(poly[k + 1]));
        add(new THREE.Mesh(new THREE.BufferGeometry().setFromPoints(pts), m.fill), m.fill2, [1, 6]);
      }
      if (edges.length) add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(edges.flatMap(([a, b]) => [to3(a), to3(b)])), m.edge), m.edge2, [1, 7]);
    }
    this.view.render();
  }

  // The cut's materials in plane i (made once): its fill and outline, each drawn twice as the parts are
  capMaterials(i) {
    let m = this.capMats.get(i);
    if (m) return m;
    const fill = firstPass(new THREE.MeshBasicMaterial({ color: WHITE, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }));
    const edge = firstPass(new THREE.LineBasicMaterial({ color: EDGE }));
    m = { fill, fill2: secondPass(fill), edge, edge2: secondPass(edge) };
    m.fill2.visible = m.edge2.visible = this.layers.onTop;
    for (const [k, x] of Object.entries(m)) { this.view.sections.patch(x, i, (s) => { if (k.endsWith('2')) nearDepth(s); keepPlans(s); }); x.customProgramCacheKey = () => `sec${i}occ${k}`; }
    this.capMats.set(i, m);
    return m;
  }

  // Idle movement and actions (pose), about 12 frames a second while anything is shown (25 while
  // someone is acting), each person at their own pace; the clipping test again about four times a
  // second (planes move).
  animate(on) {
    if (!on) { cancelAnimationFrame(this.timer); this.timer = 0; return; }
    if (this.timer) return;
    let last = 0, lastClip = 0, busy = false;
    const frame = (now) => {
      this.timer = requestAnimationFrame(frame);
      if (now - last < (busy ? 40 : 80) || document.hidden || !this.group.visible) return;
      last = now;
      if (now - lastClip > 250) { lastClip = now; this.clip(); }
      const t = now / 1000;
      busy = false;
      this.contours(); // (the slices redrawn as the air moves)
      for (const { figure: f, cut } of this.objects) {
        if (!f || cut) continue;
        this.pose(f, t);
        busy ||= !!f.act;
      }
      this.view.render();
    };
    this.timer = requestAnimationFrame(frame);
  }

  setVisible(on) { this.group.visible = on; this.capGroup.visible = on; this.view.render(); }
  // Display settings ▸ Objects changed (see the constructor's layers)
  setLayers(L) {
    this.layers = { ...this.layers, ...L };
    OCC.occCut.value = this.layers.cutPlans ? 1 : 0;
    const top = this.layers.onTop;
    for (const t of this.twin.values()) t.visible = top; // (the second drawings: over the cuts' fills)
    for (const m of this.capMats.values()) for (const k of ['fill2', 'edge2']) m[k].visible = top;
    for (const [mark, draw] of this.iconMats.values()) { mark.colorWrite = !top; draw.visible = top; } // (the signs as their people)
    this.fadeMats();
    this.capKey = '';
    this.clip();
  }
  // each kind's materials (and their second drawings) at its opacity times all of theirs
  fadeMats() {
    const L = this.layers, set = (m, k) => {
      m.userData.op0 ??= m.opacity; m.userData.tr0 ??= m.transparent;
      m.opacity = m.userData.op0 * k;
      const tr = m.userData.tr0 || k < 1;
      if (tr !== m.transparent) { m.transparent = tr; m.needsUpdate = true; }
    };
    for (const [kind, mats] of Object.entries(this.mats)) {
      const k = L.op * (L[kind]?.op ?? 1);
      for (const m of Object.values(mats)) { set(m, k); set(this.twin.get(m), k); }
      if (kind === 'people') for (const m of this.tints.values()) { set(m, k); set(this.twin.get(m), k); }
    }
    this.view.render();
  }
  dispose() { this.animate(false); this.view.scene.remove(this.group); this.view.scene.remove(this.capGroup); }
}
