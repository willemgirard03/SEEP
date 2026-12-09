// The grid solver: air movement inside the building on the cells of roomflow.js, by fast fluid
// dynamics (Zuo and Chen 2009; in three dimensions as Jin, Zuo and Chen, Numerical Heat Transfer B 62,
// 2012; every source, and what is the tool's own, in METHODS.md): each step carries velocity and temperature along
// with the air (semi-Lagrangian), adds buoyancy (Boussinesq) and the heat of people, equipment and
// lights, then corrects pressure so no air piles up or vanishes. Velocities sit on cell faces
// (a staggered grid). Windows and leaks to outdoors bring in and take out the network's flows; open
// doors are openings in the grid, so flow between rooms, two-way exchange included, comes out of the
// solution. Each zone's mean temperature is held near its known value (results, or the indoor
// setting), so the solver adds the pattern within the room, not a different heat balance.
//
// CO2 is carried with the air the same way, once setCO2 has given it each zone's known level (the
// network's balance, co2.js): people breathe it out in the occupied layer, outdoor air brings it in at
// inflows, any mechanical outdoor air dilutes the whole room, and each zone's mean is held near its known
// level, so the field shows where in a room the air is stale or fresh.

import { DIRS, neighbour, cellCentre, cellAt, boundaryFluxes } from './roomflow.js';
import { hourlyValues } from '../model/schedules.js';
import { buildHierarchy, vcycle } from './multigrid.js';

const G = 9.81, RHO = 1.2, CP = 1006; // m/s2, kg/m3, J/kg.K
const WALL = 0, OPEN = 1, SET = 2; // face kinds: no flow, solved, set by an opening's flow
export const HOLD_TIME = 30; // s; how quickly a zone's mean temperature is drawn to its known value
export const SURFACE_COEFFICIENT = 3; // W/m2.K, convection between a surface and the air beside it
// Turbulence (when on): Chen's zero-equation model for indoor air (Chen and Xu, Energy and Buildings 28,
// 1998), as the open fast fluid dynamics code applies it (Modelica Buildings library, src/
// FastFluidDynamics: chen_zero_equ_model.c, diffusion.c, initialization.c, solver_gs.c): a turbulent
// viscosity of CHEN_A x the cell's distance to the nearest wall along the axes x its speed, diffused
// implicitly after the carrying step in SWEEPS Gauss-Seidel sweeps, heat and CO2 over a turbulent
// Prandtl number PR_T.
export const CHEN_A = 0.03874, PR_T = 0.9, NU_AIR = 1.5e-5, SWEEPS = 5;

export class GridFlow {
  // prep: prepareRoomFlow(voxelize(model), net)
  constructor(prep, model) {
    this.prep = prep;
    this.model = model;
    const g = this.g = prep.g, N = g.zone.length;
    this.U = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; // through each cell's +x, +y, +z face
    this.T = new Float32Array(N);
    this.p = new Float64Array(N);
    this.kind = new Uint8Array(N * 6);
    this.setVel = new Float32Array(N * 6); // along the axis, for SET faces
    this.fluid = [];
    for (let c = 0; c < N; c++) if (g.zone[c] >= 0) this.fluid.push(c);
    this.fluid = Int32Array.from(this.fluid);
    this.zoneBottom = g.zones.map((z) => model.zones[z].bottom);
    this.time = 0;
    // Pressure solve tolerance: 1e-3 of the imbalance gives the same flow as 1e-5 on Example_02 (mean
    // and top speeds, door flows within 0.5%) at a third of the time.
    this.projectTolerance = 1e-3;
    // Precomputed: each face's neighbouring cell, each cell's centre, a snapshot of face velocities.
    this.nbr = new Int32Array(N * 6).fill(-1);
    this.cx = new Float32Array(N); this.cy = new Float32Array(N); this.cz = new Float32Array(N);
    for (const c of this.fluid) {
      for (let d = 0; d < 6; d++) this.nbr[c * 6 + d] = neighbour(g, c, d);
      [this.cx[c], this.cy[c], this.cz[c]] = cellCentre(g, c);
    }
    this.FV = new Float32Array(N * 6);
    this.CC = new Float32Array(N * 3);
    this.ghostT = new Float32Array(N).fill(NaN);
    this.C = new Float32Array(N); // CO2, ppm
    this.ghostC = new Float32Array(N).fill(NaN);
    this.co2 = null; // { targets, generation, supply, outdoor } by zone, from setCO2
    this.turbulence = false; // Chen's zero-equation model on (see diffuse)
    this.turb = null; // its wall distances and stencils, built when first needed after each connect
  }

  // CO2 in each zone from the network's balance: targets (ppm) the zones' means are held near,
  // generation (m3/s of CO2 from people), supply (kg/s of mechanical outdoor air), all by grid zone
  // name, and outdoor (ppm). Zones start at their targets.
  setCO2({ targets, generation = {}, supply = {}, outdoor = 400 }) {
    const g = this.g, byZone = (o) => g.zones.map((z) => o[z] ?? 0);
    const first = !this.co2;
    this.co2 = { targets: g.zones.map((z) => targets[z] ?? outdoor), generation: byZone(generation), supply: byZone(supply), outdoor };
    if (first) for (const c of this.fluid) this.C[c] = this.co2.targets[g.zone[c]];
    else {
      // A new hour (or new windows) brings its own levels at once: each zone's field is shifted to its
      // level, keeping the pattern within it, rather than drifting there over HOLD_TIME.
      const sum = new Float64Array(g.zones.length), count = new Float64Array(g.zones.length);
      for (const c of this.fluid) { sum[g.zone[c]] += this.C[c]; count[g.zone[c]]++; }
      for (const c of this.fluid) { const z = g.zone[c]; this.C[c] += this.co2.targets[z] - sum[z] / count[z]; }
    }
    this.inflowGhosts();
  }

  // New conditions: the network's streams and conditions (with .open, and .sashes: { [window name]:
  // { type, hinge, angle } } for open windows), the hour index for internal gains, and each zone's
  // known temperature (degC). Keeps the current flow as the starting point.
  // copy: for a copy that only reads a worker's steps (the page's): just which faces are open and the
  // outdoor air beyond inflows, without the pressure solve's setup (a few hundred milliseconds).
  setConditions(flows, conditions, { hour = 4800, open = conditions.open, copy = false } = {}) {
    const { g, prep } = this, N = g.zone.length, h = g.h;
    this.outdoorT = conditions.outdoor.t;
    this.targetT = g.zones.map((z) => conditions.zones[z].t);
    if (!this.started) { for (const c of this.fluid) this.T[c] = this.targetT[g.zone[c]]; this.started = true; }
    // Openings to outdoors (and leaks) set the flow; doors between zones are solved; leaks between zones are left out.
    const skip = (l) => l.door || (l.type === 'crack' && l.to !== null);
    const { out, entries } = boundaryFluxes(prep, flows, { open, skip, sashes: conditions.sashes });
    // A hopper's sash is inside the room: air coming in over it is turned upwards, taken as 45 degrees
    // (as fast upwards as inwards). An approximation, to check against OpenFOAM.
    this.deflect = entries.filter((e) => e.sash?.type === 'hopper').map((e) => ({ c: e.c, up: e.q / (h * h) }));
    this.out = out;
    this.entries = entries;
    const doorOpen = new Set();
    prep.net.links.forEach((l, i) => {
      if (!l.door || !((open?.[l.name] ?? l.openFactor) > 0)) return;
      for (const fs of Object.values(prep.faces[i])) for (const f of fs) {
        doorOpen.add(f.key);
        const nb = neighbour(g, f.c, f.d);
        if (nb >= 0) doorOpen.add(nb * 6 + (f.d ^ 1));
      }
    });
    this.kind.fill(WALL);
    this.setVel.fill(0);
    for (const c of this.fluid) {
      for (let d = 0; d < 6; d++) {
        const key = c * 6 + d, sgn = DIRS[d][(d / 2) | 0];
        if (out.has(key)) { this.kind[key] = SET; this.setVel[key] = (sgn * out.get(key)) / (h * h); continue; }
        const nb = neighbour(g, c, d);
        if (nb >= 0 && g.zone[nb] >= 0 && (g.zone[nb] === g.zone[c] || doorOpen.has(key))) this.kind[key] = OPEN;
      }
    }
    if (copy) { this.inflowGhosts(); return; }
    this.connect();
    this.gains(hour, conditions.gains, conditions.places);
    // Surfaces give the air beside them heat, through their faces: EnergyPlus's own convection from each
    // (conditions.surfaceHeat, W into the air, by surface or window name, any case), spread over the
    // cells beside it in proportion to the faces it covers; or, where that is not given, at a fixed
    // coefficient from a known inside temperature (conditions.surfaceT; SURFACE_COEFFICIENT, the
    // tool's own). A window open to the air (its faces carry flow) gives none.
    const st = conditions.surfaceT || {}, upper = Object.fromEntries(Object.entries(st).map(([k, v]) => [k.toUpperCase(), v]));
    const sq = conditions.surfaceHeat || {}, upperQ = Object.fromEntries(Object.entries(sq).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k.toUpperCase(), v]));
    this.surfaceFaces = [];
    this.surfaceHeat = [];
    // a floor's sun patch (conditions.sunPatch, by floor name: its rise above the floor's mean on a plan
    // grid, sunpatch.js patchField; cos, sin the grid's turn from the model's axes): its faces' own
    // temperatures, or its heat moved onto them (each cell's centre turned back into the model's axes)
    const sun = Object.fromEntries(Object.entries(conditions.sunPatch || {}).map(([k, v]) => [k.toUpperCase(), v]));
    const rise = (f, c) => { if (!f) return 0; const gx = this.cx[c], gy = this.cy[c], x = (f.cos ?? 1) * gx - (f.sin ?? 0) * gy, y = (f.sin ?? 0) * gx + (f.cos ?? 1) * gy, i = Math.floor((x - f.x0) / f.d), j = Math.floor((y - f.y0) / f.d); if (i < 0 || j < 0 || i >= f.nx || j >= f.ny) return 0; const v = f.dT[j * f.nx + i]; return Number.isNaN(v) ? 0 : v; };
    const heated = new Map();
    for (const [key, name] of prep.surfaceOf || []) {
      if (this.kind[key] !== WALL) continue;
      const N = name.toUpperCase();
      if (upperQ[N] !== undefined) { if (!heated.has(N)) heated.set(N, []); heated.get(N).push((key / 6) | 0); continue; }
      const t = upper[N];
      if (t === undefined || t === null) continue;
      this.surfaceFaces.push({ c: (key / 6) | 0, t: t + rise(sun[N], (key / 6) | 0) });
    }
    for (const [N, cells] of heated) {
      // the patch's faces give the air more (at the tool's coefficient), the rest less: the floor's own total kept
      const f = sun[N], r = f ? cells.map((c) => rise(f, c)) : null, mean = r ? r.reduce((a, b) => a + b, 0) / cells.length : 0;
      cells.forEach((c, i) => this.surfaceHeat.push({ c, w: upperQ[N] / cells.length + (r ? SURFACE_COEFFICIENT * h * h * (r[i] - mean) : 0) }));
    }
  }

  // Regions of cells joined by open faces (rooms joined by open doors); each region's set flows are
  // balanced exactly (the network balances zones, but leaks between zones are left out here), and the
  // cells' connections for the pressure solve are listed.
  connect() {
    const { g } = this, N = g.zone.length, h = g.h;
    const region = new Int32Array(N).fill(-1);
    let regions = 0;
    for (const c0 of this.fluid) {
      if (region[c0] >= 0) continue;
      const stack = [c0];
      region[c0] = regions;
      while (stack.length) {
        const c = stack.pop();
        for (let d = 0; d < 6; d++) {
          if (this.kind[c * 6 + d] !== OPEN) continue;
          const nb = neighbour(g, c, d);
          if (region[nb] < 0) { region[nb] = regions; stack.push(nb); }
        }
      }
      regions++;
    }
    this.region = region;
    this.regions = regions;
    // Balance: scale each region's outflows to its inflows.
    const inflow = new Float64Array(regions), outflow = new Float64Array(regions);
    for (const [key, q] of this.out) {
      const r = region[(key / 6) | 0];
      if (r < 0) continue;
      if (q > 0) outflow[r] += q; else inflow[r] -= q;
    }
    for (const [key, q] of this.out) {
      const c = (key / 6) | 0, r = region[c];
      if (r < 0 || !(q > 0)) continue;
      const k = outflow[r] > 0 ? inflow[r] / outflow[r] : 0;
      const sgn = DIRS[key % 6][((key % 6) / 2) | 0];
      this.setVel[key] = (sgn * q * k) / (h * h);
    }
    // Connections over open faces, for the pressure solve.
    const local = new Int32Array(N).fill(-1);
    this.fluid.forEach((c, i) => { local[c] = i; });
    const start = new Int32Array(this.fluid.length + 1), adj = [];
    this.fluid.forEach((c, i) => {
      for (let d = 0; d < 6; d++) if (this.kind[c * 6 + d] === OPEN) adj.push(local[neighbour(g, c, d)]);
      start[i + 1] = adj.length;
    });
    this.csr = { start, adj: Int32Array.from(adj), local };
    // Multigrid levels for the pressure solve's preconditioner.
    const pos = Array.from(this.fluid, (c) => [c % g.nx, Math.floor(c / g.nx) % g.ny, Math.floor(c / (g.nx * g.ny))]);
    this.levels = buildHierarchy(start, this.csr.adj, pos, Int32Array.from(this.fluid, (c) => region[c]));
    // No flow through faces that are not open.
    for (const c of this.fluid) for (let a = 0; a < 3; a++) if (this.kind[c * 6 + 2 * a + 1] !== OPEN) this.U[a][c] = 0;
    this.inflowGhosts();
    this.turb = null; // open faces changed: wall distances and stencils again when next needed
  }

  // For the turbulence model: each cell's distance to the nearest wall, the least along the three axes
  // both ways (as the open code measures it, there to the domain's walls, here to any face air cannot
  // cross: walls, floors, ceilings, closed doors, openings), and the stencils of the implicit
  // diffusion. Velocity: each open face's neighbours along its axis (open faces are unknowns; a face
  // set by an opening holds its velocity, a wall face holds still air) and across it (the same face of
  // the cells beside; a wall beside holds still air half a cell away: no slip). Scalars: each cell's
  // neighbours over open faces; none over walls (surfaces exchange heat apart) or openings.
  buildTurbulence() {
    const { g, kind, nbr, fluid } = this, N = g.zone.length, h = g.h;
    const L = new Float32Array(N).fill(Infinity), D = new Float32Array(N);
    for (let a = 0; a < 3; a++) {
      // cells in index order: the cell behind along each axis comes first, the one ahead last
      for (let i = 0; i < fluid.length; i++) { const c = fluid[i], k = c * 6 + 2 * a; D[c] = kind[k] === OPEN ? D[nbr[k]] + h : h / 2; if (D[c] < L[c]) L[c] = D[c]; }
      for (let i = fluid.length - 1; i >= 0; i--) { const c = fluid[i], k = c * 6 + 2 * a + 1; D[c] = kind[k] === OPEN ? D[nbr[k]] + h : h / 2; if (D[c] < L[c]) L[c] = D[c]; }
    }
    const vel = [0, 1, 2].map((a) => {
      const faces = [], ahead = [], vars = [], cst = [], wsum = [];
      for (const c of fluid) {
        const f = c * 6 + 2 * a + 1;
        if (kind[f] !== OPEN) continue;
        const n = nbr[f], row = [-1, -1, -1, -1, -1, -1];
        let s = 0, w = 0, j = 0;
        for (const [key, cell] of [[c * 6 + 2 * a, nbr[c * 6 + 2 * a]], [n * 6 + 2 * a + 1, n]]) {
          w += 1;
          if (kind[key] === OPEN) row[j++] = cell; else if (kind[key] === SET) s += this.setVel[key];
        }
        for (let b = 0; b < 3; b++) if (b !== a) for (let e = 0; e < 2; e++) {
          const key = c * 6 + 2 * b + e;
          if (kind[key] === WALL) { w += 2; continue; }
          const m = nbr[key];
          if (kind[key] === OPEN && kind[m * 6 + 2 * a + 1] === OPEN) { row[j++] = m; w += 1; }
        }
        faces.push(c); ahead.push(n); vars.push(...row); cst.push(s); wsum.push(w);
      }
      return { faces: Int32Array.from(faces), ahead: Int32Array.from(ahead), vars: Int32Array.from(vars), cst: Float32Array.from(cst), wsum: Float32Array.from(wsum) };
    });
    const sc = new Int32Array(fluid.length * 6).fill(-1);
    fluid.forEach((c, i) => { let j = 0; for (let d = 0; d < 6; d++) if (kind[c * 6 + d] === OPEN) sc[i * 6 + j++] = nbr[c * 6 + d]; });
    return { L, nu: new Float32Array(N), vel, sc };
  }

  // Turbulent mixing over a step (Chen's zero-equation model, see CHEN_A): each cell's turbulent
  // viscosity from its speed now, then velocity, temperature and CO2 diffused with it, implicitly
  // (backward in time, so stable at any step), in SWEEPS Gauss-Seidel sweeps.
  diffuse(dt) {
    const t = this.turb ||= this.buildTurbulence();
    const { fluid } = this, nu = t.nu, k = dt / (this.g.h * this.g.h);
    for (const c of fluid) {
      let s = 0;
      for (let a = 0; a < 3; a++) { const v = 0.5 * (this.faceVal(c, 2 * a) + this.faceVal(c, 2 * a + 1)); s += v * v; }
      nu[c] = NU_AIR + CHEN_A * t.L[c] * Math.sqrt(s);
    }
    for (let a = 0; a < 3; a++) {
      const S = t.vel[a], U = this.U[a], rhs = Float32Array.from(U), n = S.faces.length;
      for (let it = 0; it < SWEEPS; it++) for (let i = 0; i < n; i++) {
        const c = S.faces[i], d = k * 0.5 * (nu[c] + nu[S.ahead[i]]);
        let sum = S.cst[i];
        for (let j = i * 6, e = j + 6; j < e; j++) { const m = S.vars[j]; if (m < 0) break; sum += U[m]; }
        U[c] = (rhs[c] + d * sum) / (1 + d * S.wsum[i]);
      }
    }
    for (const F of this.co2 ? [this.T, this.C] : [this.T]) {
      const rhs = Float32Array.from(F);
      for (let it = 0; it < SWEEPS; it++) for (let i = 0; i < fluid.length; i++) {
        const c = fluid[i], d = (k * nu[c]) / PR_T;
        let sum = 0, w = 0;
        for (let j = i * 6, e = j + 6; j < e; j++) { const m = t.sc[j]; if (m < 0) break; sum += F[m]; w++; }
        if (w) F[c] = (rhs[c] + d * sum) / (1 + d * w);
      }
    }
  }

  // Outdoor air comes in at the outdoor temperature: the cells beyond inflow faces hold it.
  inflowGhosts() {
    const g = this.g;
    this.ghostT.fill(NaN);
    this.ghostC.fill(NaN);
    for (const [key, q] of this.out || []) if (q < 0) {
      const nb = neighbour(g, (key / 6) | 0, key % 6);
      if (nb >= 0 && g.zone[nb] < 0) { this.ghostT[nb] = this.outdoorT; this.ghostC[nb] = this.co2?.outdoor ?? NaN; }
    }
  }

  // Temperature and CO2 carried with the air face by face (finite volume, first-order upwind; Patankar
  // 1980, the textbook scheme): each face passes (its velocity x the upwind cell's value) from one cell to
  // the next, outdoor air coming in at the outdoor value, so what leaves one cell enters the next and
  // heat and CO2 are conserved exactly. The face velocities are the step's snapshot, balanced in every
  // cell by the last pressure correction. Until 26 Nov 2026 they were traced back and interpolated
  // (semi-Lagrangian), which in a closed room made several times the heat put in (METHODS.md). Split
  // into as many parts as keep every cell from sending out more than 0.9 of its air in one part.
  carryScalars(dt) {
    const F = this.FV, h = this.g.h, fluid = this.fluid, nbr = this.nbr, kind = this.kind;
    let worst = 0;
    for (const c of fluid) {
      let out = 0;
      for (let d = 0; d < 6; d++) { const v = d & 1 ? F[c * 6 + d] : -F[c * 6 + d]; if (v > 0) out += v; }
      if (out > worst) worst = out;
    }
    const parts = Math.max(1, Math.ceil((worst * dt) / h / 0.9)), k = dt / parts / h;
    const outT = this.outdoorT, outC = this.co2?.outdoor ?? 0;
    let T = this.T, C = this.co2 ? this.C : null;
    for (let p = 0; p < parts; p++) {
      const T2 = Float32Array.from(T), C2 = C ? Float32Array.from(C) : null;
      for (const c of fluid) {
        let dT = 0, dC = 0;
        for (let d = 0; d < 6; d++) {
          const key = c * 6 + d, v = d & 1 ? F[key] : -F[key]; // outward
          if (v === 0) continue;
          if (v > 0) { dT -= v * T[c]; if (C) dC -= v * C[c]; continue; }
          const inside = kind[key] === OPEN, nb = nbr[key];
          dT -= v * (inside ? T[nb] : outT);
          if (C) dC -= v * (inside ? C[nb] : outC);
        }
        T2[c] = T[c] + k * dT;
        if (C2) C2[c] = C[c] + k * dC;
      }
      T = T2; C = C2;
    }
    return { T, C };
  }

  // Outdoor air entering through a face at the grid's edge, where there is no cell beyond it to hold the
  // outdoor value for the carrying step: the volume that came in this step replaces that much of the
  // cell's air, at the outdoor temperature and CO2. (Not used since 26 Nov 2026: carryScalars brings
  // outdoor air in through every inflow face.)
  mixInflows(dt) {
    const cell = this.g.h ** 3, outC = this.co2?.outdoor;
    for (const [key, q] of this.out || []) {
      if (!(q < 0) || this.nbr[key] >= 0) continue;
      const c = (key / 6) | 0, f = Math.min(1, (-q * dt) / cell);
      this.T[c] += (this.outdoorT - this.T[c]) * f;
      if (this.co2) this.C[c] += (outC - this.C[c]) * f;
    }
  }

  // CO2's sources and sinks over a step, after it has been carried: people's CO2 into the occupied
  // layer (as a volume fraction of the cells it goes into), mechanical outdoor air mixed through the whole
  // zone, then each zone's mean drawn to its known level (the network's), the pattern within it kept.
  stepCO2(dt) {
    const { g, co2 } = this, cell = g.h ** 3;
    const pull = 1 - Math.exp(-dt / HOLD_TIME);
    this.sources.forEach((s, zi) => {
      if (!s.cells.length) return;
      const gen = co2.generation[zi];
      if (gen > 0 && s.atPeople) {
        const k = (gen * 1e6 * dt) / cell, at = s.atPeople, rest = 1 - at.sum;
        for (let i = 0; i < at.cells.length; i++) this.C[at.cells[i]] += k * at.share[i];
        if (rest > 1e-9 && s.occupied.length) for (const c of s.occupied) this.C[c] += (k * rest) / s.occupied.length;
      } else if (gen > 0 && s.occupied.length) { const add = (gen * 1e6 * dt) / (cell * s.occupied.length); for (const c of s.occupied) this.C[c] += add; }
      const volume = cell * s.cells.length, k = 1 - Math.exp(-(co2.supply[zi] / RHO) * dt / volume);
      let mean = 0;
      for (const c of s.cells) { if (k > 0) this.C[c] += (co2.outdoor - this.C[c]) * k; mean += this.C[c]; }
      const shift = (co2.targets[zi] - mean / s.cells.length) * pull;
      for (const c of s.cells) this.C[c] += shift;
    });
  }

  // Heat from people, equipment and lights at an hour, by zone: people and equipment spread through the
  // occupied height (0.1 to 1.8 m above the floor), lights in the top layer of cells. Taken as all
  // sensible and convective, an upper bound on the plumes they drive. own: { zone: { people, lights } }
  // (W), the zone as populated (the page's: Typical, Max, the places and fittings drawn, its activity),
  // in place of its model's People and Lights. places: { zone: { people: [[x, y, floor z, height]],
  // lights: [[x, y, z, W lit]] } }, where the people present sit or stand and the fittings lit hang: the
  // zone's people (heat and CO2) shared equally among its people there, each in the cells of their
  // column from 0.1 m to their height; its lights' heat by each fitting's watts lit, in the cell it is in;
  // what finds no cell of the zone (and lights beyond those drawn) spread as before. The zone's totals
  // are kept: only where in the room they go changes. **own**
  gains(hour, own = null, places = null) {
    const { g, model } = this;
    const sched = (name) => (name ? hourlyValues(model.epjson, name)?.[hour] ?? 1 : 1);
    this.sources = g.zones.map((zName, zi) => {
      const z = model.zones[zName], area = z.floorArea.value, o = own?.[zName];
      const people = o?.people ?? (z.people ? z.people.density.value * area * (z.people.activityLevel?.value ?? 120) * sched(z.people.schedule) : 0);
      const equipment = z.equipment?.powerDensity ? z.equipment.powerDensity.value * area * sched(z.equipment.schedule) : 0;
      const lights = o?.lights ?? (z.lights?.powerDensity ? z.lights.powerDensity.value * area * sched(z.lights.schedule) : 0);
      const cells = [...this.fluid].filter((c) => g.zone[c] === zi);
      const heightOf = (c) => cellCentre(g, c)[2] - this.zoneBottom[zi];
      const top = Math.max(...cells.map(heightOf));
      const occupied = cells.filter((c) => heightOf(c) >= 0.1 && heightOf(c) <= 1.8);
      const ceiling = cells.filter((c) => heightOf(c) > top - g.h / 2);
      const at = places?.[zName];
      return {
        occupied: Int32Array.from(occupied.length ? occupied : cells), ceiling: Int32Array.from(ceiling), lower: people + equipment, upper: lights, cells: Int32Array.from(cells),
        peopleW: people, equipW: equipment,
        atPeople: at?.people?.length ? this.peopleCells(zi, at.people) : null,
        atLights: at?.lights?.length && lights > 0 ? this.lightCells(zi, at.lights, lights) : null,
      };
    });
  }
  // Each person's column of cells in zone zi (0.1 m above their floor to their height), each person a
  // share by their watts (pts' fifth figure; none: equal) split over their cells: { cells, share, sum (the share placed) }
  peopleCells(zi, pts) {
    const { g } = this, cells = [], share = [], all = pts.reduce((s, p) => s + (p[4] ?? 1), 0);
    for (const [x, y, z, top, w = 1] of pts) {
      const per = w / all;
      const col = [];
      for (let k = z + 0.1 + g.h / 2; k <= z + top + 1e-9; k += g.h) { const c = cellAt(g, [x, y, k]); if (c >= 0 && g.zone[c] === zi && !col.includes(c)) col.push(c); }
      if (!col.length) { const c = cellAt(g, [x, y, z + 0.1 + g.h / 2]); if (c >= 0 && g.zone[c] === zi) col.push(c); }
      for (const c of col) { cells.push(c); share.push(per / col.length); }
    }
    return { cells: Int32Array.from(cells), share: Float64Array.from(share), sum: share.reduce((a, b) => a + b, 0) };
  }
  // Each fitting lit in the cell it hangs in (or the first of the zone's below it), by its watts lit
  // over the zone's lights: { cells, share, sum }
  lightCells(zi, pts, total) {
    const { g } = this, cells = [], share = [];
    let all = 0;
    for (const [x, y, z, w] of pts) {
      let c = -1;
      for (let k = 0; k < 4 && !(c >= 0 && g.zone[c] === zi); k++) c = cellAt(g, [x, y, z - 0.05 - k * g.h]);
      if (c >= 0 && g.zone[c] === zi && w > 0) { cells.push(c); share.push(w); all += w; }
    }
    const f = Math.max(total, all); // (the fittings lit hold no more than the zone's lights)
    return { cells: Int32Array.from(cells), share: Float64Array.from(share, (w) => w / f), sum: all / f };
  }

  // Velocity (m/s, along the axis) through face d of fluid cell c.
  faceVal(c, d) {
    const key = c * 6 + d, k = this.kind[key];
    if (k === SET) return this.setVel[key];
    if (k !== OPEN) return 0;
    return d & 1 ? this.U[d >> 1][c] : this.U[d >> 1][this.nbr[key]];
  }

  // A copy of every fluid cell's six face velocities, read by the interpolation during a step.
  snapshot() {
    const F = this.FV;
    for (const c of this.fluid) for (let d = 0; d < 6; d++) F[c * 6 + d] = this.faceVal(c, d);
  }

  // One velocity component at (x, y, z), interpolated over the faces normal to it: faces of axis a sit
  // at whole cell positions along a and at cell centres across it. Faces with no air on either side
  // are left out.
  component(a, x, y, z) {
    const g = this.g, h = g.h, Z = g.zone, F = this.FV, nx = g.nx, ny = g.ny, nz = g.nz;
    const fx = (x - g.min[0]) / h - (a === 0 ? 0 : 0.5);
    const fy = (y - g.min[1]) / h - (a === 1 ? 0 : 0.5);
    const fz = (z - g.min[2]) / h - (a === 2 ? 0 : 0.5);
    const i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
    const tx = fx - i0, ty = fy - j0, tz = fz - k0;
    const stride = a === 0 ? 1 : a === 1 ? nx : nx * ny, na = a === 0 ? nx : a === 1 ? ny : nz;
    const below = 2 * a, above = 2 * a + 1;
    let sum = 0, wsum = 0;
    for (let dk = 0; dk < 2; dk++) {
      const k = k0 + dk, wz = dk ? tz : 1 - tz;
      if (a !== 2 && (k < 0 || k >= nz)) continue;
      for (let dj = 0; dj < 2; dj++) {
        const j = j0 + dj, wy = dj ? ty : 1 - ty;
        if (a !== 1 && (j < 0 || j >= ny)) continue;
        for (let di = 0; di < 2; di++) {
          const i = i0 + di, w = (di ? tx : 1 - tx) * wy * wz;
          if (w === 0 || (a !== 0 && (i < 0 || i >= nx))) continue;
          const ia = a === 0 ? i : a === 1 ? j : k, c = i + nx * (j + ny * k);
          if (ia >= 0 && ia < na && Z[c] >= 0) { sum += w * F[c * 6 + below]; wsum += w; continue; }
          if (ia - 1 >= 0 && ia - 1 < na && Z[c - stride] >= 0) { sum += w * F[(c - stride) * 6 + above]; wsum += w; }
        }
      }
    }
    return wsum > 1e-9 ? sum / wsum : 0;
  }

  velocityAt(p) { return [this.component(0, p[0], p[1], p[2]), this.component(1, p[0], p[1], p[2]), this.component(2, p[0], p[1], p[2])]; }

  // Temperature at (x, y, z): trilinear over fluid cell centres and the outdoor air beyond inflows.
  // also: another zone whose cells may be read besides the point's own (see scalarAt).
  temperatureAt(x, y, z, also = -1) {
    if (Array.isArray(x)) { also = y ?? -1; [x, y, z] = x; }
    return this.scalarAt(this.T, this.ghostT, this.outdoorT, x, y, z, also);
  }

  // CO2 at (x, y, z), ppm, the same way.
  co2At(x, y, z, also = -1) {
    if (Array.isArray(x)) { also = y ?? -1; [x, y, z] = x; }
    return this.scalarAt(this.C, this.ghostC, this.co2?.outdoor ?? 400, x, y, z, also);
  }

  // A field held at cell centres (T, with ghost values beyond inflows) at (x, y, z): trilinear over the
  // fluid cells and ghosts around the point; `far` where there are none. Only cells of the zone the point
  // lies in (and of zone `also`, if given) are read: walls, floors and ceilings have no thickness in
  // the cells, and reading across them let heat and CO2 through them (25 Nov 2026, METHODS.md).
  scalarAt(T, ghost, far, x, y, z, also = -1) {
    const g = this.g, Z = g.zone;
    const ci = Math.floor((x - g.min[0]) / g.h), cj = Math.floor((y - g.min[1]) / g.h), ck = Math.floor((z - g.min[2]) / g.h);
    const home = ci >= 0 && cj >= 0 && ck >= 0 && ci < g.nx && cj < g.ny && ck < g.nz ? Z[ci + g.nx * (cj + g.ny * ck)] : -1;
    const any = home < 0 && also < 0; // outside every room, with no zone to keep to: as before
    const fx = (x - g.min[0]) / g.h - 0.5, fy = (y - g.min[1]) / g.h - 0.5, fz = (z - g.min[2]) / g.h - 0.5;
    const i0 = Math.floor(fx), j0 = Math.floor(fy), k0 = Math.floor(fz);
    const tx = fx - i0, ty = fy - j0, tz = fz - k0;
    let sum = 0, wsum = 0;
    for (let dk = 0; dk < 2; dk++) {
      const k = k0 + dk;
      if (k < 0 || k >= g.nz) continue;
      for (let dj = 0; dj < 2; dj++) {
        const j = j0 + dj;
        if (j < 0 || j >= g.ny) continue;
        for (let di = 0; di < 2; di++) {
          const i = i0 + di;
          if (i < 0 || i >= g.nx) continue;
          const c = i + g.nx * (j + g.ny * k);
          if (!any && Z[c] >= 0 && Z[c] !== home && Z[c] !== also) continue;
          const t = Z[c] >= 0 ? T[c] : ghost[c];
          if (Number.isNaN(t)) continue;
          const w = (di ? tx : 1 - tx) * (dj ? ty : 1 - ty) * (dk ? tz : 1 - tz);
          sum += w * t; wsum += w;
        }
      }
    }
    return wsum > 1e-9 ? sum / wsum : far;
  }

  // Where air at (x, y, z) came from dt seconds ago, written into out: one step back along the local
  // velocity, enough while a step moves air less than a cell (stableDt), as fast fluid dynamics does.
  back(x, y, z, dt, out) {
    out[0] = x - this.component(0, x, y, z) * dt;
    out[1] = y - this.component(1, x, y, z) * dt;
    out[2] = z - this.component(2, x, y, z) * dt;
    return out;
  }

  // A time step fit for the current flow: air moves at most about one cell.
  stableDt() { return Math.min(1, (0.9 * this.g.h) / this.topSpeed()); }
  topSpeed() {
    let top = 0.05;
    for (let a = 0; a < 3; a++) for (const c of this.fluid) top = Math.max(top, Math.abs(this.U[a][c]));
    for (const v of this.setVel) top = Math.max(top, Math.abs(v));
    return top;
  }

  // The longest step over which buoyancy pushes in full (s). A time-lapse takes steps of a few seconds
  // (carried in one jump each, as fast fluid dynamics allows: Example 02's flow at 2 s steps matches
  // its flow at the solver's own steps about as closely as that flow matches itself a minute on,
  // at 5 s less so); over such a step the push is held to this, beyond which the warm air would
  // already have moved, which keeps the long steps from overshooting.
  get buoyDt() { return this._buoyDt ?? 1; }
  set buoyDt(v) { this._buoyDt = v; }

  // Advances the flow by dt seconds.
  step(dt = this.stableDt()) {
    const { g } = this, h = g.h;
    // 1. Carry velocity along with the air (semi-Lagrangian). The velocity that traces a point back is
    // taken cheaply: at a cell centre, the average of its faces; at a face, its own normal velocity
    // and, across it, the average of the two cells it separates. Temperature and CO2 are carried
    // face by face instead (carryScalars), so heat and CO2 are conserved.
    this.snapshot();
    const F = this.FV, CC = this.CC;
    for (const c of this.fluid) for (let a = 0; a < 3; a++) CC[c * 3 + a] = 0.5 * (F[c * 6 + 2 * a] + F[c * 6 + 2 * a + 1]);
    const U2 = this.U.map((u) => Float32Array.from(u));
    for (const c of this.fluid) {
      const cx = this.cx[c], cy = this.cy[c], cz = this.cz[c];
      for (let a = 0; a < 3; a++) {
        if (this.kind[c * 6 + 2 * a + 1] !== OPEN) continue;
        const nb = this.nbr[c * 6 + 2 * a + 1];
        const vx = a === 0 ? F[c * 6 + 1] : 0.5 * (CC[c * 3] + CC[nb * 3]);
        const vy = a === 1 ? F[c * 6 + 3] : 0.5 * (CC[c * 3 + 1] + CC[nb * 3 + 1]);
        const vz = a === 2 ? F[c * 6 + 5] : 0.5 * (CC[c * 3 + 2] + CC[nb * 3 + 2]);
        const fx = cx + (a === 0 ? h / 2 : 0), fy = cy + (a === 1 ? h / 2 : 0), fz = cz + (a === 2 ? h / 2 : 0);
        U2[a][c] = this.component(a, fx - vx * dt, fy - vy * dt, fz - vz * dt);
      }
    }
    this.U = U2;
    const carried = this.carryScalars(dt);
    this.T = carried.T;
    if (this.co2) this.C = carried.C;
    if (this.co2) this.stepCO2(dt);
    // 2. Heat from people, equipment and lights.
    this.sources.forEach((s) => {
      const add = (cells, watts) => { if (cells.length && watts) { const dT = (watts * dt) / (RHO * CP * h ** 3 * cells.length); for (const c of cells) this.T[c] += dT; } };
      const addAt = (at, watts) => { if (!watts) return; const k = (watts * dt) / (RHO * CP * h ** 3); for (let i = 0; i < at.cells.length; i++) this.T[at.cells[i]] += k * at.share[i]; };
      if (s.atPeople) { addAt(s.atPeople, s.peopleW); add(s.occupied, s.equipW + s.peopleW * (1 - s.atPeople.sum)); } else add(s.occupied, s.lower);
      if (s.atLights) { addAt(s.atLights, s.upper); add(s.ceiling, s.upper * (1 - s.atLights.sum)); } else add(s.ceiling, s.upper);
    });
    // Heat to or from surfaces with known temperatures, through the faces they cover.
    const k = 1 - Math.exp(-(SURFACE_COEFFICIENT * dt) / (RHO * CP * h));
    for (const f of this.surfaceFaces || []) this.T[f.c] += (f.t - this.T[f.c]) * k;
    const perW = dt / (RHO * CP * h ** 3);
    for (const s of this.surfaceHeat || []) this.T[s.c] += s.w * perW;
    // Turbulent mixing, when on (otherwise the only spreading is the carrying step's own).
    if (this.turbulence) this.diffuse(dt);
    // 3. Each zone's mean temperature drawn to its known value; the pattern within it kept.
    const pull = 1 - Math.exp(-dt / HOLD_TIME);
    this.sources.forEach((s, zi) => {
      if (!s.cells.length) return;
      let mean = 0;
      for (const c of s.cells) mean += this.T[c];
      const shift = (this.targetT[zi] - mean / s.cells.length) * pull;
      for (const c of s.cells) this.T[c] += shift;
    });
    // 4. Buoyancy on vertical faces, against each region's mean temperature.
    const sum = new Float64Array(this.regions), count = new Float64Array(this.regions);
    for (const c of this.fluid) { sum[this.region[c]] += this.T[c]; count[this.region[c]]++; }
    const ref = Array.from(sum, (x, r) => x / count[r]);
    for (const c of this.fluid) {
      if (this.kind[c * 6 + 5] !== OPEN) continue;
      const up = this.nbr[c * 6 + 5], tr = ref[this.region[c]];
      const b = (G * (0.5 * (this.T[c] + this.T[up]) - tr)) / (tr + 273.15);
      // over a long step, the push is limited to what the air could take on in the time it takes to
      // cross a cell (beyond that the warm air would already have moved): keeps time-lapse steps stable
      this.U[2][c] += dt <= this.buoyDt ? dt * b : this.buoyDt * b;
    }
    // Air coming in over a hopper's sash, turned upwards.
    for (const { c, up } of this.deflect || []) if (this.kind[c * 6 + 5] === OPEN) this.U[2][c] = Math.max(this.U[2][c], up);
    // 5. Pressure: remove what would pile up or vanish.
    this.project({ tolerance: this.projectTolerance });
    this.snapshot();
    this.time += dt;
    return dt;
  }

  // Pressure correction: solve sum over open faces (p_c - p_n) = -(net outflow of c) / h, then add
  // (p_c - p_n) / h to each open face, which leaves every cell balanced. Starts from the last pressure.
  project({ tolerance = 1e-5, maxIterations = 400 } = {}) {
    const { g } = this, h = g.h, h2 = h * h, cells = this.fluid, n = cells.length;
    const { start, adj } = this.csr;
    const b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const c = cells[i];
      let div = 0;
      for (let a = 0; a < 3; a++) div += (this.faceVal(c, 2 * a + 1) - this.faceVal(c, 2 * a)) * h2;
      b[i] = -div / h;
    }
    // Each region's right-hand side sums to zero (balanced flows); remove rounding.
    const rs = new Float64Array(this.regions), rc = new Float64Array(this.regions);
    for (let i = 0; i < n; i++) { rs[this.region[cells[i]]] += b[i]; rc[this.region[cells[i]]]++; }
    for (let i = 0; i < n; i++) b[i] -= rs[this.region[cells[i]]] / rc[this.region[cells[i]]];
    const x = new Float64Array(n), r = new Float64Array(n), z = new Float64Array(n), q = new Float64Array(n), Aq = new Float64Array(n);
    for (let i = 0; i < n; i++) x[i] = this.p[cells[i]];
    const apply = (v, out) => {
      for (let i = 0; i < n; i++) {
        let s2 = (start[i + 1] - start[i]) * v[i];
        for (let k = start[i]; k < start[i + 1]; k++) s2 -= v[adj[k]];
        out[i] = s2;
      }
    };
    apply(x, Aq);
    let bb = 0, rr = 0, rz = 0;
    for (let i = 0; i < n; i++) { bb += b[i] * b[i]; r[i] = b[i] - Aq[i]; rr += r[i] * r[i]; }
    const stop = tolerance * Math.sqrt(bb || 1);
    vcycle(this.levels, r, z);
    for (let i = 0; i < n; i++) { q[i] = z[i]; rz += r[i] * z[i]; }
    let it = 0;
    for (; it < maxIterations && Math.sqrt(rr) > stop; it++) {
      apply(q, Aq);
      let qAq = 0;
      for (let i = 0; i < n; i++) qAq += q[i] * Aq[i];
      if (qAq <= 0) break;
      const alpha = rz / qAq;
      let rzNew = 0;
      rr = 0;
      for (let i = 0; i < n; i++) { x[i] += alpha * q[i]; r[i] -= alpha * Aq[i]; rr += r[i] * r[i]; }
      vcycle(this.levels, r, z);
      for (let i = 0; i < n; i++) rzNew += r[i] * z[i];
      const beta = rzNew / rz;
      rz = rzNew;
      for (let i = 0; i < n; i++) q[i] = z[i] + beta * q[i];
    }
    for (let i = 0; i < n; i++) this.p[cells[i]] = x[i];
    for (const c of cells) for (let a = 0; a < 3; a++) {
      if (this.kind[c * 6 + 2 * a + 1] !== OPEN) continue;
      this.U[a][c] += (this.p[c] - this.p[this.nbr[c * 6 + 2 * a + 1]]) / h;
    }
    this.iterations = it;
    return it;
  }

  // Net outflow of a cell (m3/s): zero after a projection, for checking.
  divergence(c) {
    let div = 0;
    for (let a = 0; a < 3; a++) div += (this.faceVal(c, 2 * a + 1) - this.faceVal(c, 2 * a)) * this.g.h ** 2;
    return div;
  }

  // For the particle tracer (tracer.js): the velocity through face d of cell c along its axis (null
  // when neither side is air), and whether air may cross the face. Walls between zones carry no flow,
  // so the zone a particle is in does not matter here.
  // Read from the snapshot taken after each step, which is also all a copy fed by a worker has.
  faceVelocityAt(c, d) {
    const g = this.g;
    if (c >= 0 && g.zone[c] >= 0) return this.FV[c * 6 + d];
    const nb = c >= 0 ? neighbour(g, c, d) : -1;
    if (nb >= 0 && g.zone[nb] >= 0) return this.FV[nb * 6 + (d ^ 1)];
    return null;
  }
  isOpenFace(c, d) { return this.kind[c * 6 + d] === OPEN; }

  // Cell-centre velocities (m/s, three per cell), for colouring and checks.
  get velocity() {
    const v = new Float32Array(this.g.zone.length * 3);
    for (const c of this.fluid) for (let a = 0; a < 3; a++) v[c * 3 + a] = (this.FV[c * 6 + 2 * a] + this.FV[c * 6 + 2 * a + 1]) / 2;
    return v;
  }
}
