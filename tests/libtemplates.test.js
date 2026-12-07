// The library's templates brought into a model, and an assembly's type kept through its edits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { edit, copyConstruction, rename, removeConstruction, assemblyTypeOf, setAssemblyType, moveLayerTo, ASM_TYPE, layersOf, setLayer, addLayer, thicknessName } from '../src/model/edit.js';
import { addCsAssembly, addCsGlazing, addCsMaterial, CS_ASSEMBLIES, CS_GLAZING, CS_MATERIALS, CS_SETS } from '../src/model/libtemplates.js';

test('every template assembly names materials the templates have, with a type and a set', () => {
  assert.ok(CS_ASSEMBLIES.length > 100 && CS_GLAZING.length > 20);
  for (const [name, type, set, layers] of CS_ASSEMBLIES) {
    assert.ok(CS_SETS[set], name);
    assert.ok(['Facade', 'Partition', 'Roof', 'InteriorFloor', 'ExteriorFloor', 'GroundFloor'].includes(type), `${name}: ${type}`);
    assert.ok(layers.length >= 1 && layers.length <= 10, name);
    for (const [m, t] of layers) { assert.ok(CS_MATERIALS[m], `${name}: ${m}`); assert.ok(t > 0, `${name}: ${m} ${t}`); }
  }
  assert.equal(new Set(CS_ASSEMBLIES.map((a) => a[0])).size, CS_ASSEMBLIES.length);
  for (const [name, set, u, shgc, vt] of CS_GLAZING) { assert.ok(CS_SETS[set], name); assert.ok(u > 0 && shgc > 0 && shgc < 1 && vt >= 0 && vt <= 1, name); }
});

test('a template assembly comes in with its materials, each at its thickness, and its type', () => {
  const ep = {};
  const [name, type, , layers] = CS_ASSEMBLIES.find((a) => a[3].length >= 2);
  let made;
  edit(ep, (tx) => { made = addCsAssembly(tx, name); });
  assert.equal(made, name);
  const mats = layersOf(ep.Construction[name]);
  assert.equal(mats.length, layers.length);
  mats.forEach((m, i) => { assert.ok(Math.abs(ep.Material[m].thickness - layers[i][1]) < 1e-9); assert.equal(ep.Material[m].conductivity, CS_MATERIALS[layers[i][0]][2]); });
  assert.equal(ep[ASM_TYPE][name].type, type);
  // again: the same one, nothing new
  const n0 = Object.keys(ep.Material).length;
  edit(ep, (tx) => { made = addCsAssembly(tx, name); });
  assert.equal(made, name);
  assert.equal(Object.keys(ep.Material).length, n0);
});

test('a material of the same name and other values takes the next name; a glazing is a simple system', () => {
  const ep = { Material: { 'XPS Board 120mm': { thickness: 0.12, conductivity: 9, density: 1, specific_heat: 1 } } };
  let n;
  edit(ep, (tx) => { n = addCsMaterial(tx, 'XPS Board', 0.12); });
  assert.equal(n, 'XPS Board 120mm 2');
  const g = CS_GLAZING[0];
  edit(ep, (tx) => { n = addCsGlazing(tx, g[0]); });
  assert.equal(ep.Construction[n].outside_layer, g[0]);
  assert.equal(ep['WindowMaterial:SimpleGlazingSystem'][g[0]].u_factor, g[2]);
});

test("an assembly's type: its record, else the surfaces using it, else its name; kept through copy, rename and removal", () => {
  const ep = { Material: { A: { thickness: 0.1 }, B: { thickness: 0.2 } }, Construction: { W: { outside_layer: 'A', layer_2: 'B' }, 'Office floor': { outside_layer: 'A' } } };
  assert.equal(assemblyTypeOf(ep, 'W', { Partition: 3, Facade: 1 }), 'Partition');
  assert.equal(assemblyTypeOf(ep, 'W'), 'Facade');
  assert.equal(assemblyTypeOf(ep, 'Office floor'), 'InteriorFloor');
  edit(ep, (tx) => setAssemblyType(tx, 'W', 'Roof'));
  assert.equal(assemblyTypeOf(ep, 'W', { Partition: 3 }), 'Roof');
  edit(ep, (tx) => copyConstruction(tx, 'W', 'W2'));
  assert.equal(ep[ASM_TYPE].W2.type, 'Roof');
  edit(ep, (tx) => rename(tx, 'construction', 'W2', 'W3'));
  assert.equal(ep[ASM_TYPE].W3.type, 'Roof');
  assert.equal(ep[ASM_TYPE].W2, undefined);
  edit(ep, (tx) => removeConstruction(tx, 'W3'));
  assert.equal(ep[ASM_TYPE].W3, undefined);
  edit(ep, (tx) => moveLayerTo(tx, 'W', 0, 1));
  assert.deepEqual(layersOf(ep.Construction.W), ['B', 'A']);
});

test("a layer's thickness is its assembly's: a material named by it, found, renamed or copied", () => {
  const conc = { roughness: 'Rough', thickness: 0.2, conductivity: 1.7, density: 2300, specific_heat: 900 };
  const ep = { Material: { 'Concrete 200mm': { ...conc }, Ins: { roughness: 'Rough', thickness: 0.1, conductivity: 0.04, density: 30, specific_heat: 1400 } },
    Construction: { A: { outside_layer: 'Concrete 200mm', layer_2: 'Ins' }, B: { outside_layer: 'Concrete 200mm' } } };
  assert.equal(thicknessName('Concrete 200mm', 0.15), 'Concrete 150mm');
  assert.equal(thicknessName('Ins', 0.12), 'Ins 120mm');
  assert.equal(thicknessName('Lime plaster_0.025_Wall', 0.03, 0.025), 'Lime plaster_0.03_Wall');
  assert.equal(thicknessName('Lime plaster_0.025_Wall', 0.03, 0.02), 'Lime plaster_0.025_Wall 30mm');
  let cork;
  edit(ep, (tx) => { cork = addCsMaterial(tx, 'Cork Tile - 3.2mm', 0.1); });
  assert.equal(cork, 'Cork Tile - 100mm');
  // shared with B: A gets a copy named by its thickness, B keeps 200 mm
  edit(ep, (tx) => setLayer(tx, 'A', 0, { thickness: 0.15 }));
  assert.deepEqual(layersOf(ep.Construction.A), ['Concrete 150mm', 'Ins']);
  assert.equal(ep.Material['Concrete 150mm'].thickness, 0.15);
  assert.equal(ep.Material['Concrete 200mm'].thickness, 0.2);
  // back to 200 mm: the one there is used again, the 150 mm one (now in no assembly) goes
  edit(ep, (tx) => setLayer(tx, 'A', 0, { thickness: 0.2 }));
  assert.deepEqual(layersOf(ep.Construction.A), ['Concrete 200mm', 'Ins']);
  assert.equal(ep.Material['Concrete 150mm'], undefined);
  // used by this layer only: changed in place and renamed
  edit(ep, (tx) => setLayer(tx, 'A', 1, { thickness: 0.12 }));
  assert.deepEqual(layersOf(ep.Construction.A), ['Concrete 200mm', 'Ins 120mm']);
  // a layer duplicated, then one of the two made thinner: the other keeps its thickness
  edit(ep, (tx) => addLayer(tx, 'A', 2, 'Ins 120mm'));
  edit(ep, (tx) => setLayer(tx, 'A', 2, { thickness: 0.05 }));
  assert.deepEqual(layersOf(ep.Construction.A), ['Concrete 200mm', 'Ins 120mm', 'Ins 50mm']);
  assert.equal(ep.Material['Ins 120mm'].thickness, 0.12);
});
