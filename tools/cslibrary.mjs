// Makes src/model/cs-library.js, the assembly, material and glazing templates, from a ClimateStudio
// library export (its library's JSON files): node tools/cslibrary.mjs "<export folder>"
// ClimateStudio is a one-way, optional source: the tool reads only the module this writes (names and
// values), never the export or ClimateStudio itself.
//
// Kept: opaque assemblies (layers of materials with thicknesses, and ClimateStudio's type: Facade,
// Partition, Roof, InteriorFloor, ExteriorFloor, GroundFloor), opaque materials, and simple glazing
// (U-factor, SHGC, visible transmittance). Left out: the spectral glass panes and gases (the export has no
// layered glazing assembly made of them). Kept too: the zone construction templates (as zone assembly
// sets) and the space-use templates (loads, schedules and outdoor air), with their schedules.
// Folded together: NECB 2020's assemblies repeated for each building type with the same layers (named
// without the building type), the DOE reference buildings' repeated for each building in a climate zone
// (named "DOE <zone> <name>", a building added where they differ).
// Left out too: ClimateStudio's own generic assemblies and glazing, and any user library in the export
// (a user's own work, never shipped); the standards' files' opaque materials are kept as materials.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = process.argv[2];
if (!dir) { console.error('usage: node tools/cslibrary.mjs "<ClimateStudio library export folder>"'); process.exit(1); }
const read = (f) => JSON.parse(readFileSync(join(dir, f), 'utf8').replace(/^﻿/, ''));
const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
const r6 = (x) => +Number(x).toFixed(6);

// the sets, in the order the pickers list them, each with where its figures come from
const SETS = [];
const setOf = (label, source) => { let i = SETS.findIndex((s) => s[0] === label); if (i < 0) { i = SETS.length; SETS.push([label, source]); } return i; };

const MATS = new Map(); // name -> [category, roughness 0-5, k, density, specific heat, thermal, solar, visible absorptance]
const matRow = (m, cat) => [cat, m.Roughness, r6(m.Conductivity), r6(m.Density), r6(m.SpecificHeat), r6(m.ThermalAbsorptance), r6(m.SolarAbsorptance), r6(m.VisibleAbsorptance)];
const same = (a, b) => JSON.stringify(a.slice(1)) === JSON.stringify(b.slice(1));
// a material by its name (the DOE's without their building prefix), kept once; another with the same
// name and other values gets the alternative name
function matName(m, name, alt, cat) {
  const row = matRow(m, cat);
  for (const n of [name, ...alt]) {
    const had = MATS.get(n);
    if (!had) { MATS.set(n, row); return n; }
    if (same(had, row)) return n;
  }
  throw new Error(`material ${name}: no free name`);
}

const ASMS = [], ASM_NAMES = new Set(), GLZ = [], GLZ_NAMES = new Set();
const RENAME = new Map(); // a construction's name in the export -> its name here (folded together)
const ZSETS = [], SPACES = [], SCHEDS = new Map(); // zone assembly sets, space uses, their schedules
const sigOf = (layers) => JSON.stringify(layers);
function addAsm(name, type, set, layers) {
  if (ASM_NAMES.has(name)) return;
  ASM_NAMES.add(name);
  ASMS.push([name, type, set, layers]);
}
function addGlz(name, set, g) {
  if (GLZ_NAMES.has(name)) return;
  GLZ_NAMES.add(name);
  GLZ.push([name, set, r6(g.UValue), r6(g.SHGF), r6(g.TVis)]);
}

const STD = /^(90\.1-2019|NECB-2020) /;
const isGeneric = (n) => !STD.test(n) && !/^Interior (Partition|Slab) \(/.test(n) && n !== 'defaultConstruction' && n !== 'defaultGlazing';
const standardOf = (f) => (/ASHRAE90\.1_2019_NRB/.test(f) ? ['ASHRAE 90.1-2019 · Nonresidential', 'ASHRAE 90.1-2019 baseline (Appendix G) envelope, nonresidential, by climate zone'] : /ASHRAE90\.1_2019_RB/.test(f) ? ['ASHRAE 90.1-2019 · Residential', 'ASHRAE 90.1-2019 baseline (Appendix G) envelope, residential, by climate zone']
  : /NECB2020_NRB/.test(f) ? ['NECB 2020 · Non-residential', 'National Energy Code of Canada for Buildings 2020, non-residential, by climate zone'] : /NECB2020_RB/.test(f) ? ['NECB 2020 · Residential', 'National Energy Code of Canada for Buildings 2020, residential, by climate zone'] : null);

// Zone assembly sets (ClimateStudio's zone construction templates): an assembly for each class of
// surface, by the names kept here; those with the same assemblies folded together (named for their
// climate zone where the export repeats them for each space type).
const CLASSES = [['facade', 'FacadeConstruction'], ['roof', 'RoofConstruction'], ['slab', 'SlabConstruction'], ['ground', 'GroundSlabConstruction'], ['exposed', 'ExternalFloorConstruction'], ['partition', 'PartitionConstruction'], ['groundwall', 'GroundWallConstruction']];
function zoneTemplates(d, setFor) {
  const by = new Map();
  for (const t of d.ZoneConstructionTemplates || []) {
    const c = t.Constructions, set = setFor(t), cls = {};
    for (const [k, f] of CLASSES) { const n = RENAME.get(c[f]) || c[f]; if (n && ASM_NAMES.has(n)) cls[k] = n; }
    if (!cls.facade) continue;
    const sig = `${set}|${JSON.stringify(cls)}`;
    if (!by.has(sig)) by.set(sig, { set, cls, names: [] });
    by.get(sig).names.push(c.Name.trim());
  }
  for (const x of by.values()) {
    const doe = /^(\w+)-(\w+)_Materials$/.exec(x.names[0]);
    const folded = doe ? `DOE ${doe[2]} ${doe[1]}` : x.names.length > 1 ? x.cls.facade.replace(/ Exterior Wall.*$/, '') : x.names[0];
    let n = folded, i = 2;
    while (ZSETS.some((z) => z[0] === n)) n = `${folded} (${i++})`;
    ZSETS.push([n, x.set, x.cls]);
  }
}
// A year schedule (365 days of 24 hours) as the tool's library schedules are: periods of months in
// which each day of the week has one profile (the one most of those days have: a holiday on its own is
// not kept), and the profiles. The export's year begins on a Sunday (its office schedules show it).
const r4 = (x) => +Number(x).toFixed(4);
function schedOf(y) {
  const days = y.DaySchedules.map((s) => s.Values.map(r4)), keyOf = (v) => v.join(','), profiles = [], idx = new Map();
  const ix = (v) => { const k = keyOf(v); if (!idx.has(k)) { idx.set(k, profiles.length); profiles.push(v); } return idx.get(k); };
  const ends = [31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365];
  const months = ends.map((e, m) => {
    const from = m ? ends[m - 1] : 0, wk = [];
    for (let w = 0; w < 7; w++) {
      const count = new Map();
      for (let d = from; d < e; d++) if (d % 7 === w) { const k = keyOf(days[d % days.length]); count.set(k, (count.get(k) || 0) + 1); }
      const best = [...count].sort((a, b) => b[1] - a[1])[0][0];
      wk.push(ix(best.split(',').map(Number)));
    }
    return wk;
  });
  const periods = [];
  months.forEach((wk, m) => { const last = periods[periods.length - 1]; if (last && last[1].join() === wk.join()) last[0] = m + 1; else periods.push([m + 1, wk]); });
  return { periods: periods.map(([m, wk]) => [m, [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1], wk]), profiles };
}
// Space uses (ClimateStudio's zone space-use templates): people per m2, lighting and equipment W/m2 (0
// where switched off), the three schedules, and the outdoor air (L/s per person, per m2); the same
// figures under one name with its climate zone dropped.
function spaceUses(d, set) {
  const ys = new Map((d.YearSchedules365 || []).map((y) => [y.Name, y]));
  const sched = (n) => {
    const y = ys.get(n);
    if (!y) return null;
    const v = schedOf(y), had = SCHEDS.get(n);
    if (!had) { SCHEDS.set(n, v); return n; }
    if (JSON.stringify(had) === JSON.stringify(v)) return n;
    const alt = `${n} (${CS_SET_SHORT(set)})`;
    SCHEDS.set(alt, v);
    return alt;
  };
  const seen = new Set();
  for (const t of d.ZoneSpaceUseTemplates || []) {
    const L = t.Loads, C = t.Conditioning || {}, name = `${SETS[set][0].startsWith('DOE') ? 'DOE ' : ''}${t.Name.replace(/ CZ \S+$/, '').trim()}`;
    if (seen.has(name)) continue;
    seen.add(name);
    SPACES.push([name, set, {
      people: L.PeopleIsOn ? r6(L.PeopleDensity) : 0, lights: L.LightsIsOn ? r4(L.LightingPowerDensity) : 0, equip: L.EquipmentIsOn ? r4(L.EquipmentPowerDensity) : 0,
      occ: sched(L.OccupancySchedule), lightsSched: sched(L.LightsAvailibilitySchedule), equipSched: sched(L.EquipmentAvailibilitySchedule),
      oaPerson: r4(C.MinFreshAirPerson || 0), oaArea: r4(C.MinFreshAirArea || 0),
    }]);
  }
}
const CS_SET_SHORT = (i) => SETS[i][0].split(' · ')[0];

for (const f of files.sort()) {
  if (/User Library/.test(f)) continue; // a user's own library: never shipped
  const d = read(f), std = standardOf(f), doe = /DOE Reference/.test(f);
  // materials on their own (the picker's list): the standards' files' (the DOE's come with their assemblies)
  if (!doe) for (const m of d.OpaqueMaterials || []) if (m.Name !== 'defaultMat') matName(m, m.Name, [], m.Category || m.Type || 'Other');
  const lay = (c, pre = '') => c.Layers.map((l) => [matName(l.Material, l.Material.Name.slice(pre.length), [`${l.Material.Name.slice(pre.length)} (${pre.replace(/_$/, '')})`], doe ? 'DOE reference buildings' : (l.Material.Category || l.Material.Type || 'Other')), r6(l.Thickness)]);
  if (doe) {
    // by climate zone and name: one per set of layers (a building named where they differ)
    const groups = new Map();
    for (const c of d.OpaqueConstructions) {
      const [pre, base] = [c.Name.slice(0, c.Name.indexOf('_')), c.Name.slice(c.Name.indexOf('_') + 1)], cz = pre.slice(pre.lastIndexOf('-') + 1), bld = pre.slice(0, pre.lastIndexOf('-'));
      const k = `${cz}|${base}`, layers = lay(c, `${pre}_`), sig = sigOf(layers);
      if (!groups.has(k)) groups.set(k, new Map());
      const g = groups.get(k);
      if (!g.has(sig)) g.set(sig, { bld, type: c.Type, layers, cz, base, orig: [] });
      g.get(sig).orig.push(c.Name);
    }
    for (const [, g] of [...groups].sort((a, b) => a[0].localeCompare(b[0]))) {
      for (const x of g.values()) {
        const n = `DOE ${x.cz} ${x.base}${g.size > 1 ? ` (${x.bld})` : ''}`;
        addAsm(n, x.type, setOf(`DOE reference buildings · ${x.cz}`, `US DOE commercial prototype (reference) buildings, climate zone ${x.cz}`), x.layers);
        for (const o of x.orig) RENAME.set(o, n);
      }
    }
    const gg = new Map();
    for (const g of d.GlazingConstructionsSimple) {
      const pre = g.Name.slice(0, g.Name.indexOf('_')), base = g.Name.slice(g.Name.indexOf('_') + 1), cz = pre.slice(pre.lastIndexOf('-') + 1), bld = pre.slice(0, pre.lastIndexOf('-'));
      const k = `${cz}|${base}`, sig = `${g.UValue}|${g.SHGF}|${g.TVis}`;
      if (!gg.has(k)) gg.set(k, new Map());
      if (!gg.get(k).has(sig)) gg.get(k).set(sig, { g, cz, base, bld });
    }
    for (const [, m] of [...gg].sort((a, b) => a[0].localeCompare(b[0]))) for (const x of m.values()) addGlz(`DOE ${x.cz} ${x.base}${m.size > 1 ? ` (${x.bld})` : ''}`, setOf(`DOE reference buildings · ${x.cz}`, `US DOE commercial prototype (reference) buildings, climate zone ${x.cz}`), x.g);
    zoneTemplates(d, (t) => { const cz = /-(\w+)_/.exec(t.Constructions.FacadeConstruction)?.[1] || ''; return setOf(`DOE reference buildings · ${cz}`, `US DOE commercial prototype (reference) buildings, climate zone ${cz}`); });
    spaceUses(d, setOf('DOE reference buildings · loads', 'US DOE commercial prototype (reference) buildings: loads and schedules (their climate zone 1A versions)'));
    continue;
  }
  if (!std) continue; // the glazing library: spectral panes only (left out)
  const set = setOf(...std);
  // NECB: one per climate zone and surface where every building type has the same layers
  const necb = new Map();
  for (const c of d.OpaqueConstructions) {
    if (c.Name === 'defaultConstruction') continue;
    if (isGeneric(c.Name)) continue; // ClimateStudio's own generic assemblies: left out
    const m = /^NECB-2020 (Non-residential|Residential) (.+) CZ (\S+) (.+)$/.exec(c.Name);
    if (!m) { addAsm(c.Name, c.Type, set, lay(c)); continue; }
    const k = `${m[1]}|${m[3]}|${m[4]}`;
    if (!necb.has(k)) necb.set(k, []);
    necb.get(k).push({ c, layers: lay(c), m });
  }
  for (const list of necb.values()) {
    const sigs = new Set(list.map((x) => sigOf(x.layers)));
    if (sigs.size === 1) { const { c, m, layers } = list[0], n = `NECB-2020 ${m[1]} CZ ${m[3]} ${m[4]}`; addAsm(n, c.Type, set, layers); for (const x of list) RENAME.set(x.c.Name, n); } else for (const x of list) addAsm(x.c.Name, x.c.Type, set, x.layers);
  }
  const ng = new Map();
  for (const g of d.GlazingConstructionsSimple) {
    if (g.Name === 'defaultGlazing') continue;
    if (isGeneric(g.Name)) continue;
    const m = /^NECB-2020 (Non-residential|Residential) (.+) CZ (\S+) (.+)$/.exec(g.Name);
    if (!m) { addGlz(g.Name, set, g); continue; }
    const k = `${m[1]}|${m[3]}|${m[4]}`;
    if (!ng.has(k)) ng.set(k, []);
    ng.get(k).push({ g, m });
  }
  for (const list of ng.values()) {
    const sigs = new Set(list.map(({ g }) => `${g.UValue}|${g.SHGF}|${g.TVis}`));
    if (sigs.size === 1) { const { g, m } = list[0]; addGlz(`NECB-2020 ${m[1]} CZ ${m[3]} ${m[4]}`, set, g); } else for (const { g } of list) addGlz(g.Name, set, g);
  }
  zoneTemplates(d, () => set);
  spaceUses(d, set);
}
// the sets in their order: the standards, then the DOE's by climate zone
const order = SETS.map((s, i) => i).sort((a, b) => {
  const rank = (i) => (SETS[i][0].startsWith('ASHRAE') ? 0 : SETS[i][0].startsWith('NECB') ? 1 : 2);
  return rank(a) - rank(b) || SETS[a][0].localeCompare(SETS[b][0], 'en', { numeric: true });
});
const remap = new Map(order.map((o, i) => [o, i]));
const sets = order.map((i) => SETS[i]);
for (const a of ASMS) a[2] = remap.get(a[2]);
for (const g of GLZ) g[1] = remap.get(g[1]);
for (const z of ZSETS) z[1] = remap.get(z[1]);
for (const x of SPACES) x[1] = remap.get(x[1]);
ZSETS.sort((a, b) => a[1] - b[1]);
SPACES.sort((a, b) => a[1] - b[1]);
ASMS.sort((a, b) => a[2] - b[2]);
GLZ.sort((a, b) => a[1] - b[1]);
const version = read(files[0]).Version;
const lines = (rows) => rows.map((r) => `  ${JSON.stringify(r)},`).join('\n');
const out = `// Assembly, material and glazing templates, read from a ClimateStudio library export (version ${version})
// by tools/cslibrary.mjs: names and values only (see that script for what is kept and folded together).
// Generated: do not edit by hand. Each set's source is in CS_SETS; METHODS.md has the row.
//
// CS_SETS: [label, source]
// CS_MATERIALS: name -> [category, roughness (0 very rough ... 5 very smooth), conductivity W/m·K,
//   density kg/m³, specific heat J/kg·K, thermal, solar, visible absorptance]
// CS_ASSEMBLIES: [name, ClimateStudio type, set, [[material, thickness m], ...] outside first]
// CS_GLAZING: [name, set, U-factor W/m²·K, SHGC, visible transmittance]
// CS_ZONE_SETS: [name, set, { facade, roof, slab, ground, exposed, partition, groundwall: assembly }]
// CS_SPACE_USES: [name, set, { people /m², lights W/m², equip W/m², occ, lightsSched, equipSched
//   (CS_SCHEDULES names), oaPerson L/s·person, oaArea L/s·m² }]
// CS_SCHEDULES: name -> { periods: [[to month, to day, [profile, Sunday ... Saturday]]], profiles: [[24 hours]] }
export const CS_SETS = [
${lines(sets)}
];
export const CS_MATERIALS = {
${[...MATS].sort((a, b) => a[0].localeCompare(b[0])).map(([n, r]) => `  ${JSON.stringify(n)}: ${JSON.stringify(r)},`).join('\n')}
};
export const CS_ASSEMBLIES = [
${lines(ASMS)}
];
export const CS_GLAZING = [
${lines(GLZ)}
];
export const CS_ZONE_SETS = [
${lines(ZSETS)}
];
export const CS_SPACE_USES = [
${lines(SPACES)}
];
export const CS_SCHEDULES = {
${[...SCHEDS].map(([n, v]) => `  ${JSON.stringify(n)}: ${JSON.stringify(v)},`).join('\n')}
};
`;
writeFileSync(new URL('../src/model/cs-library.js', import.meta.url), out);
console.log(`${sets.length} sets, ${MATS.size} materials, ${ASMS.length} assemblies, ${GLZ.length} glazings, ${ZSETS.length} zone sets, ${SPACES.length} space uses, ${SCHEDS.size} schedules, ${(out.length / 1024).toFixed(0)} KB`);
