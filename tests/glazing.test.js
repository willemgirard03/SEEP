// Layered glazing copies (src/model/glazing.js): the original left as it is, the copy's gaps and panes
// changed. On Example_02's double glazing (skipped when missing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { edit, layersOf, rename, GLZ_COPY } from '../src/model/edit.js';
import * as G from '../src/model/glazing.js';

const FILE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'Example 02', 'Results', '2226_Emmenweid.epJSON');
const skip = !existsSync(FILE) && 'Example_02 is not on this computer';

test('a layered glazing copied: gaps and panes changed on the copy, the original as it was', { skip }, () => {
  const ep = JSON.parse(readFileSync(FILE, 'utf8'));
  const orig = Object.keys(ep.Construction).find((n) => G.isLayeredGlazing(ep, n));
  assert.ok(orig);
  const before = structuredClone(ep.Construction[orig]), gas0 = structuredClone(ep['WindowMaterial:Gas']);
  // the original: not changed here
  assert.throws(() => edit(ep, (tx) => G.setGap(tx, orig, 1, { thickness: 0.016 })), /tested/);
  edit(ep, (tx) => G.copyGlazing(tx, orig, 'My glazing'));
  assert.equal(ep[GLZ_COPY]['My glazing'].from, orig);
  let l = layersOf(ep.Construction['My glazing']);
  assert.equal(l[0], layersOf(before)[0]); // the panes: the original's glass
  assert.notEqual(l[1], layersOf(before)[1]); // the gap: its own
  // a gap's thickness and gas
  edit(ep, (tx) => G.setGap(tx, 'My glazing', 1, { thickness: 0.016, gas: 'Argon' }));
  assert.equal(ep['WindowMaterial:Gas'][l[1]].thickness, 0.016);
  assert.equal(ep['WindowMaterial:Gas'][l[1]].gas_type, 'Argon');
  assert.throws(() => edit(ep, (tx) => G.setGap(tx, 'My glazing', 0, { thickness: 0.01 })), /not a gap/);
  // panes added to four; a fifth refused
  const n0 = l.length;
  edit(ep, (tx) => G.addPane(tx, 'My glazing'));
  l = layersOf(ep.Construction['My glazing']);
  assert.equal(l.length, n0 + 2);
  assert.ok(G.isLayeredGlazing(ep, 'My glazing'));
  assert.notEqual(l[n0], l[n0 - 2]); // the new gap: its own copy of the innermost
  while (l.length < 7) { edit(ep, (tx) => G.addPane(tx, 'My glazing')); l = layersOf(ep.Construction['My glazing']); }
  assert.throws(() => edit(ep, (tx) => G.addPane(tx, 'My glazing')), /up to 4/);
  // a pane swapped and moved: the gaps stay where they are
  const other = Object.keys(ep['WindowMaterial:Glazing']).find((m) => m !== l[0]);
  edit(ep, (tx) => G.setPane(tx, 'My glazing', 0, other));
  edit(ep, (tx) => G.movePane(tx, 'My glazing', 0, 1));
  l = layersOf(ep.Construction['My glazing']);
  assert.equal(l[2], other);
  assert.ok(G.isLayeredGlazing(ep, 'My glazing'));
  // panes taken out, to one; their gaps gone from the model
  const gaps = l.filter((m) => ep['WindowMaterial:Gas'][m]);
  edit(ep, (tx) => G.removePane(tx, 'My glazing', 6));
  edit(ep, (tx) => G.removePane(tx, 'My glazing', 0));
  edit(ep, (tx) => G.removePane(tx, 'My glazing', 0));
  l = layersOf(ep.Construction['My glazing']);
  assert.equal(l.length, 1);
  assert.throws(() => edit(ep, (tx) => G.removePane(tx, 'My glazing', 0)), /one pane/);
  for (const m of gaps) assert.ok(!ep['WindowMaterial:Gas'][m], m);
  // renamed: still the model's own
  edit(ep, (tx) => rename(tx, 'construction', 'My glazing', 'Triple'));
  assert.ok(G.glazingCopyOf(ep, 'Triple') && !ep[GLZ_COPY]['My glazing']);
  // the original and its gas untouched
  assert.deepEqual(ep.Construction[orig], before);
  for (const [n, g] of Object.entries(gas0)) assert.deepEqual(ep['WindowMaterial:Gas'][n], g);
});
