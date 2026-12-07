// Layered glazing (glass panes and gas gaps, WindowMaterial:Glazing and WindowMaterial:Gas): copies of
// one to change. A glazing as the model or library has it is taken as tested (its maker's or its
// standard's figures) and stays as it is; its copy (Duplicate) is the model's own, marked not tested
// (GLZ_COPY, the tool's own record: name -> { from }, not written for EnergyPlus).
//
// On a copy: a gap's thickness and gas can be changed, and panes added, taken out, moved and swapped for
// another of the model's glass. A pane's own thickness is not: its optical data were measured at that
// thickness. EnergyPlus works out the window's U and SHGC from the layers (its window calculation:
// the gaps' convection and radiation included, so a gap's resistance is not in proportion to its
// thickness); the tool adds nothing up itself.
import { layersOf, setLayers, materialType, copyMaterial, freeName, GLZ_COPY, MATERIAL_TYPES } from './edit.js';

export const GASES = ['Air', 'Argon', 'Krypton', 'Xenon'];
export const MAX_PANES = 4; // EnergyPlus's window calculation takes up to four glass layers
const GLASS = 'WindowMaterial:Glazing', GAS = 'WindowMaterial:Gas';
const isGlass = (ep, m) => materialType(ep, m) === GLASS;
const isGas = (ep, m) => materialType(ep, m) === GAS;

export const glazingCopyOf = (ep, name) => ep[GLZ_COPY]?.[name] || null;
// glass and gas only, glass at both faces
export function isLayeredGlazing(ep, name) {
  const l = layersOf(ep.Construction?.[name] || {});
  return l.length > 0 && l.every((m) => isGlass(ep, m) || isGas(ep, m)) && isGlass(ep, l[0]) && isGlass(ep, l[l.length - 1]);
}
// the copy: its gaps of its own (its panes the original's glass); marked not tested
export function copyGlazing(tx, name, newName) {
  const ep = tx.epjson;
  if (!ep.Construction?.[name]) throw new Error(`No glazing ${name}.`);
  if (ep.Construction[newName]) throw new Error(`There is already a construction ${newName}.`);
  const layers = layersOf(ep.Construction[name]).map((m) => (isGas(ep, m) ? copyMaterial(tx, m, `${m} (${newName})`) : m));
  setLayers(tx.get('Construction', newName, true), layers);
  tx.get(GLZ_COPY, newName, true).from = ep[GLZ_COPY]?.[name]?.from || name;
  return newName;
}
function ownLayers(tx, name) {
  if (!tx.epjson[GLZ_COPY]?.[name]) throw new Error(`${name} is taken as tested: duplicate it to change it.`);
  if (!isLayeredGlazing(tx.epjson, name)) throw new Error(`${name} is not glass and gas layers.`);
  return layersOf(tx.epjson.Construction[name]);
}
const usedElsewhere = (ep, m, name) => Object.entries(ep.Construction || {}).some(([n, c]) => n !== name && layersOf(c).includes(m));
// a gap's gas, its own (copied first if another construction, or another gap, has it)
function ownGap(tx, name, l, i) {
  const ep = tx.epjson, m = l[i];
  if (!isGas(ep, m)) throw new Error(`Layer ${i + 1} is not a gap.`);
  if (!usedElsewhere(ep, m, name) && l.filter((x) => x === m).length === 1) return m;
  l[i] = copyMaterial(tx, m, `${m} (${name})`);
  setLayers(tx.get('Construction', name), l);
  return l[i];
}
// a gap's thickness (m) or gas
export function setGap(tx, name, i, { thickness, gas } = {}) {
  const l = ownLayers(tx, name), g = tx.get(GAS, ownGap(tx, name, l, i));
  if (thickness !== undefined) {
    if (!(thickness > 0 && thickness <= 0.1)) throw new Error('A gap is more than 0 and at most 100 mm.');
    g.thickness = thickness;
  }
  if (gas !== undefined) {
    if (!GASES.includes(gas)) throw new Error(`No gas ${gas}.`);
    g.gas_type = gas;
  }
}
// a pane swapped for another of the model's glass
export function setPane(tx, name, i, glass) {
  const l = ownLayers(tx, name), ep = tx.epjson;
  if (!isGlass(ep, l[i]) || !isGlass(ep, glass)) throw new Error('A pane is swapped for glass.');
  l[i] = glass;
  setLayers(tx.get('Construction', name), l);
}
const paneIndices = (ep, l) => l.map((m, i) => (isGlass(ep, m) ? i : -1)).filter((i) => i >= 0);
// a pane on the inside (glass: the model's; else the innermost again), behind a gap as the innermost one
// (else 13 mm of air)
export function addPane(tx, name, glass = null) {
  const l = ownLayers(tx, name), ep = tx.epjson;
  if (paneIndices(ep, l).length >= MAX_PANES) throw new Error(`EnergyPlus takes up to ${MAX_PANES} panes.`);
  glass ||= l[l.length - 1];
  if (!isGlass(ep, glass)) throw new Error(`${glass} is not glass.`);
  const last = [...l].reverse().find((m) => isGas(ep, m));
  const gap = last ? copyMaterial(tx, last, `${last} (${name})`) : freeName(ep, MATERIAL_TYPES, `Air 13mm (${name})`);
  if (!last) Object.assign(tx.get(GAS, gap, true), { gas_type: 'Air', thickness: 0.0127 });
  setLayers(tx.get('Construction', name), [...l, gap, glass]);
}
// a pane taken out, with the gap on its outside (the first pane: the gap behind it); its gas, if no
// other has it, out of the model too
export function removePane(tx, name, i) {
  const l = ownLayers(tx, name), ep = tx.epjson;
  if (!isGlass(ep, l[i])) throw new Error(`Layer ${i + 1} is not a pane.`);
  if (paneIndices(ep, l).length < 2) throw new Error('A glazing keeps one pane at least.');
  const at = i > 0 ? i - 1 : 0, gone = l.splice(at, 2);
  setLayers(tx.get('Construction', name), l);
  for (const m of gone) if (isGas(ep, m) && !l.includes(m) && !usedElsewhere(ep, m, name)) tx.remove(GAS, m);
}
// a pane moved one place out (dir -1) or in (+1): it trades places with the pane there, the gaps stay
export function movePane(tx, name, i, dir) {
  const l = ownLayers(tx, name), panes = paneIndices(tx.epjson, l), k = panes.indexOf(i), j = panes[k + dir];
  if (k < 0 || j === undefined) return false;
  [l[i], l[j]] = [l[j], l[i]];
  setLayers(tx.get('Construction', name), l);
  return true;
}
