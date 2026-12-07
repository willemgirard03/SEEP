// The library's templates (cs-library.js, read from a ClimateStudio library export) brought into a
// model when picked: an opaque assembly with its materials and its type, a simple glazing as a
// WindowMaterial:SimpleGlazingSystem and its one-layer construction, or a material on its own.
//
// A template material comes without a thickness (the assembly gives each layer its own), so in the model
// each is a Material of one thickness, named with it ("General Concrete 200mm"); one of that name and the
// same values already there is used again, one with other values leaves the name to the next free one; a
// template named with a thickness ("Cork Tile - 3.2mm") is named with the one it has here.
// Roughness: ClimateStudio's 0-5 as EnergyPlus's six words, very rough to very smooth.
import { CS_SETS, CS_MATERIALS, CS_ASSEMBLIES, CS_GLAZING, CS_ZONE_SETS, CS_SPACE_USES, CS_SCHEDULES } from './cs-library.js';
import { ASM_TYPE, ASM_TYPES, freeName, MATERIAL_TYPES, thicknessName } from './edit.js';
import { LAYER_FIELDS } from './constructions.js';

export { CS_SETS, CS_MATERIALS, CS_ASSEMBLIES, CS_GLAZING, CS_ZONE_SETS, CS_SPACE_USES, CS_SCHEDULES };
const ROUGH = ['VeryRough', 'Rough', 'MediumRough', 'MediumSmooth', 'Smooth', 'VerySmooth'];
const close = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(a), Math.abs(b));

export const csAssembly = (name) => CS_ASSEMBLIES.find((a) => a[0] === name) || null;
export const csGlazing = (name) => CS_GLAZING.find((g) => g[0] === name) || null;

// a template material at a thickness (m), in the model: its name there
export function addCsMaterial(tx, name, thickness) {
  const r = CS_MATERIALS[name];
  if (!r) throw new Error(`No template material ${name}.`);
  const [, rough, k, rho, c, ta, sa, va] = r;
  const want = { roughness: ROUGH[rough] || 'MediumRough', thickness, conductivity: k, density: rho, specific_heat: c, thermal_absorptance: ta, solar_absorptance: sa, visible_absorptance: va };
  const label = thicknessName(name, thickness); // its own "3.2mm" made the thickness it has here
  for (let i = 1; ; i++) {
    const n = i === 1 ? label : `${label} ${i}`, had = tx.epjson.Material?.[n];
    if (had && ['thickness', 'conductivity', 'density', 'specific_heat'].every((f) => close(had[f], want[f]))) return n;
    if (!had && !MATERIAL_TYPES.some((t) => tx.epjson[t]?.[n])) { Object.assign(tx.get('Material', n, true), want); return n; }
  }
}

// a template assembly in the model (its materials, its type): its name there (the template's, else the
// next free one; one of that name with the same layers is used again)
export function addCsAssembly(tx, name) {
  const a = csAssembly(name);
  if (!a) throw new Error(`No template assembly ${name}.`);
  const [, type, , layers] = a;
  const mats = layers.map(([m, t]) => addCsMaterial(tx, m, t));
  const same = (c) => c && LAYER_FIELDS.every((f, i) => (c[f] || null) === (mats[i] || null));
  if (same(tx.epjson.Construction?.[name])) return name;
  const n = freeName(tx.epjson, ['Construction'], name);
  Object.assign(tx.get('Construction', n, true), Object.fromEntries(mats.map((m, i) => [LAYER_FIELDS[i], m])));
  if (ASM_TYPES[type]) tx.get(ASM_TYPE, n, true).type = type;
  return n;
}

// a template glazing in the model: a simple glazing system of its figures and a construction of it
export function addCsGlazing(tx, name) {
  const g = csGlazing(name);
  if (!g) throw new Error(`No template glazing ${name}.`);
  const [, , u, shgc, vt] = g, ep = tx.epjson;
  const had = ep['WindowMaterial:SimpleGlazingSystem']?.[name];
  if (had && close(had.u_factor, u) && close(had.solar_heat_gain_coefficient, shgc) && ep.Construction?.[name]?.outside_layer === name) return name;
  const m = freeName(ep, MATERIAL_TYPES, name), n = freeName(ep, ['Construction'], name);
  Object.assign(tx.get('WindowMaterial:SimpleGlazingSystem', m, true), { u_factor: u, solar_heat_gain_coefficient: shgc, visible_transmittance: vt });
  tx.get('Construction', n, true).outside_layer = m;
  return n;
}
