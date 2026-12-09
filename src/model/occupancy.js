// People and lights drawn into rooms (PLAN.md, Designing with people, furniture and loads, sections 2
// and 5). A draft of the drawing tools: people scattered within a boundary drawn in plan, lights placed
// singly or as arrays. Not yet written to EnergyPlus or given to the room air; their heat is counted.
//
// state: { crowds: [Crowd], lights: [Light], furniture: [Furniture], lib: [Preset], next }
// Crowd { id, level, z (floor height, m), shape, count, posture: 'seated' | 'standing' | 'mixed',
//   activity (a key of ACTIVITIES: what they are doing), seed, buffer (m: kept this far in from the boundary) }
// Light { id, level, z, ceiling (m, under the room's ceiling build-up), type (a key of LIGHT_TYPES),
//   watts (each), w, d (m, each fitting), box: { c: [x, y], u: [ux, uy] (its first direction, a unit
//   vector), bw, bh (m; 0 for a single fitting) }, arr: { x, y } }, each direction set out as a window
//   array is (the facade-windows skill): { by: 'number' | 'spacing', n, sp (m), just: 'start' | 'centre' | 'end' }
// Furniture { id, level, z, preset, kind: 'chair' | 'table', w, d, h, seats, sides, activity, box, arr, confine? }:
//   laid out as a light array is; its sizes, seats and activity (what those at it are doing) its preset's.
// Preset { id, cat: 'light' | 'furniture', name, kind, w, d, ... , own (made here, not a default) }:
//   the library. Every light or piece of furniture names one and carries a copy of its figures; a
//   preset changed changes them all (presets are linked, as the shading tool's library is).
// A shape, in model coordinates: { kind: 'rect' | 'ellipse', c, u, hw, hh } (a centre, the direction of
// its first half-width hw, hh square to it) or { kind: 'poly', pts }.

// People, furniture and lights drawn, kept with a model ({ Populate: { crowds, lights, furniture, next } }):
// read into the drawing on opening (tools/populated-example.mjs writes one); EnergyPlus never sees it.
export const POPULATE_TYPE = 'NVV:Populate';
export const newOccupancy = () => ({ crowds: [], lights: [], furniture: [], lib: PRESETS.map((p) => ({ ...p })), next: 1, configs: [], zoneCfg: {}, keys: [] });

// ----- Zone configurations (PLAN.md, Zone configurations) -----
// A zone's people, furniture and lights kept under a name: { id, name, zone, items: { crowds, furniture,
// lights } }, in state.configs; state.zoneCfg[zone] the one the zone was last saved as or opened from.
// zoneOf(it): the zone an item belongs to (its parent zone; a light array's is the page's to say).
const CFG_KINDS = ['crowds', 'furniture', 'lights'];
const cfgClone = (x) => JSON.parse(JSON.stringify(x));
export function zoneItems(state, zone, zoneOf = (it) => it.zone) {
  const out = {};
  for (const k of CFG_KINDS) out[k] = (state[k] || []).filter((it) => zoneOf(it) === zone).map(cfgClone);
  return out;
}
// what a zone holds, as a key: the items without their ids (opened again, they take new ones)
const canonical = (v) => (Array.isArray(v) ? v.map(canonical) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canonical(v[k])])) : v);
export const itemsKey = (items) => JSON.stringify(CFG_KINDS.map((k) => (items[k] || []).map(({ id, ...rest }) => canonical(rest))));
// The zone's items saved as a new configuration (named, else "Configuration n" by the zone's count); its id.
export function saveConfig(state, zone, name = '', zoneOf) {
  state.configs ||= []; state.zoneCfg ||= {};
  const n = state.configs.filter((c) => c.zone === zone).length + 1;
  const cfg = { id: state.next++, name: name || `Configuration ${n}`, zone, items: zoneItems(state, zone, zoneOf) };
  state.configs.push(cfg);
  state.zoneCfg[zone] = cfg.id;
  return cfg.id;
}
// A configuration made what its zone holds now (Save).
export function overwriteConfig(state, id, zoneOf) {
  const cfg = state.configs?.find((c) => c.id === id);
  if (!cfg) return false;
  cfg.items = zoneItems(state, cfg.zone, zoneOf);
  (state.zoneCfg ||= {})[cfg.zone] = id;
  return true;
}
// A configuration opened in its zone: the zone's items now taken out, copies of its own put in (new ids).
export function openConfig(state, id, zoneOf = (it) => it.zone) {
  const cfg = state.configs?.find((c) => c.id === id);
  if (!cfg) return false;
  openItems(state, cfg.zone, cfg.items, zoneOf);
  (state.zoneCfg ||= {})[cfg.zone] = id;
  return true;
}
// A zone given items (a configuration's, or a keyframe's own): its items now taken out, copies put in (new ids).
export function openItems(state, zone, items, zoneOf = (it) => it.zone) {
  for (const k of CFG_KINDS) {
    state[k] = (state[k] || []).filter((it) => zoneOf(it) !== zone);
    for (const it of items?.[k] || []) state[k].push({ ...cfgClone(it), id: state.next++ });
  }
}
export function deleteConfig(state, id) {
  const cfg = state.configs?.find((c) => c.id === id);
  if (!cfg) return false;
  state.configs = state.configs.filter((c) => c !== cfg);
  if (state.zoneCfg?.[cfg.zone] === id) delete state.zoneCfg[cfg.zone];
  for (const k of state.keys || []) if (k.cfg === id) { k.items = cfgClone(cfg.items); k.cfg = null; } // (its keyframes keep what it held)
  return true;
}
// ----- keyframes: each zone's own track of configurations through the year -----
// state.keys: [{ id, zone, h, cfg, items }], h the hour of the year (0-8759, hour 0 of day 1 the first):
// a configuration (cfg), or what the zone held when it was keyframed, not saved (items, cfg null). From
// a keyframe's hour the zone holds it until the zone's next keyframe; before its first, its last (the
// year round). **own**
export const keysOf = (state, zone) => (state.keys || []).filter((k) => k.zone === zone && !k.wins).sort((a, b) => a.h - b.h);
export function keyAt(state, zone, h) {
  const ks = keysOf(state, zone);
  if (!ks.length) return null;
  for (let i = ks.length - 1; i >= 0; i--) if (ks[i].h <= h) return ks[i];
  return ks[ks.length - 1];
}
// A zone keyframed at hour h to a configuration, or to items of its own (one there already given it); its id.
export function setKey(state, zone, h, cfg, items = null) {
  state.keys ||= [];
  let k = state.keys.find((x) => x.zone === zone && x.h === h && !x.wins);
  if (!k) { k = { id: state.next++, zone, h }; state.keys.push(k); }
  k.cfg = items ? null : cfg;
  if (items) k.items = cfgClone(items); else delete k.items;
  return k.id;
}
// ----- window keyframes (PLAN.md, Window keyframes) -----
// In state.keys too, apart from the zone's own: { id, zone, h, wins: { window: amount } }, each window's
// opening at that hour as a share of its fully open (0 shut, 1 fully open). From a keyframe's hour each
// window it names holds that opening until the next of its zone's keyframes that names it; before its
// first, its last (the year round). Doors are keyframed alike, in keyframes of their own (a layer:
// { id, zone, h, wins: { door: amount }, doors: true }). **own**
export const winKeysOf = (state, zone) => (state.keys || []).filter((k) => k.zone === zone && k.wins).sort((a, b) => a.h - b.h);
// A zone's windows (doors: its doors) keyframed at hour h (merged into one of that layer there
// already); its id.
export function setWinKey(state, zone, h, wins, doors = false) {
  state.keys ||= [];
  let k = state.keys.find((x) => x.zone === zone && x.h === h && x.wins && !x.doors === !doors);
  if (!k) { k = { id: state.next++, zone, h, wins: {}, ...(doors ? { doors: true } : {}) }; state.keys.push(k); }
  for (const [n, a] of Object.entries(wins)) k.wins[n] = Math.max(0, Math.min(1, Number(a) || 0));
  return k.id;
}
// A window's keyframe at hour h: { k, amount }, or null where none of its zone's names it.
export function winKeyAt(state, zone, name, h) {
  const ks = winKeysOf(state, zone).filter((k) => name in k.wins);
  if (!ks.length) return null;
  let k = ks[ks.length - 1];
  for (let i = ks.length - 1; i >= 0; i--) if (ks[i].h <= h) { k = ks[i]; break; }
  return { k, amount: k.wins[name] };
}
// Every keyframed window's opening through the year: { window: Float32Array(8760) } (zoneOf: a
// window's zone).
export function winKeyHours(state, zoneOf) {
  const out = {};
  const byWin = new Map();
  for (const k of state.keys || []) if (k.wins) for (const n of Object.keys(k.wins)) (byWin.get(n) || byWin.set(n, []).get(n)).push(k);
  for (const [n, ks0] of byWin) {
    const z = zoneOf(n), ks = ks0.filter((k) => k.zone === z).sort((a, b) => a.h - b.h);
    if (!ks.length) continue;
    const v = new Float32Array(8760);
    let i = -1;
    for (let h = 0; h < 8760; h++) { while (i + 1 < ks.length && ks[i + 1].h <= h) i++; v[h] = (i < 0 ? ks[ks.length - 1] : ks[i]).wins[n]; }
    out[n] = v;
  }
  return out;
}
// what a keyframe puts its zone to
export const keyItems = (state, k) => k.items ?? state.configs?.find((c) => c.id === k.cfg)?.items ?? null;
// Keyframes moved, or copied (copy), dh hours (kept within the year); any other of a zone's where one
// lands taken out. Returns the ids moved or made.
export function shiftKeys(state, ids, dh, copy = false) {
  const mv = (state.keys || []).filter((k) => ids.includes(k.id));
  if (!mv.length || (copy && !dh)) return [];
  const to = mv.map((k) => ({ k, h: Math.max(0, Math.min(8759, Math.round(k.h + dh))) }));
  const slot = (k, h) => `${k.zone}|${h}|${k.wins ? (k.doors ? 'd' : 'w') : 'z'}`, taken = new Set(to.map((t) => slot(t.k, t.h)));
  state.keys = state.keys.filter((x) => (!copy && mv.includes(x)) || !taken.has(slot(x, x.h)));
  return to.map((t) => {
    if (!copy) { t.k.h = t.h; delete t.k.tie; return t.k.id; } // (moved by hand: no longer tied to an event)
    const n = { ...cfgClone(t.k), id: state.next++, h: t.h };
    delete n.tie;
    state.keys.push(n);
    return n.id;
  });
}
// A keyframe moved to hour h (one of its zone's there already taken out).
export function moveKey(state, id, h) {
  const k = state.keys?.find((x) => x.id === id);
  if (!k) return false;
  h = Math.max(0, Math.min(8759, Math.round(h)));
  state.keys = state.keys.filter((x) => x === k || x.zone !== k.zone || x.h !== h || !x.wins !== !k.wins || !x.doors !== !k.doors);
  k.h = h;
  delete k.tie;
  return true;
}
// ----- keyframes tied to a schedule's event (PLAN.md, Zone configurations and keyframes) -----
// A zone keyframed over an event's runs of days (runs: [[a, b], ...], days of the year 0-based, as
// schedrules.js keeps an event's dates): at the start of each run (hour 0 of day a) to cfg or items, and
// at its end (hour 0 of day b + 1, unless that is past the year) back to back ({ cfg } or { items }).
// Each keyframe is tied: tie { s: the schedule, r: the event's id, i: the run, end }. Returns their ids.
export function keyOverEvent(state, zone, s, r, runs, to, back) {
  const ids = [];
  runs.forEach(([a, b], i) => {
    const id0 = setKey(state, zone, a * 24, to.cfg ?? null, to.items ?? null), k0 = state.keys.find((x) => x.id === id0);
    k0.tie = { s, r, i, end: false };
    ids.push(k0.id);
    if ((b + 1) * 24 > 8759 || !back) return;
    const id1 = setKey(state, zone, (b + 1) * 24, back.cfg ?? null, back.items ?? null), k1 = state.keys.find((x) => x.id === id1);
    k1.tie = { s, r, i, end: true };
    ids.push(k1.id);
  });
  return ids;
}
// Tied keyframes moved to their events' dates now (runsOf(tie) -> the event's runs, or null when it is
// gone: the keyframe left where it is, untied). True when any changed.
export function followTies(state, runsOf) {
  let changed = false;
  for (const k of state.keys || []) {
    if (!k.tie) continue;
    const run = runsOf(k.tie)?.[k.tie.i];
    if (!run) { delete k.tie; changed = true; continue; }
    const h = k.tie.end ? (run[1] + 1) * 24 : run[0] * 24;
    if (h > 8759) { delete k.tie; changed = true; continue; }
    if (k.h !== h) { k.h = h; changed = true; }
  }
  return changed;
}
export function deleteKey(state, id) {
  const n = state.keys?.length || 0;
  state.keys = (state.keys || []).filter((k) => k.id !== id);
  return state.keys.length < n;
}
// A zone's configuration now: the one it was saved as or opened from (null: none), and whether what it
// holds has changed since.
export function configStatus(state, zone, zoneOf) {
  const id = state.zoneCfg?.[zone] ?? null, cfg = id == null ? null : state.configs?.find((c) => c.id === id);
  if (!cfg) return { id: null, changed: false };
  return { id, changed: itemsKey(zoneItems(state, zone, zoneOf)) !== itemsKey(cfg.items) };
}

// Metabolic rates for typical tasks, ASHRAE 55-2010 Addendum g, Table 5.2.1.2 (from the ASHRAE
// Handbook - Fundamentals); 1 met = 58.2 W/m2, an adult 1.8 m2 of skin. By the table's groups; a task the
// table gives as a range at its middle (range: its ends). The first six were read from the table; the
// rest (marked read: false) are as the table is recalled, not read again here (METHODS.md).
export const ACTIVITIES = {
  sleeping: { group: 'Resting', label: 'Sleeping', met: 0.7, read: false },
  reclining: { group: 'Resting', label: 'Reclining', met: 0.8, read: false },
  seated: { group: 'Resting', label: 'Seated, quiet', met: 1.0 },
  standing: { group: 'Resting', label: 'Standing, relaxed', met: 1.2 },
  walk09: { group: 'Walking (on the level)', label: 'Walking, 0.9 m/s', met: 2.0, read: false },
  walk12: { group: 'Walking (on the level)', label: 'Walking, 1.2 m/s', met: 2.6, read: false },
  walk18: { group: 'Walking (on the level)', label: 'Walking, 1.8 m/s', met: 3.8, read: false },
  reading: { group: 'Office', label: 'Reading, seated', met: 1.0 },
  writing: { group: 'Office', label: 'Writing', met: 1.0, read: false },
  typing: { group: 'Office', label: 'Typing', met: 1.1 },
  filingSeated: { group: 'Office', label: 'Filing, seated', met: 1.2, read: false },
  filing: { group: 'Office', label: 'Filing, standing', met: 1.4 },
  walking: { group: 'Office', label: 'Walking about', met: 1.7 },
  lifting: { group: 'Office', label: 'Lifting, packing', met: 2.1, read: false },
  cooking: { group: 'Work', label: 'Cooking', met: 1.8, range: [1.6, 2.0], read: false },
  cleaning: { group: 'Work', label: 'House cleaning', met: 2.7, range: [2.0, 3.4], read: false },
  limbs: { group: 'Work', label: 'Seated, heavy limb movement', met: 2.2, read: false },
  sawing: { group: 'Work', label: 'Machine work, sawing (table saw)', met: 1.8, read: false },
  machineLight: { group: 'Work', label: 'Machine work, light (electrical industry)', met: 2.2, range: [2.0, 2.4], read: false },
  machineHeavy: { group: 'Work', label: 'Machine work, heavy', met: 4.0, read: false },
  bags: { group: 'Work', label: 'Handling 50 kg bags', met: 4.0, read: false },
  dancing: { group: 'Leisure', label: 'Dancing, social', met: 3.4, range: [2.4, 4.4], read: false },
  exercise: { group: 'Leisure', label: 'Calisthenics, exercise', met: 3.5, range: [3.0, 4.0], read: false },
  tennis: { group: 'Leisure', label: 'Tennis, singles', met: 3.8, range: [3.6, 4.0], read: false },
  basketball: { group: 'Leisure', label: 'Basketball', met: 6.3, range: [5.0, 7.6], read: false },
};
export const wattsOf = (activity) => (ACTIVITIES[activity]?.met ?? 1) * 58.2 * 1.8;

// The tool's own first assumptions, to be checked against a reference.
export const CLEAR = 0.6; // m: people keep this far from walls
export const SPACING = { standing: 0.65, seated: 0.85 }; // m between people's centres (standing: Vancouver's 0.40 m2 per person)

export const LIGHT_TYPES = {
  ceiling: { label: 'Ceiling', w: 0.6, d: 0.6, watts: 30, spacing: 1.8 },
  suspended: { label: 'Suspended', w: 1.2, d: 0.2, watts: 40, drop: 0.7, spacing: 2.4 },
  floor: { label: 'Floor lamp', w: 0.4, d: 0.4, watts: 20, height: 1.6, spacing: 3 },
};

// The library's starting presets: the tool's own defaults, editable (PLAN.md, Library sidebar).
// Lights: spacing (m) both ways for an array; drop (m below the ceiling), height (a floor lamp's).
// Furniture: h (m, the top), seats and sides (1: one long side, 2: both, 4: the ends too), spX and spY
// (m, an array's spacing along and across).
export const PRESETS = [
  { id: 'ceiling', cat: 'light', name: 'Ceiling light', kind: 'ceiling', w: 0.6, d: 0.6, watts: 30, spacing: 1.8 },
  { id: 'suspended', cat: 'light', name: 'Suspended light', kind: 'suspended', w: 1.2, d: 0.2, watts: 40, drop: 0.7, spacing: 2.4 },
  { id: 'floor', cat: 'light', name: 'Floor lamp', kind: 'floor', w: 0.4, d: 0.4, watts: 20, height: 1.6, spacing: 3 },
  { id: 'chair', cat: 'furniture', name: 'Chair', kind: 'chair', w: 0.5, d: 0.5, h: 0.45, seats: 1, sides: 1, spX: 0.6, spY: 0.9, activity: 'seated' },
  { id: 'desk', cat: 'furniture', name: 'Desk', kind: 'table', w: 1.2, d: 0.6, h: 0.74, seats: 1, sides: 1, spX: 1.2, spY: 1.8, activity: 'seated' },
  { id: 'meeting', cat: 'furniture', name: 'Meeting table', kind: 'table', w: 2.4, d: 1.2, h: 0.74, seats: 6, sides: 2, spX: 3.6, spY: 3.6, activity: 'seated' },
];
const PRESET_KEYS = { light: ['kind', 'w', 'd', 'watts', 'drop', 'height'], furniture: ['kind', 'w', 'd', 'h', 'seats', 'sides'] };
export const presetOf = (state, id) => state.lib?.find((p) => p.id === id) || null;
// A light or piece of furniture given its preset's figures (a light's kind is its type), and a piece of
// furniture its activity (act false: kept, a figure of the preset changed).
export function applyPreset(item, p, act = true) {
  item.preset = p.id;
  for (const k of PRESET_KEYS[p.cat]) if (p[k] !== undefined) item[k === 'kind' && p.cat === 'light' ? 'type' : k] = p[k];
  if (act && p.cat === 'furniture' && ACTIVITIES[p.activity]) item.activity = p.activity;
  return item;
}
// What a crowd's people, or those at a piece of furniture, are doing: its activity, else seated (standing,
// a standing crowd). **own** defaults
export const actOf = (it) => (ACTIVITIES[it?.activity] ? it.activity : it?.posture === 'standing' ? 'standing' : 'seated');
// The seats a table holds, about 700 mm each along a side, at least its preset's length unless sized by hand.
export const SEAT_WIDTH = 0.7;
const perSide = (p) => { const n = Math.max(0, Math.round(p.seats || 0)), ends = p.sides === 4 && n >= 4 ? 2 : 0, long = n - ends; return p.sides === 1 ? long : Math.ceil(long / 2); };
// A preset's figure changed: its seats or sides grow a table to hold them (unless its length was set by
// hand), its length set by hand is kept from then on, and everything made from it follows.
export function setPreset(state, p, key, v) {
  p[key] = v;
  if (key === 'w') p.sized = true;
  if ((key === 'seats' || key === 'sides') && p.kind === 'table' && !p.sized) p.w = Math.max(p.w, perSide(p) * SEAT_WIDTH);
  for (const it of [...(state.lights || []), ...(state.furniture || [])]) if (it.preset === p.id) applyPreset(it, p, key === 'activity');
}
// A copy of a preset, named after it ("Desk 2"), its own.
export function duplicatePreset(state, p) {
  let n = 2;
  const base = p.name.replace(/ \d+$/, '');
  while (state.lib.some((q) => q.name === `${base} ${n}`)) n++;
  let id = `${p.id}-${n}`;
  while (state.lib.some((q) => q.id === id)) id += 'x';
  const q = { ...p, id, name: `${base} ${n}`, own: true };
  state.lib.splice(state.lib.indexOf(p) + 1, 0, q);
  return q;
}
// Where a piece of furniture's seats are, in its own axes from its middle (x along it, y across), and
// the way each sitter faces (radians): a chair is its own seat; a table's are set along its front (and
// back with two sides, and an end each with four), a chair's middle 300 mm out from its edge.
export function seatsOf(f) {
  if (f.kind === 'chair') return [{ x: 0, y: 0, a: Math.PI / 2 }];
  const n = Math.max(0, Math.round(f.seats || 0)), ends = f.sides === 4 && n >= 4 ? 2 : 0, long = n - ends;
  const front = f.sides === 1 ? long : Math.ceil(long / 2), back = long - front, out = [], off = 0.3;
  const row = (k, y, a) => { for (let i = 0; i < k; i++) out.push({ x: -f.w / 2 + (f.w * (i + 0.5)) / k, y, a }); };
  row(front, -f.d / 2 - off, Math.PI / 2);
  row(back, f.d / 2 + off, -Math.PI / 2);
  if (ends) out.push({ x: -f.w / 2 - off, y: 0, a: 0 }, { x: f.w / 2 + off, y: 0, a: Math.PI });
  return out;
}

// A repeatable random sequence (mulberry32), so a crowd keeps its people as it is redrawn.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const insidePoly = (P, [x, y]) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const [xi, yi] = P[i], [xj, yj] = P[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
export const segDist = ([x, y], [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
};
export const polyArea = (P) => Math.abs(P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

// The area loose lines enclose (picked walls and drawn lines, in any order): ends within tol joined,
// lines split where they cross or one ends on another, lines left hanging taken away, and each set of
// joined lines' outer edge kept (a line across an enclosed area divides nothing). Those edges nested
// alternate in and out (even-odd), so a loop inside another is a hole (a donut). Returns the loops
// (polygons) or null when nothing is enclosed.
export function regionOf(segs, tol = 0.05) {
  const S = segs.filter(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) > tol);
  const cuts = S.map(() => [0, 1]);
  const along = (p, [a, b]) => { const r = [b[0] - a[0], b[1] - a[1]], L2 = r[0] * r[0] + r[1] * r[1], t = ((p[0] - a[0]) * r[0] + (p[1] - a[1]) * r[1]) / L2; return { t, d: Math.hypot(a[0] + t * r[0] - p[0], a[1] + t * r[1] - p[1]) }; };
  for (let i = 0; i < S.length; i++) for (let j = i + 1; j < S.length; j++) {
    const [a, b] = S[i], [c, d] = S[j], r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(den) > 1e-12) {
      const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, w = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den;
      if (t > 0 && t < 1 && w > 0 && w < 1) { cuts[i].push(t); cuts[j].push(w); }
    }
    for (const [p, k] of [[c, i], [d, i], [a, j], [b, j]]) { const q = along(p, S[k]); if (q.d < tol && q.t > 0 && q.t < 1) cuts[k].push(q.t); }
  }
  const nodes = [], node = (p) => { const i = nodes.findIndex((n) => Math.hypot(n[0] - p[0], n[1] - p[1]) < tol); if (i >= 0) return i; nodes.push([p[0], p[1]]); return nodes.length - 1; };
  const edges = new Map();
  S.forEach(([a, b], k) => {
    const ts = [...new Set(cuts[k])].sort((x, y) => x - y), at = (t) => node([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]);
    for (let m = 1; m < ts.length; m++) { const u = at(ts[m - 1]), v = at(ts[m]); if (u !== v) edges.set(u < v ? `${u},${v}` : `${v},${u}`, [Math.min(u, v), Math.max(u, v)]); }
  });
  // lines left hanging (an end joined to nothing) taken away, until none are
  let E = [...edges.values()];
  for (;;) {
    const deg = new Map();
    for (const [u, v] of E) { deg.set(u, (deg.get(u) || 0) + 1); deg.set(v, (deg.get(v) || 0) + 1); }
    const keep = E.filter(([u, v]) => deg.get(u) > 1 && deg.get(v) > 1);
    if (keep.length === E.length) break;
    E = keep;
  }
  if (!E.length) return null;
  // faces: from each node the lines in turn anticlockwise; each traversal turns to the next line clockwise
  const adj = new Map(), ang = (u, v) => Math.atan2(nodes[v][1] - nodes[u][1], nodes[v][0] - nodes[u][0]);
  for (const [u, v] of E) { (adj.get(u) || adj.set(u, []).get(u)).push(v); (adj.get(v) || adj.set(v, []).get(v)).push(u); }
  for (const [u, l] of adj) l.sort((x, y) => ang(u, x) - ang(u, y));
  const up = new Map(), root = (x) => { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; };
  for (const [u, v] of E) { const a = root(u), b = root(v); if (a !== b) up.set(a, b); }
  const seen = new Set(), outer = new Map();
  for (const [u0, v0] of E) for (const [s, t] of [[u0, v0], [v0, u0]]) {
    if (seen.has(`${s},${t}`)) continue;
    const cyc = [];
    let u = s, v = t;
    for (let guard = 0; guard < 4 * E.length + 4; guard++) {
      seen.add(`${u},${v}`); cyc.push(u);
      const l = adj.get(v), w = l[(l.indexOf(u) - 1 + l.length) % l.length];
      u = v; v = w;
      if (u === s && v === t) break;
    }
    const P = cyc.map((i) => nodes[i]), A = P.reduce((m, p, i) => { const q = P[(i + 1) % P.length]; return m + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
    const c = root(s);
    if (!outer.has(c) || A < outer.get(c).A) outer.set(c, { A, P });
  }
  const loops = [...outer.values()].filter((o) => o.A < -1e-6).map((o) => o.P.map((p) => [...p]).reverse());
  return loops.length ? loops : null;
}
// The lines a shape is drawn from, for editing it again: a region's own (the lines that crossed it or
// were left hanging too), else its outline's sides.
export const linesOf = (sh) => (sh.kind === 'region' && sh.segs?.length ? sh.segs.map((s) => s.map((p) => [...p])) : loopsOf(sh).flatMap((L) => L.map((p, i) => [[...p], [...L[(i + 1) % L.length]]])));
// A shape's loops: a region's, else its outline.
export const loopsOf = (sh) => (sh.kind === 'region' ? sh.loops : [outline(sh)]);
// Inside a shape (a region's loops alternate in and out).
export const insideShape = (sh, p) => (sh.kind === 'region' ? sh.loops.reduce((n, L) => n + (insidePoly(L, p) ? 1 : 0), 0) % 2 === 1 : insidePoly(outline(sh), p));
// A shape's area (a region's holes taken off).
export function shapeArea(sh) {
  if (sh.kind !== 'region') return polyArea(outline(sh));
  return sh.loops.reduce((s, L, i) => { const depth = sh.loops.filter((M, k) => k !== i && insidePoly(M, L[0])).length; return s + (depth % 2 ? -1 : 1) * polyArea(L); }, 0);
}

// A shape's outline (an ellipse as 48 points; a region's first loop).
export function outline(sh) {
  if (sh.kind === 'region') return sh.loops.reduce((m, L) => (polyArea(L) > polyArea(m) ? L : m), sh.loops[0]).map((p) => [...p]);
  if (sh.kind === 'poly') return sh.pts.map((p) => [...p]);
  const [ux, uy] = sh.u, at = (a, b) => [sh.c[0] + a * ux - b * uy, sh.c[1] + a * uy + b * ux];
  if (sh.kind === 'rect') return [at(-sh.hw, -sh.hh), at(sh.hw, -sh.hh), at(sh.hw, sh.hh), at(-sh.hw, sh.hh)];
  return Array.from({ length: 48 }, (_, i) => { const t = (i / 48) * Math.PI * 2; return at(sh.hw * Math.cos(t), sh.hh * Math.sin(t)); });
}
export const centreOf = (sh) => {
  if (sh.kind === 'region') { const P = sh.loops.flat(), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]); return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]; }
  if (sh.kind !== 'poly') return [...sh.c];
  const P = sh.pts;
  return [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
};
// A shape moved by d, or turned by a (rad) about point o.
export function moveShape(sh, d) {
  const M = (p) => [p[0] + d[0], p[1] + d[1]];
  if (sh.kind === 'region') return { ...sh, loops: sh.loops.map((L) => L.map(M)), ...(sh.segs && { segs: sh.segs.map((s) => s.map(M)) }) };
  if (sh.kind === 'poly') return { ...sh, pts: sh.pts.map(M) };
  return { ...sh, c: M(sh.c) };
}
export function turnShape(sh, a, o) {
  const c = Math.cos(a), s = Math.sin(a), T = (p) => [o[0] + (p[0] - o[0]) * c - (p[1] - o[1]) * s, o[1] + (p[0] - o[0]) * s + (p[1] - o[1]) * c];
  if (sh.kind === 'region') return { ...sh, loops: sh.loops.map((L) => L.map(T)), ...(sh.segs && { segs: sh.segs.map((s) => s.map(T)) }) };
  if (sh.kind === 'poly') return { ...sh, pts: sh.pts.map(T) };
  return { ...sh, c: T(sh.c), u: [sh.u[0] * c - sh.u[1] * s, sh.u[0] * s + sh.u[1] * c] };
}

// The rooms' floors at a height: each zone's floor surfaces whose lowest corner is there (within 5 cm),
// as plan polygons. model: an imported model (surfaces with vertices in model coordinates).
export function floorsAt(model, z) {
  const out = [];
  for (const s of Object.values(model.surfaces)) {
    if (!/floor/i.test(String(s.surfaceType))) continue;
    const zs = s.vertices.map((p) => p[2]);
    if (Math.abs(Math.min(...zs) - z) > 0.05) continue;
    out.push({ zone: s.zone, poly: s.vertices.map((p) => [p[0], p[1]]) });
  }
  return out;
}

// A crowd's least spacing (m between people's centres): its own, else its posture's (Mixed: seated's).
export const spacingOf = (c) => (c.spacing > 0 ? c.spacing : SPACING[c.posture === 'standing' ? 'standing' : 'seated']);

// People spread within a crowd's boundary: inside a room's floor, CLEAR from its walls, at least buffer
// (m) in from the boundary, and never closer to each other than the crowd's spacing (spacingOf). As many
// as fit at that spacing (the most a triangular lattice of it holds, tried at 25 offsets), and those
// there spread as evenly as the room allows: a centroidal Voronoi layout (Lloyd's relaxation over points
// sampled every few cm of the room left, from a farthest-point start set by the seed), each person at
// the middle of the floor nearest them. Where the room holds few more than are asked (so the even layout
// would bring them under the spacing), they take places on the lattice instead, chosen farthest apart.
// A room's walls are its floor's outer edges: where a zone's floor is in pieces, the seams between them
// are not walls. A crowd with a parent zone (crowd.zone) is kept within that zone's floor (its edges
// with other zones are walls to it). Each turned at random and seated or standing by its posture.
// Returns { people: [{ x, y, yaw, seated, zone, phase }], fitted, fit (the most that fit) }. **own**
export function scatter(crowd, floorsAll) {
  const floors = crowd.zone ? floorsAll.filter((f) => f.zone === crowd.zone) : floorsAll;
  const r = rng(crowd.seed), P = loopsOf(crowd.shape).flat(), buf = Math.max(0, crowd.buffer || 0), sp = Math.max(0.3, spacingOf(crowd));
  if (!P.length) return { people: [], fitted: 0, fit: 0 };
  const x0 = Math.min(...P.map((p) => p[0])), x1 = Math.max(...P.map((p) => p[0])), y0 = Math.min(...P.map((p) => p[1])), y1 = Math.max(...P.map((p) => p[1]));
  const bounds = loopsOf(crowd.shape).flatMap((L) => L.map((a, i) => [a, L[(i + 1) % L.length]]));
  const walls = wallsOf(floors);
  // the zone a point may hold a person in, or null
  const roomAt = (p) => {
    if (!insideShape(crowd.shape, p)) return null;
    if (buf > 0 && bounds.some(([a, b]) => segDist(p, a, b) < buf)) return null;
    const room = floors.find((f) => insidePoly(f.poly, p));
    if (!room || walls.get(room.zone)?.some(([a, b]) => segDist(p, a, b) < CLEAR)) return null;
    return room.zone;
  };
  // the most that fit: a triangular lattice at the spacing, along the boundary's own axis
  const u = crowd.shape.u ? [crowd.shape.u[0], crowd.shape.u[1]] : [1, 0], v = [-u[1], u[0]], c0 = [(x0 + x1) / 2, (y0 + y1) / 2];
  const R = Math.hypot(x1 - x0, y1 - y0) / 2 + sp, rowH = (sp * Math.sqrt(3)) / 2, nj = Math.ceil(R / sp) + 2, nk = Math.ceil(R / rowH) + 2;
  let lattice = [];
  for (let i = 0; i < 25; i++) {
    const ou = ((i % 5) / 5) * sp, ov = (Math.floor(i / 5) / 5) * 2 * rowH, pts = [];
    for (let k = -nk; k <= nk; k++) {
      const b = k * rowH + ov, shift = (k & 1 ? sp / 2 : 0) + ou;
      for (let j = -nj; j <= nj; j++) {
        const a = j * sp + shift, p = [c0[0] + a * u[0] + b * v[0], c0[1] + a * u[1] + b * v[1]];
        if (p[0] < x0 || p[0] > x1 || p[1] < y0 || p[1] > y1) continue;
        const zone = roomAt(p);
        if (zone) pts.push({ p, zone });
      }
    }
    if (pts.length > lattice.length) lattice = pts;
  }
  const fit = lattice.length, n = Math.min(Math.max(0, Math.round(crowd.count) || 0), fit);
  let sites = n === fit ? lattice : evenly(n);
  if (!sites) sites = farthest(lattice.map((q) => q.p), n).map((i) => lattice[i]);
  const people = sites.map(({ p, zone }) => ({ x: p[0], y: p[1], yaw: r() * Math.PI * 2, seated: crowd.posture === 'seated' || (crowd.posture === 'mixed' && r() < 0.5), zone, phase: r() * Math.PI * 2 }));
  return { people, fitted: people.length, fit };

  // k points chosen farthest apart among pts (the first at random): their indices
  function farthest(pts, k) {
    if (!pts.length || !k) return [];
    const d = new Float64Array(pts.length).fill(Infinity), out = [Math.floor(r() * pts.length)];
    while (out.length < k) {
      const q = pts[out[out.length - 1]];
      let best = -1, bd = -1;
      for (let i = 0; i < pts.length; i++) {
        const e = (pts[i][0] - q[0]) ** 2 + (pts[i][1] - q[1]) ** 2;
        if (e < d[i]) d[i] = e;
        if (d[i] > bd) { bd = d[i]; best = i; }
      }
      if (bd <= 0) break;
      out.push(best);
    }
    return out;
  }
  // k people spread evenly over the room left (Lloyd's relaxation over samples of it); null where they
  // would come closer than the spacing
  function evenly(k) {
    if (!k) return [];
    const h = Math.max(sp / 3, Math.sqrt(((x1 - x0) * (y1 - y0)) / 8000)), C = [], Z = [];
    for (let y = y0 + h / 2; y < y1; y += h) for (let x = x0 + h / 2; x < x1; x += h) { const zone = roomAt([x, y]); if (zone) { C.push([x, y]); Z.push(zone); } }
    const m = C.length;
    if (m < k * 2) return null;
    const start = farthest(C, k);
    if (start.length < k) return null;
    const S = start.map((ci) => [...C[ci]]), SZ = start.map((ci) => Z[ci]); // the people, anywhere in the room left
    const CX = Float64Array.from(C, (q) => q[0]), CY = Float64Array.from(C, (q) => q[1]), SX = Float64Array.from(S, (q) => q[0]), SY = Float64Array.from(S, (q) => q[1]);
    const g = Math.max(sp, Math.sqrt((m * h * h) / k)), nx = Math.ceil((x1 - x0) / g) + 1, ny = Math.ceil((y1 - y0) / g) + 1;
    const head = new Int32Array(nx * ny), link = new Int32Array(k), owner = new Int32Array(m), cell = new Int32Array(m);
    const cx = (x) => Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / g))), cy = (y) => Math.max(0, Math.min(ny - 1, Math.floor((y - y0) / g)));
    for (let i = 0; i < m; i++) cell[i] = cy(CY[i]) * nx + cx(CX[i]);
    const sx = new Float64Array(k), sy = new Float64Array(k), sn = new Int32Array(k);
    for (let it = 0; it < 40; it++) {
      // each sample to the person nearest it (by buckets g across)
      head.fill(-1);
      for (let s = 0; s < k; s++) { const c = cy(SY[s]) * nx + cx(SX[s]); link[s] = head[c]; head[c] = s; }
      for (let i = 0; i < m; i++) {
        const px = CX[i], py = CY[i], ix = cell[i] % nx, iy = (cell[i] - ix) / nx;
        let best = -1, bd = Infinity;
        for (let ring = 0; ring < nx + ny; ring++) {
          for (let dy = -ring; dy <= ring; dy++) {
            const by = iy + dy;
            if (by < 0 || by >= ny) continue;
            const edge = dy === -ring || dy === ring;
            for (let dx = -ring; dx <= ring; dx += edge || !ring ? 1 : 2 * ring) {
              const bx = ix + dx;
              if (bx < 0 || bx >= nx) continue;
              for (let s = head[by * nx + bx]; s >= 0; s = link[s]) { const ex = SX[s] - px, ey = SY[s] - py, e = ex * ex + ey * ey; if (e < bd) { bd = e; best = s; } }
            }
          }
          if (best >= 0 && ring * g * ring * g >= bd) break;
        }
        owner[i] = best;
      }
      // each person to the middle of the floor nearest them (beyond it, a little: Lloyd over-relaxed),
      // or the nearest sample of theirs where that is not in the room left
      sx.fill(0); sy.fill(0); sn.fill(0);
      for (let i = 0; i < m; i++) { const s = owner[i]; sx[s] += CX[i]; sy[s] += CY[i]; sn[s]++; }
      let moved = 0;
      for (let s = 0; s < k; s++) {
        if (!sn[s]) continue;
        const mx = sx[s] / sn[s], my = sy[s] / sn[s];
        let to = [SX[s] + 1.6 * (mx - SX[s]), SY[s] + 1.6 * (my - SY[s])], zone = roomAt(to);
        if (!zone) { to = [mx, my]; zone = roomAt(to); }
        if (!zone) {
          let bd = Infinity;
          for (let i = 0; i < m; i++) if (owner[i] === s) { const e = (CX[i] - mx) ** 2 + (CY[i] - my) ** 2; if (e < bd) { bd = e; to = C[i]; zone = Z[i]; } }
        }
        moved = Math.max(moved, Math.hypot(to[0] - SX[s], to[1] - SY[s]));
        SX[s] = to[0]; SY[s] = to[1]; SZ[s] = zone;
      }
      if (moved < sp / 100) break;
    }
    for (let s = 0; s < k; s++) S[s] = [SX[s], SY[s]];
    // where the layout still brings any two closer than the spacing (its few irregular spots), those
    // pushed apart, each half the way, so long as they stay in the room left
    const want = sp * 1.01;
    for (let pass = 0; pass < 60; pass++) {
      const bucket = new Map(), key = (x, y) => `${Math.floor((x - x0) / want)},${Math.floor((y - y0) / want)}`;
      S.forEach((q, s) => { const kk = key(q[0], q[1]); if (!bucket.has(kk)) bucket.set(kk, []); bucket.get(kk).push(s); });
      const dx = new Float64Array(k), dy = new Float64Array(k);
      let close = 0;
      S.forEach((q, a) => {
        const cx = Math.floor((q[0] - x0) / want), cy = Math.floor((q[1] - y0) / want);
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of bucket.get(`${cx + i},${cy + j}`) || []) {
          if (b <= a) continue;
          const ex = S[b][0] - q[0], ey = S[b][1] - q[1], d = Math.hypot(ex, ey);
          if (d >= sp) continue;
          close++;
          const f = (want - d) / 2 / (d || 1), ux = d ? ex * f : want / 2, uy = d ? ey * f : 0;
          dx[a] -= ux; dy[a] -= uy; dx[b] += ux; dy[b] += uy;
        }
      });
      if (!close) return S.map((p, s) => ({ p, zone: SZ[s] }));
      for (let s = 0; s < k; s++) {
        if (!dx[s] && !dy[s]) continue;
        const to = [S[s][0] + dx[s], S[s][1] + dy[s]], zone = roomAt(to);
        if (zone) { S[s] = to; SZ[s] = zone; }
      }
    }
    return null;
  }
}

// Floor pieces made to meet exactly where they meet nearly (before they are joined: a union of pieces
// off by a fraction of a millimetre leaves them apart, their seams drawn): corners within tol (m) of
// each other made one, and a corner lying within tol of another piece's edge (a T-junction) put into
// that edge. Returns new polygons.
export function weldPolys(polys, tol = 0.005) {
  const reps = [], snapPt = (p) => { const r = reps.find((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) <= tol); if (r) return r; reps.push(p); return p; };
  const snapped = polys.map((P) => P.map(snapPt).filter((p, i, A) => p !== A[(i + 1) % A.length]));
  return snapped.map((P) => P.flatMap((a, i) => {
    const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
    if (L2 < 1e-12) return [a];
    const on = [];
    for (const v of reps) {
      if (v === a || v === b) continue;
      const t = ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L2;
      if (t <= 0 || t >= 1) continue;
      if (Math.hypot(a[0] + t * dx - v[0], a[1] + t * dy - v[1]) <= tol) on.push([t, v]);
    }
    return [a, ...on.sort((x, y) => x[0] - y[0]).map(([, v]) => v)];
  }).map((p) => [p[0], p[1]]));
}

// Each zone's walls on a level: its floor pieces' edges, less the seams between pieces of the same zone
// (an edge with that zone's floor on both sides). Map zone -> [[a, b]].
export function wallsOf(floors) {
  const out = new Map(), zoneAt = (q) => floors.find((f) => insidePoly(f.poly, q))?.zone;
  for (const f of floors) f.poly.forEach((a, i) => {
    const b = f.poly[(i + 1) % f.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-6) return;
    const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [-(b[1] - a[1]) / L * 0.05, (b[0] - a[0]) / L * 0.05];
    if (zoneAt([m[0] + n[0], m[1] + n[1]]) === f.zone && zoneAt([m[0] - n[0], m[1] - n[1]]) === f.zone) return; // a seam
    (out.get(f.zone) || out.set(f.zone, []).get(f.zone)).push([a, b]);
  });
  return out;
}

// Every place someone can be, in model coordinates: each crowd's scatter (peopleOf(crowd).people) and
// each seat of each piece of furniture, with the zone it is in and a fixed random rank (from the crowd's
// seed and the person's place in it; from the piece's id and the seat's place), and its array's fill
// priority (prio: the array's own, else furniture 1 and crowds 2). { x, y, z, yaw, seated, chair (a
// figure brings its own chair: false at furniture, which has one), zone (a piece's parent zone where it
// has one), phase, name, key, unitRank, rank, prio, act (what they are doing: actOf) }
export function placesOf(state, peopleOf, floorsAt) {
  const out = [], floors = new Map(), fl = (z) => floors.get(z) || floors.set(z, floorsAt(z)).get(z);
  for (const c of state.crowds) peopleOf(c).people.forEach((p, i) => { const rank = rng(c.seed * 7919 + i * 31 + 1)(); out.push({ ...p, z: c.z, chair: true, seat: false, unitRank: rank, rank, prio: c.priority ?? 2, name: `crowd:${c.id}`, key: `c${c.id}.${i}`, act: actOf(c) }); });
  for (const F of state.furniture || []) {
    const u = F.box.u, v = [-u[1], u[0]], turn = Math.atan2(u[1], u[0]), seats = seatsOf(F);
    const sd = F.seed ?? F.id, act = actOf(F); // (its own seed: copies of it, as a configuration opened again, fill as it does)
    fittings(F).forEach((q, k) => { const unitRank = rng(sd * 7907 + k * 17 + 3)(); seats.forEach((s, j) => {
      const x = q[0] + s.x * u[0] + s.y * v[0], y = q[1] + s.x * u[1] + s.y * v[1];
      // a seated figure faces its +y: turned so that is the seat's way
      out.push({ x, y, z: F.z, yaw: turn + s.a - Math.PI / 2, seated: true, chair: false, seat: true, desk: F.kind === 'table' ? F.h || 0.74 : null, unitRank, rank: j, prio: F.priority ?? 1, zone: F.zone ?? fl(F.z).find((f) => insidePoly(f.poly, [x, y]))?.zone ?? null, phase: (sd * 7 + k * 3 + j) * 0.61, name: `furn:${F.id}`, key: `f${F.id}.${k}.${j}`, act });
    }); });
  }
  return out;
}
// Who is present at a moment: in each zone, round(count(zone)) people (count: the people its Typical,
// Max and occupancy schedule give now, loads.js peopleAt; null for a zone with no people set: then all
// its places). They take its arrays' places by the arrays' fill priority (prio, 1 first): a priority's
// arrays fill together, each equally full (its share by its number of places, the people left over
// to the largest remainders), and only once they are full do the next priority's take any. Within an
// array, a piece of furniture fills whole before the next (a meeting table in use or not; desks one by
// one), each in a fixed random order: so people arrive as the schedule rises and none move, and the
// same hour shows the same people. Returns the keys of the places taken, with each zone's people
// present and unplaced (more people than places), and the W per person of those present (watts: the
// mean of each one's activity, wattsOf; those unplaced, and none present, at the mean of all its places):
// { keys: Set, zones: { zone: { present, unplaced, watts } } }. **own**
export function presentOf(places, count = () => null) {
  const by = new Map(), keys = new Set(), zones = {};
  for (const p of places) (by.get(p.zone) || by.set(p.zone, []).get(p.zone)).push(p);
  for (const [zone, list] of by) {
    const c = zone == null ? null : count(zone), n = c == null ? list.length : Math.max(0, Math.round(c));
    const arrays = new Map();
    for (const p of list) (arrays.get(p.name) || arrays.set(p.name, []).get(p.name)).push(p);
    const tiers = new Map();
    for (const a of arrays.values()) {
      a.sort((x, y) => (x.unitRank ?? 0) - (y.unitRank ?? 0) || (x.rank ?? 0) - (y.rank ?? 0));
      const pr = a[0].prio ?? (a[0].seat ? 1 : 2);
      (tiers.get(pr) || tiers.set(pr, []).get(pr)).push(a);
    }
    let left = n, W = 0, k0 = 0;
    const all = list.reduce((s, p) => s + wattsOf(p.act), 0) / list.length;
    for (const pr of [...tiers.keys()].sort((x, y) => x - y)) {
      const T = tiers.get(pr), cap = T.reduce((s, a) => s + a.length, 0), k = Math.min(left, cap);
      const ex = T.map((a) => (k * a.length) / cap), take = ex.map(Math.floor);
      let r = k - take.reduce((s, x) => s + x, 0);
      for (const [, i] of ex.map((e, i) => [e - take[i], i]).sort((x, y) => y[0] - x[0] || x[1] - y[1])) if (r > 0 && take[i] < T[i].length) { take[i]++; r--; }
      T.forEach((a, i) => { for (const p of a.slice(0, take[i])) { keys.add(p.key); W += wattsOf(p.act); k0++; } });
      left -= k;
    }
    const un = Math.max(0, left);
    if (zone != null) zones[zone] = { present: n, unplaced: un, watts: n > 0 ? (W + un * all) / (k0 + un) : all };
  }
  return { keys, zones };
}
// Each zone's measured loads, from what is drawn within its floor: its places (seats and crowds'
// people) and its lights' fittings and watts. { zone: { people, seats (those seated), lights (W), fittings } }
export function measuredOf(state, places, floorsAt) {
  const out = {}, at = (z) => (out[z] ||= { people: 0, seats: 0, lights: 0, fittings: 0 }), floors = new Map(), fl = (z) => floors.get(z) || floors.set(z, floorsAt(z)).get(z);
  for (const p of places) if (p.zone) { const m = at(p.zone); m.people++; if (p.seat || p.seated) m.seats++; } // (seats: those seated, at furniture or in a crowd)
  for (const L of state.lights) for (const q of fittings(L)) { const z = fl(L.z).find((f) => insidePoly(f.poly, q))?.zone; if (z) { const m = at(z); m.lights += L.watts; m.fittings++; } }
  return out;
}

// ----- lights on (PLAN.md, Populate into EnergyPlus) -----
// Every fitting drawn, with the zone it is in (by floor), its watts, its array's on order (priority, 1
// first) and its place among its array's fittings in that zone:
// [{ key: 'l<id>.<k>', id, zone, watts, prio, i, n }]
export function lightFittings(state, floorsAt) {
  const out = [], floors = new Map(), fl = (z) => floors.get(z) || floors.set(z, floorsAt(z)).get(z);
  for (const L of state.lights) {
    const mine = [];
    fittings(L).forEach((q, k) => { const zone = fl(L.z).find((f) => insidePoly(f.poly, q))?.zone; if (zone) mine.push({ key: `l${L.id}.${k}`, id: L.id, zone, watts: L.watts, prio: L.priority ?? 1 }); });
    const by = new Map();
    for (const f of mine) (by.get(f.zone) || by.set(f.zone, []).get(f.zone)).push(f);
    for (const list of by.values()) list.forEach((f, i) => out.push({ ...f, i, n: list.length }));
  }
  return out;
}
// How lit each fitting is (0 to 1) when its zone's lights give `watts` now (on(zone): { watts, dim },
// or null: all on). The on orders come on one after another: order 1 fully before order 2. Dimmed, an
// order's fittings all at one level, so the watts lit are exactly those asked; switched, whole fittings
// on in a fixed order (the order's arrays taking turns, each from its first fitting), as many as come
// nearest the watts asked. Fittings beyond the watts stay off. Returns { level: Map key -> 0..1,
// zones: { zone: { on (W lit), drawn (W) } } }. **own**
export function lightsAt(fits, on = () => null) {
  const level = new Map(), zones = {}, by = new Map();
  for (const f of fits) (by.get(f.zone) || by.set(f.zone, []).get(f.zone)).push(f);
  for (const [zone, list] of by) {
    const drawn = list.reduce((s, f) => s + f.watts, 0), c = on(zone);
    if (!c) { for (const f of list) level.set(f.key, 1); zones[zone] = { on: drawn, drawn }; continue; }
    const tiers = new Map();
    for (const f of list) (tiers.get(f.prio) || tiers.set(f.prio, []).get(f.prio)).push(f);
    let left = Math.max(0, Math.min(c.watts, drawn)), lit = 0;
    for (const pr of [...tiers.keys()].sort((a, b) => a - b)) {
      const T = tiers.get(pr), cap = T.reduce((s, f) => s + f.watts, 0), k = Math.min(left, cap);
      if (c.dim) { for (const f of T) level.set(f.key, cap > 0 ? k / cap : 0); lit += k; }
      else {
        let acc = 0;
        for (const f of [...T].sort((a, b) => (a.i + 0.5) / a.n - (b.i + 0.5) / b.n || a.id - b.id)) {
          const go = acc + f.watts / 2 <= k + 1e-9;
          level.set(f.key, go ? 1 : 0);
          if (go) acc += f.watts;
        }
        lit += acc;
      }
      left -= k;
    }
    zones[zone] = { on: lit, drawn };
  }
  return { level, zones };
}

// Loops moved in by b (m) towards the inside of the area they bound (inside(p): whether p is in it):
// each edge moved square to itself that way, each corner where its two edges' moved lines meet (a
// mitre; edges in line keep their moved point). For drawing a buffer; deep buffers in tight corners
// may cross themselves.
export function insetLoops(loops, b, inside) {
  return loops.map((L) => {
    const n = L.length, lines = [];
    for (let i = 0; i < n; i++) {
      const a = L[i], c = L[(i + 1) % n], len = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
      let nx = -(c[1] - a[1]) / len, ny = (c[0] - a[0]) / len;
      const m = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
      if (!inside([m[0] + nx * 0.01, m[1] + ny * 0.01])) { nx = -nx; ny = -ny; }
      lines.push({ p: [a[0] + nx * b, a[1] + ny * b], d: [(c[0] - a[0]) / len, (c[1] - a[1]) / len] });
    }
    return lines.map((l, i) => {
      const k = lines[(i - 1 + n) % n], den = k.d[0] * l.d[1] - k.d[1] * l.d[0];
      if (Math.abs(den) < 1e-9) return l.p;
      const t = ((l.p[0] - k.p[0]) * l.d[1] - (l.p[1] - k.p[1]) * l.d[0]) / den;
      return [k.p[0] + k.d[0] * t, k.p[1] + k.d[1] * t];
    });
  });
}

// One direction of a light array along a length: each fitting has a cell of the pitch. By number, n
// cells fill the length; by spacing, as many cells of sp as fit (at least one), the group set at the
// length's start, centre or end. Returns { n, pitch, first } (first: the first fitting's place from the
// middle of the length).
export function layoutAxis(len, a) {
  if (!(len > 1e-6)) return { n: 1, pitch: a.sp, first: 0 };
  if (a.by === 'number') { const n = Math.max(1, Math.round(a.n)), p = len / n; return { n, pitch: p, first: -len / 2 + p / 2 }; }
  const p = Math.max(0.1, a.sp), n = Math.max(1, Math.floor(len / p + 1e-9)), g = n * p;
  const start = a.just === 'start' ? -len / 2 : a.just === 'end' ? len / 2 - g : -g / 2;
  return { n, pitch: p, first: start + p / 2 };
}
// -1, 0 or 1: where a justification sits along a length (its start, middle or end)
export const justSign = (j) => (j === 'start' ? -1 : j === 'end' ? 1 : 0);
// The point an array is held at: its box's corner, edge middle or centre by its justifications.
export function anchorOf(light) {
  const { c, u, bw, bh } = light.box, a = (justSign(light.arr.x.just) * bw) / 2, b = (justSign(light.arr.y.just) * bh) / 2;
  return [c[0] + a * u[0] - b * u[1], c[1] + a * u[1] + b * u[0]];
}
// Each fitting of a light, in model coordinates.
export function fittings(light) {
  const { c, u, bw, bh } = light.box, X = layoutAxis(bw, light.arr.x), Y = layoutAxis(bh, light.arr.y);
  const out = [];
  for (let i = 0; i < X.n; i++) for (let j = 0; j < Y.n; j++) {
    const a = X.first + i * X.pitch, b = Y.first + j * Y.pitch;
    const p = [c[0] + a * u[0] - b * u[1], c[1] + a * u[1] + b * u[0]];
    if (kept(light, p)) out.push(p);
  }
  return out;
}
// An array laid in a drawn boundary (Boundary): its first direction along the boundary's own (a box's or
// ellipse's), or, for an outline, the way most of its edges' length runs (to the nearest degree, square
// ways counted together); its box the boundary's extent along those axes. { c, u, bw, bh }
export function boxIn(sh) {
  let u = sh.u ? [...sh.u] : null;
  if (!u) {
    const bins = new Float64Array(90);
    for (const L of loopsOf(sh)) L.forEach((a, i) => { const b = L[(i + 1) % L.length], len = Math.hypot(b[0] - a[0], b[1] - a[1]); if (len > 1e-9) bins[Math.round((((Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI) % 90 + 90) % 90) % 90] += len; });
    const k = bins.indexOf(Math.max(...bins)), t = (k * Math.PI) / 180;
    u = [Math.cos(t), Math.sin(t)];
  }
  return boxAlong(sh, u);
}
// A boundary's extent along a direction u: { c, u, bw, bh }
export function boxAlong(sh, u) {
  const v = [-u[1], u[0]], P = loopsOf(sh).flat(), a = P.map((q) => q[0] * u[0] + q[1] * u[1]), b = P.map((q) => q[0] * v[0] + q[1] * v[1]);
  const a0 = Math.min(...a), a1 = Math.max(...a), b0 = Math.min(...b), b1 = Math.max(...b), ac = (a0 + a1) / 2, bc = (b0 + b1) / 2;
  return { c: [ac * u[0] + bc * v[0], ac * u[1] + bc * v[1]], u, bw: a1 - a0, bh: b1 - b0 };
}
// A member kept: only where its footprint (a fitting's or table's outline, with its chairs) lies wholly
// over the level's floors (inside the building); and an array confined to zones (or laid in a drawn
// boundary, confine.shape) keeps only those lying wholly over their floors, at least its buffer (m) in from their edges.
// Tested on the footprint grown by the buffer, its outline sampled every 0.2 m or closer: each sample
// over one of the zones' floor pieces (so pieces of a zone count as one floor).
// A member's footprint in its array's own axes, from its middle: its outline, with its chairs.
export function footprintOf(item) {
  let x0 = -item.w / 2, x1 = item.w / 2, y0 = -item.d / 2, y1 = item.d / 2;
  if ('seats' in item) for (const s of seatsOf(item)) { const h = item.kind === 'chair' ? item.w / 2 : 0.225; x0 = Math.min(x0, s.x - h); x1 = Math.max(x1, s.x + h); y0 = Math.min(y0, s.y - h); y1 = Math.max(y1, s.y + h); }
  return { x0, x1, y0, y1 };
}
// The floors of the level an array stands on (their outlines, model axes), when the page has a model:
// every member must stand over them as well, so nothing is placed outside the building (setFloorsOf:
// fn(z) the level's floors; fn(z, zone) that zone's on it, for an array with a parent zone, item.zone).
let floorsOf = null;
export const setFloorsOf = (fn) => { floorsOf = fn; };
// its footprint, grown by g, sampled every 0.2 m or closer: each sample passing test
function footprintIn(item, p, g, test) {
  const [ux, uy] = item.box.u;
  let { x0, x1, y0, y1 } = footprintOf(item);
  x0 -= g; x1 += g; y0 -= g; y1 += g;
  const over = (a, c) => test([p[0] + a * ux - c * uy, p[1] + a * uy + c * ux]);
  const nx = Math.max(1, Math.ceil((x1 - x0) / 0.2)), ny = Math.max(1, Math.ceil((y1 - y0) / 0.2));
  for (let i = 0; i <= nx; i++) { const a = x0 + ((x1 - x0) * i) / nx; if (!over(a, y0) || !over(a, y1)) return false; }
  for (let j = 1; j < ny; j++) { const c = y0 + ((y1 - y0) * j) / ny; if (!over(x0, c) || !over(x1, c)) return false; }
  return over(0, 0);
}
export function kept(item, p) {
  const P = item.confine?.polys, S = item.confine?.shape, F = floorsOf?.(item.z);
  if (F && !footprintIn(item, p, 0, (q) => F.some((poly) => insidePoly(poly, q)))) return false;
  // a parent zone: wholly over its floor
  if (item.zone && floorsOf) { const Z = floorsOf(item.z, item.zone); if (!Z?.length || !footprintIn(item, p, 0, (q) => Z.some((poly) => insidePoly(poly, q)))) return false; }
  if (!P?.length && !S) return true;
  // (a hair inside: a member filling its cell to the boundary's edge, as a rectangle's are, is kept)
  return footprintIn(item, p, Math.max(0, item.buffer || 0) - 1e-4, (q) => (S ? insideShape(S, q) : P.some((poly) => insidePoly(poly, q))));
}
export const countOf = (light) => fittings(light).length;

// Arrays that may not overlap share a layer: lights overhead (ceiling and suspended), and things on the
// floor (furniture and floor lamps).
export const layerOf = (it) => ('seats' in it || it.type === 'floor' ? 'floor' : 'ceiling');
// Each kept member's footprint as a rectangle (its corners, model coordinates).
export function memberRects(item) {
  const f = footprintOf(item), [ux, uy] = item.box.u;
  return fittings(item).map((p) => [[f.x0, f.y0], [f.x1, f.y0], [f.x1, f.y1], [f.x0, f.y1]].map(([a, c]) => [p[0] + a * ux - c * uy, p[1] + a * uy + c * ux]));
}
// Two convex outlines overlap (no line between them separates them; touching is not overlapping).
export function convexOverlap(A, B) {
  for (const P of [A, B]) for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], n = [a[1] - b[1], b[0] - a[0]];
    const pa = A.map((q) => q[0] * n[0] + q[1] * n[1]), pb = B.map((q) => q[0] * n[0] + q[1] * n[1]), eps = 1e-6 * Math.hypot(n[0], n[1]);
    if (Math.max(...pa) <= Math.min(...pb) + eps || Math.max(...pb) <= Math.min(...pa) + eps) return false;
  }
  return true;
}
// How many of an array's members overlap one of its own: none unless its spacing one way, with more than
// one member that way, is under a member's footprint that way (its rows then run into each other).
export function ownOverlap(item) {
  if (!item.box || !item.arr) return 0;
  const f = footprintOf(item), X = layoutAxis(item.box.bw, item.arr.x), Y = layoutAxis(item.box.bh, item.arr.y);
  const tight = (A, w) => A.n > 1 && A.pitch < w - 1e-6;
  return tight(X, f.x1 - f.x0) || tight(Y, f.y1 - f.y0) ? fittings(item).length : 0;
}
// How many of a's members overlap one of b's.
export function overlapCount(a, b) {
  const box = (R) => R.map((P) => [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]);
  const RA = memberRects(a), RB = memberRects(b), BA = box(RA), BB = box(RB);
  let n = 0;
  RA.forEach((P, i) => { const p = BA[i]; if (RB.some((Q, j) => { const q = BB[j]; return p[0] < q[2] && q[0] < p[2] && p[1] < q[3] && q[1] < p[3] && convexOverlap(P, Q); })) n++; });
  return n;
}

// The heat drawn in, by zone: people (W, at their own activity, or activityOf(zone) W each) and lights
// (W), for the zone summary.
export function heatByZone(state, model, peopleOf, activityOf = null) {
  const out = {};
  const add = (z, k, w) => { if (!z) return; (out[z] ||= { people: 0, count: 0, lights: 0 })[k] += w; };
  for (const c of state.crowds) for (const p of peopleOf(c).people) { add(p.zone, 'people', activityOf?.(p.zone) ?? wattsOf(actOf(c))); add(p.zone, 'count', 1); }
  for (const L of state.lights) {
    const floors = floorsAt(model, L.z);
    for (const q of fittings(L)) add(floors.find((f) => insidePoly(f.poly, q))?.zone, 'lights', L.watts);
  }
  return out;
}

// Line segments (as drawn with Chain off) joined into one closed outline, or null when they do not
// close a single loop. Ends closer than tol are one point.
export function loopOf(segs, tol = 0.05) {
  const pts = [], key = (p) => { let i = pts.findIndex((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < tol); if (i < 0) { pts.push(p); i = pts.length - 1; } return i; };
  const adj = new Map();
  for (const [a, b] of segs) {
    const i = key(a), j = key(b);
    if (i === j) continue;
    for (const [x, y] of [[i, j], [j, i]]) { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }
  }
  if (adj.size < 3 || [...adj.values()].some((v) => v.length !== 2)) return null;
  const start = adj.keys().next().value, ring = [start];
  let prev = null, cur = start;
  for (;;) {
    const nx = adj.get(cur).find((k) => k !== prev);
    if (nx === start) break;
    if (ring.includes(nx)) return null;
    ring.push(nx); prev = cur; cur = nx;
  }
  return ring.length === adj.size ? ring.map((i) => [...pts[i]]) : null;
}
