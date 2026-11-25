# Methods and sources

How the Natural Ventilation Visualizer works out the air, where each method comes from, and how far each one has been checked. Every method taken from elsewhere is listed here with its source. Methods with no outside source are marked **own**.

The **Checked** column says how the source was used:
- **read**: the paper or source code was read for this tool.
- **cited**: known only through another source, which is named.
- **not read**: cited from general knowledge; still to be checked.

## 1. The chain of models

1. **EnergyPlus 23.1** works out each zone's mean air temperature, CO₂ and surface temperatures, hour by hour. Each zone is one well-mixed air node.
2. **The tool's airflow network** works out the flow through every window, door and crack at a moment. It follows EnergyPlus's AirflowNetwork equations.
3. **The room air solver** (fast fluid dynamics on a grid of cubic cells) works out the pattern of air within and between rooms:
   - The flows through openings come from step 2.
   - Each zone's mean temperature and CO₂ are held to step 1's values.
   - Surfaces exchange heat with the air at step 1's surface temperatures.
4. **The views** (particles, cut planes, probes) read the room air solver. When Flow is set to Ideal flow, they read a potential-flow field instead.

Steps 1 and 2 decide how much air enters and how warm each room is on average. Step 3 decides only how that air moves and spreads within the rooms. So any error in steps 1 and 2 carries straight into step 3.

## 2. Airflow network

| Method | Source | Checked | In the code |
| --- | --- | --- | --- |
| Zone pressures and flows through cracks, simple openings and doors; stack pressure; Newton solve | EnergyPlus 23.1 source: `src/EnergyPlus/AirflowNetwork/src/Solver.cpp` (`calculate_Cps`, `airmov`, `filjac`), `Elements.cpp` (`SurfaceCrack`, `SimpleOpening`, `generic_crack`, `pstack`) | read (20 Oct 2026). Test: the network week matches an EnergyPlus AirflowNetwork run within 0.01% (`tests/solver.test.js`) | `src/solver/network.js` |
| Departure from EnergyPlus (found 24 Nov 2026, not listed before): an open opening whose two sides have nearly the same air density. EnergyPlus's `SimpleOpening` then computes its flow with the closed leakage coefficient, so an open door between two rooms at one temperature carries almost nothing; the tool treats it as the open orifice it is, Cd·A·√(2ρΔp). `solveNetwork(..., { exactEnergyPlus: true })` reproduces EnergyPlus, but nothing in the app sets it, so the app always uses the tool's version | **own** | — | `simpleOpening`, `solveNetwork` |
| Surface-averaged wind pressure coefficients for low-rise buildings (walls from a correlation, roof from a table, every 30°) | EnergyPlus `calculate_Cps`, which implements Swami and Chandra's correlation | EnergyPlus source read; the original Swami and Chandra paper not read | `src/solver/network.js` |
| Wind speed at the building from the weather station (terrain exponent and boundary layer) | ASHRAE, as EnergyPlus's Building object applies it | EnergyPlus source read | `src/solver/air.js` |
| Moist air density, viscosity, standard pressure | EnergyPlus Psychrometrics, DataEnvironment, AirflowNetwork/Properties | read | `src/solver/air.js` |
| Saturation vapour pressure | ASHRAE Fundamentals (Hyland and Wexler), as EnergyPlus uses it | cited (EnergyPlus) | `src/model/weather.js` |
| Two-way flow bands in an opening (neutral plane; rectangle flow law F ∝ h^3/2) | **own**, from the network's neutral plane | — | `src/solver/paths.js` |
| The AirflowNetwork version of a model for EnergyPlus reruns (discharge coefficient 0.6; open above 25 °C and when warmer than outdoors; cracks for leakage) | ClimateStudio's simple-airflow settings, read from its EnergyPlus input; [ClimateStudio documentation](https://climatestudiodocs.com/docs/thermalZoneSettings.html) | read | `src/model/airflow-network.js` |
| Default window control in reruns: EnergyPlus's own temperature control, fully open above the setpoint and shut below. The minimum venting open factor is 1, because any other value makes EnergyPlus narrow the opening as the indoor-outdoor difference grows | EnergyPlus 23.1 `Solver.cpp`, `venting_control`; field notes in `Energy+.idd` (AirflowNetwork:MultiZone:Zone) | read (13 Nov 2026) | `toAirflowNetwork` |
| Gradual opening (Run ▸ EnergyPlus, off by default): an EMS program at the start of each timestep sets each zone-controlled window's opening factor to its full factor × (T_zone − 25 °C) / 2 K, kept within 0 and 1, and 0 when the zone is no warmer than outdoors or venting is not allowed | Actuator "AirFlow Network Window/Door Opening", "Venting Opening Factor": EnergyPlus `Solver.cpp` (it replaces the venting control's factor). The 2 K band is **own** | read; run on Emmenweid 2226 (section 8) | `gradualVenting`, `GRADUAL_BAND` |
| Tried and not used: EnergyPlus's built-in modulation by indoor-outdoor difference, with the values of its example `AirflowNetwork_MultiZone_SmallOffice.idf` (fully open up to 5 K, 0.3 of open at 10 K) | EnergyPlus 23.1 testfiles, `Solver.cpp` | read and run: it narrowed the openings to 0.3–0.6, but the air still swung 25 → 18 °C | — |
| Results finer than hourly: a week's rerun reports at EnergyPlus's 10-minute timesteps, and the reader averages them to the step asked (10, 20, 30 or 60 min). EnergyPlus is not run with fewer timesteps: its own guidance is "Normal 6 is minimum as lower values may cause inaccuracies". So a longer step does not make the run faster | **own** use of EnergyPlus timestep reporting; guidance from `Energy+.idd` (Timestep) | read; test: `tests/results.test.js` | `zoneResults` (`fine`), `airflow-network.js` (`reporting`, `timestepsPerHour`) |
| Each zone's opening temperature in reruns: the zone's own "Windows open above" (the simple airflow's minimum indoor temperature), else 25 °C; one constant setpoint schedule per temperature. Until 13 Nov 2026 every zone got 25 °C, whatever its setting | **own** (bug fix) | test; run: 2F_Office_8 at 23 °C opened in 6 of 60 ten-minute steps on 15 July and stayed at 16–23 °C | `toAirflowNetwork` (`setpointOf`) |
| Doors (17 Nov 2026): a model's own Door subsurfaces (and those placed with the Door tool) are openings in the network: between rooms open as the Doors setting says, to outdoors shut (a crack) until opened. A door is added between a room and circulation only where the pair has no door of its own. Doors placed in a massing are written as EnergyPlus `FenestrationSurface:Detailed` of type Door, 900 × 2100 mm, 20 mm off the floor, a 40 mm wood leaf (k 0.15 W/m·K) | **own** (sizes and the wood leaf are assumptions; the 20 mm keeps the subsurface inside its wall). EnergyPlus accepts the interzone door pairs (run 17 Nov 2026: no severe errors) | test (`tests/massing.test.js`) | `modelDoors`, `interiorDoors`, `networkElements`; `addDoor`, `massingGeometry` |
| A door's opening (17 Nov 2026): it swings on its hinge up to 90°; its free share of the opening at an angle is the side-hung casement's (the gap along its free edge plus the two end triangles, `freeFraction`), so 36° frees about 87% of a 900 × 2100 mm door and 90° all of it. Drawn swung into its own zone, with its arc in plans | **own**, the same geometry the window sashes use (`src/model/sash.js`); not checked against measurement | — | `doorFraction`, `doorLeaf` |
| Reading and writing .idf (17 Nov 2026): fields in the order of EnergyPlus's IDD, kept in its schema (`Energy+.schema.epJSON`, `legacy_idd`), turned into epJSON as EnergyPlus's ConvertInputFormat does (choices in the schema's spelling, numeric fields as numbers, empty fields left out, unnamed objects keyed "type n", repeating groups as arrays) | EnergyPlus 23.1 `Energy+.schema.epJSON` and `ConvertInputFormat.exe` | checked: two models of about 5,000 objects each (Emmenweid and its airflow-network export, made .idf by ConvertInputFormat) read with no difference from ConvertInputFormat's own epJSON, and written back with none | `src/model/idf.js`, `tools/build-idd.mjs` |
| Airflow paths (17 Nov 2026): a stroke drawn in plan, simplified by Ramer-Douglas-Peucker (tolerance 0.05 m at smoothness 0 to 1.5 m at 1) and drawn as a centripetal Catmull-Rom curve through the points kept; a door (900 × 2100 mm) where it crosses a wall between rooms, a window (1200 × 1500 mm, sill 900 mm) where it crosses an outside wall. It only places openings: it does not predict that air will take that way (a tool to assess that is to come) | standard geometry (Ramer 1972, Douglas and Peucker 1973; Catmull-Rom in its centripetal form, Yuksel, Schaefer and Keyser 2011), written from memory, not read; sizes **own** | test (`tests/massing.test.js`) | `src/model/airpath.js` |
| Editing imported models (17 Nov 2026): levels found by clustering the heights of zone corners (within 5 cm); a wall pushed moves every corner on its plane of its zone, and of every zone sharing a wall in that plane with it, horizontally (heights kept, so slopes keep their eave and ridge); then surfaces lying in one plane and facing each other are matched again - overlaps made interzone pairs, the rest exterior (Outdoors, or Ground at the lowest level) - with pieces cut by polygon clipping, holes cut through, and slivers under 5 mm dropped | **own**, after the intersect-and-match step of ClimateStudio and other EnergyPlus front ends (not read); polygon clipping by the polygon-clipping library (Martinez-Rueda) | tested: untouched Emmenweid unchanged by matching; a pushed wall adds exactly its area × the push to its zone; every zone stays closed (each edge used twice); EnergyPlus runs the edited models (17 Nov 2026) with no new severe errors | `src/model/editgeo.js` |
| Editing imported models, more (18 Nov 2026): a zone cut by a drawn wall - each of its surfaces and windows clipped by the upright plane (Sutherland-Hodgman), the cut faces a new interzone pair, the part on one side a new zone with copies of the zone's settings (its loads, schedules, thermostat and ideal loads, renamed after it; its equipment left out where its nodes are not named after the zone); a corner moved in plan for the zones whose walls meet there on that storey; a level moved up or down with every corner at it (windows kept at their height above the wall's foot); after each edit, corners the edit made within 3 mm of another made one (weld), planes grouped by normals within about 0.6° and offsets within 1 cm, walls meeting a pushed wall slid along their own line and their pieces joined before the push, and each zone's natural-ventilation opening areas scaled with its glazing | **own** | tested: on Emmenweid, cuts at 1 m steps along the office (square and at 6°) then the cut pushed both ways keep every zone closed and no interior wall turns exterior, volumes shared out exactly; opening areas sum to the original; a unit test on a two-room massing model (cut, push, corner, level); EnergyPlus runs the cut, the corner-moved and the oblique cut-and-pushed models with only warm-up convergence notes as severe errors (the unedited model gives two of those too; the short test runs give three to five) (18 Nov 2026) | `src/model/editgeo.js` |
| Levels of an imported model (20 Nov 2026): the heights of its level surfaces (floors, ceilings, flat roofs), the foot and head of each sloping plane (its coplanar pieces taken together), and the lowest and highest corners, clustered within 5 cm; corners where a wall meets a slope part way up are not levels. A level moved carries the corners at it; corners between two levels keep their share of the height between them (linear), so slopes stay planes | **own** | tested: Emmenweid gives 0, 4, 8, 12 m (10.76 and 10.90 m, partitions meeting the roof, left out); its ridge moved 0.8 m and its eave 0.5 m keep every surface planar within 0.04 mm and every zone closed (unit test, 20 Nov 2026) | `src/model/editgeo.js` |
| Imported-model edits, safety (24 Nov 2026): a corner moved where it lies on a roof slope takes the slope's height at its new place (a ridge or hip: the corner moves along where the slopes meet); points part way along a turned wall's top go onto the turned wall's line, on their slope or the ridge; the moved corner and every other corner along the edges running from it made corners of the surfaces they lie on (T-junctions), so edges pivot only up to them; every edit that would leave a closed zone open (an edge not used twice) is refused, and a refused edit leaves the model as it was | **own** | tested: on Emmenweid the four corners of a room under the hipped roof moved three ways each: 11 of 12 made with every zone closed, 1 refused; the split-and-push sweep: 51 made, 1 refused (pushed past the room's end) (24 Nov 2026) | `src/model/editgeo.js`, `src/model/edit.js` |
| Roofs on a massing (24 Nov 2026): a capped loft from an eave boundary (a polygon at a level) up to a ridge line or a flat deck (a polygon) at a higher level. Each eave edge joins the part of the ridge or deck nearest its two ends (a ridge end on the boundary makes an upright gable); a face that is not planar is split into triangles from its first corner. A zone standing at or below the eave, rising past it and wholly inside the boundary has its top replaced by the roof faces over its footprint (polygon intersection; faces above the zone's own top are cut flat there) and its walls clipped to the roof's height along them; windows and doors not wholly on a clipped wall go. A zone partly inside is refused. The part of the roof outside the zones it covers is written as shading (Shading:Building:Detailed). There is no attic zone | **own**; polygon intersection and difference by the polygon-clipping library (Martinez-Rueda), clipping of faces at a height by Sutherland-Hodgman | tested: on a 20 × 10 × 3.5 m storey, a gable gives 350 m³ (the prism), a hip with a 10 m ridge 291.67 m³ (prism and two half pyramids), a 14 × 4 m deck 427 m³ (the prismatoid formula); every zone closed; an eave 1 m beyond the walls gives the overhang as shading (unit tests). EnergyPlus runs all four with no severe errors (24 Nov 2026) | `src/model/roof.js`, `src/model/massing.js` |
| Roofs of an imported model (24 Nov 2026): read from its outside roof surfaces - those touching (a corner within 5 mm) taken together when some slope; the eave at the lowest of their slopes, the top at the highest; the eave boundary the outline of the slopes and the flat pieces at the top together (polygon union), the top a deck (the flat pieces' outline) or a ridge (the corners at the top, when they lie on one line). It is edited as a loft only when that loft, made again, passes within 3 cm of every corner of its surfaces. Edited, the zones it covered take the new roof as their top over their footprints (their floors together, holes and all); their walls that met the old roof are drawn up from their foot and cut to the new one; a roof piece over a footprint with a hole is cut across the hole (an upright line through it) until it has none, as a surface cannot. Then the faces are matched again and every zone checked closed | **own**; polygon union, intersection and difference by the polygon-clipping library (Martinez-Rueda) | tested: Emmenweid 2226's roof reads as one hip roof with a deck (eave 8 m, deck 12 m, five zones) that fits; made again unchanged, every zone keeps its volume within 0.05 m³; its deck made a ridge, its eave pushed out 5-8 % (an overhang), its deck raised 1 m: every zone closed, the roof read back fitting, and EnergyPlus runs all five with only the warm-up convergence notes the unedited model also gives as severe errors. A roof drawn on a massing's .epJSON cuts it as the massing's own roof does (unit tests, 24 Nov 2026) | `src/model/roofimp.js`, `src/model/roof.js` |
| Typical assembly sets (20 Nov 2026): residential wood frame, commercial steel stud and brick, commercial concrete, an assembly for each surface class | Layer figures (thickness, conductivity, density, specific heat) for stucco, concrete, gypsum, wood siding, roof membrane, metal deck, carpet pad, ceiling tile and insulation from the US DOE commercial reference buildings (climate 4C), as found in a ClimateStudio library export (**read** in that export, not at DOE); the steel-stud bay as DOE's effective insulation layer; brick and plywood from ASHRAE Handbook of Fundamentals 2005 values as quoted in a ClimateStudio user library (**not read** at the source); the carpet pad's density raised from DOE's 0.5 to 200 kg/m³; wood stud and joist bays as one layer by the parallel-path method, 77% batt (k 0.040) and 23% softwood (k 0.12), own estimate; layer build-ups chosen to resemble common BIM wall, floor and roof types (own) | tested: each set given to every zone of Emmenweid runs in EnergyPlus 23.1 with no severe errors (20 Nov 2026); unit test: given class by class, shared surfaces reversed on one side | `src/model/assemblies.js` |

## 3. CO₂

| Method | Source | Checked | In the code |
| --- | --- | --- | --- |
| Zone CO₂ mass balance over the network's flows, stepped implicitly | **own** (standard mass balance) | test: carried between zones without loss | `src/solver/co2.js` |
| People's CO₂: 3.82 × 10⁻⁸ m³/s per W of activity unless the People object says otherwise; outdoor CO₂ from ZoneAirContaminantBalance | EnergyPlus | read when written (code notes); test: the network week's CO₂ follows EnergyPlus within 15 ppm on average | `src/solver/co2.js` |
| EnergyPlus's own zone CO₂ used whenever the results report it for every zone | EnergyPlus results | — | `app/import.js` (`co2FromResults`) |

## 4. Room air solver (fast fluid dynamics)

| Method | Source | Checked | In the code |
| --- | --- | --- | --- |
| Fast fluid dynamics in three steps per time step: semi-Lagrangian advection (first order, trace back one step, trilinear interpolation), then diffusion and sources (implicit), then pressure projection | Jin, M., Zuo, W., Chen, Q. (2012). Improvements of fast fluid dynamics for simulating air flow in buildings. *Numerical Heat Transfer, Part B* 62(6), 419–438. doi:10.1080/10407790.2012.724988 | read (PDF) | `src/solver/grid.js` (`step`) |
| The underlying scheme (stable at long steps) | Stam, J. (1999). Stable fluids. *SIGGRAPH 99*, 121–128 | cited (Jin et al. 2012, ref. 10) | |
| Projection method for incompressible flow | Chorin, A. J. (1967). *Journal of Computational Physics* 2, 12–26 | cited (Jin et al. 2012, ref. 11) | `GridFlow.project` |
| Fast fluid dynamics for airflow in buildings | Zuo, W., Chen, Q. (2009). Real-time or faster-than-real-time simulation of airflow in buildings. *Indoor Air* 19, 33–44 | cited (Jin et al. 2012, ref. 6) | |
| Staggered grid: velocities on cell faces, temperature and CO₂ at cell centres; cells marked fluid or solid | Harlow, F. H., Welch, J. E. (1965). *Physics of Fluids* 8, 2182; marker approach as in Jin et al. 2012 §2.2 | cited (Jin et al. 2012, ref. 15) and read (Jin) | `src/solver/grid.js`, `src/solver/roomflow.js` |
| No viscosity term when turbulence is off: the advection step's numerical viscosity stands in for turbulent viscosity | Jin et al. 2012 §2.1 and §4 (they used no turbulence model either); Zuo, W., Chen, Q. (2010), *HVAC&R Research* 16, 785–798 | read (Jin); cited (Zuo and Chen 2010, Jin ref. 14) | |
| Size of that numerical viscosity: D = h²/(2Δt) · s(1 − s), with s the fractional part of uΔt/h | **own** derivation, measured in a 1D test (13 Nov 2026). At h = 0.75 m and Δt = 1 s, D is 0.017 m²/s for air at 0.05 m/s and 0.068 m²/s at 0.3 m/s: 6–9 times Chen's turbulent viscosity at 1 m from a wall, and about 1,000 times air's own | measured | — |
| The grid laid along the building's walls: the cells' axes turned about the vertical by the walls' prevailing direction. Each horizontal wall run's angle is taken four times over, weighted by its length and averaged as a unit vector, so walls at right angles count as one direction. The solver works in those axes; the model and network are turned into them, and points and velocities are turned back for drawing. No turn below 0.25° | **own** | test: Emmenweid 2226 turns 5.89°, and once turned its walls lie on the axes; air conserved | `src/solver/frame.js` |
| Boussinesq buoyancy, against each connected region's mean temperature | standard; the choice of reference temperature is **own** | test: a heated floor raises a plume and a warm layer | `GridFlow.step` (step 4) |
| Each zone's mean temperature drawn to EnergyPlus's value with a 30 s time constant (`HOLD_TIME`), the pattern within it kept; CO₂ likewise | **own**: makes EnergyPlus the heat balance, and the solver only the pattern within it | — | `GridFlow.step` (step 3), `stepCO2` |
| Surface heat (Run ▸ Surface heat: EnergyPlus, the default; 25 Nov 2026): each surface's and window's convection to the air as EnergyPlus reports it ("Surface Inside Face Convection Heat Gain Rate", negated: it is the surface's gain), spread evenly over the cell faces it covers, from reruns that write it; surfaces without it fall back to the row below. An open window's faces carry flow and take none | EnergyPlus 23.1 output; sign checked against inside surface and zone air temperatures (section 7) | measured (section 7) | `GridFlow.setConditions`, `surfaceHeat`; `src/model/results.js` (`surfaceHeatAtTime`) |
| Surface heat exchange at EnergyPlus's inside surface temperatures, with a fixed coefficient of 3 W/m²K | **own** simplification; the value is a typical natural-convection coefficient (not from a source) | test: a cold wall makes a down-draught | `SURFACE_COEFFICIENT` |
| Heat from people and equipment spread through the occupied height (0.1–1.8 m), lights in the top cells, all convective | **own** assumption (an upper bound on the plumes) | — | `GridFlow.gains` |
| Air over a hopper sash turned up at 45° | **own** approximation, still to check against CFD | test: hopper and awning directions | `GridFlow.step` |
| Long steps (time-lapse): buoyancy's push per step limited to 1 s worth | **own**. Measured on Emmenweid 2226: flow at 2 s steps correlates 0.84 with flow at the solver's own steps (the solver's own flow, a minute apart, correlates 0.97) | measured (PLAN.md) | `buoyDt` |
| Pressure solve: conjugate gradients preconditioned by one V-cycle of aggregation multigrid (2 × 2 × 2 blocks, symmetric Gauss-Seidel) | standard numerical methods; **own** implementation | test: largest cell imbalance below 10⁻⁶ | `src/solver/multigrid.js`, `GridFlow.project` |
| Turbulence (optional, off by default): Chen's zero-equation model, ν_t = 0.03874 · L · \|V\|, with L the least distance to a wall along the three axes; used as the coefficient of an implicit diffusion step (5 Gauss-Seidel sweeps) for velocity, temperature and CO₂; turbulent Prandtl number 0.9 | Chen, Q., Xu, W. (1998). A zero-equation turbulence model for indoor airflow simulation. *Energy and Buildings* 28(2), 137–144. As implemented in the open fast fluid dynamics code of the Modelica Buildings library ([lbl-srg/modelica-buildings](https://github.com/lbl-srg/modelica-buildings), `Buildings/Resources/src/FastFluidDynamics`: `chen_zero_equ_model.c`, `diffusion.c`, `initialization.c`, `solver_gs.c`) | code read (13 Nov 2026); the 1998 paper not read | `diffuse`, `buildTurbulence`, `CHEN_A` |
| Departures from that code | **own**: L measured to any face air cannot cross, not just the domain's outer walls; walls no-slip in the velocity diffusion (Jin et al. 2012 §2.3 describe no-slip walls); Pr_t 0.9 applied to heat and CO₂ (the code defines it). The code computes the speed with the z coordinate where it means the vertical velocity (`*w = var[Z]`), which looks like a slip; here the speed uses all three velocities | — | |
| Settled: the flow's change over 10 s of air has stopped falling (mean over 20 s at least 0.85 of the mean 40 s earlier), or at most 300 s of air | **own**; measured 90–110 s after a weather step, about 190 s from still air | measured (PLAN.md) | `app/grid-worker.js` |

## 5. Ideal flow and particles

| Method | Source | Checked | In the code |
| --- | --- | --- | --- |
| Ideal (potential) flow within each zone, from where the network says air enters to where it leaves | **own** application of potential flow | test: air conserved in every cell | `src/solver/roomflow.js` |
| Particles moved through face velocities, gliding along walls | **own** | test | `src/solver/tracer.js`, `app/particles.js` |

## 6. Playing a day

| Method | Source | Checked |
| --- | --- | --- |
| Weather between the weather file's hours: temperature in a straight line; wind as a vector, so it turns the short way | **own** | — |
| Room conditions at any moment, for the time picked and as the day plays alike: each hour's mean, or each finer step's mean in a rerun, stands at the middle of its hour or step. Temperatures, humidity, CO₂ and surface temperatures are interpolated in a straight line between two middles. Window openings and whether ventilation ran are the hour's or step's own. Beside the time, "interpolated" marks a moment that falls between the data's own times | **own**. Hourly results smooth out changes within an hour (see section 8); a rerun at 10-minute steps shows them | test: `tests/results.test.js` |
| The time picked, to the minute: weather from the file's row on a whole hour, and in a straight line between rows otherwise (the wind as a vector) | **own** (as for the day played) | — |
| Interpolate off: whole hours only, each as recorded: the weather file's row for the hour (the hour ending), and EnergyPlus's mean over it, read at its middle | **own** | — |
| Windows over a weather step longer than the results' steps: open as far as they were on average over the step. A 30-minute step holding one 10-minute step at 0.8 gives 0.27, so the step lets through the same air. With simple-airflow results, the share of the step the zone's ventilation ran | **own** | test: `tests/results.test.js` |
| Following the day, or settling at each weather step when the day plays faster than the air can be worked out | **own** | measured (PLAN.md) |
| Sun position (drawing only): Cooper's declination, Spencer-style equation of time, about 0.1° | as noted in `app/sky.js` | — |

## 7. Validation status

What has been checked:
- **The network** against EnergyPlus's own AirflowNetwork, within 0.01% over a week, and with pivoted sashes within 1%.
- **The room air solver**, for physical behaviour only:
  - plumes rise and warm layers form;
  - cold walls make down-draughts;
  - air is conserved in every cell;
  - long steps stay stable.

- **Two-way flow through an open door, room air solver against the network** (24 Nov 2026). Two 4 × 4 × 3 m rooms, a 1 × 2 m door between them, windows shut, no wind, no gains, the rooms held at temperatures ΔT apart; mean of the last 120 s of 400 s of air. The network gives the EnergyPlus orifice flow (Cd 0.6). The grid gives less, and the gap grows with ΔT and with finer cells:

  | ΔT | 0.5 m cells | 0.25 m cells | 0.5 m, turbulence on | 0.25 m, turbulence on |
  | --- | --- | --- | --- | --- |
  | 1 K | 0.90 | 0.81 | | |
  | 4 K | 0.66 | 0.53 | 0.70 | 0.61 |
  | 8 K | 0.54 | 0.44 | | |

  (grid flow ÷ network flow, each direction). The cause: the grid stratifies each room strongly (at 4 K, 0.25 m: 17.4 → 30.9 °C floor to ceiling in the warm room), so the air either side of the door differs by only 0.5–0.9 K, not the 4 K held. The network assumes each room is well mixed. Neither is checked against measurement here; the size of that stratification, made with no heat sources and each room's mean held by a uniform shift (`HOLD_TIME`, **own**), is itself in doubt. Until it is checked, the network's door flows are the defensible ones. Script: `tools/check_door_exchange.mjs`.

- **The hopper's 45° turn** (24 Nov 2026). Same two rooms, Room's 1 × 1 m window a hopper open 25°, 5 °C outdoors, Room held at 21 °C, no gains, no wind; mean of 180–300 s of air, in Room's occupied zone (0.1–1.8 m, beyond 1 m from the window wall):

  | | 0.5 m, turn on | 0.5 m, turn off | 0.25 m, turn on | 0.25 m, turn off |
  | --- | --- | --- | --- | --- |
  | mean speed (m/s) | 0.039 | 0.042 | 0.030 | 0.055 |
  | mean below 0.5 m (°C) | 14.4 | 16.3 | 12.9 | 13.9 |

  The turn moves the result by about as much as halving the cell size does, and makes the floor colder, against what a hopper is for. At these cell sizes it is not a defensible correction. The floor 7–8 K below the room's mean also comes from the mean being held by a uniform shift: the heat that keeps the room at 21 °C is added to every cell alike, not where it enters.

- **How much of each room's heat the uniform shift supplies** (24 Nov 2026, `tools/check_heat_shares.mjs`). Emmenweid 2226, the tool's July week rerun (`runs/live/2026-11-13T23-15-54-692Z`, EnergyPlus inside surface temperatures for 166 surfaces), Vancouver weather, 0.5 m cells, 300 s of air to settle and 120 s averaged. The shift's share of all heat into and out of the room air (gains, surfaces, shift, air carried in and out; the last taken as what balances the rest):
  - 12 July, 14:00-15:00 (21.5 °C outdoors, 77 openings open): **32%** of the building's. In 2F_Office_8 it takes out 19.0 kW against 11.6 kW of gains (48%).
  - 12 July, 03:00-04:00 (14.9 °C, night ventilation): **46%**. In GF_Office_2_1 it puts in 52.5 kW against 56.2 kW carried out by the air; the surfaces at 3 W/m²K give 2.9 kW.

  First reading (24 Nov), corrected 25 Nov: I took the night-time shift to stand in for heat the building's mass gives back through its surfaces. EnergyPlus's own surface convection (below) is small, and GF_Office_2_1's windows were shut at that hour (about 0.3 m³/s through its doors, worth about 1 kW), so most of that heat was not going anywhere physical: it was crossing walls and floors in the solver's interpolation (next item).

- **EnergyPlus surface heat, and heat read through walls** (25 Nov 2026). The July week rerun again with "Surface Inside Face Convection Heat Gain Rate" (`runs/live/2026-11-25-surfaceheat`). That output is the surface's own gain: in 19,151 of 19,410 surface-hours where surface and room air differ by more than 0.3 K, its negative has the sign of (surface − air), so the tool keeps heat into the air as its negative. Its implied film coefficients: 0.67 / 1.14 / 2.00 W/m²K (10% / median / 90%), below the tool's fixed 3. The shift's share (`tools/check_heat_shares.mjs`), building, sum of |W|:

  | | 15:00 shift (share) | 04:00 shift (share) |
  | --- | --- | --- |
  | surfaces at 3 W/m²K (tool) | 32.5 kW (32%) | 102.7 kW (46%) |
  | surfaces from EnergyPlus | 38.7 kW (35%) | 117.7 kW (49%) |
  | EnergyPlus surfaces, and temperature read only within the point's own zone (the solver since 25 Nov 2026: also the zone of the cell being carried into, so air through an open door keeps its temperature) | 18.2 kW (29%) | 24.8 kW (42%) |

  Until 25 Nov 2026 the carrying step read temperature (and CO₂) trilinearly from the 8 cells around a point, whichever zone they belonged to (`GridFlow.scalarAt`), so heat crossed walls, floors and ceilings between rooms, which have no thickness in the cells. That leak was most of the shift (fixed: **own** rule, see the table above): 4.7 times less at night without it. What is left (GF_Office_2_1 still needs 13.6 kW at 04:00, against about 1 kW of real exchange) is not explained yet; the carrying step does not conserve heat exactly, which is a candidate.

What has not been checked yet:
- The room air solver against measurements or against full CFD. The planned comparisons:
  - the room cases Jin et al. (2012) used: Wang and Chen (2009), *HVAC&R Research* 15, 1099–1119. These are an empty room with a jet, a room with a box, and a room with a heated box, all with measured velocity and temperature profiles;
  - a natural-convection cavity (de Vahl Davis, 1983);
  - OpenFOAM on Emmenweid 2226 with the same boundary conditions.
- Sensitivity, which anyone can run in the tool: do the conclusions hold at 0.5, 0.75 and 1 m cells, and with turbulence on and off? A pattern that changes with these settings is not a result.

## 8. Known limits that come from EnergyPlus

- **Well-mixed zones.** Each EnergyPlus zone has one air temperature. In tall spaces the real air stratifies, so the temperature that triggers venting, the stack pressure and the heat to surfaces all differ from one well-mixed node. Jin et al. (2012, introduction) note that the well-mixed assumption of multizone models is not always valid for large spaces, citing Wang and Chen (2008), *Building and Environment* 43, 1671–1677 (cited, not read). The room air solver keeps EnergyPlus's mean, so it inherits this limit.
- **Venting that switches on and off at each timestep.** Emmenweid 2226 vents a zone when its air is above 25 °C and warmer than outdoors (ZoneVentilation:WindandStackOpenArea, minimum indoor temperature 25 °C, ΔT 1 K, no deadband). A rerun of 13–15 July with 10-minute output shows what that does in the 8 m office 2F_Office_8 (81 m² of opening for stack flow):
  1. One 10-minute timestep of venting at about 85 air changes an hour drops the air from 25 °C to about 16–18 °C.
  2. The windows then shut because the air is below 25 °C.
  3. The warm surfaces (mean radiant temperature about 24 °C) bring the air back to 24 °C within about 40 minutes.
  4. It vents again roughly every two hours.

  The hourly results average this into alternating hours of about 21 °C and 25 °C. Windows that open fully for 10 minutes every two hours are an artefact of the control, not how windows behave. How fast the air recovers is plausible: room air holds little heat next to its surfaces.

  The tool's own AirflowNetwork rerun of the same days behaves the same way. In 2F_Office_8 on 15 July, between 05:00 and 17:00:

  | Window control | Opening when it opens | Air temperature range | Hourly means |
  | --- | --- | --- | --- |
  | On/off (default) | 0.80 for one timestep | 16.8–25.1 °C | 21.0–25.0 °C |
  | EnergyPlus's built-in modulation (not used) | 0.29–0.64 | 17.4–25.0 °C | 21.5–25.0 °C |
  | Gradual (EMS, proportional) | 0.01–0.12 | 20.1–25.3 °C | 23.3–24.9 °C |

  Gradual opening removes most of the swing but not all of it. The control acts on the last timestep's temperature, and even a 10% opening of this room's windows cools it in one timestep. A shorter EnergyPlus timestep would narrow the swing further (not tried yet).
