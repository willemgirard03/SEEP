// Zone templates (src/model/zonetemplates.js): assembly sets and space uses given to zones, matched,
// saved as the model's own, duplicated, renamed and removed. On Example_02 (skipped when missing).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { importEpJSON } from '../src/model/import-epjson.js';
import { edit, zoneSettings, freeName } from '../src/model/edit.js';
import { CS_ZONE_SETS, CS_SPACE_USES, CS_SCHEDULES, CS_ASSEMBLIES } from '../src/model/libtemplates.js';
import * as Z from '../src/model/zonetemplates.js';

const FILE = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), 'Example 02', 'Results', '2226_Emmenweid.epJSON');
const skip = !existsSync(FILE) && 'Example_02 is not on this computer';
const fresh = () => { const epjson = JSON.parse(readFileSync(FILE, 'utf8')); return { epjson, model: importEpJSON(epjson) }; };
const ZONE = '2F_Office_8';
const free = (ep) => (types, n) => freeName(ep, types, n);

test('the library zone sets name assemblies the templates have; space uses name schedules they have', () => {
  const names = new Set(CS_ASSEMBLIES.map((a) => a[0]));
  assert.ok(CS_ZONE_SETS.length > 50 && CS_SPACE_USES.length > 100);
  for (const [n, , cls] of CS_ZONE_SETS) { assert.ok(cls.facade, n); for (const a of Object.values(cls)) assert.ok(names.has(a), `${n}: ${a}`); }
  for (const [n, , v] of CS_SPACE_USES) for (const f of ['occ', 'lightsSched', 'equipSched']) assert.ok(!v[f] || CS_SCHEDULES[v[f]], `${n}: ${v[f]}`);
  for (const [n, s] of Object.entries(CS_SCHEDULES)) {
    assert.equal(s.periods[s.periods.length - 1][0], 12, n);
    for (const [, , wk] of s.periods) assert.ok(wk.length === 7 && wk.every((i) => s.profiles[i]?.length === 24), n);
  }
});

test('an assembly set given to a zone, kept while it matches; changed, saved as its own and given again', { skip }, () => {
  const { epjson, model } = fresh();
  edit(epjson, (tx) => Z.applyZoneSet(tx, model, [ZONE], 'typ|Commercial, concrete'));
  let m = importEpJSON(epjson), st = Z.zoneSetState(epjson, m, ZONE);
  assert.equal(st.key, 'typ|Commercial, concrete');
  assert.ok(st.matches);
  const facade = Z.zoneClasses(m, ZONE).facade;
  assert.equal(facade, st.set.cls.facade);
  // a class picked: no longer the set's
  const other = Object.keys(epjson.Construction).find((n) => !n.endsWith('_FLIPPED') && n !== facade && !n.startsWith('Commercial'));
  edit(epjson, (tx) => Z.setZoneClass(tx, m, ZONE, 'facade', other));
  m = importEpJSON(epjson);
  assert.equal(Z.zoneSetState(epjson, m, ZONE).matches, false);
  // a class it has none of: kept for it
  edit(epjson, (tx) => Z.setZoneClass(tx, m, ZONE, 'groundwall', facade));
  assert.equal(epjson[Z.ZONE_ZSET][ZONE].classes.groundwall, facade);
  // saved as the model's own: the zone takes it, with the kept class
  let key;
  edit(epjson, (tx) => { key = Z.saveZoneSet(tx, m, ZONE, 'Office set'); });
  assert.equal(key, 'own|Office set');
  assert.equal(epjson[Z.ZSET_TYPE]['Office set'].facade, other);
  assert.equal(epjson[Z.ZSET_TYPE]['Office set'].groundwall, facade);
  assert.ok(Z.zoneSetState(epjson, m, ZONE).matches);
  // a second zone given it, then the set saved again from the first: the second follows
  const z2 = Object.keys(m.zones).find((z) => z !== ZONE && Z.zoneClasses(m, z).facade);
  edit(epjson, (tx) => Z.applyZoneSet(tx, m, [z2], key));
  m = importEpJSON(epjson);
  edit(epjson, (tx) => Z.setZoneClass(tx, m, ZONE, 'facade', facade));
  m = importEpJSON(epjson);
  edit(epjson, (tx) => Z.saveZoneSet(tx, m, ZONE, 'Office set'));
  m = importEpJSON(epjson);
  assert.equal(Z.zoneClasses(m, z2).facade, facade);
  // renamed, duplicated, removed
  edit(epjson, (tx) => Z.renameZoneSet(tx, 'Office set', 'Concrete office'));
  assert.equal(epjson[Z.ZONE_ZSET][z2].set, 'own|Concrete office');
  const cs = `cs|${CS_ZONE_SETS[0][0]}`;
  edit(epjson, (tx) => Z.duplicateZoneSet(tx, cs, 'Copy'));
  for (const a of Object.values(epjson[Z.ZSET_TYPE].Copy)) assert.ok(epjson.Construction[a], a);
  edit(epjson, (tx) => Z.removeZoneSet(tx, 'Concrete office'));
  assert.equal(epjson[Z.ZONE_ZSET][z2].set, undefined);
  assert.equal(Z.zoneSets(epjson).filter((s) => s.kind === 'own').length, 1);
});

test('a space use given to a zone, its schedules brought in; changed, saved as its own', { skip }, () => {
  const { epjson, model } = fresh();
  const [name, , v] = CS_SPACE_USES.find((u) => /Office/.test(u[0]) && u[2].people > 0 && u[2].oaPerson > 0);
  const key = `cs|${name}`;
  edit(epjson, (tx) => Z.applySpaceUse(tx, [ZONE], key, free(epjson)));
  const s = zoneSettings(epjson, ZONE);
  assert.ok(Math.abs(s.peoplePerArea - v.people) < 1e-9);
  assert.ok(Math.abs(s.lightsPerArea - v.lights) < 1e-9);
  assert.equal(s.peopleSchedule, v.occ);
  assert.ok(epjson['Schedule:Year'][v.occ], 'the schedule brought in');
  assert.ok(Math.abs(s.outdoorAirPerPerson - v.oaPerson / 1000) < 1e-12);
  assert.ok(Z.spaceUseState(epjson, ZONE).matches);
  edit(epjson, (tx) => Z.applySpaceUse(tx, [ZONE], key, free(epjson)));
  // changed: Custom; saved, its own
  edit(epjson, (tx) => { for (const o of Object.values(tx.epjson.Lights)) if (o.zone_or_zonelist_or_space_or_spacelist_name === ZONE) o.watts_per_zone_floor_area = 3; });
  assert.equal(Z.spaceUseState(epjson, ZONE).matches, false);
  edit(epjson, (tx) => Z.saveSpaceUse(tx, ZONE, 'Quiet office'));
  assert.equal(epjson[Z.SPACE_TYPE]['Quiet office'].lights, 3);
  assert.ok(Z.spaceUseState(epjson, ZONE).matches);
  edit(epjson, (tx) => Z.duplicateSpaceUse(tx, 'own|Quiet office', 'Quiet office 2', free(epjson)));
  edit(epjson, (tx) => Z.renameSpaceUse(tx, 'Quiet office', 'Calm office'));
  assert.equal(epjson[Z.ZONE_SPACE][ZONE].use, 'own|Calm office');
  edit(epjson, (tx) => Z.removeSpaceUse(tx, 'Calm office'));
  assert.equal(Z.spaceUseState(epjson, ZONE).key, null);
});

test("a set's glazing: the library's paired by standard and climate zone, given to the zone's windows", { skip }, () => {
  // the pairing (own): the operable window where there is a choice
  assert.equal(Z.zoneSetOf({}, 'cs|90.1-2019 Nonresidential CZ 5').cls.glazing, '90.1-2019 Nonresidential CZ 5 Glazing (Operable)');
  assert.equal(Z.zoneSetOf({}, 'cs|NECB-2020 Multi-unit residential building - WholeBuilding CZ 6').cls.glazing, 'NECB-2020 Residential CZ 6 Fenestration');
  assert.equal(Z.zoneSetOf({}, 'cs|DOE 4C MidriseApartment').cls.glazing, 'DOE 4C RES OPERABLE ASSEMBLY WINDOW');
  assert.equal(Z.zoneSetOf({}, 'cs|DOE 4C MediumOffice').cls.glazing, 'DOE 4C NONRES FIXED ASSEMBLY WINDOW');
  for (const [n] of CS_ZONE_SETS) assert.ok(Z.zoneSetOf({}, `cs|${n}`).cls.glazing, n);
  assert.equal(Z.zoneSetOf({}, 'typ|Residential, wood frame').cls.glazing, 'Glazing - Residential (DOE 4C)');
  // given: every window of the zone takes it (brought in as a simple glazing system), the set still matched
  const { epjson, model } = fresh();
  const wins = model.zones[ZONE].windows;
  assert.ok(wins.length);
  edit(epjson, (tx) => Z.applyZoneSet(tx, model, [ZONE], 'cs|90.1-2019 Nonresidential CZ 5'));
  const g = '90.1-2019 Nonresidential CZ 5 Glazing (Operable)';
  for (const w of wins) assert.equal(epjson['FenestrationSurface:Detailed'][w].construction_name, g);
  assert.ok(epjson['WindowMaterial:SimpleGlazingSystem'][epjson.Construction[g].outside_layer].u_factor > 2);
  let m = importEpJSON(epjson);
  assert.ok(Z.zoneSetState(epjson, m, ZONE).matches);
  // its glazing picked: Custom; the typical set's then given
  edit(epjson, (tx) => Z.setZoneClass(tx, m, ZONE, 'glazing', 'Glazing - Nonresidential (DOE 4C)'));
  m = importEpJSON(epjson);
  assert.equal(Z.zoneClasses(m, ZONE).glazing, 'Glazing - Nonresidential (DOE 4C)');
  assert.equal(Z.zoneSetState(epjson, m, ZONE).matches, false);
  edit(epjson, (tx) => Z.applyZoneSet(tx, m, [ZONE], 'typ|Commercial, concrete'));
  m = importEpJSON(epjson);
  assert.ok(Z.zoneSetState(epjson, m, ZONE).matches);
});
