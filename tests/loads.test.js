// The loads drawn, written for EnergyPlus (src/model/loads.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyMeasured } from '../src/model/loads.js';

test('a zone with people or lights drawn gets those; one without keeps its target', () => {
  const ep = {
    People: { P1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.05, number_of_people_schedule_name: 'Occ' }, P2: { zone_or_zonelist_or_space_or_spacelist_name: 'B', number_of_people_calculation_method: 'People/Area', people_per_floor_area: 0.05 } },
    Lights: { L1: { zone_or_zonelist_or_space_or_spacelist_name: 'A', design_level_calculation_method: 'Watts/Area', watts_per_zone_floor_area: 8 } },
  };
  const r = applyMeasured(ep, { A: { people: 22, lights: 600 }, B: { people: 0, lights: 0 }, C: { people: 4 } });
  assert.deepEqual(ep.People.P1, { zone_or_zonelist_or_space_or_spacelist_name: 'A', number_of_people_calculation_method: 'People', number_of_people: 22, number_of_people_schedule_name: 'Occ' });
  assert.equal(ep.People.P2.people_per_floor_area, 0.05); // nothing drawn: the target
  assert.equal(ep.Lights.L1.design_level_calculation_method, 'LightingLevel'); assert.equal(ep.Lights.L1.lighting_level, 600);
  assert.deepEqual(r, { people: ['A'], lights: ['A'], kept: ['C'] }); // C's People names no zone of its own
});
