// A model made from rooms given as closed solids and loose surfaces (as read3dm.js reads a Rhino
// model), with nothing said of what anything is: the tool works it out from the geometry.
//  - Each solid is a zone; each of its faces a surface: a wall where it stands upright, a floor where it
//    faces down, a roof where it faces up (sloping ones too).
//  - Faces of two zones lying against each other are matched (editgeo.js rematch): split where they
//    overlap in part, the overlaps made interior pairs (a floor over a ceiling, a wall on each side), the
//    rest outside. A floor left outside at the lowest level stands on the ground.
//  - Each class of surface (wall to the outside, wall between zones, roof, slab between storeys, floor on
//    the ground, floor over the outside, wall against the ground) takes the typical assembly the set
//    gives it (assemblies.js).
//  - A loose upright surface standing in a wall's plane and inside its outline is an opening: in a wall
//    to the outside a window, in a wall between zones a door (both sides). One standing across a room
//    from wall to wall, its full height, is a wall between rooms: the zone is split along it. Anything
//    else (a table, a stray plane) is left out, and listed.
//  - Every zone takes the settings of the tool's default zone (loads, schedules, thermostat,
//    ventilation controls), and its natural ventilation openings are made from its windows as a
//    massing's are: a wind opening per window (its operable share, facing its way), and a stack opening
//    for the zone's whole operable area.
// Levels are not stored: they are found from the geometry when the model is read (levels.js).

import { massing0, massingEpJSON, MASSING_SETTINGS0 } from './massing.js';
import { edit, setSurfaceConstruction } from './edit.js';
import { rematch, copyZoneSettings, splitZone, zonesCrossed } from './editgeo.js';
import { importEpJSON } from './import-epjson.js';
import { ASSEMBLY_SETS, CLASS_KEY, addTypicalAssembly } from './assemblies.js';
import { noHoles, closed } from './roof.js';

export const DEFAULT_SET = 'Commercial, steel stud and brick';
const BS = 'BuildingSurface:Detailed', FS = 'FenestrationSurface:Detailed', VENT = 'ZoneVentilation:WindandStackOpenArea';
const ON_PLANE = 0.02; // m: a loose surface this near a wall's plane lies in it
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function newell(P) {
  let x = 0, y = 0, z = 0;
  P.forEach((p, i) => { const q = P[(i + 1) % P.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); });
  const l = Math.hypot(x, y, z);
  return { n: l ? [x / l, y / l, z / l] : [0, 0, 0], area: l / 2 };
}
// a plane's own axes: u along it (level for an upright one), v square to u in it
function axes(n) {
  const u0 = Math.abs(n[2]) < 0.9 ? [-n[1], n[0], 0] : [1, 0, 0], l = Math.hypot(...u0), u = u0.map((x) => x / l);
  return { u, v: cross(n, u) };
}
const to2 = (A, o, p) => { const d = sub(p, o); return [dot(d, A.u), dot(d, A.v)]; };
const to3 = (A, o, q) => [0, 1, 2].map((k) => o[k] + A.u[k] * q[0] + A.v[k] * q[1]);
function inside2(R, q) {
  const near = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]], L = d[0] ** 2 + d[1] ** 2 || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * d[0] + (q[1] - a[1]) * d[1]) / L)); return Math.hypot(q[0] - a[0] - d[0] * t, q[1] - a[1] - d[1] * t); };
  if (R.some((a, i) => near(a, R[(i + 1) % R.length]) < 0.005)) return true;
  let c = false;
  for (let i = 0, j = R.length - 1; i < R.length; j = i++) if ((R[i][1] > q[1]) !== (R[j][1] > q[1]) && q[0] < ((R[j][0] - R[i][0]) * (q[1] - R[i][1])) / (R[j][1] - R[i][1]) + R[i][0]) c = !c;
  return c;
}
const freeName = (ep, type, base) => { let n = base, i = 2; while (ep[type]?.[n]) n = `${base} ${i++}`; return n; };
const ptsOf = (o) => (o.vertices || []).map((v) => [v.vertex_x_coordinate, v.vertex_y_coordinate, v.vertex_z_coordinate]);
const writeBS = (o, P) => { o.number_of_vertices = P.length; o.vertices = P.map(([x, y, z]) => ({ vertex_x_coordinate: +x.toFixed(6), vertex_y_coordinate: +y.toFixed(6), vertex_z_coordinate: +z.toFixed(6) })); };
const writeFS = (o, P) => { for (let i = 1; o[`vertex_${i}_x_coordinate`] !== undefined; i++) for (const a of 'xyz') delete o[`vertex_${i}_${a}_coordinate`]; o.number_of_vertices = P.length; P.forEach(([x, y, z], i) => Object.assign(o, { [`vertex_${i + 1}_x_coordinate`]: +x.toFixed(6), [`vertex_${i + 1}_y_coordinate`]: +y.toFixed(6), [`vertex_${i + 1}_z_coordinate`]: +z.toFixed(6) })); };
// a face (outer ring and holes) as outlines with no holes, in its own plane
function pieces(face) {
  if (!face.holes?.length) return [face.outer];
  const { n } = newell(face.outer), A = axes(n), o = face.outer[0];
  return noHoles([closed(face.outer.map((p) => to2(A, o, p))), ...face.holes.map((h) => closed(h.map((p) => to2(A, o, p))))]).map((R) => R.map((q) => to3(A, o, q)));
}
const typeOf = (n) => (n[2] > 0.2 ? 'Roof' : n[2] < -0.2 ? 'Floor' : 'Wall');

// Every object of a zone taken out: the zone, its surfaces and their openings, and every setting naming it.
function removeZone(tx, Z) {
  const ep = tx.epjson, longer = Object.keys(ep.Zone || {}).filter((z) => z !== Z && z.includes(Z));
  const mentions = (x) => typeof x === 'string' && x.includes(Z) && !longer.some((z) => x.includes(z));
  const surfs = new Set(Object.entries(ep[BS] || {}).filter(([, o]) => o.zone_name === Z).map(([n]) => n));
  for (const type of Object.keys(ep)) for (const [n, o] of Object.entries(ep[type] || {})) {
    if (!o || typeof o !== 'object') continue;
    const zf = o.zone_or_zonelist_or_space_or_spacelist_name ?? o.zone_or_space_name ?? o.zone_or_zonelist_name ?? o.zone_name;
    if ((type === 'Zone' && n === Z) || zf === Z || mentions(n) || (type === FS && surfs.has(o.building_surface_name))) tx.remove(type, n);
  }
}

// { epjson, report: { zones, windows, doors, partitions, ignored } } from { rooms, sheets } (metres).
export function buildFromRooms({ rooms, sheets = [] }, { set = DEFAULT_SET } = {}) {
  if (!rooms.length) throw new Error('The model has no closed solids to make rooms of: model each room as a closed polysurface.');
  const ep = massingEpJSON(massing0()), templates = Object.keys(ep.Zone), T = templates[0];
  const glazing = Object.values(ep[FS] || {}).find((w) => w.surface_type === 'Window')?.construction_name;
  const ventOf = Object.values(ep[VENT] || {}).find((v) => v.zone_or_space_name === T);
  const report = { zones: [], windows: 0, doors: 0, partitions: [], ignored: [] };
  const sets = ASSEMBLY_SETS[set] || ASSEMBLY_SETS[DEFAULT_SET];
  edit(ep, (tx) => {
    // the rooms: a zone each, its faces its surfaces, its settings the default zone's
    rooms.forEach((r, i) => {
      const Z = freeName(ep, 'Zone', (r.name || `Room ${i + 1}`).trim());
      const t = ep.Zone[T];
      Object.assign(tx.get('Zone', Z, true), { direction_of_relative_north: 0, x_origin: 0, y_origin: 0, z_origin: 0, multiplier: 1, zone_inside_convection_algorithm: t.zone_inside_convection_algorithm, zone_outside_convection_algorithm: t.zone_outside_convection_algorithm });
      for (const k of Object.keys(ep.Zone[Z])) if (ep.Zone[Z][k] === undefined) delete ep.Zone[Z][k];
      let k = 0;
      for (const f of r.faces) for (const P of pieces(f)) {
        const { n, area } = newell(P);
        if (area < 1e-4) continue;
        const type = typeOf(n), o = tx.get(BS, freeName(ep, BS, `${Z} ${type} ${++k}`), true);
        Object.assign(o, { surface_type: type, construction_name: 'Generic Exterior Wall', zone_name: Z, outside_boundary_condition: 'Outdoors', sun_exposure: 'SunExposed', wind_exposure: 'WindExposed', view_factor_to_ground: 'Autocalculate' });
        writeBS(o, P);
      }
      copyZoneSettings(tx, T, Z);
      for (const [vn, v] of Object.entries(ep[VENT] || {})) if (v.zone_or_space_name === Z) tx.remove(VENT, vn); // made again from its windows below
      report.zones.push(Z);
    });
    for (const z of templates) removeZone(tx, z);
    // faces against each other matched; floors left outside at the lowest level on the ground
    rematch(tx);
    const lowest = Math.min(...Object.values(ep[BS]).flatMap((o) => ptsOf(o).map((p) => p[2])));
    for (const [n, o] of Object.entries(ep[BS])) {
      if (o.surface_type === 'Floor' && o.outside_boundary_condition === 'Outdoors' && ptsOf(o).every((p) => Math.abs(p[2] - lowest) < 0.02)) {
        Object.assign(tx.get(BS, n), { outside_boundary_condition: 'Ground', sun_exposure: 'NoSun', wind_exposure: 'NoWind', view_factor_to_ground: 0 });
      }
    }
    // each class of surface its typical assembly
    const assemble = () => {
      const m = importEpJSON(ep);
      for (const s of Object.values(m.surfaces)) { const key = CLASS_KEY[s.csType]; if (key && sets[key]) setSurfaceConstruction(tx, m, s.name, addTypicalAssembly(tx, sets[key][0])); }
    };
    assemble();
    // loose surfaces: openings in walls, walls between rooms, or left out
    const walls = () => Object.entries(ep[BS]).filter(([, o]) => o.surface_type === 'Wall').map(([n, o]) => { const P = ptsOf(o), { n: nn } = newell(P); return { name: n, o, P, n: nn, d: dot(nn, P[0]) }; });
    const hostOf = (S) => {
      const { n } = newell(S);
      for (const w of walls()) {
        if (Math.abs(dot(n, w.n)) < 0.999 || S.some((p) => Math.abs(dot(w.n, p) - w.d) > ON_PLANE)) continue;
        const A = axes(w.n), o = w.P[0], R = w.P.map((p) => to2(A, o, p));
        if (S.every((p) => inside2(R, to2(A, o, p)))) return w;
      }
      return null;
    };
    const upright = (S) => Math.abs(newell(S).n[2]) < 0.05;
    const rest = [];
    for (const sh of sheets) {
      const S = sh.outer;
      if (!upright(S) || newell(S).area < 0.01) { report.ignored.push(sh.name || 'a surface not upright'); continue; }
      if (hostOf(S)) { rest.push(sh); continue; }
      // across a room from wall to wall and floor to ceiling: a wall between rooms
      const zs = S.map((p) => p[2]), z0 = Math.min(...zs), z1 = Math.max(...zs);
      const bottom = S.filter((p) => p[2] < z0 + 0.01), a = bottom[0], b = bottom.reduce((x, p) => (Math.hypot(p[0] - a[0], p[1] - a[1]) > Math.hypot(x[0] - a[0], x[1] - a[1]) ? p : x), a);
      const m = importEpJSON(ep), crossed = zonesCrossed(m, [a[0], a[1]], [b[0], b[1]], z0 + 0.1).filter((x) => { const Zs = m.zones[x.zone].surfaces.flatMap((n) => m.surfaces[n].vertices.map((p) => p[2])); return z0 <= Math.min(...Zs) + 0.05 && z1 >= Math.max(...Zs) - 0.05; });
      if (!crossed.length) { report.ignored.push(sh.name || 'a loose surface'); continue; }
      for (const x of crossed) {
        const mm = importEpJSON(ep), made = splitZone(tx, mm, x.zone, [a[0], a[1]], [b[0], b[1]], { asm: sets.partition?.[0] });
        report.partitions.push(`${x.zone} → ${x.zone} and ${made}`);
      }
    }
    if (report.partitions.length) assemble();
    // the openings, now every wall is in place
    let doorCons = null;
    for (const sh of rest) {
      const w = hostOf(sh.outer);
      if (!w) { report.ignored.push(sh.name || 'an opening on no wall'); continue; }
      // the opening's corners anticlockwise seen from outside, as its wall's
      let P = [...sh.outer];
      if (dot(newell(P).n, w.n) < 0) P = P.reverse();
      const inner = w.o.outside_boundary_condition === 'Surface', kind = inner ? 'Door' : 'Window';
      if (inner && !doorCons) {
        const mat = freeName(ep, 'Material', 'Door Wood');
        Object.assign(tx.get('Material', mat, true), { roughness: 'MediumSmooth', thickness: 0.04, conductivity: 0.15, density: 600, specific_heat: 1600, thermal_absorptance: 0.9, solar_absorptance: 0.7, visible_absorptance: 0.7 });
        doorCons = freeName(ep, 'Construction', 'Door');
        Object.assign(tx.get('Construction', doorCons, true), { outside_layer: mat });
      }
      const name = freeName(ep, FS, `${w.name} ${inner ? 'door' : 'window'}`), partner = inner ? w.o.outside_boundary_condition_object : null;
      const other = partner ? freeName({ ...ep, [FS]: { ...ep[FS], [name]: {} } }, FS, `${partner} door`) : null;
      const put = (nm, parent, pts, mate) => { const o = tx.get(FS, nm, true); Object.assign(o, { surface_type: kind, construction_name: inner ? doorCons : glazing, building_surface_name: parent, ...(mate ? { outside_boundary_condition_object: mate } : {}), multiplier: 1 }); writeFS(o, pts); };
      put(name, w.name, P, other);
      if (partner) put(other, partner, [...P].reverse(), name);
      if (inner) report.doors++; else report.windows++;
    }
    // natural ventilation: a wind opening per window, a stack opening per zone
    const set0 = MASSING_SETTINGS0(), frac = set0.operableFraction;
    const ctrl = ventOf ? Object.fromEntries(Object.entries(ventOf).filter(([k]) => !['zone_or_space_name', 'opening_area', 'effective_angle', 'height_difference', 'discharge_coefficient_for_opening', 'opening_effectiveness'].includes(k))) : {};
    const byZone = new Map();
    for (const [n, w] of Object.entries(ep[FS] || {})) {
      if (w.surface_type !== 'Window') continue;
      const Z = ep[BS][w.building_surface_name]?.zone_name;
      if (!Z) continue;
      const P = []; for (let i = 1; w[`vertex_${i}_x_coordinate`] !== undefined; i++) P.push([w[`vertex_${i}_x_coordinate`], w[`vertex_${i}_y_coordinate`], w[`vertex_${i}_z_coordinate`]]);
      const { n: nn, area } = newell(P), zs = P.map((p) => p[2]);
      if (!byZone.has(Z)) byZone.set(Z, []);
      byZone.get(Z).push({ n, area, azimuth: (((Math.atan2(nn[0], nn[1]) * 180) / Math.PI) + 360) % 360, height: Math.max(...zs) - Math.min(...zs) });
    }
    for (const [Z, ws] of byZone) {
      let operable = 0, heights = 0;
      ws.forEach((w, k) => {
        const a = w.area * frac;
        operable += a; heights += a * w.height;
        Object.assign(tx.get(VENT, `${Z}NatVent_Wind${k}`, true), { ...ctrl, zone_or_space_name: Z, opening_area: +a.toFixed(4), effective_angle: Math.round(w.azimuth), height_difference: 0, discharge_coefficient_for_opening: 0, opening_effectiveness: 'Autocalculate' });
      });
      if (operable > 0) Object.assign(tx.get(VENT, `${Z}NatVent_Buoy`, true), { ...ctrl, zone_or_space_name: Z, opening_area: +operable.toFixed(4), effective_angle: 0, height_difference: +(heights / operable / 4).toFixed(4), discharge_coefficient_for_opening: 0.6, opening_effectiveness: 0 });
    }
  });
  report.zones = Object.keys(ep.Zone);
  return { epjson: ep, report };
}
