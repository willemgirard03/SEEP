// The outdoor air each zone effectively receives, from an airflow network solution, against ASHRAE
// 62.1's minimum (Ventilation Rate Procedure, Table 6.2.2.1: Rp x people + Ra x floor area).
//
// Air that came from outdoors through another room is no longer fresh: it has taken up that room's
// people and materials. So the check is a steady-state tracer balance over the network (METHODS.md):
// every zone gives off a tracer at the rate of its own requirement (L/s, as if it were a pollutant made
// in proportion to what ASHRAE asks for), outdoor air carries none, and air between rooms carries its
// room's level c:
//   c_z x (all air out of z) = E_z + sum over zones j of (air from j into z) x c_j.
// The air reaching z then dilutes as well as E_z / c_z of pure outdoor air would; c_z <= 1 means the
// requirement is met. A room fed from a room that is itself short is shorter still, as in EnergyPlus's
// tracers (the CO2 and the area-rate tracer of the system-less reruns).

// solution: solveNetwork's result for net (links in the same order); emission: by zone index, each
// zone's requirement now (L/s; 0 for none). Returns, by zone index:
// { inflow, direct (kg/s: all air in, air straight from outdoors), level (c), effective (L/s: E / c,
//   or the air straight from outdoors where E is 0) }.
export function outdoorAirByZone(net, solution, emission = null) {
  const N = net.zones.length;
  const inflow = new Float64Array(N), outflow = new Float64Array(N), direct = new Float64Array(N), from = Array.from({ length: N }, () => []);
  const exits = new Uint8Array(N), to = Array.from({ length: N }, () => []);
  net.links.forEach((l, i) => {
    const r = solution.links[i];
    if (!r) return;
    // forward runs from l.n to l.m, backward from l.m to l.n (l.m < 0: outdoors)
    outflow[l.n] += r.forward;
    inflow[l.n] += r.backward;
    if (l.m < 0) { direct[l.n] += r.backward; if (r.forward > 0) exits[l.n] = 1; return; }
    if (r.forward > 0) to[l.n].push(l.m);
    if (r.backward > 0) to[l.m].push(l.n);
    outflow[l.m] += r.backward;
    inflow[l.m] += r.forward;
    from[l.n].push([l.m, r.backward]);
    from[l.m].push([l.n, r.forward]);
  });
  const E = emission || new Float64Array(N);
  // Rooms whose air has a way out to outdoors, through other rooms or not. Air in the others only
  // circles: they are not ventilated at all.
  for (let changed = true; changed;) {
    changed = false;
    for (let z = 0; z < N; z++) if (!exits[z] && to[z].some((j) => exits[j])) { exits[z] = 1; changed = true; }
  }
  // Gauss-Seidel from nothing: levels only rise towards the solution.
  const level = new Float64Array(N);
  for (let z = 0; z < N; z++) if (!exits[z]) level[z] = Infinity;
  for (let it = 0; it < 5000; it++) {
    let change = 0;
    for (let z = 0; z < N; z++) {
      if (!exits[z]) continue;
      const out = outflow[z] / 1.2 * 1000; // L/s
      let s = E[z];
      for (const [j, q] of from[z]) if (q > 0) s += (q / 1.2 * 1000) * level[j];
      const c = s / out;
      change = Math.max(change, Math.abs(c - level[z]) / Math.max(1e-9, c));
      level[z] = c;
    }
    if (change < 1e-10) break;
  }
  return net.zones.map((_, z) => ({
    inflow: inflow[z], direct: direct[z], level: level[z],
    effective: E[z] > 0 ? (level[z] > 0 ? E[z] / level[z] : Infinity) : exits[z] ? direct[z] / 1.2 * 1000 : 0,
  }));
}

// ASHRAE 62.1's minimum for a zone now (L/s): Rp x the people present + Ra x floor area, the area part
// only while the zone counts as occupied (target: freshAirTargets' entry; peopleNow; occupied).
export function requiredOutdoorAir(target, peopleNow, occupied) {
  if (!occupied) return 0;
  return target.rp * peopleNow + target.ra * target.area;
}
