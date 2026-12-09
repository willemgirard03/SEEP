// Fresh air in system-less buildings (PLAN.md section 8): the outdoor-air share through other rooms,
// and the rerun's tracers, control program and exhaust fan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { outdoorAirByZone, requiredOutdoorAir } from '../src/solver/freshair.js';
import { readFileSync, existsSync } from 'node:fs';

test('outdoor air: a room fed through another room inherits its staleness', () => {
  // outdoors -> A (2 kg/s); A -> B (1), A -> C (1); B and C -> outdoors. Each needs 500 L/s.
  const net = { zones: ['A', 'B', 'C'], links: [{ n: 0, m: -1 }, { n: 0, m: 1 }, { n: 1, m: -1 }, { n: 0, m: 2 }, { n: 2, m: -1 }] };
  const solution = { links: [
    { forward: 0, backward: 2 }, { forward: 1, backward: 0 }, { forward: 1, backward: 0 }, { forward: 1, backward: 0 }, { forward: 1, backward: 0 },
  ] };
  const r = outdoorAirByZone(net, solution, [500, 500, 500]);
  // A: 2 kg/s = 1667 L/s of outdoor air for 500 L/s needed: level 0.3
  assert.ok(Math.abs(r[0].level - 0.3) < 1e-9);
  // B: 833 L/s of A's air at 0.3, plus its own 500: level 0.9, effectively 556 L/s, not the 833 that flow through
  assert.ok(Math.abs(r[1].level - 0.9) < 1e-9 && Math.abs(r[1].effective - 500 / 0.9) < 1e-6);
  // air circling between two rooms with no way to outdoors is not ventilation
  const loop = outdoorAirByZone({ zones: ['X', 'Y'], links: [{ n: 0, m: 1 }] }, { links: [{ forward: 1, backward: 1 }] }, [10, 10]);
  assert.equal(loop[0].level, Infinity);
  assert.equal(loop[0].effective, 0);
  assert.equal(requiredOutdoorAir({ rp: 2.5, ra: 0.3, area: 100 }, 5, true), 42.5);
  assert.equal(requiredOutdoorAir({ rp: 2.5, ra: 0.3, area: 100 }, 5, false), 0);
});

const EM = 'data/Emmenweid 2226.epJSON';
test('system-less rerun: no ideal loads, both tracers, a control program, exhaust in the toilet with a roof', { skip: existsSync(EM) ? false : 'no Emmenweid' }, async () => {
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { toAirflowNetwork, freshAirTargets, exhaustOf } = await import('../src/model/airflow-network.js');
  const model = importEpJSON(JSON.parse(readFileSync(EM, 'utf8')));
  const ep = toAirflowNetwork(model, { runPeriod: [1, 13, 1, 19] });
  assert.equal(ep['ZoneHVAC:IdealLoadsAirSystem'], undefined);
  assert.equal(ep['ZoneControl:Thermostat'], undefined);
  const cb = Object.values(ep.ZoneAirContaminantBalance)[0];
  assert.equal(cb.carbon_dioxide_concentration, 'Yes');
  assert.equal(cb.generic_contaminant_concentration, 'Yes');
  const t = freshAirTargets(model);
  // office space: 2.36 L/s per person and 0.30 L/s per m2 from the model (ClimateStudio's), a CO2 rise from the mass balance
  assert.ok(Math.abs(t.GF_Office_1_0.rp - 2.36) < 0.01 && Math.abs(t.GF_Office_1_0.ra - 0.305) < 0.01);
  const src = ep['ZoneContaminantSourceAndSink:Generic:Constant']['AFN Area Tracer GF_Office_1_0'];
  assert.ok(Math.abs(src.design_generation_rate - t.GF_Office_1_0.ra / 1000 * t.GF_Office_1_0.area * 1e-6) < 1e-15);
  assert.ok(ep['EnergyManagementSystem:Program'].AFN_FreshAir.lines.length > 50);
  const ex = exhaustOf(model);
  assert.equal(ex['2F_Toilet_11'].surface, '2F_Toilet_11:f5', 'the upstairs toilet leaves through its roof');
  assert.equal(ex.GF_Toilet_7.surface, null, 'the ground-floor toilet has no outside wall or roof');
  assert.deepEqual(Object.keys(ep['Fan:ZoneExhaust']), ['AFN Exhaust 2F_Toilet_11']);
  // the model's own systems back when asked
  const own = toAirflowNetwork(model, { runPeriod: [1, 13, 1, 19], systemLess: false });
  assert.ok(own['ZoneHVAC:IdealLoadsAirSystem']);
  assert.equal(own['Fan:ZoneExhaust'], undefined);
});

test('a window closed by hand is written closed, never with an opening factor of 0', { skip: existsSync(EM) ? false : 'no Emmenweid' }, async () => {
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { toAirflowNetwork } = await import('../src/model/airflow-network.js');
  const model = importEpJSON(JSON.parse(readFileSync(EM, 'utf8')));
  const name = Object.keys(model.windows)[0];
  const ep = toAirflowNetwork(model, { runPeriod: [1, 13, 1, 19], openFactors: { [name]: 0 } });
  const s = ep['AirflowNetwork:MultiZone:Surface'][`AFN Surface ${name}`];
  assert.ok(s.window_door_opening_factor_or_crack_factor > 0);
  assert.equal(s.ventilation_control_mode, 'NoVent');
  for (const f of Object.values(ep['AirflowNetwork:MultiZone:Surface'])) assert.ok(f.window_door_opening_factor_or_crack_factor > 0);
  // and no control program opens it
  const lines = Object.values(ep['EnergyManagementSystem:Program'] || {}).flatMap((p) => p.lines.map((l) => l.program_line));
  const act = Object.entries(ep['EnergyManagementSystem:Actuator'] || {}).find(([, a]) => a.actuated_component_unique_name === name)?.[0];
  assert.ok(!act || !lines.some((l) => l.startsWith(`SET ${act} =`)));
});

test('window keyframes in the rerun: a schedule, its sensor and the opening floor in each program', { skip: existsSync(EM) ? false : 'no Emmenweid' }, async () => {
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { toAirflowNetwork, compactHours } = await import('../src/model/airflow-network.js');
  const model = importEpJSON(JSON.parse(readFileSync(EM, 'utf8')));
  const win = Object.keys(model.windows)[0], v = new Float32Array(8760);
  for (let h = 0; h < 8760; h++) v[h] = (h % 24) >= 8 && (h % 24) < 18 ? 0.5 : 0;
  // the schedule: one block for the year, open half from 08:00 to 18:00
  assert.deepEqual(compactHours(v).map((x) => x.field), ['Through: 12/31', 'For: AllDays', 'Until: 08:00', 0, 'Until: 18:00', 0.5, 'Until: 24:00', 0]);
  for (const o of [{}, { systemLess: false }, { systemLess: false, gradual: true }]) {
    const ep = toAirflowNetwork(model, { runPeriod: [1, 13, 1, 19], windowKeys: { [win]: v }, ...o });
    assert.ok(ep['Schedule:Compact'][`AFN Keyframes ${win}`]);
    const sensor = Object.entries(ep['EnergyManagementSystem:Sensor']).find(([, s]) => s.output_variable_or_output_meter_index_key_name === `AFN Keyframes ${win}`)[0];
    const lines = Object.values(ep['EnergyManagementSystem:Program']).flatMap((p) => p.lines.map((x) => x.program_line));
    assert.equal(lines.filter((x) => x.includes(sensor)).length, 1, JSON.stringify(o));
    assert.equal(ep['AirflowNetwork:MultiZone:Surface'][`AFN Surface ${win}`].ventilation_control_mode, 'Constant');
  }
});

const POP = 'data/rhino/pancake-slab populated.epJSON';
test('window reveals in the run: the glass set back by its wall\'s thickness, inward; the model untouched', { skip: existsSync(POP) ? false : 'no populated example' }, async () => {
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { toAirflowNetwork } = await import('../src/model/airflow-network.js');
  const model = importEpJSON(JSON.parse(readFileSync(POP, 'utf8')));
  const t = model.constructions[model.surfaces['Room A Wall 3'].construction].thickness;
  const y = (ep) => ep['FenestrationSurface:Detailed']['Room A Wall 3 window'].vertex_1_y_coordinate;
  // Room A's Wall 3 lies at y = 0 facing south, the room north of it: the glass moves north by t
  assert.ok(Math.abs(y(toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16] })) - t) < 1e-6);
  assert.equal(y(toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16], reveals: false })), 0);
  // the windows at the wall's centre: half its thickness outside the glass; at its exterior face: none
  assert.ok(Math.abs(y(toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16], reveals: 0.5 })) - t / 2) < 1e-6);
  assert.equal(y(toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16], reveals: 0 })), 0);
  assert.equal(y(model.epjson), 0);
});

test('door keyframes in the rerun: a schedule of their own and the opening set by EMS', { skip: existsSync(POP) ? false : 'no populated example' }, async () => {
  const { importEpJSON } = await import('../src/model/import-epjson.js');
  const { toAirflowNetwork } = await import('../src/model/airflow-network.js');
  const model = importEpJSON(JSON.parse(readFileSync(POP, 'utf8')));
  const plain = toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16] });
  const door = Object.values(plain['AirflowNetwork:MultiZone:Surface']).find((s) => s.leakage_component_name === 'AFN Interior Door')?.surface_name;
  assert.ok(door, 'the example has an interior door');
  const v = new Float32Array(8760).fill(0.25);
  const ep = toAirflowNetwork(model, { runPeriod: [7, 10, 7, 16], windowKeys: { [door]: v } });
  assert.ok(ep['Schedule:Compact'][`AFN Door Keyframes ${door}`]);
  const s = ep['AirflowNetwork:MultiZone:Surface'][`AFN Surface ${door}`];
  assert.equal(s.ventilation_control_mode, 'Constant');
  const act = Object.entries(ep['EnergyManagementSystem:Actuator']).find(([, a]) => a.actuated_component_unique_name === door)[0];
  const lines = ep['EnergyManagementSystem:Program'].AFN_DoorKeyframes.lines.map((x) => x.program_line);
  assert.deepEqual(lines.filter((x) => x.startsWith(`SET ${act} `)).length, 1);
  // not a window's keyframe too
  assert.ok(!ep['Schedule:Compact'][`AFN Keyframes ${door}`]);
});
