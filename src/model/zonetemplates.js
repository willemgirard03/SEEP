// Zone templates: an assembly set (an assembly for each class of a zone's surfaces) and a space use
// (people, lighting, equipment, their schedules and the outdoor air), each given to zones in one step.
//
// A template is one of the library's - the tool's typical assembly sets (assemblies.js), or the
// templates read from a ClimateStudio library export (cs-library.js: its zone construction templates
// and space-use templates) - or one of the model's own, saved from a zone (and duplicated, renamed,
// deleted). Keys: 'own|<name>', 'typ|<name>' (typical sets), 'cs|<name>' (the export's).
//
// The tool's own records (NVV:, not written for EnergyPlus):
//   NVV:AssemblySet      name -> { facade, roof, slab, ground, exposed, partition, groundwall, glazing }:
//                        assemblies (glazing: the zone's windows')
//   NVV:ZoneAssemblySet  zone -> { set: key, classes: { class: assembly } (picked for classes the zone
//                        has no surface of) }
//   NVV:SpaceUse         name -> { people, lights, equip, occ, lightsSched, equipSched, oaPerson, oaArea }
//                        (people per m2, W/m2, schedule names in the model, L/s per person and per m2)
//   NVV:ZoneSpaceUse     zone -> { use: key }
// A zone shows its template while what it has still matches it; changed since, it is Custom ("changed
// from" it), and saved under a name it becomes one of the model's own (saved under its own template's
// name, that template takes the zone's figures and goes again to every zone of it).
import { ASSEMBLY_SETS, CLASS_KEY, TYPICAL_ASSEMBLIES, TYPICAL_GLAZING, SET_GLAZING, addTypicalAssembly, addTypicalGlazing } from './assemblies.js';
import { CS_ZONE_SETS, CS_SPACE_USES, CS_SCHEDULES, CS_SETS, CS_GLAZING, addCsAssembly, addCsGlazing, csGlazing } from './libtemplates.js';
import { setSurfaceConstruction, baseConstruction, setZoneSetting, zoneSettings, setAssemblyType } from './edit.js';
import { CS_ASSEMBLIES } from './cs-library.js';
import { addPrototype } from './prototypes.js';

export const ZSET_TYPE = 'NVV:AssemblySet', ZONE_ZSET = 'NVV:ZoneAssemblySet', SPACE_TYPE = 'NVV:SpaceUse', ZONE_SPACE = 'NVV:ZoneSpaceUse';
// the classes, in the order shown: key, label, the surface class (classifySurface's csType)
export const ZONE_CLASSES = [
  ['facade', 'Exterior walls', 'Facade'], ['roof', 'Roofs', 'Roof'], ['slab', 'Interior floors', 'Slab'],
  ['ground', 'Ground floors', 'Ground Slab'], ['exposed', 'Exposed floors', 'External Floor'],
  ['partition', 'Interior walls', 'Partition'], ['groundwall', 'Ground walls', 'Ground Wall'], ['glazing', 'Glazing', 'Window'], ['door', 'Doors', 'Door'],
];
const KEYS = ZONE_CLASSES.map(([k]) => k);
const close = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) <= 1e-6 * Math.max(1, Math.abs(a ?? 0), Math.abs(b ?? 0));
const split = (key) => { const i = String(key || '').indexOf('|'); return i < 0 ? [null, null] : [key.slice(0, i), key.slice(i + 1)]; };

// ---------- assembly sets ----------

// A library set's glazing (the tool's own pairing: the export's zone templates carry none): its
// standard's and climate zone's window, the operable one where there is a choice (ASHRAE 90.1's
// "Glazing (Operable)", NECB's "Fenestration", the DOE reference buildings' residential operable window
// for an apartment building, else their nonresidential fixed one); null if there is none.
export function csSetGlazing(name, set) {
  const pool = CS_GLAZING.filter((g) => g[1] === set).map((g) => g[0]), cz = /CZ (\d+)/.exec(name)?.[1];
  if (/^90\.1/.test(name)) return pool.find((n) => n === `${name} Glazing (Operable)`) || null;
  if (/^NECB/.test(name)) return pool.find((n) => n.endsWith(` CZ ${cz} Fenestration`)) || null;
  const doe = /^DOE (\S+) (.*)$/.exec(name);
  if (doe) return pool.find((n) => n === `DOE ${doe[1]} ${/apartment|residential/i.test(doe[2]) ? 'RES OPERABLE' : 'NONRES FIXED'} ASSEMBLY WINDOW`) || null;
  return null;
}
// Doors: a set's door, where its library has one (the DOE reference buildings' swinging door, of their
// climate zone), else the tool's default, a 40 mm wood door ("Door": k 0.15 W/m·K, 600 kg/m³, 1600
// J/kg·K, softwood's typical figures). **own** (the default and the pairing)
export const DEFAULT_DOOR = 'Door';
const CS_NAMES = new Set(CS_ASSEMBLIES.map((a) => a[0]));
export function csSetDoor(name) {
  const doe = /^DOE (\S+) /.exec(name), n = doe && `DOE ${doe[1]} SWINGING DOOR NON-RES`;
  return n && CS_NAMES.has(n) ? n : null;
}
// the default door in the model (made if it has none of that name): its name
export function addDefaultDoor(tx) {
  if (tx.epjson.Construction?.[DEFAULT_DOOR]) return DEFAULT_DOOR;
  const mat = 'Door Wood'; // (one of that name already in the model is used)
  if (!tx.epjson.Material?.[mat]) Object.assign(tx.get('Material', mat, true), { roughness: 'MediumSmooth', thickness: 0.04, conductivity: 0.15, density: 600, specific_heat: 1600, thermal_absorptance: 0.9, solar_absorptance: 0.7, visible_absorptance: 0.7 });
  Object.assign(tx.get('Construction', DEFAULT_DOOR, true), { outside_layer: mat });
  setAssemblyType(tx, DEFAULT_DOOR, 'Door');
  return DEFAULT_DOOR;
}
// a door given an assembly (and the door it shares an opening with, on the other side)
export function setDoorConstruction(tx, name, construction) { setWindowGlazing(tx, name, construction); }
// a set by its key: { name, kind ('own' | 'typ' | 'cs'), group, cls: { class: assembly } }, or null
export function zoneSetOf(epjson, key) {
  const [kind, name] = split(key);
  if (kind === 'own') { const r = epjson[ZSET_TYPE]?.[name]; return r ? { name, kind, group: 'This model', cls: { ...r } } : null; }
  if (kind === 'typ') { const s = ASSEMBLY_SETS[name]; return s ? { name, kind, group: 'Typical', cls: { ...Object.fromEntries(Object.entries(s).map(([k, [n]]) => [k, n])), ...(SET_GLAZING[name] ? { glazing: SET_GLAZING[name] } : {}), door: DEFAULT_DOOR } } : null; }
  if (kind === 'cs') { const s = CS_ZONE_SETS.find((z) => z[0] === name), g = s && csSetGlazing(name, s[1]); return s ? { name, kind, group: CS_SETS[s[1]][0], cls: { ...s[2], ...(g ? { glazing: g } : {}), door: csSetDoor(name) || DEFAULT_DOOR } } : null; }
  return null;
}
// every set offered: the model's own, the typical ones, the export's (by set)
export function zoneSets(epjson) {
  return [
    ...Object.keys(epjson[ZSET_TYPE] || {}).sort().map((n) => zoneSetOf(epjson, `own|${n}`)),
    ...Object.keys(ASSEMBLY_SETS).map((n) => zoneSetOf(epjson, `typ|${n}`)),
    ...CS_ZONE_SETS.map(([n]) => zoneSetOf(epjson, `cs|${n}`)),
  ].map((s) => ({ ...s, key: `${s.kind}|${s.name}` }));
}
// a set's assembly in the model (a library one brought in): its name there
function bringIn(tx, kind, name) {
  if (tx.epjson.Construction?.[name]) return name;
  if (name === DEFAULT_DOOR) return addDefaultDoor(tx);
  if (/ DOOR /.test(name) && CS_NAMES.has(name)) { const made = addCsAssembly(tx, name); setAssemblyType(tx, made, 'Door'); return made; }
  if (kind === 'typ') return TYPICAL_GLAZING[name] ? addTypicalGlazing(tx, name) : addTypicalAssembly(tx, name);
  if (kind === 'cs') return csGlazing(name) ? addCsGlazing(tx, name) : addCsAssembly(tx, name);
  return null;
}
// a window given a glazing (and the window it shares an opening with, inside)
export function setWindowGlazing(tx, name, construction) {
  const F = tx.epjson['FenestrationSurface:Detailed'] || {};
  if (!F[name]) return;
  tx.get('FenestrationSurface:Detailed', name).construction_name = construction;
  const p = F[name].outside_boundary_condition_object;
  if (p && F[p]) tx.get('FenestrationSurface:Detailed', p).construction_name = construction;
}
// the assemblies a zone's surfaces have now, class by class (null: mixed), its windows' as glazing;
// classes it has no surface (or window) of are not listed
export function zoneClasses(model, zone) {
  const by = {};
  const add = (k, c) => { by[k] = by[k] === undefined || by[k] === c ? c : null; };
  for (const s of Object.values(model.surfaces)) {
    const k = s.zone === zone && CLASS_KEY[s.csType];
    if (k) add(k, baseConstruction(s.construction || ''));
  }
  for (const w of Object.values(model.windows || {})) if (w.zone === zone) add('glazing', w.construction || '');
  for (const d of Object.values(model.doors || {})) if (d.zone === zone) add('door', baseConstruction(d.construction || ''));
  return by;
}
// what a zone has, with the picks for classes it has none of
export function zoneSetNow(epjson, model, zone) {
  return { ...(epjson[ZONE_ZSET]?.[zone]?.classes || {}), ...zoneClasses(model, zone) };
}
// the zone's set: { key, set, matches } (matches: what it has is still the set's)
export function zoneSetState(epjson, model, zone) {
  const key = epjson[ZONE_ZSET]?.[zone]?.set || null, set = key && zoneSetOf(epjson, key);
  if (!set) return { key: null, set: null, matches: false };
  const has = zoneClasses(model, zone);
  // (a class the set has none of is left as it is when the set is given: not asked of the zone)
  return { key, set, matches: Object.entries(has).every(([k, c]) => !set.cls[k] || (c !== null && set.cls[k] === c)) };
}
// a set given to zones: each surface of a class the set has takes its assembly (a shared surface's other
// side too, reversed); the zones remember it
export function applyZoneSet(tx, model, zones, key) {
  const set = zoneSetOf(tx.epjson, key);
  if (!set) throw new Error(`No assembly set ${key}.`);
  const on = new Set(zones), made = {};
  for (const s of Object.values(model.surfaces)) {
    const k = on.has(s.zone) && CLASS_KEY[s.csType];
    if (!k || !set.cls[k]) continue;
    made[k] ??= bringIn(tx, set.kind, set.cls[k]);
    if (made[k]) setSurfaceConstruction(tx, model, s.name, made[k]);
  }
  if (set.cls.glazing) {
    for (const w of Object.values(model.windows || {})) {
      if (!on.has(w.zone)) continue;
      made.glazing ??= bringIn(tx, set.kind, set.cls.glazing);
      if (made.glazing) setWindowGlazing(tx, w.name, made.glazing);
    }
  }
  if (set.cls.door) {
    for (const d of Object.values(model.doors || {})) {
      if (!on.has(d.zone)) continue;
      made.door ??= bringIn(tx, set.kind, set.cls.door);
      if (made.door) setDoorConstruction(tx, d.name, made.door);
    }
  }
  for (const z of zones) { const r = tx.get(ZONE_ZSET, z, true); r.set = key; delete r.classes; }
}
// one class of a zone's picked: its surfaces take it; a class it has none of is kept for it
export function setZoneClass(tx, model, zone, k, construction) {
  // a library assembly brought in first (the tool's typical ones, or the template library's)
  if (!tx.epjson.Construction?.[construction]) try { construction = bringIn(tx, TYPICAL_ASSEMBLIES[construction] || TYPICAL_GLAZING[construction] ? 'typ' : 'cs', construction) || construction; } catch { /* not a library one */ }
  let n = 0;
  if (k === 'door') for (const d of Object.values(model.doors || {})) { if (d.zone === zone) { setDoorConstruction(tx, d.name, construction); n++; } }
  else
  if (k === 'glazing') for (const w of Object.values(model.windows || {})) { if (w.zone === zone) { setWindowGlazing(tx, w.name, construction); n++; } }
  else for (const s of Object.values(model.surfaces)) if (s.zone === zone && CLASS_KEY[s.csType] === k) { setSurfaceConstruction(tx, model, s.name, construction); n++; }
  if (!n) { const r = tx.get(ZONE_ZSET, zone, true); r.classes = { ...(r.classes || {}), [k]: construction }; }
}
// the zone's assemblies saved as one of the model's own sets (of that name: changed, and given again to
// every zone of it); the zone takes it
export function saveZoneSet(tx, model, zone, name) {
  name = String(name).trim();
  if (!name) throw new Error('A set needs a name.');
  // a class the zone has no surface of and no pick for: the set it had gives it (brought in)
  const now = zoneSetNow(tx.epjson, model, zone), had = zoneSetOf(tx.epjson, tx.epjson[ZONE_ZSET]?.[zone]?.set), cls = {};
  for (const k of KEYS) {
    let n = now[k] === undefined ? had?.cls[k] : now[k];
    if (n && !tx.epjson.Construction?.[n]) n = had ? bringIn(tx, had.kind, n) : null;
    if (n) cls[k] = n;
  }
  Object.assign(tx.get(ZSET_TYPE, name, true), cls);
  for (const k of KEYS) if (!cls[k]) delete tx.epjson[ZSET_TYPE][name][k];
  const key = `own|${name}`;
  const others = Object.entries(tx.epjson[ZONE_ZSET] || {}).filter(([z, r]) => r.set === key && z !== zone).map(([z]) => z);
  if (others.length) applyZoneSet(tx, model, others, key);
  const r = tx.get(ZONE_ZSET, zone, true); r.set = key; delete r.classes;
  return key;
}
// a set copied as one of the model's own (its library assemblies brought in): its key
export function duplicateZoneSet(tx, key, name) {
  const set = zoneSetOf(tx.epjson, key);
  if (!set) throw new Error(`No assembly set ${key}.`);
  const cls = {};
  for (const [k, n] of Object.entries(set.cls)) { const m = bringIn(tx, set.kind, n); if (m) cls[k] = m; }
  Object.assign(tx.get(ZSET_TYPE, name, true), cls);
  return `own|${name}`;
}
export function renameZoneSet(tx, from, to) {
  const ep = tx.epjson;
  if (!ep[ZSET_TYPE]?.[from] || ep[ZSET_TYPE][to]) return false;
  Object.assign(tx.get(ZSET_TYPE, to, true), structuredClone(ep[ZSET_TYPE][from]));
  tx.remove(ZSET_TYPE, from);
  for (const [z, r] of Object.entries(ep[ZONE_ZSET] || {})) if (r.set === `own|${from}`) tx.get(ZONE_ZSET, z).set = `own|${to}`;
  return true;
}
export function removeZoneSet(tx, name) {
  const ep = tx.epjson;
  tx.remove(ZSET_TYPE, name);
  for (const [z, r] of Object.entries(ep[ZONE_ZSET] || {})) if (r.set === `own|${name}`) delete tx.get(ZONE_ZSET, z).set;
}

// ---------- space uses ----------

// a library schedule (CS_SCHEDULES) in the model, its name returned (one of its name there is used)
export function addCsSchedule(tx, name, freeName) {
  const v = CS_SCHEDULES[name];
  if (!v) throw new Error(`No library schedule ${name}.`);
  const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  const s = {
    set: 'cs', building: '', name, modelName: name, kind: 'occupancy', limits: 'Fraction', profiles: v.profiles,
    periods: v.periods.map(([m, d, wk]) => ({ to: [m, d], days: { ...Object.fromEntries(WD.map((k, i) => [k, wk[i]])), holiday: wk[0] } })),
  };
  return addPrototype(tx, s, freeName);
}
// a space use by its key: { name, kind, group, v: { people, lights, equip, occ, lightsSched, equipSched,
// oaPerson, oaArea } } (a library one's schedules by their library names), or null
export function spaceUseOf(epjson, key) {
  const [kind, name] = split(key);
  if (kind === 'own') { const r = epjson[SPACE_TYPE]?.[name]; return r ? { name, kind, group: 'This model', v: { ...r } } : null; }
  if (kind === 'cs') { const s = CS_SPACE_USES.find((x) => x[0] === name); return s ? { name, kind, group: CS_SETS[s[1]][0], v: { ...s[2] } } : null; }
  return null;
}
export function spaceUses(epjson) {
  return [...Object.keys(epjson[SPACE_TYPE] || {}).sort().map((n) => spaceUseOf(epjson, `own|${n}`)), ...CS_SPACE_USES.map(([n]) => spaceUseOf(epjson, `cs|${n}`))]
    .map((s) => ({ ...s, key: `${s.kind}|${s.name}` }));
}
// what a zone has now, as a space use's figures (null where it has nothing to carry one); people as a
// density (density: the zone's people per m2, as the model reads them)
export function zoneSpaceNow(epjson, zone, density = null) {
  const s = zoneSettings(epjson, zone);
  return {
    people: s.peoplePerArea ?? density, lights: s.lightsPerArea, equip: s.equipmentPerArea,
    occ: s.peopleSchedule, lightsSched: s.lightsSchedule, equipSched: s.equipmentSchedule,
    oaPerson: s.outdoorAirPerPerson === null ? null : s.outdoorAirPerPerson * 1000, oaArea: s.outdoorAirPerArea === null ? null : s.outdoorAirPerArea * 1000,
  };
}
// a space use's figures as they would be in the model (a library one's schedules: their names there)
const asInModel = (u) => ({ ...u.v });
// the zone's space use: { key, use, matches }
export function spaceUseState(epjson, zone, density = null) {
  const key = epjson[ZONE_SPACE]?.[zone]?.use || null, use = key && spaceUseOf(epjson, key);
  if (!use) return { key: null, use: null, matches: false };
  const now = zoneSpaceNow(epjson, zone, density), want = asInModel(use);
  const num = (f) => now[f] === null || close(now[f], want[f]);
  const sch = (f) => now[f] === null || !want[f] || now[f] === want[f];
  const oa = (want.oaPerson === 0 && want.oaArea === 0) || (num('oaPerson') && num('oaArea'));
  return { key, use, matches: num('people') && num('lights') && num('equip') && sch('occ') && sch('lightsSched') && sch('equipSched') && oa };
}
// a space use given to zones: each figure the zone has an object for (a zone without People keeps none);
// a library one's schedules brought in; outdoor air left as it is where the template gives none (0, 0)
export function applySpaceUse(tx, zones, key, freeName) {
  const use = spaceUseOf(tx.epjson, key);
  if (!use) throw new Error(`No space use ${key}.`);
  const v = use.v, sched = (n) => (!n ? null : use.kind === 'cs' && CS_SCHEDULES[n] ? addCsSchedule(tx, n, freeName) : tx.epjson['Schedule:Year']?.[n] || tx.epjson['Schedule:Compact']?.[n] || tx.epjson['Schedule:Constant']?.[n] ? n : null);
  const occ = sched(v.occ), ls = sched(v.lightsSched), es = sched(v.equipSched);
  const set = (z, k, x) => { if (x === null || x === undefined) return; try { setZoneSetting(tx, z, k, x); } catch { /* the zone has nothing that carries it */ } };
  for (const z of zones) {
    set(z, 'peoplePerArea', v.people); set(z, 'peopleSchedule', occ);
    set(z, 'lightsPerArea', v.lights); set(z, 'lightsSchedule', ls);
    set(z, 'equipmentPerArea', v.equip); set(z, 'equipmentSchedule', es);
    if (v.oaPerson || v.oaArea) { set(z, 'outdoorAirPerPerson', v.oaPerson / 1000); set(z, 'outdoorAirPerArea', v.oaArea / 1000); }
    tx.get(ZONE_SPACE, z, true).use = key;
  }
}
// the zone's figures saved as one of the model's own space uses (of that name: changed, and given again
// to every zone of it); the zone takes it
export function saveSpaceUse(tx, zone, name, density = null, freeName = (t, n) => n) {
  name = String(name).trim();
  if (!name) throw new Error('A space use needs a name.');
  const now = zoneSpaceNow(tx.epjson, zone, density), r = tx.get(SPACE_TYPE, name, true);
  for (const [k, x] of Object.entries(now)) r[k] = x ?? (['occ', 'lightsSched', 'equipSched'].includes(k) ? null : 0);
  const key = `own|${name}`;
  const others = Object.entries(tx.epjson[ZONE_SPACE] || {}).filter(([z, x]) => x.use === key && z !== zone).map(([z]) => z);
  if (others.length) applySpaceUse(tx, others, key, freeName);
  tx.get(ZONE_SPACE, zone, true).use = key;
  return key;
}
export function duplicateSpaceUse(tx, key, name, freeName) {
  const use = spaceUseOf(tx.epjson, key);
  if (!use) throw new Error(`No space use ${key}.`);
  const v = { ...use.v };
  if (use.kind === 'cs') for (const f of ['occ', 'lightsSched', 'equipSched']) if (v[f] && CS_SCHEDULES[v[f]]) v[f] = addCsSchedule(tx, v[f], freeName);
  Object.assign(tx.get(SPACE_TYPE, name, true), v);
  return `own|${name}`;
}
export function renameSpaceUse(tx, from, to) {
  const ep = tx.epjson;
  if (!ep[SPACE_TYPE]?.[from] || ep[SPACE_TYPE][to]) return false;
  Object.assign(tx.get(SPACE_TYPE, to, true), structuredClone(ep[SPACE_TYPE][from]));
  tx.remove(SPACE_TYPE, from);
  for (const [z, r] of Object.entries(ep[ZONE_SPACE] || {})) if (r.use === `own|${from}`) tx.get(ZONE_SPACE, z).use = `own|${to}`;
  return true;
}
export function removeSpaceUse(tx, name) {
  const ep = tx.epjson;
  tx.remove(SPACE_TYPE, name);
  for (const [z, r] of Object.entries(ep[ZONE_SPACE] || {})) if (r.use === `own|${name}`) delete tx.get(ZONE_SPACE, z).use;
}
