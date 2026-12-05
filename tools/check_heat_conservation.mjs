// A closed room, 500 W on a patch of floor, mean held at 22 C: in a solver that conserves heat the
// even correction takes out exactly 500 W. Anything else is the solver gaining or losing heat itself.
const R = new URL('../src/', import.meta.url).href;
// Usage: node tools/check_heat_conservation.mjs [cell m = 0.25]  (METHODS.md section 7)
const { importEpJSON } = await import(R + 'model/import-epjson.js');
const { buildNetwork, solveNetwork } = await import(R + 'solver/network.js');
const { flowStreams } = await import(R + 'solver/paths.js');
const { voxelize, prepareRoomFlow, cellCentre } = await import(R + 'solver/roomflow.js');
const { GridFlow, HOLD_TIME } = await import(R + 'solver/grid.js');
// the same two rooms as check_door_exchange.mjs
function twoRooms() {
  const v = (x, y, z) => ({ vertex_x_coordinate: x, vertex_y_coordinate: y, vertex_z_coordinate: z });
  const surfaces = {};
  const add = (name, zone, type, pts, other) => { surfaces[name] = { zone_name: zone, surface_type: type, construction_name: 'C', outside_boundary_condition: other ? 'Surface' : type === 'Floor' ? 'Ground' : 'Outdoors', ...(other ? { outside_boundary_condition_object: other } : {}), vertices: pts.map((p) => v(...p)) }; };
  for (const [zone, x0] of [['Room', 0], ['Hall', 4]]) {
    const x1 = x0 + 4;
    add(`${zone}:s`, zone, 'Wall', [[x0, 0, 3], [x0, 0, 0], [x1, 0, 0], [x1, 0, 3]]);
    add(`${zone}:n`, zone, 'Wall', [[x1, 4, 3], [x1, 4, 0], [x0, 4, 0], [x0, 4, 3]]);
    add(`${zone}:f`, zone, 'Floor', [[x0, 4, 0], [x1, 4, 0], [x1, 0, 0], [x0, 0, 0]]);
    add(`${zone}:r`, zone, 'Roof', [[x0, 0, 3], [x1, 0, 3], [x1, 4, 3], [x0, 4, 3]]);
  }
  add('Room:w', 'Room', 'Wall', [[0, 4, 3], [0, 4, 0], [0, 0, 0], [0, 0, 3]]);
  add('Hall:e', 'Hall', 'Wall', [[8, 0, 3], [8, 0, 0], [8, 4, 0], [8, 4, 3]]);
  add('Room:e', 'Room', 'Wall', [[4, 0, 3], [4, 0, 0], [4, 4, 0], [4, 4, 3]], 'Hall:w');
  add('Hall:w', 'Hall', 'Wall', [[4, 4, 3], [4, 4, 0], [4, 0, 0], [4, 0, 3]], 'Room:e');
  const win = (parent, x) => ({ building_surface_name: parent, construction_name: 'C', surface_type: 'Window', vertices: [v(x, 0, 2), v(x, 0, 1), v(x + 1, 0, 1), v(x + 1, 0, 2)] });
  // a 1.0 x 2.0 m door in the shared wall (y 1.5-2.5), the pair as EnergyPlus writes it
  const door = (parent, other, pts) => ({ building_surface_name: parent, construction_name: 'C', surface_type: 'Door', outside_boundary_condition_object: other, vertices: pts.map((p) => v(...p)) });
  const vent = (zone) => ({ zone_or_space_name: zone, opening_area: 0.5, opening_effectiveness: 0, discharge_coefficient_for_opening: 0.6 });
  return importEpJSON({
    Building: { B: { north_axis: 0, terrain: 'Suburbs' } }, Zone: { Room: {}, Hall: {} },
    Construction: { C: { outside_layer: 'M' } }, Material: { M: { thickness: 0.1, conductivity: 1, density: 1000, specific_heat: 1000 } },
    'BuildingSurface:Detailed': surfaces,
    'FenestrationSurface:Detailed': {
      'Room:s:w': win('Room:s', 1.5), 'Hall:s:w': win('Hall:s', 5.5),
      'Room:e:d': door('Room:e', 'Hall:w:d', [[4, 1.5, 2], [4, 1.5, 0], [4, 2.5, 0], [4, 2.5, 2]]),
      'Hall:w:d': door('Hall:w', 'Room:e:d', [[4, 2.5, 2], [4, 2.5, 0], [4, 1.5, 0], [4, 1.5, 2]]),
    },
    'ZoneVentilation:WindandStackOpenArea': { Rv: vent('Room'), Hv: vent('Hall') },
  });
}
const cell = Number(process.argv[2] ?? 0.25);
const model = twoRooms(), net = buildNetwork(model, { doors: false });
const cond = { site: { elevation: 0, latitude: 45 }, open: { 'Room:s:w': 0, 'Hall:s:w': 0 }, zones: { Room: { t: 22, w: 0.008 }, Hall: { t: 22, w: 0.008 } }, outdoor: { t: 22, w: 0.008, pressure: 101325, windSpeed: 0, windDirection: 0 } };
const g = voxelize(model, { cell });
let shift = 0;
class G2 extends GridFlow { diffuse(dt) { const s = this.sources[0]; let m = 0; for (const c of s.cells) m += this.T[c]; m /= s.cells.length; shift += 1.2 * 1006 * g.h ** 3 * s.cells.length * (22 - m) * (1 - Math.exp(-dt / HOLD_TIME)); } }
const grid = new G2(prepareRoomFlow(g, net), model);
grid.turbulence = true; // reaches diffuse() above, which does no mixing
grid.setConditions(flowStreams(net, solveNetwork(net, cond), cond), cond);
const hot = [...grid.fluid].filter((c) => { const [x, y, z] = cellCentre(g, c); return x > 1.5 && x < 2.5 && y > 1.5 && y < 2.5 && z < 0.3; });
grid.sources = grid.sources.map((s, i) => ({ ...s, occupied: i === 0 ? Int32Array.from(hot) : s.occupied, lower: i === 0 ? 500 : 0, upper: 0 }));
for (let t = 0; t < 300;) t += grid.step();
shift = 0; let T = 0;
for (; T < 240;) T += grid.step();
console.log(`cell ${cell} m: heat in 500 W; even correction ${(shift / T).toFixed(0)} W; so the solver itself ${shift / T + 500 > 0 ? 'loses' : 'gains'} ${Math.abs(shift / T + 500).toFixed(0)} W (${(100 * Math.abs(shift / T + 500) / 500).toFixed(0)}% of the heat put in)`);
