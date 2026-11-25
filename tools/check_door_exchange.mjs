// Door exchange (METHODS.md section 7): the grid solver's flow through an open door vs the airflow network's two flows.
// Usage: node tools/check_door_exchange.mjs [dT K = 4] [cell m = 0.25] [turb] [seconds of air = 400]
const R = new URL('../src/', import.meta.url).href;
const { importEpJSON } = await import(R + 'model/import-epjson.js');
const { buildNetwork, solveNetwork } = await import(R + 'solver/network.js');
const { flowStreams } = await import(R + 'solver/paths.js');
const { voxelize, prepareRoomFlow, DIRS } = await import(R + 'solver/roomflow.js');
const { GridFlow } = await import(R + 'solver/grid.js');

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

const model = twoRooms();
const [dT, cell, turb, airTime] = [Number(process.argv[2] ?? 4), Number(process.argv[3] ?? 0.25), process.argv[4] === 'turb', Number(process.argv[5] ?? 400)];
const net = buildNetwork(model);
const doorLinks = net.links.map((l, i) => [l, i]).filter(([l]) => l.door);
if (!doorLinks.length) { console.log('links:', net.links.map((l) => `${l.name}:${l.type}:${!!l.door}`)); process.exit(1); }
const cond = { site: { elevation: 0, latitude: 45 }, open: { 'Room:s:w': 0, 'Hall:s:w': 0 },
  zones: { Room: { t: 22 + dT / 2, w: 0.008 }, Hall: { t: 22 - dT / 2, w: 0.008 } },
  outdoor: { t: 22, w: 0.008, pressure: 101325, windSpeed: 0, windDirection: 0 } };
const sol = solveNetwork(net, cond);
const nl = sol.links.find((l) => l.name === doorLinks[0][0].name);
const RHO = 1.2;
console.log(`dT ${dT} K, cell ${cell} m, turbulence ${turb ? 'on' : 'off'}`);
console.log(`network  ${nl.name} ${nl.from}->${nl.to}: forward ${(nl.forward / RHO).toFixed(4)} m3/s, backward ${(nl.backward / RHO).toFixed(4)} m3/s, neutral ${nl.neutral?.toFixed(3)}`);

const g = voxelize(model, { cell });
const prep = prepareRoomFlow(g, net, model);
const grid = new GridFlow(prep, model);
grid.turbulence = turb;
grid.setConditions(flowStreams(net, sol, cond), cond);
grid.sources = grid.sources.map((s) => ({ ...s, lower: 0, upper: 0 })); // no gains: the held temperatures drive it
const [, li] = doorLinks[0];
const zi = g.zones.indexOf(nl.from);
const faces = prep.faces[li][zi];
const h = g.h;
function door() {
  let fwd = 0, back = 0, zs = [];
  for (const f of faces) {
    const sgn = DIRS[f.d][(f.d / 2) | 0];
    const q = sgn * grid.faceVal(f.c, f.d) * h * h; // out of `from`
    if (q > 0) fwd += q; else back -= q;
    zs.push([grid.cz[f.c], q]);
  }
  return { fwd, back, zs };
}
let acc = { fwd: 0, back: 0, n: 0 }, prof = new Map();
for (let t = 0; t < airTime;) {
  t += grid.step();
  if (t > airTime - 120) {
    const d = door(); acc.fwd += d.fwd; acc.back += d.back; acc.n++;
    for (const [z, q] of d.zs) { const k = z.toFixed(2); prof.set(k, (prof.get(k) || 0) + q); }
  }
}
const mf = acc.fwd / acc.n, mb = acc.back / acc.n;
console.log(`grid     ${faces.length} door faces: forward ${mf.toFixed(4)} m3/s, backward ${mb.toFixed(4)} m3/s (mean of last 120 s of ${airTime} s)`);
console.log(`ratio grid/network: forward ${(mf / (nl.forward / RHO)).toFixed(2)}, backward ${(mb / (nl.backward / RHO)).toFixed(2)}`);
const rows = [...prof].sort((a, b) => a[0] - b[0]);
const zero = rows.findIndex(([, q]) => q > 0) ;
console.log('profile (z: net out of from, m3/s per row):', rows.map(([z, q]) => `${z}:${(q / acc.n).toFixed(4)}`).join(' '));
// temperature beside the door on each side, and each room's top-to-bottom spread
let dsum = 0;
for (const f of faces) dsum += grid.T[f.c] - grid.T[grid.nbr[f.c * 6 + f.d]];
const spread = g.zones.map((z, i) => { let lo = 0, hi = 0, nl = 0, nh = 0; for (const c of grid.fluid) if (g.zone[c] === i) { if (grid.cz[c] < 0.5) { lo += grid.T[c]; nl++; } else if (grid.cz[c] > 2.5) { hi += grid.T[c]; nh++; } } return `${z} ${(lo / nl).toFixed(2)} -> ${(hi / nh).toFixed(2)}`; });
console.log(`difference across the door (cells either side) ${(dsum / faces.length).toFixed(2)} K vs ${dT} K held; floor->ceiling: ${spread.join(', ')}`);
console.log('door Cd', doorLinks[0][0].dischargeCoefficient, 'size', doorLinks[0][0].width, doorLinks[0][0].height);
