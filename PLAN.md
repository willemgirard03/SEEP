# Natural Ventilation Visualizer — Project Plan

Oct 16, 2026 · @Will

## Purpose and scope

The tool shows students how air actually moves through their building — in plan, section and 3D, in real time — using the same model they already build for ClimateStudio thermal analysis.

It fills the gap ClimateStudio leaves: ClimateStudio reports zone temperatures and ventilation rates, but shows no airflow pattern, no sash geometry, and little about how stack, cross and single-sided ventilation interact.

- **Audience:** architecture students anywhere. A course that teaches ClimateStudio (starting January) prompted the idea and is a likely first audience, but the tool is not designed for one class.
- **Primary job:** show how whole-building strategies (atria, double-height spaces, stacks and shafts, cross ventilation) move air through a building, and how those big moves are felt as comfort in the rooms. Particle flows are shown where the big moves happen; window type, position and opening size refine them. Not code compliance.
- **Not in scope:** annual energy simulation, HVAC, solar gains (for now), validated quantitative CFD. ClimateStudio and OpenFOAM remain the tools for those.
- **System-less buildings (26 Nov):** the tool is aimed at buildings without mechanical systems, like the 2226 buildings, heated and cooled by people, equipment, lights, the sun and window operation (and ceiling fans). HVAC stays out of scope but is not ruled out. See Designing with people, furniture and loads.
- **Licen****s****e stance:** works with a ClimateStudio model when one exists, and works fully without ClimateStudio.

## Requirements

Every consideration raised so far, in one place. "Phase" refers to the milestones at the end.

| Requirement | Detail | Phase |
| --- | --- | --- |
| Visual, not just numbers | Live particles, speed, temperature and pressure fields; inflow/outflow labels at each opening | 1 (done in 2D) |
| Plan, section and 3D | Section slices and plan slices of one 3D field; 3D particle view | 3 |
| Real-time and lightweight | Interactive on a student laptop; no expensive GPU; 2D prototype runs \~3–5 ms per step (estimated) | 1–3 |
| Captures stack, cross, single-sided ventilation and convection | Buoyancy, wind pressure, two-way flow through one opening, heat plumes | 1 (done in 2D) |
| Transparent method | On-screen explanation of what is computed and what is not | 1 (done) |
| Re-use ClimateStudio model setup | Zones, windows, opening fractions, temperature triggers, occupancy | 2 |
| Work without ClimateStudio | Same conventions set up inside the tool or by layer naming | 2 |
| Windows modelled as planes | Same 3–4 corner planes as ClimateStudio; the tool interprets them as awning, hopper, casement and redraws the sash | 2 |
| Inherited settings with overrides | Values imported from ClimateStudio show their source; an override is marked (asterisk) and can be relinked | 2 |
| Opening schedules | Temperature triggers as in ClimateStudio, plus an optional schedule | 2 |
| Internal gains from occupancy | People density × metabolic rate × occupancy schedule, plus lights and equipment, as ClimateStudio does; no solar gains yet | 2 |
| Stable zone identity | Splitting a zone never renumbers the others; zones keyed to Rhino object IDs or names | 2 |
| Model quality control | Visible checks with click-to-select, like ClimateStudio's red outline for invalid windows | 2 |
| Live sync with Rhino | Changes in Rhino update the tool automatically, with a re-sync button, like Twinmotion's Datasmith link | 4 |
| Students on any laptop | Browser-based core; no install for the basic workflow | 1 |
| CO2 levels | CO2 from occupancy, per zone and as a field in the room; shows whether ventilation is sufficient, not only whether air moves | 2–3 |
| Surface classification like CS Intersector | Split and classify zone surfaces into roof, facade, partition, slab, external floor, ground slab, ground wall | 2 |
| Wall thickness from constructions | Plan and section draw each surface at its construction's total thickness, from ClimateStudio or manual layers | 2 |
| Construction properties | R-value and thermal capacitance per construction, for heat loss through walls and thermal mass | 3+ |
| Simple vs network results | Show ClimateStudio's simple-mode airflow next to the network result, since simple mode assumes an ideal exhaust and cannot show real paths | 3 |
| Pressure coefficient export (opportunity) | Compute wind pressure coefficients that include neighbouring buildings and export them for ClimateStudio's network CP input mode | 4+ |
| EnergyPlus alignment | Data follows EnergyPlus's input format; annual results come from EnergyPlus; fast solvers agree with EnergyPlus; results line up with other EnergyPlus tools | 2–3 |
| Measured occupancy schedules | Schedules from the ASHRAE Global Occupant Behavior Database as an alternative to design templates | 3 |
| Whole-building strategies first | Atria, double-height spaces, stacks and shafts shown with particle flows; their effect shown as room comfort | 2–3 |
| Sash type stored in the tool and in Rhino | Casement by default, awning as the stress test; saved in the tool and written back to Rhino window objects as user text | 2 (write-back later) |

## What the ClimateStudio files contain

The geometry is fully readable without a license; most ClimateStudio settings are too, but some are stored in an undocumented binary format. Checked by reading both files directly (rhino3dm and a decompressed .gh).

**CS\_Building\_Model.3dm**

- 47 zone volumes in this version of the file (the results folder comes from a later version with 46 zones and 92 windows), all closed (valid solids), one per layer named `CS::<Floor>::<Zone>`, e.g. `CS::Third_Floor::Meeting_Med`. The layer path already gives a stable, human-readable zone ID.
- 85 glazing planes on `CS::Glazing`, all single 4-corner faces, all vertical, 84 of them 3.2 m tall. A bounding-box test suggests about 82 exterior and 3 interior windows (approximate; exact assignment needs face matching).
- Ground surfaces, topography, exterior shading and a centre point on their own layers.
- Elevator and stair zones run 24 m tall — natural stack-effect shafts worth showing.
- No ClimateStudio data in object user text: zone and window settings are not stored on the Rhino objects. This is likely because this model is set up through Grasshopper, where the settings live in the .gh file; a model set up in the Rhino panel may store data differently.
- Stray linework: `CS::Third_Floor::Bathroom` holds 9,298 curves (likely imported CAD). An example of what model checks should flag.

**CS\_Simulation.gh** (ClimateStudio 2.2 components)

| Data | Format | Readable without license? |
| --- | --- | --- |
| Component wiring (CS Energy Zone, CS Window, Internal Window, CS Boundary Object, CS Model Maker, Deconstruct CS Energy Model) | Grasshopper archive | Yes |
| Natural ventilation settings | Plain JSON | Yes — buoyancy and wind on, opening setpoint 25 °C, outdoor air 10–26 °C, max humidity 90%, schedule "AllOn" |
| HVAC system | Plain JSON | Yes — heating and cooling off (free-running), mechanical ventilation on |
| Space-use templates and schedules (e.g. "OfficeMedium BLDG\_OCC\_SCH") | Base64 protobuf, field names stripped | Partly — names and hourly values are recoverable, but the layout is undocumented and may change between versions |
| Window operable fraction, people density, metabolic rate | Not in the .gh JSON; confirmed instead in the results folders' .epJSON (see Findings) | Yes, via the .epJSON |

**Deconstruct CS Energy Model** returns ClimateStudio's classified geometry, not settings or results (confirmed by you): Facade, Partition, Ceiling, Roof, External Floor, Floor, FloorGround, WallGround, Adiabatic Wall, Adiabatic Floor, Adiabatic Roof, Window, Internal Window and Shading. Without a license the ClimateStudio components do not compute, so this output is not available; the classified surfaces in the results folders' .epJSON files serve as the reference instead. Zone and window settings have to come from elsewhere: the plain JSON in the .gh, the library CSV export, an EnergyPlus input file if a results folder keeps one, or manual setup.

The fourteen geometry categories map onto the seven construction types. The mapping below is inferred from the names and still to be confirmed:

| Deconstruct output | Construction type |
| --- | --- |
| Facade | Facade |
| Partition | Partition |
| Floor, Ceiling | Slab (the same shared surface, seen from the zone above and the zone below) |
| Roof | Roof |
| External Floor | External Floor |
| FloorGround | Ground Slab |
| WallGround | Ground Wall |
| Adiabatic Wall, Adiabatic Floor, Adiabatic Roof | Unknown; likely the matching wall, slab or roof construction with no heat flow through it |
| Window, Internal Window | Glazing |
| Shading | None |

## Findings from the ClimateStudio results folder

The results folder for a version of the shared model (`Willem_Girard_CS_V3`) contains ClimateStudio's complete EnergyPlus input as `.idf` and `.epJSON`, so these are confirmed facts rather than inferences. Settings may differ from the shared .gh file.

**Run settings**

| Setting | Value |
| --- | --- |
| EnergyPlus version | 23.1 |
| Timesteps | 6 per hour in the `.epJSON` that produced the results (confirmed by EnergyPlus's `.eio`); the later `.idf` has 3, the research report said 4. Corrected 20 Oct. |
| Run period | Full year, hourly outputs |
| Wind | Terrain "Suburbs": profile exponent 0.22, boundary layer 370 m, sensor at 10 m |
| HVAC | Ideal loads with heating and cooling off; mechanical outdoor air capped at zero; so free-running |
| Infiltration | Constant, 0.000168 m³/s per m² of exterior surface (0.03–0.38 air changes per hour depending on the zone) in the `.epJSON`; the later `.idf` and Example\_02 use 0.025 air changes per hour. Corrected 20 Oct. |
| Zones | 46, of which 31 have natural ventilation |
| Windows | 92, all exterior; no interior windows in this run |
| Airflow between zones | None: no airflow network and no zone mixing objects |

**How simple airflow is written.** For each ventilated zone, ClimateStudio writes:

- **One stack object** (name ends `_Buoy`) with the zone's total opening area, the wind term switched off (opening effectiveness 0), discharge coefficient 0.6, and height difference equal to a quarter of the window height (0.8 m for 3.2 m windows).
- **One wind object per facade direction** (`_Wind0`, `_Wind1`, …) with that direction's opening area, effective angle set to the facade's compass direction, effectiveness calculated by EnergyPlus, and the stack term switched off (discharge coefficient 0). Example\_02 instead writes **one wind object per window** (30 for the 30 windows of `2F_Office_8`), each with that window's opening area and compass direction; the importer handles both by working from zone totals.
- **Opening area = glazing area × operable fraction** (0.8 in this model), split by facade direction. The wind areas sum exactly to the stack area.
- **Controls on every object:** minimum indoor temperature 25 °C, indoor at least 1 K warmer than outdoor, outdoor between 10 and 26 °C, maximum wind 40 m/s.
- **An hourly on/off availability schedule** per zone, open 47% of the year here. It appears to pre-apply the outdoor temperature and humidity limits hour by hour.

What this means for students:

- **Each zone is ventilated on its own.** No air passes between zones, so a stair or elevator shaft cannot drive stack ventilation across floors, and air cannot cross the building from one zone to another. The tool's network solver shows exactly what this leaves out.
- **Wind and stack are added, not combined.** EnergyPlus combines wind and stack flow inside one ventilation object; splitting them into separate objects likely adds them instead, which tends to overstate airflow when both act. To confirm against EnergyPlus's documentation.

**CO2 is calculated; reporting it is optional.** CO2 tracking is on, with outdoor CO2 from a yearly schedule of 409–415 ppm and EnergyPlus's default generation rate of 3.82×10⁻⁸ m³/s per watt of activity. At 125.28 W per person that is 0.0048 L/s, close to Persily and de Jonge's 0.0043 L/s. No CO2 output was requested in this run, so its results do not include it; the later version requests it, so ClimateStudio can report CO2. The tool can match these inputs exactly and show CO2 even when a ClimateStudio run did not ask for it.

**People.** 0.0565 people/m², 125.28 W per person in every zone (one template). That is 1.2 met × 58 W/m² × 1.8 m², so ClimateStudio uses 58 W/m² per met, not the 58.2 in its documentation. EnergyPlus calculates the sensible share itself (sensible heat fraction set to autocalculate), so the tool should use EnergyPlus's correlation. Fraction radiant 0.3; occupancy schedule "OfficeMedium BLDG\_OCC\_SCH" (peak 0.95).

**Constructions.** R and heat capacity computed from the layers, without surface film resistances.

| Surface type | Construction | Thickness | R (m²·K/W) | Heat capacity (kJ/m²·K) |
| --- | --- | --- | --- | --- |
| Facade | 2226 Exterior Wall (plaster, two 365 mm clay block layers) | 0.795 m | 7.39 | 609 |
| Roof | NECB-2020 CZ 8 Exterior Roof (Mass) | 0.509 m | 8.95 | 479 |
| Partition | 200mmConcrete | 0.200 m | 0.10 | 456 |
| Slab (ceiling side; floor side flipped) | 300mm concrete, 80mm insulation, 80mm screed | 0.460 m | 2.56 | 848 |
| Ground slab | 300mmInsulation 200mmConcrete | 0.500 m | 8.92 | 471 |
| External floor | defaultConstruction (no construction assigned) | 0.250 m | 0.11 | 504 |
| Windows | TriplePaneLoE, simple glazing | — | U 0.785 W/m²·K | SHGC 0.764, VT 0.661 |

Interzone surfaces appear twice, once per zone, with a `_FLIPPED` copy of the construction that reverses the layer order. The external floors silently fell back to a default construction, an example of what model checks should flag.

**Usable results.** The hourly `.eso` file holds zone air, operative and radiant temperatures, ventilation and infiltration heat flows and humidity, readable without ClimateStudio (e.g. one zone ranged 16.3–30.8 °C over the year). This is the comparison data for validation. The binary `.csr` file is not needed.

**Second pass: what the first reading missed**

- **Two model versions.** The `.epJSON` (26 January) is the input that produced these results: the outputs finished two minutes after it was written and report the same 46 people objects. The `.idf` is a later version (29 January). It removes people, lights and equipment from storage, stairwells and elevators; adds more shading context (1,336 surfaces vs 420); requests the `Zone Air CO2 Concentration` output; and switches to the custom `CDS_*` constructions from Assemblies.gh, which also fixes the default external floor.
- **Lights and equipment.** 6.57 W/m² of lighting and 10.33 W/m² of equipment in every zone, each on its own OfficeMedium schedule. Together that is about four times the sensible heat from people, so the tool's gains must include them.
- **Ground temperature.** A constant 18 °C every month, EnergyPlus's typical value for ground under a heated building, not Vancouver's actual ground temperature. It matters for ground-floor zones.
- **Weather and site.** Vancouver International Airport weather (a Canadian weather year file); the shading surfaces include surrounding context reaching about 700 m south of the building. Shading affects solar gains only; it plays no part in simple-mode wind.
- **Space template.** "90.1-2019 MediumOffice - OpenOffice" (ASHRAE 90.1-2019), with outdoor air rates of 2.36 L/s per person plus 0.30 L/s per m², unused here because mechanical outdoor air is capped.
- **Convection.** Inside surfaces use the TARP algorithm, outside surfaces DOE-2.
- **The `.csr` file is partly readable.** It is ClimateStudio's own container: version string, weather file path, simulation settings (ground temperatures, reflectance), the space template, construction names, fuel types with what look like carbon and cost factors, then the hourly results as binary numbers. Not needed while the EnergyPlus files exist.
- **Unventilated zones.** The 15 zones without natural ventilation are bathrooms, storage, stairwells, elevators, medium meeting rooms and one vestibule.

**Custom constructions in the later version** (computed from layers, without film resistances):

| Surface type | Construction | Thickness | R (m²·K/W) | Heat capacity (kJ/m²·K) |
| --- | --- | --- | --- | --- |
| Facade | CDS\_EW1: brick, wood fibre board, plywood, cellulose, brick | 0.720 m | 8.16 | 665 |
| Partition | CDS\_W1: two gypsum boards each side of 180 mm cellulose | 0.230 m | 4.60 | 54 |
| Slab | CDS\_F1: concrete topping, fibreboard, 175 mm CLT | 0.226 m | 1.51 | 237 |
| Roof | CDS\_R1: tile, ballast, plywood, 300 mm wood fibre, 175 mm CLT | 0.590 m | 8.91 | 399 |
| Ground slab | CDS\_EF1: 300 mm wood fibre board, concrete | 0.402 m | 7.19 | 333 |
| External floor | CDS\_EF2: siding, wood fibre board, CLT, fibreboard, concrete | 0.538 m | 8.79 | 347 |

ClimateStudio's three natural ventilation modes are described under ClimateStudio methods to replicate. Source for the simplified model ([Thermal Zone Settings](https://climatestudiodocs.com/docs/thermalZoneSettings.html)).

## ClimateStudio methods to replicate

Three parts of the ClimateStudio pipeline need to be reproduced so the tool works without a license and reads the same model the same way: surface classification, constructions, and the library.

**Surface classification (CS Intersector).** Every zone solid passes through CS Intersector, which splits faces where zones meet and decides what each piece is. ClimateStudio assigns a construction to each of seven surface types ([Thermal Zone Settings](https://climatestudiodocs.com/docs/thermalZoneSettings.html)):

| Surface type | ClimateStudio definition | How the tool can detect it |
| --- | --- | --- |
| Roof | Exterior top surfaces | Upward-facing face with no zone above it |
| Facade | Exterior side surfaces | Vertical face with no zone on the other side, above ground |
| Partition | Interior walls | Vertical face shared with another zone |
| Slab | Interior floors (also used for interior ceilings) | Horizontal face shared with a zone above or below |
| External floor | Exterior bottom surfaces not touching the ground | Downward face with no zone below and not on a ground surface |
| Ground slab | Exterior bottom surfaces touching the ground surface | Downward face coincident with a ground surface |
| Ground wall | Exterior surfaces below the ground surface that are not a ground slab | Face, or part of a face, below the ground surface |

The detection rules are my proposal, not CS Intersector's documented logic. Partial overlaps matter: a wall half shared with a neighbour must split into a partition piece and a facade piece, and a window can only sit on the facade piece. Matching ClimateStudio's split results on the sample building is the test.

**Constructions.** Each construction is a stack of material layers ordered outside to inside, each with a thickness in metres. Opaque materials are defined by properties including thermal conductivity and specific heat ([Manage Library](https://climatestudiodocs.com/docs/manageLibrary.html)). From the layers the tool can compute three values:

```latex
R_{layers} = \sum_i \frac{t_i}{k_i} \qquad C = \sum_i \rho_i \, c_i \, t_i \qquad T = \sum_i t_i
```

where t is thickness (m), k conductivity (W/m·K), ρ density (kg/m³) and c specific heat (J/kg·K). R is in m²·K/W, C in J/m²·K, T in m. Whether ClimateStudio's reported R-value also includes surface film resistances is unconfirmed.

- **Thickness in drawings:** plan and section draw each surface as a band of thickness T, so the student sees walls, not lines. Which side of the modelled surface the thickness goes (inside, outside or centred) is an open question.
- **Thermal use:** R gives heat loss through walls; C gives thermal mass (how slowly a heavy wall warms). Both are later phases; the 2D prototype treats walls as perfectly insulating with no mass.

**The Assemblies.gh template** shows the manual route, in four components:

1. **Get CS Material** searches the library by name (the example searches "Brick").
2. **Construct CS Layer** takes a material and a thickness in metres.
3. **Construct CS Construction** takes a name ("MyConstruction"), a category ("Facade"), the layers ordered outside to inside, and optional embodied energy, embodied carbon, cost and life.
4. Outputs are the **Construction** and a **Construction Information** summary.

The tool's manual setup should mirror these inputs so a student who has built constructions in ClimateStudio recognises them.

**The library.** Zone templates, schedules, materials and constructions all live in the ClimateStudio library, locked by default. The whole library can be exported or imported as a set of CSV files ([Manage Library](https://climatestudiodocs.com/docs/manageLibrary.html)). A CSV export would give the tool every material, construction and schedule the class uses, but it needs a license; for now the same data comes from the EnergyPlus input files in the results folders.

**Natural ventilation in ClimateStudio.** ClimateStudio is an EnergyPlus front end with no airflow solver of its own. Ventilation is calculated one of three ways, chosen in the advanced simulation settings. AirflowNetwork options and their override of the simple zone controls are confirmed on [Thermal Zone Settings](https://climatestudiodocs.com/docs/thermalZoneSettings.html); the three mode names come from the research report.

| ClimateStudio mode | What EnergyPlus computes | What it cannot show | What the tool does |
| --- | --- | --- | --- |
| Simple airflow (default) | Each zone exchanges air with outdoors through `ZoneVentilation:WindandStackOpenArea`; the wind term assumes an "ideal exhaust" | Which window air enters or leaves by; any flow between zones | Network solver finds the actual paths; show both results side by side so students see why they differ |
| Airflow network | Pressure network of zone nodes linked by openings, including flow between zones; wind pressure coefficients from EnergyPlus's surface-averaged formula based on building shape | Effect of neighbouring buildings on wind pressure | Same kind of network; the main comparison target for validation |
| Airflow network CP input | Same network with pressure coefficients supplied from outside, e.g. CFD | — | Opportunity: the tool could compute context-aware coefficients and hand them to ClimateStudio |

**Other ClimateStudio behaviour to match** (from the research report unless linked):

- **Window placement:** windows must be planar, 3–4 corners, fully inside one parent surface and not touching its edges (an EnergyPlus constraint). Model checks should flag edge contact, and a window crossing a split line between two zones' surfaces must be split or flagged.
- **Infiltration:** constant design flow per zone (coefficients 1, 0, 0, 0), with the rate taken from each zone's template ([Thermal Zone Settings](https://climatestudiodocs.com/docs/thermalZoneSettings.html)).
- **Simulation defaults:** 6 timesteps per hour in both runs we have (the report said 4), hourly results, full year.
- **Wind:** weather-file wind is corrected for terrain and sensor height; the tool should apply the same correction so wind speeds line up.
- **Results:** saved as binary `.CSR` files beside the Rhino file; tables can be exported to CSV from the interface, which is the practical route for comparisons.

**Update:** the simple-mode fields are now known (see Findings from the ClimateStudio results folder). Still open: which opening type and closed-window leakage it writes for the network, and whether every interior window becomes a network opening. A results folder from an airflow network run would answer these.

**Compatibility target.** The tool matches ClimateStudio's inputs and their meaning, not its numbers to the decimal. Numerical agreement needs the exact EnergyPlus input ClimateStudio writes, which is not public.

## EnergyPlus foundation

EnergyPlus is the reference engine: the tool's data follows EnergyPlus's own input format, its annual results come from EnergyPlus, and its fast solvers must agree with EnergyPlus for the same inputs. ClimateStudio becomes one input source among several, and results line up with any other EnergyPlus-based tool.

| Layer | Role | Speed |
| --- | --- | --- |
| EnergyPlus annual run | Reference results for the whole year: zone temperatures, ventilation (simple or airflow network), CO2, comfort | Minutes; runs outside the browser |
| Network solver | The same airflow network equations as EnergyPlus, for one moment in time | Milliseconds |
| Grid solver | The airflow pattern inside rooms, with flows at openings taken from the network | Real time |

- **Data model = EnergyPlus objects.** Zones, surfaces, windows, constructions, materials, schedules, people, lights, equipment, infiltration, ventilation, airflow network and CO2 objects are stored as EnergyPlus defines them. Fields EnergyPlus has no place for (sash type, hinge side, overrides) live in a side table keyed by object name.
- **Import from any EnergyPlus tool.** ClimateStudio, Honeybee (Ladybug Tools), OpenStudio and DesignBuilder all write `.idf` or `.epJSON`; ClimateStudio's results folder is one case of this.
- **Export and run.** The tool writes `.epJSON` and runs EnergyPlus on it, in two variants: ClimateStudio-style simple airflow (to reproduce ClimateStudio) and airflow network (to show flow between zones).
- **Alignment test.** Re-running the imported ClimateStudio model through the tool's own export must reproduce ClimateStudio's hourly zone temperatures. Then the network solver is checked against EnergyPlus's airflow network for the same hours.
- **Where EnergyPlus runs.** As far as I know there is no supported browser build, so a small local runner (a Python script using an installed EnergyPlus or its Python API) or a server is needed. Pin version 23.1 to match ClimateStudio; EnergyPlus releases twice a year. Open decision.

**Gate test, step 1: passed.** EnergyPlus 23.1 (the same build ClimateStudio uses, 23.1.0-87ed9199d4) was installed in a Linux sandbox and run on ClimateStudio's own input files, unmodified, with the matching weather file. Every hourly output was compared with ClimateStudio's results:

| Model | Zones | Run time | Mean difference in zone air temperature | Zone-hours within 0.5 °C | Annual totals |
| --- | --- | --- | --- | --- | --- |
| Example\_01 (Willem\_Girard\_CS\_V3) | 46 | 136 s | 0.0003 °C | 99.99% | within 0.01% |
| Example\_02 (2226\_Emmenweid) | 12 | 96 s | 0.009 °C | 99.7% | within 0.03% |

- **Weather file:** the runs used `CAN_BC_Vancouver_Intl_AP_718920_TDY-CWEC2020v2.epw`, identified from the extreme design week (10–16 August) and three sizing temperatures. The CWEC2020v2, TMYx and three morphed future files do not match.
- **Shading explains the sandbox's Example\_01 difference but not Example\_02's** (corrected 20 Oct; both were first put down to shading). ClimateStudio asks for GPU pixel counting; the sandbox had no GPU and fell back to polygon clipping, so transmitted solar differed by about 0.01% over the year. On the desktop's GPU (below), transmitted solar matches exactly in both models: Example\_01's difference disappears, but Example\_02's is unchanged. Lights, equipment and people match exactly in all runs.
- **The larger hourly differences come from window control flipping.** In naturally ventilated zones on warm afternoons, both runs swing 2–4 °C from hour to hour: windows open above 25 °C, the large opening area dumps the heat within one 10-minute step, the windows close, and the cycle repeats. Tiny numerical differences shift the timing of each flip. This on/off behaviour of ClimateStudio's simple ventilation is itself worth showing students.
- **Where EnergyPlus runs:** a Linux server works and runs these models in 1.5–2.5 minutes; a GPU is needed only to reproduce pixel-counting shading exactly.

**Gate test, step 1 repeated on the desktop (20 Oct): passed for both models.** `tools/run_alignment.py` ran EnergyPlus 23.1.0-87ed9199d4 on Windows with GPU pixel-counting shading, on ClimateStudio's unmodified `.epJSON` files:

| Measure | Example\_02, desktop (GPU) | Example\_02, sandbox | Example\_01, desktop (GPU) | Example\_01, sandbox |
| --- | --- | --- | --- | --- |
| Run time | 2 min | 96 s | 2 min 39 s | 136 s |
| Outputs compared | 285 | — | 1,074 | — |
| Mean difference in zone air temperature | 0.0084 °C | 0.009 °C | 0.00000005 °C | 0.0003 °C |
| Largest hourly difference | 5.8 °C | — | 0.000002 °C | — |
| Zone-hours within 0.5 °C | 99.74% | 99.7% | 100% | 99.99% |
| Transmitted solar | identical | about 0.01% off | identical | about 0.01% off |
| Annual totals | within 0.05% for most outputs; ventilation heat gain 7.9% (a small total) | within 0.03% | identical to 4 decimal places | within 0.01% |
| Warnings and severe errors | 36 and 2, as in ClimateStudio's run | — | 99 and 11, as in ClimateStudio's run | — |

- **Example\_01 is reproduced exactly**, to the precision of the `.eso` files. With GPU shading, nothing distinguishes the desktop's run from ClimateStudio's.
- **Example\_02 is identical until late July.** Every zone matches ClimateStudio to within 0.01 °C for the first 210 days. Differences begin on day 211 (30 July) and stay in the three naturally ventilated offices (`GF_Office_2_1`, `GF_Office_1_0`, `2F_Office_8`; up to 5.8 °C in single hours), with small spill-over into the two meeting rooms. Circulation, toilets and the stairwell never differ by more than 0.05 °C.
- **Why the two models differ.** EnergyPlus is repeatable on one computer: three Example\_02 runs on the desktop were bit-identical. Between computers it is not quite: Example\_01's residual differences of about 0.000002 °C show rounding-level differences between the desktop and ClimateStudio's computer. In Example\_01 they stay at that size. In Example\_02 they are amplified once a window opening lands on the other side of its 25 °C setpoint, after which the window control flipping described above follows a different sequence. This is an interpretation consistent with all runs, not a proof; finding the first hour a window state differs would confirm it. Exact agreement on Example\_02 is not achievable without ClimateStudio's own computer, so the test thresholds are a mean difference of at most 0.05 °C and at least 99% of zone-hours within 0.5 °C.
- **Example\_02's sensitivity is a property of the model.** Small changes in window timing produce hour-to-hour differences of several degrees in its naturally ventilated offices. The tool should show this on/off sensitivity rather than hide it.
- **EnergyPlus cannot run from the project drive.** The drive is formatted exFAT, and EnergyPlus 23.1 crashes at startup (Windows error 0xC0000409 in `ucrtbase.dll`) when started from it; the same files run normally from C:, with or without spaces in the path. See Workflow and constraints for how each computer gets its copy.

**Repeated on the laptop (20 Oct): the same result.** On the laptop (GTX 1660 Ti Max-Q), Example\_02 gave the desktop's figures to every digit reported: mean difference 0.0084 °C, 99.74% of zone-hours within 0.5 °C, the same largest differences per zone, and the first divergence on the same day (211). Two laptop runs were identical; each took about 2 min 40 s. So the desktop and the laptop agree with each other, and ClimateStudio's computer is the odd one out.

Step 2: the same comparison for an input file written by the tool itself rather than by ClimateStudio. **First part passed (20 Oct):** Example\_02 imported into the project model and exported by `tools/export_epjson.mjs` gives EnergyPlus results bit-identical to the original file's (`run_alignment.py example02 --input runs/roundtrip/example02.epJSON`). This proves the import–export path loses nothing. Still to do: the same test once export writes objects from the model's own values (overrides, the airflow-network variant), where any difference would come from the tool.

**Airflow network reference (20 Oct).** `src/model/airflow-network.js` writes the network variant of an imported model, and `node tools/export_epjson.mjs <in> <out> --network` saves it. Settings:

- **Windows:** ClimateStudio's values, as simple openings (discharge coefficient 0.6, open over the operable fraction).
- **Window control:** open above 25 °C when warmer than outdoors, within ClimateStudio's hourly availability schedule.
- **Wind pressure:** EnergyPlus's surface-averaged coefficients, with the long axis and width ratio measured from the footprint.
- **Leakage:** cracks in every exterior and interzone surface at 1 m³/h per m² at 50 Pa, and along closed windows at 0.5 m³/h per m, replacing the constant infiltration. These figures are the tool's choice, not ClimateStudio's.
- **Doors:** the interior doors the tool adds (Data model), always open.

**What a crack is.** No gap is drawn anywhere. A crack is one lumped leakage element per surface: flow = C × (pressure difference)^0.65, with C sized by the surface's area. EnergyPlus evaluates it at a single point, the surface's centroid height, so a whole wall leaks like one small hole at its middle and can only flow one way at a time. Real leakage concentrates at joints (window frames, floor and roof edges, corners, penetrations), and a tall wall can leak in at the bottom and out at the top. With windows open, cracks carry 1–2% of the flow; with windows closed they are all of it. The particle view therefore spreads crack flow over the whole surface as faint seepage rather than a jet. Distributing leakage along joints, or splitting tall walls into height bands, would be more realistic. It would also no longer match EnergyPlus, so it belongs as an option.

Results on Example\_02 (EnergyPlus 23.1, full year, no severe errors in the annual run):

| Variant | Mean flow through windows | Between zones | Zone temperature vs ClimateStudio's simple mode |
| --- | --- | --- | --- |
| Network, cracks only | 13,745 m³/h | 122 m³/h through cracks, under 1% | mean difference 0.31 °C, 92% of zone-hours within 0.5 °C |
| Network with the 17 added doors | 14,001 m³/h | 9,482 m³/h through the doors (318–712 m³/h each, median 602); 20 m³/h through cracks | mean difference 0.62 °C, 42% within 0.5 °C; circulation zones differ most |

- **Without interior openings the network is twelve separate rooms.** That is why the doors were added.
- **With doors, the stairwell works as a stack.** Over the year, about 210 m³/h enters it through its ground-floor doors and leaves through its upper-floor doors; in July and August about 340 m³/h. This is the kind of path the network solver must reproduce.
- **Sizing warmup does not converge with doors.** EnergyPlus reports 6 severe errors, all in the extreme-summer sizing period for the ideal-loads equipment, which is switched off; the annual run converges. Worth removing later, for example by skipping zone sizing in the network variant.
- **Corrected 20 Oct:** the first door run wrote the doors' corners from the wrong starting corner for this model's geometry rules, so EnergyPlus read each door as 2.1 m wide and 0.9 m tall. The figures above are from the corrected run.

**Network solver (built 20 Oct).** `src/solver/network.js` solves the same network for one moment: zone pressures and the flow both ways through every crack, window and door. It follows EnergyPlus 23.1's AirflowNetwork source code equation by equation, and the export and the solver share one list of network elements. Checked against an EnergyPlus run of Example\_02 for 1–7 July at 10-minute steps (`node tools/check_solver.mjs`, also an automated test): 1,008 steps, 138 links, every step converged.

| Links | Mean flow | Difference from EnergyPlus |
| --- | --- | --- |
| Windows | 19,687 m³/h | 0.000% |
| Doors | 10,461 m³/h | 0.001% |
| Cracks | 288 m³/h | 0.001% |

Each solve takes about 0.3 ms on the laptop, against 25 s for EnergyPlus to simulate the week. Fast enough to re-solve every frame while a student drags a window or changes the hour. What matching EnergyPlus exactly required, each worth knowing when comparing with ClimateStudio:

- **ClimateStudio's weather station is suburban.** Its files contain a `Site:WeatherStation` that places the wind sensor in suburban terrain (exponent 0.22, 370 m) rather than EnergyPlus's default open country. Wind speeds at the building come out 40% higher, and wind pressures 95% higher, than EnergyPlus's defaults would give. The same applies to ClimateStudio's simple mode.
- **EnergyPlus solves the network with the previous timestep's zone temperatures**, before updating the zones.
- **A surface's height in the network is EnergyPlus's centroid**: the plain average of the corners when a surface has five or more. For Example\_02's L-shaped roof planes that is 1.2 m above the true centre of area.
- **Particle view (first version, 20 Oct).** `app/particles.js` animates particles along the solver's flows in the 3D view. `src/solver/paths.js` turns a solution into streams: one per direction per link, and in two-way openings the colder side's air uses the bottom band, split at the neutral plane. Particles enter wherever outdoor air comes in, cross each zone towards its outflows (chosen in proportion to their flow), and leave or pass on, coloured by air temperature. They show the network's paths, not the pattern inside rooms, and the controls say so. Controls: outdoor and indoor temperature (one indoor value for every zone for now), wind speed and direction, windows open or closed, animation speed. A readout gives outdoor air in m³/h and air changes per hour, and selecting a window, door, surface or zone shows the air through it. With all of Example\_02's windows open, 18 °C outside, 26 °C inside and a 3 m/s west wind: 160,700 m³/h, 24 air changes per hour. With windows closed, 118 m³/h of leakage. Particles are released steadily in proportion to the flow, at a rate fixed once per model so more flow shows more particles, and the view starts with air already spread along its routes (the first version released them in pulses).
- **Room flow (21 Oct): particles keep to the rooms.** The first particle view flew straight between openings and could cross walls. Now `src/solver/roomflow.js` divides the building into 0.5 m cells (each zone's volume within 1.3% for Example\_02) and solves ideal (potential) flow in each zone. Air enters and leaves at the cell faces each window, door and crack covers, in exactly the network's amounts, and cannot cross walls. Particles move through that field, slide along walls, pass to the next zone only through openings air leaves by, and leave windows as short jets. Each draws a streak showing where it will be in the next 6 s, so direction and speed are visible. Ideal flow has no buoyancy, turbulence or recirculation, so a room with closed windows shows nearly still air, and a single-sided window makes a short loop from the bottom of the opening to the top. The grid solver (Physics roadmap 3) replaces it with real room-scale flow, reusing the same cells and opening faces. Tested: air is conserved in every cell. Timing for Example\_02 (53,000 cells): cells 20 ms, opening faces 0.2 s, once per model; each new hour 0.3 s, done after the controls settle.
- **Trails and colours (21 Oct).** Each particle's trail runs through its last eight positions over 6 s, so it curves with the path it took, round corners and along walls; about 4,000 trailing particles run at the display's frame rate (96 per second on the laptop). Particles can be coloured by air temperature or by speed (log scale, 0.01 to 2 m/s). Surfaces can be coloured by the pressure difference across them in the hour solved, from the network: blue where air is pushed into the room, red where it is pushed out, on a square-root scale so a few pascals across a facade still show beside tens across a roof. A pressure field inside rooms waits for the grid solver; ideal flow has none worth showing. On particles meeting walls: leakage is already part of the field, so particles pass through a wall's leak into the next zone, or out, in proportion to its flow, and otherwise slide along it.
- **Open doors between rooms at one temperature (21 Oct).** EnergyPlus computes an open simple opening's one-way flow with its closed leakage coefficient when the air on both sides has nearly the same density (within 0.0001 kg/m³, about 0.03 K). In its own runs that is rare, but with one indoor temperature for every zone every door behaved as closed: about 19 m³/h each at 1.7 Pa, where an open 0.9 × 2.1 m door passes about 6,600 m³/h. The tool now treats it as the open orifice it is (Cd A √(2ρΔp)); `solveNetwork(…, { exactEnergyPlus: true })` keeps EnergyPlus's behaviour for the comparison, which still matches to 0.001%.
- **Rerun in EnergyPlus (21 Oct).** When windows or doors differ from a results file, the notice offers a rerun. The dev server runs EnergyPlus on the tool's airflow network model for the week ending on the day picked, with the windows and doors as set (held open or closed for the week; windows left to the setting "As in results" keep the 25 °C control), and lays the week's results over the loaded ones. "As in results" then follows each window's opening from EnergyPlus, so the airflow matches EnergyPlus exactly. Why a week, not the hour: about 20 s of every run is fixed overhead, and a short run loses the building's thermal history. Runs ending 15 July 15:00, against the full year:

  | Run | Time | Zone temperatures at 15:00 against the full year |
  | --- | --- | --- |
  | 1 day | 23 s | mean 1.2 °C off, up to 2.4 °C |
  | 3 days | 27 s | mean 0.9 °C, up to 3.1 °C |
  | 1 week | 29 s; 18 s without sizing | mean 0.25 °C, up to 1.7 °C |
  | Full year | 235 s | — |

  Sizing runs are skipped when the ideal-loads equipment is switched off (ClimateStudio's free-running models): identical results, 11 s saved. Warm-up does not converge in summer weeks (7 severe errors) because the network's window control flips around 25 °C; the week that follows still agrees with the full year as above. Example: with every window held open for 9–15 July, the zones at 15 July 15:00 sit 0.1–0.6 °C above the 18.6 °C outdoors instead of ClimateStudio's 21–25 °C, so the stack effect nearly vanishes; the airflow barely changes at that hour only because a 7.8 m/s wind dominates it.
- **Doors open or closed (21 Oct).** The added doors can be closed all together (Doors setting) or one by one. A closed interior door leaks like a gap of about 1 cm under it: 30 m³/h per m of its edge at 50 Pa, about 180 m³/h for a 0.9 × 2.1 m door (the tool's figure). Found on the way: when the air on both sides of an open simple opening has almost the same density, EnergyPlus computes its flow with the closed opening's leakage coefficient, so that coefficient matters even for open doors; the July week reference was re-run and the solver matches again (0.001%). The annual door figures above were computed with the earlier, smaller coefficient. A notice appears when windows differ from a results file, since the results' temperatures, and with them the stack effect, assume the results' own windows.
- **Windows one by one, and a vertical section (21 Oct).** Opening or closing windows needs no EnergyPlus run: the network re-solves at once and the room flow follows in about 0.3 s. Besides the Windows setting (all open, all closed, as in results), a selected window can be opened or closed, and a selected room (or any of its surfaces) can have all its windows opened or closed; Reset windows undoes these. Open windows show in their own colour. With a results file, zone temperatures stay as recorded for the hour: opening windows would change them over the following hours, which only a thermal simulation shows. Example: 15 July 15:00, opening the windows of `GF_Office_2_1` as well raises the building's outdoor air from 347,000 to 443,000 m³/h. A vertical section cuts along or across the footprint's long side at any position, keeping the half away from the camera (Flip for the other), together with the horizontal cut.
- **Particles glide instead of sticking (21 Oct).** Particles stuck at walls because their velocity was averaged from cell centres, which near a wall still points slightly into it; each step pushed them in and the slide that followed left almost no motion. `src/solver/tracer.js` now reads each velocity component from the cell faces it crosses, as fluid solvers do on a staggered grid: a wall face carries no flow, so particles keep only their motion along a wall and glide. Leaving particles are carried out at the opening's speed and fade within 1.5 s, instead of hovering at the window. Trails and leaving particles fade by transparency. Tested: parcels never enter a wall, and none stands still where the air moves. With a single window open in a room, ideal flow loops near the window and the far corners are nearly still (about 0.002 m/s); that is the flow model, not a fault, and the grid solver's buoyancy will stir them. The readout names the rooms with windows open, since "As in results" often leaves the ground floor closed (15 July 15:00: only the double-height office).
- **Results file (21 Oct).** A results file (`.eso`, such as ClimateStudio's) gives each zone its own temperature and humidity for the hour picked, and windows can open as in the results: open where the zone's natural ventilation ran that hour. The file streams in (ClimateStudio's run to 150 MB); opening an example on the dev server also reads its results. Example: 15 July 14:00–15:00 has only the double-height office ventilating, and it then carries 349,000 m³/h. The ground-floor offices, closed, get about 1,000 m³/h through doors and leaks.
- **Wind rose (21 Oct).** On the ground around the building: how often the wind blows from each of 16 directions in the month picked, shaded by speed, with this hour's wind as an arrow and north marked, to check the particles against. A Particles slider sets their density.
- **Hour from the weather file (20 Oct).** `src/model/weather.js` reads an `.epw`; a day and an hour slider fill in outdoor temperature and wind, which stay editable, and the hour's humidity and pressure go to the solver. The site's elevation and latitude come from the weather file. The dev server offers the course weather files and picks the one ClimateStudio's runs used. Checked against EnergyPlus for 1–7 July: temperature, wind speed and direction, pressure and humidity ratio all match for all 168 hours. EnergyPlus takes outdoor humidity from the file's relative humidity, not its dew point (0.4% apart). Example: 15 July 14:00–15:00 is 18.6 °C with a 7.8 m/s east-south-east wind; with every window fully open and 26 °C inside, Example\_02 then gets 74 air changes per hour. "Windows open" means all operable windows at once, which a window control would rarely allow. Next: zone temperatures, and window states, from a results file.
- **Simple openings treat the pressure difference at their centre as if it were at their bottom.** This places the neutral plane half the opening's height higher than physics would. The tool reproduces it for the comparison. A later option could offer the physical version, and the difference is worth showing students.


These runs are the reference for the tool's network solver: hourly flow through every opening and crack (`AFN Linkage` outputs) and node pressures.

**Case study choice.** Example\_02 is the lighter validation case: 12 zones, the same ClimateStudio conventions, and it requested CO2 output, so its results include hourly CO2 for every zone to check the tool's CO2 calculation against.

## Architecture

The tool is a browser app with one project model at its centre; ClimateStudio and Rhino are inputs, not dependencies.

&#91;embedded content: tool architecture · 3 inputs, 1 project model, 2 solvers, 1 viewer\]

Dashed boxes are optional inputs. The importer works the same whether data comes from ClimateStudio or manual setup, so students without a license lose nothing but the import step. The ClimateStudio route reads the .epJSON that every ClimateStudio thermal run leaves in its results folder: it already contains the classified surfaces, windows with opening areas, constructions, schedules, people and ventilation settings, and reading it needs no license.

**Delivery form.** Start as a web app that reads a saved .3dm (runs on any laptop, no install). Add live sync later through a small Rhino plugin that watches for edits and sends changed objects by ID to the tool, either in a panel docked inside Rhino or a browser tab on the same machine. A re-sync button re-sends everything if the link breaks.

## Data model

Every setting carries its source, so the tool can show where a value came from and let students override it without losing the link.

**Objects**

| Object | Geometry | Key | Settings |
| --- | --- | --- | --- |
| Zone | Closed solid, as in ClimateStudio | Rhino object ID, plus layer path as a readable name | Name, people density, metabolic rate, occupancy schedule, other internal loads |
| Exterior window | 3–4 corner plane on a zone face | Rhino object ID | Operable fraction, opening setpoint, outdoor temperature limits, schedule, **sash type**, **hinge side** |
| Interior window | Plane on a shared face between two zones | Rhino object ID | Same as exterior; door-like openings could be modelled as full-height interior windows (my assumption, unconfirmed) |
| Ground, adiabatic, shading | Surfaces, as in ClimateStudio | Rhino object ID | Boundary type only |
| Site | — | — | Weather file, wind speed and direction, outdoor temperature |

**Surfaces and constructions**

| Object | Source | Settings |
| --- | --- | --- |
| Classified surface | Split from zone solids, as CS Intersector does | Surface type (one of seven), the zones on each side, its construction |
| Construction | ClimateStudio library CSV, a Grasshopper construction, or manual setup | Name, category, layers outside to inside; computed R-value, capacitance, total thickness |
| Material | ClimateStudio library CSV or manual | Conductivity, density, specific heat |

Each zone holds one construction per surface type, as in ClimateStudio; a surface takes its construction from its zone and type, and can be overridden like any other value.

**Interior doors added by the tool (decided 20 Oct).** ClimateStudio models often have no interior openings (Example\_02 has none), which leaves the airflow network with no paths between zones. The tool adds one open door, 0.9 × 2.1 m, between each room and each circulation zone it shares a wall with, and between adjoining circulation zones. It sits on their largest shared wall, centred at the floor. Circulation is recognised by zone name (circulation, corridor, hall, lobby, stair, vestibule, foyer, atrium); elevator shafts get none. Example\_02 gets 17 doors, Example\_01 63. They show in the 3D view as added by the tool, and are written only into the network variant. Students will later move, resize, close or delete them, and draw their own.

Sash type and hinge side are the new fields: ClimateStudio has no equivalent, so they default to casement, the closest match to how ClimateStudio treats windows. Awning is the stress test: when open it leaves gaps at the sides, so its free-area calculation differs. Sash type is set and saved in the tool and also written back to the Rhino window objects as user text (lower priority).

**Window interpretation.** The plane is the rough opening. The tool chooses the sash angle that gives the inherited operable fraction as free area, then draws that sash in plan, section and 3D. For example, an awning at 0.3 operable fraction opens to the angle whose gap equals 30% of the plane's area. Where a mechanism cannot reach the fraction (a hopper limited to about 35°), the tool says so.

**Window types (built 21 Oct).** `src/model/sash.js` interprets each window plane as the rough opening of a hinged sash: casement (hinged at one side, opening out, up to 90°; the default), awning (hinged at the top, opening out, up to 45°) or hopper (hinged at the bottom, opening in, up to 35°). The limits are typical restrictor settings, the tool's assumption. Free area is geometric: the smaller of the rough opening and the gaps around the open sash, which are a gap along the free edge (edge length × the chord it moves through) plus a triangle at each side. The tool finds the angle that frees the window's operable fraction and draws the sash swung to it in 3D; when the limit cannot reach that fraction, the window's details say so and the airflow uses what the sash frees, as do reruns. For Example\_02's 1.3 × 2.4 m windows, 80% free needs 30° as a casement but only 16° as an awning or hopper: on a tall sash the side triangles carry most of the opening, which makes the awning the stress test. Sash type is set for all windows or one by one (and a casement's hinge side), for this session only; saving it with the model, and writing it back to Rhino, come later. The network still treats every window as EnergyPlus's simple opening (full height, width scaled by the fraction), so the sash changes how far a window opens, not yet where along its height the air passes; the grid solver will take the sash's actual gaps.

**Opening amount per window (21 Oct).** Each window has an opening amount, 0–100% of its sash's travel (100% = the mechanism's limit), set with a slider in its details. The free area at that angle is the opening factor EnergyPlus gets, in the airflow and in reruns. By default a window opens to the amount that frees the model's operable fraction: 32% of a casement's 90° travel (29°) frees ClimateStudio's 80% on Example\_02's windows. An amount the user sets is an override of an inherited value (to be marked as such when overrides are saved with the model).

**Walls drawn with thickness (21 Oct).** In the 3D view, windows and doors are cut out of their walls, and surfaces can be drawn as solids of their construction's total thickness, with a location line: the modelled surface at the interior finish (the solid grows outwards), centreline, or exterior finish (the solid grows into the room). Surfaces shared by two zones are drawn once, centred, since the model has them as two coinciding surfaces. Drawing only: EnergyPlus and the airflow use the zones as modelled. Open doors leave their opening clear.

**Mitred corners and window depth (21 Oct).** The envelope's solids are built together: each corner of a surface's inner and outer faces is placed where the faces of every envelope surface meeting there meet, each at its own thickness, so corners wrap with the interior finish as location line, merge with the exterior finish, and walls close against roofs of other thicknesses. Surfaces shared by two zones stay centred and run into the envelope. In thick walls, windows can sit at the exterior face, centre or interior face (drawing only).

**Opening size and speed (21 Oct).** A partly open window or door now passes its air through that share of its width in the room flow, centred, as EnergyPlus narrows a simple opening, so its jet keeps its speed and narrows instead of slowing over the whole opening: one window of Example\_02 at 25% open passes 6,400 m³/h through 4 cell faces at up to 1.8 m/s, fully open 24,900 m³/h through 12 faces at up to 2.3 m/s.

**What the particles do not show yet (21 Oct).** Their temperature is an illustration: they start at their source's temperature and take on their room's over about a minute, whatever their speed; a temperature field carried and mixed by the air comes with the grid solver. Nor is there entrainment (fast air past a door drawing air out of the room): the network has one pressure per zone and no momentum between openings, and ideal flow has none by definition. The grid solver carries momentum, so it shows some, within its cell size.

**Sashes in the network, as EnergyPlus's pivoted opening (22 Oct).** Hoppers and awnings are now EnergyPlus's horizontally pivoted detailed opening (`AirflowNetwork:MultiZone:Component:DetailedOpening`, type 2), in the tool (`pivotedOpening` in `src/solver/network.js`, from EnergyPlus's Elements.cpp) and in reruns (`toAirflowNetwork`'s `sashes` option, pivot at the bottom for a hopper and the top for an awning, opening factor = angle / 90 degrees, the same discharge coefficient at every factor). Where the sash has swung clear of the frame the full width is free; where it still covers it, only the triangular gaps at its sides, in series with the frame; 20 strips, each at its own pressure difference. The solver reports each opening's neutral plane and the flow paths use it. A rerun's reported opening factors for these windows are read back as the share of the window the sash frees at that angle. Checked against EnergyPlus over the July week with all 60 operable windows as hoppers at 35 degrees: window flows within 0.28%, doors 0.24%; as awnings at 45 degrees, 0.27% and 0.22% (both in the tests). Finding: EnergyPlus counts a pivoted sash's free edge only as its projection on the window plane, so a slightly opened hopper passes far less than its free area suggests: in the test room (1 x 1 m window, 20 K warmer inside, no wind), a hopper at 8.6 degrees, which the tool's sash geometry counts as freeing 30% of the window, passes 80 m3/h against 188 m3/h for a simple opening 30% open, its neutral plane 68% up (an awning's 32%). Before this, the first version spread a simple opening's area up the height (166 m3/h). **Sashes in the room air (22 Oct).** A hinged sash's gap grows from nothing at its hinge to its widest at its free edge, so in the room air (simulated and ideal) an open window's air is spread along it in proportion to that local gap: under an awning (low), over a hopper (high), away from a casement's hinge. A hopper's sash is inside the room, so air coming in over it is turned upwards, taken as 45° (as fast upwards as inwards); an approximation to check against OpenFOAM. Awnings and casements open outwards, outside the grid, so their deflection of the air before it enters is not modelled. Original note: **Air redirected by the sash (later).** Air having to pass under an awning or over a hopper needs the sash as an obstacle in the room flow: the grid solver, where the sash is solid cells, as in the 2D prototype. EnergyPlus's detailed opening (AirflowNetwork:MultiZone:Component:DetailedOpening, with opening factors along the height for horizontally pivoted windows) could carry part of it into the network while staying comparable with EnergyPlus; worth testing then.

**Inherited vs overridden.** Each value has one of three states:

| State | Shown as | Meaning |
| --- | --- | --- |
| Inherited | Plain value, ClimateStudio icon | Read from the ClimateStudio export; updates on re-import |
| Overridden | Value with asterisk | Changed in the tool; survives re-import; "Relink" restores the inherited value |
| Local | Plain value, tool icon | Set in the tool with no ClimateStudio source (manual setup, sash type) |

Overrides are stored by object ID, so they follow the object through re-imports and geometry edits.

**Importer (built 20 Oct).** `src/model/import-epjson.js` reads any `.epJSON` into the project model; `app/import.html` shows it. Plain JavaScript modules with no build step, so it runs in any browser.

- **Lossless.** Every EnergyPlus object is kept exactly as read; the model's views (zones, classified surfaces, windows, constructions, ventilation, gains, schedules) sit on top. Export currently writes the objects back unchanged; overrides will be applied to that copy.
- **Sources.** Every setting read from the file is an inherited value that names its EnergyPlus object and field; values the tool computes or sets itself (computed volume, sash type) are local. Operable fraction is derived as opening area ÷ glazing area and says so.
- **Surface types** come from EnergyPlus's surface type and outside boundary condition, mapped to ClimateStudio's seven types plus adiabatic variants. This is not yet CS Intersector's geometric splitting, which a model built without ClimateStudio will need.
- **Model checks** so far: zones that do not close (naming the reversed surface), floors facing up and roofs facing down, interzone pairs that do not face opposite ways, missing partners, constructions, materials and schedules, default constructions, windows off their wall's plane, volume mismatches, natural ventilation without windows.
- **Tested** (`npm test`, 14 tests) against EnergyPlus's own reading of both examples (its `.eio` report): every zone's extents, volume, floor area, window area, infiltration flow, people, lighting and equipment density agree. Example\_02 imports with no problems. Example\_01 has two geometry defects, which EnergyPlus also warns about: floor `3F_Workspace_2_25:f8` faces up, and wall `GF_Circ_5:f9` faces into its zone and is 1.79 m longer than the zone. Constructions match the table above exactly.
- **3D view (built 20 Oct).** `app/view3d.js` (three.js, loaded from a CDN, no build step) draws the model on the import page from the stored corner points: surfaces coloured by surface type or by zone, lighter on the side they face and darker inside; windows; shading. Controls: a horizontal cut, a shading toggle, and Fit. Left click selects a surface or window and shows its details and checks; right drag orbits, middle drag pans. The view is centred on the zones, not the shading, and shifted to the origin so far-off models (Example\_01 near x = 1,550 m) stay precise. Surfaces named by a model check are red, with an arrow showing the way EnergyPlus takes as outward. Each check's "Show in 3D" cuts a plan 1.5 m above the item and frames its zone; this shows Example\_01's reversed wall `GF_Circ_5:f9` facing into its zone and floor `3F_Workspace_2_25:f8` facing up. The dev server offers both examples as buttons when they are on the computer.
- **The tool's page, in the Solar Shading Explorer's look (22 Oct).** `app/import.html` is the tool itself, not a demo: the engine (`src/`) and this page are what students use. It now follows Will's A1 v9 shading tool: its palette, IBM Plex type and components (`app/styles.css`). A sticky calculation settings bar holds the model, weather and results files, the date and time, the outdoor conditions, windows, doors, sashes and room air, with the airflow figure under it; it folds to one line. The 3D view has its own bar: colour by, Layers (particles, air on the cuts, flow arrows, shading, wind rose), Walls (location line, windows' depth), Add section, Add plan cut, perspective or parallel, fit and full screen; its legend is at its foot and the model's tables fold away under it. Walls are drawn at their thickness with the interior finish as location line by default. A view cube (`app/viewcube.js`) turns the camera to any of 6 faces, 12 edges and 8 corners, with a ring marking true north.
- **Play day (22 Oct).** What the view shows is one hour, frozen: that hour's weather, room temperatures, windows and CO2 held while the air moves under them (the particles at x5 or x10 real time; the grid solver settles from still air in a minute or two of air time, then fluctuates without heading anywhere new). An hour of watching is not an hour of data. Play day, in the settings bar beside Time as in the shading tool, steps through a span of the day (From, To, seconds held per hour, Loop, in its menu): each hour's conditions in turn, the grid carrying its air on from one hour to the next, each hour a representative snapshot rather than its history. Moving the date or time by hand pauses it; folded, the settings bar keeps the date, time and Play day. First version held each hour for a set number of seconds of real time; since the grid solver runs at about real time, an hour held 1 s got 1 s of air and one held 10 s got 10 s, so longer holds showed longer plumes from open windows. Each hour is now given a set amount of air time (Air per hour, default 20 s: plumes need about 20 s to form, a minute or two to settle), counted by the grid solver's own clock, so every hour gets the same air whatever the computer's speed (with ideal flow, which has no time of its own, real seconds). The time label counts the minutes through each hour as its air time passes; the conditions stay the hour's.
- **Live day playback (11 Nov), replacing Play day and the bake.** The day's clock runs at a speed from an hour in an hour to an hour in a second (Speed), and the conditions change at each weather step (10 min to 1 h): weather between the file's hours (straight line; wind as a vector), room temperatures between the results' hours (each read at its middle), windows as the results or keyframes have them; the network is solved again at each step. The room air keeps up in one of two ways (Room air): Follow runs the grid solver in step with the clock in steps of up to the Largest air step (1, 2 or 5 s), and falls behind, saying by how much, where the computer cannot keep up; Settle runs it at each weather step until settled (90 s of air from the last field), then holds; Auto follows while the computer manages 1.25 x the speed and settles beyond. Long steps are carried in one semi-Lagrangian jump, with buoyancy held to its 1 s push, which keeps them stable. Measured on Example 02 (53,000 cells, Node, 3 m/s wind, all windows open; velocity fields compared by correlation with the solver's own steps after 180 s, which matches itself 60 s later at 0.97): 2 s steps 0.84 at 11-15x real time; 5 s 0.68 at 24x; 10 s 0.57 at 40x; 30 s 0.46 at 97x, and run for 600 s the long steps settle no closer (they blur the flow, not just lag it). Tracing long steps in pieces (each under a cell) cost 5-10x per step and was no closer, so it was dropped. Hence the 1-5 s choice and Settle for faster days.
- **Settling, cells and the settle length (11 Nov).** How long Example 02's room air takes to settle, measured (Node, 2 s air steps, 3 m/s wind, windows open): the velocity field's relative distance (sum of |difference| over sum of |field|) to where it ends up, every 10 s of air. Settled, the field wanders about itself by 0.20 (30 or 60 s on), so that is the floor. From still air it falls 0.83, 0.61 at 60 s, 0.42 at 120 s, 0.29 at 200 s, reaching the floor at about 260 s. After a weather step (wind 15 degrees round, 0.4 m/s weaker, 0.6 K cooler) from a settled field: 0.46 at 10 s, 0.33 at 60 s, 0.29 at 100 s, 0.22 at 200 s: about half the change in the first 30-40 s, about 70% by 90 s, nearly all by 200 s. Hence Settle for (60 to 300 s of air, 120 by default), three times as long from still air. Cells: 0.5 m 52,944 cells at 11x real time, 0.75 m 15,691 at 28x, 1 m 6,609 at 86x; at 1 m the settled field wanders less (0.06 to 0.09) and settles from still air in the same 4 to 5 minutes. The 90 s first used had come from watching plumes form (about 20 s) and settle (a minute or two), not from any measurement.
- **Settled when the air stops changing; Quality; Settling first (11 Nov).** The air's change over each 10 s of air (relative, sum |U - U 10 s before| over sum |U|) on Example 02, 2 s steps: it falls as the air settles, then levels off and wanders about a level that depends on the conditions and the cells (0.75 m: 0.07-0.09 settled, 0.13 after a big weather step, 0.21 with the windows shut; 0.5 m: 0.15, 0.29, 0.33). So a level cannot be the test; a falling change can: the air is settled once its change, as a mean over 20 s, is no more than 15% below what it was 40 s of air before (at most 300 s of air, 600 from still air). On the series measured that calls it settled 90-110 s after a weather step and about 190 s after the windows shut or from still air, as the earlier distances to the end state suggested. The play settings became From, To, Speed, Weather step and Quality (Fast 1 m cells and 2 s steps, Balanced 0.75 m and 2 s, Detailed 0.5 m and 1 s): the air follows the day while the computer keeps up and settles at each step beyond, the clock slowing smoothly before a step the air has not settled for; the air needed per step is learnt as it plays (Example 02 at 361x, Balanced, in the browser: 120 s of air assumed, 84 s after a few steps; about 43 s of air a second at 2 s steps, so up to about 476x without waiting at 60 min steps). Play first lets the air settle under the first step (Settling).
- **Cut windows (22 Oct).** Where a plane crosses glass (closed panes and open sashes) it draws a 2.4 px line in the glass colour, heavier than the walls' 1.1 px ink edges, so a cut window reads as on a drawing; redrawn as sashes swing.
- **Section planes (22 Oct).** `app/sections.js`: sections and plan cuts are objects, dragged in from the view's bar (or a click on the button, then on a room: a section goes through the middle of that room, a plan cut 1.5 m above its floor), up to eight. Each removes one side within its bounds, as a cropped section in Revit, through a patch on every material (walls, windows, particles and slices are cut alike). Picked, a plane shows the shading tool's gumball (x, y and z arrows, snapping to 50 mm, a click on one types a move in mm; an arc turns it, 1 degree steps, 15 with Shift) and a grip on each side of its bounds; its outline drags it along its normal; Flip and Delete in its details. `app/caps.js` draws what each plane cuts as on a drawing: wall, floor and roof solids filled with the shading tool's poche (45 degrees, 5 px apart, 1 px lines in --ink3) and outlined in --ink. `app/slices.js` gives each plane arrows for the air's movement in it, as in the 2D prototype (every 0.8 m, full length at 1 m/s), over its temperature or speed if chosen; where it does, particles behind it are hidden while walls still show through. The old horizontal cut slider and along/across section are gone.
- **Typed figures, placing and speed (22 Oct, second round).** A click (without dragging) on a gumball arrow or a plane's outline types a move in mm, on the arc an angle, on a grip that side's size; turning snaps to the world's axes within 10 degrees. A new plane follows the pointer and stands square to the wall under it, so pointing at a building's short side gives a long section; on a floor or roof a plan cut goes 1.5 m above the room's floor. Figures beside sliders (date, time, particle density and speed, a window's opening) can be typed over. The view's bar stays under the settings bar until the view scrolls past. A change of conditions took about 300 ms and now takes 30-45 ms (both examples): the page's copy of the grid solver, which only reads the worker's steps, no longer builds the pressure solve; the view draws at most once a frame; the wind rose is built once a month. Later the same day: the planes show particles trailing in them, as in the 2D sandbox, instead of arrows (2.5 per m² of air, trails fading out, as fast as the 3D particles); a typed box appears only for the gumball's controls; outlines are cut by the other planes too (they were not, so a plan cut's outline floated where a section had cut it away); outdoor and indoor temperature, wind speed and direction are figures whose names drag them and whose values type (as at the foot of the shading tool's views), and Date and Time's names drag their sliders; the wind arrow has a handle in the view, dragged round the building for the direction and in or out for the speed (0 to 20 m/s). **Web or desktop:** staying web. A desktop wrapper (Electron) would run the same JavaScript and WebGL, so no faster; the slowness was in the code, and the heavy work already runs off the page in a worker. A desktop build would help only to bundle EnergyPlus for reruns, which the dev server does now.
- **Not read yet:** zone lists and spaces, `Schedule:Compact` and `Schedule:File`, window U-values for layered glazing (only the simple glazing system's), airflow network objects.

## Thermal gains

Internal gains follow ClimateStudio's people model: peak density × metabolic heat × the hour's occupancy fraction. Lights and equipment add heat the same way (density × schedule) and must be included: in the sample run they give about four times the heat from people. Solar gains are out of scope for now.

ClimateStudio defines 1 met as 58.2 W/m² of body surface and assumes 1.8 m² per adult, so a seated adult gives off about 104 W. Occupancy schedules hold 8,760 hourly fractions between 0 and 1 ([Thermal Zone Settings](https://climatestudiodocs.com/docs/thermalZoneSettings.html), [Schedule Editor](https://climatestudiodocs.com/docs/scheduleEditor.html)).

```latex
q_{people}(t) = \rho_{people} \cdot M \cdot 58.2 \cdot 1.8 \cdot s_{occ}(t) \quad [\mathrm{W/m^2\ floor}]
```

where ρ is people per m² of floor, M is the metabolic rate in met, and s is the occupancy schedule value at hour t.

- **Where the heat goes:** people are spread over the occupied zone of the floor (0.1–1.8 m above it), not just the floor surface. This produces body-height plumes rather than a heated floor.
- **Time control:** students pick a date and hour, or scrub through a day; the gain, the outdoor conditions and window states update together.
- **Equipment and lighting:** included from the start, with the same pattern (density × schedule) and ClimateStudio's values from the results folders.
- **Sensible heat:** ClimateStudio passes the total metabolic heat and lets EnergyPlus calculate the sensible share (sensible heat fraction set to autocalculate), so the tool uses EnergyPlus's correlation.

**CO2.** The same occupancy that drives heat gains also produces CO2, and CO2 is the clearest measure of whether a room is ventilated enough. Each zone tracks a CO2 balance:

```latex
V \frac{dC}{dt} = N(t)\,G + Q\,(C_{out} - C) \qquad C_{steady} = C_{out} + \frac{N\,G}{Q}
```

where V is zone volume, C the indoor concentration, N the number of people (density × floor area × schedule), G the CO2 generated per person, Q the outdoor airflow into the zone from the solvers, and C\_out the outdoor concentration.

- **Example:** 20 people at about 0.005 L/s each with 100 L/s of outdoor air gives about 1,000 ppm above outdoor. Halve the airflow and it doubles.
- **Generation rates:** G from Persily and de Jonge (2017), by age, sex and metabolic rate; for example about 0.0043 L/s for an adult aged 21–30 at 1.2 met, averaged across sexes. The table covers seven metabolic levels (1.0–4.0 met), so values between them are interpolated. Outdoor CO2 defaults to 400 ppm (Carbonfly's default) and should be editable.
- **In the room:** the grid solver carries CO2 like temperature, so stale corners and short-circuiting between two windows show up as a field, not just a zone average.
- **CO2 field in the grid (built 22 Oct).** `src/solver/grid.js` carries CO2 with the air as it carries temperature: people's CO2 goes into the occupied layer (0.1 to 1.8 m), outdoor air brings outdoor CO2 in at inflows, mechanical outdoor air dilutes the whole room, and each zone's mean is held near the network balance's figure (30 s), so the field adds where in a room the air is stale or fresh. The page sends each zone's figure, generation and supply to the worker once the CO2 history is done; "Air on the cuts: CO2" shows it (with ideal flow, each room's own figure). Found on the way: a window on the edge of the grid's box had no cell beyond it to hold the outdoor air, so inflows there never brought outdoor temperature (or CO2) in; the incoming volume now replaces that much of the cell's air each step. Test: a room with an open south window and ten people's CO2 is fresher by the window than at the back, its mean held within 40 ppm of its figure.
- **Status:** ClimateStudio always calculates CO2 and reports it when asked (Example\_02 does; see Findings from the ClimateStudio results folder). The tool should offer ClimateStudio's inputs as one option (3.82×10⁻⁸ m³/s per watt, outdoor schedule around 413 ppm) next to Persily and de Jonge, and always show which it used.

**CO2 per zone (built 22 Oct).** `src/solver/co2.js` keeps the balance above over the airflow network: people × activity × 3.82×10⁻⁸ m³/s per W (the model's own People inputs), outdoor CO2 from `ZoneAirContaminantBalance`, air between zones carried both ways, stepped implicitly and split into parts when a window changes a room's air many times in one step. The page steps it hour by hour through the 48 hours before the hour picked, from outdoor levels, with each hour's weather, the results' room temperatures and the windows and doors as set now (a week gives the same figure within 2 ppm). Zone info shows it beside the results' own `Zone Air CO2 Concentration` where they have it, and the view can be coloured by it (green at 400 ppm, amber at 1,000, red from 1,500). Persily and de Jonge's rates and the field in the grid solver are still to come. Two findings on the way, both of which EnergyPlus applies silently:
- **Free-running models still get mechanical fresh air.** ClimateStudio switches the ideal-loads units' heating and cooling off, but the units stay on and supply each zone's `DesignSpecification:OutdoorAir` minimum: (people now × per-person rate + floor area × per-area rate) × the outdoor-air schedule, at standard density. In Example\_02 that is 0.121 kg/s (about 0.4 air changes an hour) in the ground-floor office when full, and around the clock in circulation, toilets and the stairwell (`AllOn`). It is the main fresh air in winter, when the windows stay shut. The tool's figures match EnergyPlus's `Zone Ideal Loads Outdoor Air Mass Flow Rate` exactly; it enters the CO2 balance but not yet the airflow network or the particles, since EnergyPlus treats it as supply air outside the network.
- **Daylight saving time shifts every schedule.** With `RunPeriodControl:DaylightSavingTime` (Example\_02: 2nd Sunday in March to 1st Sunday in November, whole days, 12 March–5 November in its year), EnergyPlus reads schedules an hour ahead while the weather file and results stay in standard time. The tool's schedules now do the same, which moved occupancy, gains and CO2 one hour earlier in summer; the hour label adds the clock time on those days.

Check against EnergyPlus (`tools/check_co2.mjs`, in the tests): the July week of the network run, each 10-minute step's flows from the solver, hourly means against EnergyPlus's. Mean difference 13 ppm over all 12 zones (EnergyPlus means about 500 ppm, peaks 630–920), largest 145 ppm in single hours just after a window flushes a room, where EnergyPlus shortens its own time step. Before the two findings above, 145 ppm. Against ClimateStudio's year results, which use its simple ventilation rather than the network, the upstairs office agrees within about 30 ppm on 15 July and reads 70–140 ppm lower on 15 January (the two airflow models' winter leakage differs; not yet traced).

**Reused from Carbonfly** (open source, LGPL-3.0). Carbonfly's CO2 transport is OpenFOAM's own multi-species solver, so it cannot be lifted into a real-time tool. Its published inputs can be reused, implemented from the original sources:

- **CO2 generation table** (Persily and de Jonge 2017), above.
- **Breathing defaults:** 12 breaths per minute, 7.2 L/min. Exhaled air is therefore about 3.6% CO2. The tool's grid is too coarse for a breathing jet, so people become a steady CO2 and heat source at head height.
- **Air quality bands:** EN 16798-1 categories by indoor-minus-outdoor CO2 (I: up to 550 ppm, II: 800, III: 1,350, IV: above), plus six other national standards. Carbonfly's caution carries over: CO2 indicates ventilation rate, not overall air quality.
- **Single-sided window check:** Maas (1995) empirical formula for flow through one open window from wind speed, sash height and temperature difference; a quick cross-check for single-sided cases.
- **Default wind pressure coefficients:** EN 1991-1-4 external pressure coefficients by facade zone for rectangular buildings, as a fallback for the network solver when no context-aware values exist. These are structural wind-load values, so treat them as rough.

**Measured occupant behaviour (ASHRAE Global Occupant Behavior Database).** The database holds field measurements, not design templates: occupancy, occupant counts, window, door, shading, lighting, fan, plug load and HVAC behaviour from studies worldwide. Two Canadian studies were checked:

| Study | Building | Data | Period |
| --- | --- | --- | --- |
| 8, Toronto | Apartments | Window open/closed (12 windows in 8 rooms), indoor temperature and humidity (30 rooms), on-site weather | April–August 2012, 15-minute |
| 9, Ottawa | University offices (26 rooms) | Occupancy and lighting on/off events | May 2018 – July 2020 |

- **Occupancy differs sharply from templates.** Ottawa offices peak at about 47% occupied on weekdays, against 95% in the OfficeMedium template; the daily mean is 0.25 vs 0.38. That changes heat gains and CO2 by roughly half at midday. Caveats: overnight values near 11% are probably sensor-gap artefacts, and data after March 2020 include pandemic conditions.
- **Window behaviour is noisy.** Toronto windows were open 68% of the time with little dependence on outdoor temperature, from a small, gappy sample (37,000 of 113,000 records valid). Useful as an illustration, too thin to build a window-opening model from.
- **Use in the tool:** measured profiles as a schedule source next to ClimateStudio templates and manual schedules, so students can compare design assumptions with how buildings are actually used.
- **API:** a REST service at `api.ashraeobdatabase.com` (list behaviour types, search studies by behaviour, country, city and building type, download as ZIP) wrapped by the MIT-licensed `obplatform` Python package. Not testable from here; the data's own terms of use need checking before the tool redistributes any of it.

## Physics roadmap

The 2D prototype proves the solver; the path to 3D adds a fast network layer so a whole building stays real-time.

1. **2D section solver (done).** Grid solver with buoyancy, heat gains, wind boundary layer and sash geometry as solid cells. Mass balance within 0–9% across test cases; closed windows read zero flow.
2. **Network layer (solver built 20 Oct; see EnergyPlus foundation).** One node per zone, one link per opening, solving wind and stack pressures in milliseconds. Gives flow rates for every opening in every zone (12 in Example\_02, 46 in Example\_01), checked against EnergyPlus's own airflow network run of the same model.
3. **3D grid (first version 21 Oct, whole building).** `src/solver/grid.js`, fast fluid dynamics on the room cells (0.5 m): semi-Lagrangian transport of velocity and temperature, Boussinesq buoyancy, heat from people, equipment and lights (all taken as convective, people and equipment through the occupied height, lights at the ceiling), and a pressure correction, on a staggered grid. Windows and leaks to outdoors carry the network's flows; open doors are openings in the grid, so flow between rooms, two-way exchange included, comes out of the solution; leaks between zones are left out. Each zone's mean temperature is drawn to its known value (30 s), so the solver adds the pattern within rooms rather than its own heat balance. It runs in a worker; particles take their colour from its temperature field. Checks: in a closed room, 500 W on a 1 m² patch of floor raises a 0.6 m/s plume and a warm layer (26 °C under the ceiling, 21 °C at the floor, mean held at 22 °C), with every cell balanced; on Example\_02 the stairwell draws air in at the ground floor and out at the upper floor. Speed: Example\_02 (53,000 cells) about 140 ms a step, roughly real time, with the pressure solve at 1e-3 (same flow as 1e-5 within 0.5%, a third of the time). Next for it: multigrid for the pressure solve, sashes as obstacles, surface temperatures from EnergyPlus, plan and section slices of the fields, a finer grid for a focus area, and the validation against OpenFOAM below. Original plan: **3D grid for a focus area.** The student picks a few zones (or one floor); the 3D grid solves those in detail, using network flow rates as boundary conditions at the openings. Plan and section are slices of this field.
4. **GPU port.** Move the solver to WebGPU so finer grids and more zones stay interactive. Measure on a typical student laptop before committing.
5. **Validation.** Compare against EnergyPlus for every model, and 3–5 room-scale cases against Carbonfly/OpenFOAM (same geometry, same boundary conditions). Publish the comparison in the tool so students know how far to trust it.

**Surface temperatures in the grid solver (built 22 Oct).** Reruns ask EnergyPlus for every surface's inside temperature, hourly; the results reader keeps them and merges them like the rest. Every surface and window is mapped to the cell faces it covers, and in the simulation each exchanges heat with the air beside it at 3 W/m²·K (natural convection, the tool's figure). Tested: a north wall at 12 °C in a room at 22 °C cools the air beside it, which sinks down the wall. ClimateStudio's results have no surface temperatures, so surfaces stay neutral until a rerun; the room air readout says which. Example: after a rerun of 9–15 July with every window closed, 166 surfaces of Example\_02 drive the room air, and the rooms are at 25–33 °C at 15:00. Original proposal: **Buoyancy inside rooms from surface temperatures (proposed 21 Oct).** The 3D grid solver (step 3) brings buoyancy inside rooms, from heat gains. Warm and cool surfaces drive room air too: a sunlit floor, a cold window, heavy walls releasing the day's heat at night. Rather than computing wall conduction and thermal mass in the tool, the grid solver can take each surface's inside temperature from EnergyPlus (`Surface Inside Face Temperature`, hourly), which already includes thermal mass, solar and conduction, as a wall boundary condition. ClimateStudio's results do not report surface temperatures, so they would come from the tool's own EnergyPlus runs (the rerun). This replaces the later "wall conduction from R-values and thermal mass from capacitance" item for anything EnergyPlus has run.

**Turbulence (built 13 Nov, off by default).** Run ▸ Room air ▸ Turbulence: Chen's zero-equation model (Chen and Xu, Energy and Buildings 28, 1998) as the open FFD code applies it (Modelica Buildings library, `Buildings/Resources/src/FastFluidDynamics`: `chen_zero_equ_model.c` gives nu_t = 0.03874 x L x |V|, L the least distance to a wall along the three axes; `diffusion.c` uses it as the diffusion coefficient for velocity and scalars; `initialization.c` sets 0.03874 and a turbulent Prandtl number of 0.9; the implicit diffusion is solved by Gauss-Seidel, 5 sweeps). Here: L to any face air cannot cross, no-slip walls in the velocity diffusion (a still wall half a cell away), heat and CO2 over Pr_t 0.9, no flux through walls or openings for scalars. Jin, Zuo and Chen (Numerical Heat Transfer B 62, 2012) ran 3-D FFD with no turbulence model, its numerical viscosity standing in for turbulent viscosity, and found it too diffusive in a lid-driven cavity; so off stays the default and the model is a comparison. Measured on Emmenweid 2226 from still air, 240 s of air, 25 °C inside, 18 °C and 3 m/s west outside: at 0.75 m (15,691 cells) 30.4 → 36.3 ms a step at the solver's own steps (+19%), mean speed 0.051 → 0.045 m/s, top 0.47 → 0.29 m/s, mean nu_t 0.0013 m²/s (about 90 times air's own; the open code's constant model is 101 times); at 2 s steps 35.0 → 40.8 ms (+17%); at 0.5 m (52,944 cells) 87.7 → 106.9 ms (+22%), mean speed 0.047 → 0.037, top 0.55 → 0.43. Air conserved alike (largest cell imbalance about 1e-4).

Added with the constructions and CO2 requirements: the network layer carries a CO2 balance per zone (phase 3); the grid solver carries CO2 as a second field next to temperature (phase 2 for 2D, phase 3 for 3D); wall conduction from R-values and thermal mass from capacitance follow once the airflow side is validated.

Aligning with ClimateStudio's engine: the network solver should follow EnergyPlus's airflow network formulation (zone nodes, opening links, mass balance), so its results can be compared directly with a ClimateStudio network run. Wind at each opening should use the same terrain and sensor-height correction EnergyPlus applies, replacing the prototype's fixed 0.22 profile.

**Priority: whole-building strategies.** The main use is big moves such as atria, double-height spaces and stair or elevator shafts, with their effect felt as comfort in the rooms. So the 3D grid covers the big moves and the rooms that open onto them at coarse resolution (roughly 0.25–0.5 m), particle flows are shown there, and other rooms are handled by the network. Sash-level detail appears only where a student zooms in. Whole-building 3D at sash resolution is not a goal: at 10 cm cells a 46-zone building is tens of millions of cells.

**Test cases for big moves:**

- **Example\_02:** `2F_Office_8` is an 8 m double-height space with 102 m² of windows; `GF_Stairwell_6` rises 12 m with no windows.
- **Example\_01:** four 24 m stair and elevator shafts with no windows.
- **An atrium variant of Example\_02** (for example, opening the stairwell to the office and adding a roof vent) can be validated against EnergyPlus through the tool's own export, though not against ClimateStudio.

## EnergyPlus runner (planned 26 Oct)

Running EnergyPlus is central to the tool, not an extra: it is how a design change gets its own room temperatures, surface temperatures and CO₂, instead of reusing results recorded with other windows.

**Now (built 23–26 Oct).** Run EnergyPlus sits in the calculation settings, with the week ending on the date picked (laid over the results loaded) or the whole year (replacing them; the only choice before any results are loaded). The tool writes its airflow network model with the windows, doors and sashes as set, and the local server (`tools/serve.mjs`) runs EnergyPlus 23.1 from `C:\EnergyPlus-23.1.0` with one of A2's weather files or one loaded in the page. On Example\_02 a week takes about 20 s and the year 3½–6 min. On the web demo the button is off: GitHub Pages only serves files.

**Where EnergyPlus can run, for the web demo:**

| Option | How | For | Against |
| --- | --- | --- | --- |
| A. Local runner (next) | The Pages site calls a small runner on the user's computer at `http://localhost:8000`, the same server as now. | Smallest change; everything already works locally; models stay on the computer. | Each user installs Node and EnergyPlus and starts the runner. Browsers guard calls from a public site to localhost (see below). |
| B. Desktop app | Electron or Tauri around the same page, with EnergyPlus bundled (BSD licence allows it). | One install; offline; full years. | About 200 MB per platform; a Windows and a Mac build; the web demo stays viewer-only. |
| C. Cloud runner | A container with EnergyPlus (Cloud Run, Fly.io or a Lambda container; 125 MB fits) behind an HTTPS endpoint the page posts to. | No install for anyone. | Hosting account and cost, abuse limits, a run queue, and models leaving the user's computer. |
| D. EnergyPlus in the browser (WebAssembly) | Compile EnergyPlus's C++ with Emscripten. | No install, no server. | Unknown feasibility and speed; a large job. Not attempted yet (decided 26 Oct). |

**Step A, in order** (1–3 built 26 Oct: the runner's answers checked with curl from the demo's address and from another site; the demo's own call to localhost still to be checked in a normal Chrome, since the Claude app's built-in browser blocks public pages from reaching localhost):

1. The page looks for a runner: on its own server as now, otherwise at `http://localhost:8000/status`, which answers with the EnergyPlus version and weather files. The button's tooltip says which runner it found, or how to start one.
2. The runner answers cross-origin calls from `https://willemgirard03.github.io` only (CORS), including Chrome's private-network preflight (`Access-Control-Allow-Private-Network: true`) and its local-network permission prompt. Firefox and Chrome treat `http://localhost` as secure, so it is not blocked as mixed content; Safari needs testing.
3. The runner strips objects that run code before running a model it was sent (`PythonPlugin:*`, `ExternalInterface:*`, `EnergyManagementSystem:Program*`), since any page the user visits could try to post one.
4. Results come back as the `.eso`, streamed as now; a Save results button keeps a copy.
5. One command to start it: `npx` from the repository, later a single packaged program (Node's single executable) that finds or downloads EnergyPlus 23.1 into `C:\EnergyPlus-23.1.0` after asking.

**What changes in the tool's structure:**

- **One runner interface.** `run(model, weather, period) -> results`, with progress from EnergyPlus's output and a cancel. The page does not know whether the runner is local, desktop, cloud or WebAssembly, so B, C or D can replace A later without restructuring.
- **The `.epJSON` is the source of truth; results are made by the tool.** A loaded `.eso` becomes a shortcut (ClimateStudio's run), not a requirement.
- **Results belong to a design state.** Each run is stored under the model and settings it came from. A change of windows marks the results stale, and two runs can be compared.
- **Outputs the tool asks for.** Every run requests exactly what the tool reads: zone and surface temperatures, CO₂, network flows and opening factors.
- **Project files.** Export becomes Save: the edited `.epJSON`, its runs and the weather file together.

## Modelling and editing (planned 30 Oct)

**Decided 30 Oct.** ClimateStudio is never a dependency: it is a validation reference during development, and compatibility is one way (the tool reads ClimateStudio's `.epJSON`, `.eso` and `.epw`; nothing goes back). The tool must model from scratch and write its own `.epJSON`, and an imported model must be editable the same way. Modelling stays simple: masses and planes, with settings assigned to them (assemblies, zones, occupancy, mechanical ventilation). Complex HVAC is out of scope; heating, cooling and mechanical ventilation are EnergyPlus's ideal loads with outdoor air, as ClimateStudio writes them.

**The `.epJSON` is the one model.** An edit changes the `.epJSON` objects; the tool's views of it (zones, surfaces, windows), the airflow network, the interior doors and the room-air cells are rebuilt from it, in that order. Window and opening edits rebuild the network in milliseconds and restart the room air (a few seconds to settle); EnergyPlus results go stale and are offered a rerun, while room temperatures carry over by zone name. Exporting writes the edited `.epJSON`.

**Writing from scratch.** The format is the easy part; a valid, complete model is the work. Run settings, materials, constructions, zones, occupancy, schedules and ideal loads are straightforward objects. The hard step is geometry: masses that touch must have their shared faces split into matching pairs (counterclockwise from outside, each piece with one zone on each side), with windows inside their face. OpenStudio's `intersectSurfaces` and `matchSurfaces` (BSD-style licence) are the reference for that step; OpenStudio itself is not a dependency, since it cannot run in a browser and the tool's scope does not need its HVAC. Defaults ship from public sources (ASHRAE 90.1, NECB, DOE prototype buildings, openstudio-standards); ClimateStudio's library values are used only privately, to compare.

Everything collected about ClimateStudio (files, components, interface) and the features the tool does not have yet is gathered in [CLIMATESTUDIO.md](CLIMATESTUDIO.md).

**What ClimateStudio does, read from it (3 Nov, licensed, Example\_02's `.3dm` and `.gh` in Rhino 8 with ClimateStudio 2.2; nothing saved).** The model's components were run up to Deconstruct CS Energy Model, with the simulation, results and shading mask locked. The `.3dm` is massing only: one closed solid per zone on per-storey layers (`CS Massing Model::Ground_Floor::Office_1` …), 60 window surfaces, 8 ground-floor surfaces; no ClimateStudio data sits on the objects, all of it is in the `.gh`. Grasshopper refers to the objects by id, so the `.3dm` must be opened, not imported (importing gives new ids), and in its own units (metres: in millimetres every zone is "smaller than 1 m³").

- **Surfaces, split and classified (CS Intersector, Deconstruct CS Energy Model).** The counts and areas match the results folder's `.epJSON` exactly: 12 facades, 60 partitions (1,855.63 m²), 7 floors and 7 ceilings between storeys (636.53 m² each), 12 roofs, 8 ground floors, 60 windows (203.14 m²); 106 surfaces, and each zone's face count equals its surface count. ClimateStudio's facades are net of their windows (708.86 m²); the `.epJSON`'s are gross (912 m²), EnergyPlus subtracting the windows itself. Shared faces are split by the faces they touch: the double-height office's floor becomes four pieces, one over each ground-floor room, each paired with that room's ceiling. A face is a roof below 45° of tilt and a floor above 135° (the zone's RoofTiltAngle and FloorTiltAngle), a wall between. Ground contact comes from a **CS Boundary Object** (the 8 ground-floor surfaces), not from height.
- **Names.** A zone is the name typed for it (`GF_Office_1`, from its layer) plus its place in the list (`_0` … `_11`); a surface is `zone:f<n>` with n the face's number in the split solid, a window `zone:f<n>:w<k>`. 102 of 106 surfaces follow the face numbers exactly; the office's four split floor pieces come out in another order, so matching should go by geometry, not number.
- **Settings once stored as binary, now read from the components.** A zone's setting holds: Constructions by surface class (roof, facade, slab, partition, external floor, ground slab, ground wall, internal mass) with adiabatic switches; Loads from the template "90.1-2019 MediumOffice – OpenOffice" (ASHRAE 90.1-2019, DOE prototype schedules `OfficeMedium BLDG_OCC_SCH` etc.: 0.0565 people/m², 1.2 met, 10.33 W/m² equipment, 6.57 W/m² lighting, CO₂ 3.82e-8 m³/s·W); Conditioning (setpoint schedules, fresh air 2.36 L/s per person + 0.305 L/s·m², enthalpy heat recovery); Infiltration (0.025 ach, and an airflow-network crack coefficient of 0.001); the tilt thresholds above. The Ideal Air Loads system overrides it: heating and cooling off (free-running), mechanical ventilation on the occupancy schedule, natural ventilation by buoyancy and wind, opening above 25 °C, outdoor air 10–27 °C, at most 90% humidity.
- **The per-zone schedules.** `MechVentAvail_<zone>` is the occupancy schedule; `HeatAvail_`/`CoolAvail_` are always on (the system switches them off); `NatVentAvail_<zone>` is worked out from the weather file: on in the hours whose outdoor air is 10–27 °C and at most 90% humidity (8,642 of 8,760 hours agree, the rest at the limits). So those schedules depend on the weather file the model was made with.
- **Windows (CS Window settings).** Operable area 0.8; and airflow-network settings, unused in this run (the `.epJSON` has no AirflowNetwork objects): a venting setpoint of 20 °C, discharge coefficient 0.65, temperature control, an availability schedule, and an optional array of wind pressure coefficients. So ClimateStudio can write an airflow network itself, which gives the comparison run planned above (item 4, next).

- **ClimateStudio's own airflow network (3 Nov).** Its run settings (CSEnergyModelSettings) have an AirflowMode: Simple (the examples), AirflowNetwork, or AirflowNetworkWithCP. Example\_02 run for 9–15 July in AirflowNetwork mode (`runs/cs_afn`, with the network's outputs requested through the Model Maker's IDF input) writes: cracks on walls only (42: each shared wall once and the 12 facades; none on floors, ceilings or roofs), 0.001 kg/s at 1 Pa, exponent 0.65, from the zone's infiltration setting; each window a simple opening, discharge coefficient 0.65, closed leakage 0.001, opened to 0.8 under temperature control with a minimum venting factor of 0.3; no interior doors; and the building taken as square and facing north (long-axis azimuth 0, side ratio 1) for the wind pressures, where the tool measures the footprint. The tool now solves a model that has its own network with that network (`modelNetwork`: its cracks, openings and wind set-up, no doors added). Against this run it first differed by 6.9% on window flows: the steps where its solver had converged matched to 0.00%, and the difference was all in 72 of 1,008 steps where it had not (rooms with only small wall leaks beside offices with dozens of open windows). Judging each Newton step by the absolute imbalance over all zones, with up to 500 iterations, brings it to **0.023% on windows and 0.115% on leaks**, 4 steps unconverged, 0.7 ms a solve; the tool's own week is unchanged (0.000%). A rerun of ClimateStudio's model with EnergyPlus's default tolerances changed nothing, so its looser tolerances were not the cause.
- **The library (3 Nov).** ClimateStudio's libraries exported as JSON to `A2\ClimateStudio library export` (outside the repository; for comparison only, not to ship): ASHRAE 90.1-2019 non-residential and residential, NECB 2020 both, DOE Reference Buildings, the glazing library and the user library. Two cautions: its CSV writers are developer leftovers that write to a fixed folder on another computer, and exporting empties ClimateStudio's library in memory for the rest of the session (a model then fails to write its IDF), so export in a session that will be closed afterwards.
- **A first test model (3 Nov, built, not yet run).** A two-storey pancake, 20 × 10 m, 3.5 m storeys, one zone per floor, four 2.0 × 1.6 m windows on each long side and one 1.5 m window at each end, sill 0.9 m; Example\_02's OpenOffice template, free-running system and window settings; built from a script (`cs_pancake.py`, kept with the session's scratch files) as ClimateStudio components with the geometry inside the definition. It classifies as 8 facades, 1 floor and 1 ceiling between the storeys, 1 roof, 1 ground floor, 20 windows. Two things the script has to set that a new component does not: the boundary object's kind (a field `Type`, GROUND or ADIABAT, adiabatic by default), and the current Run component rather than the file's older one. Its Simple and AirflowNetwork weeks are to be run in a fresh session (see the library caution); they are the reference for the tool's own pancake massing.

For the tool's own model: split shared faces by what they touch, classify by tilt at 45° and 135°, take ground contact from the user rather than from height, keep facades gross with windows as subsurfaces, name `zone:f<n>` / `zone:f<n>:w<k>`, and work natural-ventilation availability out from the weather file's temperature and humidity limits.

**Stages:**

1. **Editing an imported model (started 30 Oct, on Example\_02).**
   - Zone labels in the 3D view: a label selects the whole zone (highlighted) and opens its settings; a click on a wall, floor or roof selects that surface and opens its menu.
   - Assemblies: a surface's construction can be swapped or edited (layers, materials, thicknesses); shared walls and slabs keep their partner's reversed construction.
   - Zone settings: occupancy (people per m², schedule), lights, equipment, outdoor air, infiltration, natural ventilation controls.
   - Windows: dragged across their wall, and pushed or pulled at sill, head and jambs, from the shading tool's window pop-up (Edit window in 3D), without its shading devices. The pop-up also sets the window type and opening amount, with Apply to all sides and Apply to all levels.
   - Occupancy shown: each zone's schedule through the day, and the people in the rooms at the hour picked.
2. **Masses and planes from scratch:** box masses and floor plates drawn in the tool, split into zones and matching surfaces, written to `.epJSON`, run in EnergyPlus and checked against the same building made in ClimateStudio.
   - **2a. Pancake massing (built 3 Nov).** New massing in the Model bar: storeys of rectangular floor plates, one zone each, as the shading tool's massing: height, width, depth and offsets per storey (Storeys above match), a window array on each side set out by number or by spacing (width, height, sill, fill width, fill height; All sides; Storeys above match), a window dragged in the view broken out of its array with the size and place given it (Rejoin puts it back), and the whole building turned. Set-backs and overhangs split the plates into floor and ceiling pairs, roofs and exposed floors. Written by `src/model/massing.js` as a ClimateStudio-style `.epJSON` (its names, gross facades, _FLIPPED assemblies, a wind object per window and a stack object per zone, natural-ventilation hours from the weather file, free-running ideal loads with outdoor air, office loads and schedules from public DOE prototype values); a change to the massing rewrites the geometry as one undoable edit and keeps the assemblies, loads and settings changed since. The two-storey test building (`tools/write_massing.mjs`) runs in EnergyPlus 23.1 with no severe errors. Option 2 of the test-model question: test models are written this way and run in EnergyPlus directly, ClimateStudio's run component not being scriptable.
   - **2b. Next:** storeys split into several zones (partitions, interior doors from the tool's own), zones over several storeys (double height, atria), window-to-wall ratio windows (ClimateStudio's "Uniform"), ground and adiabatic boundaries set by hand, plates turned one by one, the massing saved with the model, and the figures typed on the drawings rather than in the table.
3. **Openings and doors placed directly**, replacing the tool-added interior doors where the model has its own.

## Workflow and constraints

No ClimateStudio license is available, so validation works only from the two runs already provided, and the project moves between computers on a removable drive with GitHub as the shared copy.

| Constraint | Consequence |
| --- | --- |
| ClimateStudio licence regained (30 Oct) | ClimateStudio is a validation reference only, never a dependency. New test models aimed at single strategies (atrium, stack, cross ventilation, double height) can be run in it and compared with the tool's own model of the same building; ClimateStudio's network-mode run and an Intersector test set (how it splits and classifies surfaces) are possible again. Files from it stay out of the public repository. |
| Project on a removable drive | Everything lives under `E:\ARCH 540`. Files shared in this chat are in `E:\ARCH 540\A2`; treat that folder as read-only reference data, except the repository folder `A2\natural-ventilation-visualizer` and two session files beside it: `A2\SWITCH_MACHINE.md` (read before moving the drive; records the handoff state) and `A2\SESSION_CHECK.md` (read when starting on a computer; checks and fixes the setup, records each machine's status). Both stay local and are rewritten at every switch and check. |
| Several computers | The code repository sits on the drive and is pushed to GitHub, so any computer can continue. |
| Context does not travel | This plan is exported to `PLAN.md` in the repository; Claude Code reads it at the start of each session. Decisions made later are added to it. |
| EnergyPlus is the reference engine | EnergyPlus 23.1 (free) must be available on whichever computer runs the alignment tests, on its internal drive (it crashes when run from the exFAT project drive). With a GPU, pixel-counting shading reproduces ClimateStudio's solar exactly; zone temperatures still differ slightly between computers (see EnergyPlus foundation). |

**Machines and accounts.** Two Windows computers with Rhino 8 and Claude Code: a desktop with an NVIDIA GTX 1080 Ti and a laptop with a GTX 1660 Ti Max-Q. Both GPUs allow EnergyPlus's pixel-counting shading (so ClimateStudio's solar results can be reproduced exactly) and browser GPU computing. GitHub user `willemgirard03`; the repository will be public, suggested name `natural-ventilation-visualizer`. Because it is public, course-provided models and results stay out of it: the code refers to files in `A2` by path. A permissive code license such as MIT suits a public tool; choose it during setup. No Carbonfly (LGPL) code is copied, only published values.

**First Claude Code task: set up the repository (done 20 Oct).** The repository is `E:\ARCH 540\A2\natural-ventilation-visualizer`, inside `A2` rather than beside it; only this folder is published, and the rest of `A2` stays local and read-only. It is public at https://github.com/willemgirard03/natural-ventilation-visualizer under the MIT license, with a `.gitignore` that excludes EnergyPlus results, Rhino/Grasshopper models and archives. Commits use the GitHub noreply email. The drive records no file ownership, so each computer needs `git config --global --add safe.directory "E:/ARCH 540/A2/natural-ventilation-visualizer"` once (adjust the drive letter), plus `gh auth login`. Checked on the laptop on 20 Oct (`SESSION_CHECK.md`). There the name and noreply email are set in the repository's own config, because the laptop's global identity is used by other projects. The original steps:

1. Install Git and create a GitHub account (or sign in).
2. Create the repository folder on the drive, e.g. `E:\ARCH 540\natural-ventilation-visualizer`, separate from `A2`.
3. Add `PLAN.md`, a short `README.md`, a `.gitignore` and a license file.
4. Bring in the work from this chat: the 2D prototype (`section-airflow.html`), the ClimateStudio inspection scripts (`cs_desktop_kit`), and the EnergyPlus comparison script (`compare_eso.py`).
5. Keep large files out of the repository. GitHub rejects files over 100 MB, and the results folders hold a 984 MB shading file and 40–150 MB `.eso` files. The repository refers to them by path in `A2` instead; only small test inputs (`.epJSON`, weather files) may be copied in.
6. First commit and push, then a quick check that a second computer can clone it.

**Then phase 2,** starting with the automated alignment test: run EnergyPlus on the Example\_02 `.epJSON`, compare with ClimateStudio's `.eso`, and report the result. This repeats the sandbox test on your own computer. **Done 20 Oct on the desktop:** passed for Example\_02 and, ahead of schedule, for Example\_01; see EnergyPlus foundation.

**Running EnergyPlus on each computer.** The master copy is `E:\ARCH 540\tools\EnergyPlus-23.1.0` (the portable zip, 635 MB unpacked), but EnergyPlus cannot run from the exFAT drive, so each computer runs a local copy at `C:\EnergyPlus-23.1.0`. Only what a run and the Python API need is copied: the top-level program files, `pyenergyplus` and `python_standard_lib`, about 125 MB, taking about 5 seconds. Examples, documentation and pre/post-processors are left out, because the desktop's C: drive has only about 8 GB free. `tools/run_alignment.py` makes this copy itself the first time it runs on a computer that lacks it, and checks the build before every run; `--energyplus` or the `EPLUS_DIR` environment variable point it elsewhere. Large outputs (`.eso`, the ~1 GB shading CSV, which the script deletes unless `--keep-shading` is given) are written to `runs/` on the project drive, which Git ignores.

**On the laptop, once:** set the Git name and email (`git config --global user.name` / `user.email`, as on the desktop), install the GitHub CLI and sign in (`winget install --id GitHub.cli -e`, then `gh auth login --hostname github.com --git-protocol https --web`), trust the repository folder (`git config --global --add safe.directory "E:/ARCH 540/A2/natural-ventilation-visualizer"`, adjusting the drive letter), run `git pull`, then `%USERPROFILE%\.rhinocode\py39-rh8\python.exe tools\run_alignment.py example02`. The first run copies EnergyPlus to C:; a pass on the laptop also shows how close a third computer comes.

## Designing with people, furniture and loads (planned 26 Nov)

User feedback (26 Nov): the tool shows air moving through empty rooms. To design with it, people need to place the things that make the heat: people, furniture with its equipment, lights, and ceiling fans. They need to see comfort where people actually sit.

**Direction: system-less buildings.** The tool narrows to buildings that run without mechanical systems, like the 2226 buildings (Emmenweid 2226 is the bundled example). Rooms are heated and cooled only by people, equipment, lights, the sun through the envelope, and window operation, plus ceiling fans where placed. HVAC is not modelled now, but nothing below should rule it out later.
- **Consequence for reruns:** ClimateStudio models keep ideal-loads units that supply mechanical outdoor air even when their heating and cooling are off (see Thermal gains, CO2 per zone). A system-less rerun removes them, so windows are the only fresh air. This is to be a visible setting, not a silent change: switching it off turns the units back on.
- **The rule that runs through it all:** EnergyPlus stays the heat balance; the tool only places the heat. Each kind of load (people, equipment, lights, fan motors) is counted from what the person draws, written to EnergyPlus as the room total its objects expect (People, ElectricEquipment, Lights), and placed by the tool where it is drawn. The room's even correction (METHODS.md section 7) should shrink as more heat is placed.

### 1. Occupancy in zone settings

- **Occupancy type:** a list from Vancouver Building By-law 2025, Table 3.1.17.1 (Occupant Load). The table gives **area per person (m²)**, so the occupant load is the floor area divided by it. A 25 m² classroom at 1.85 m² per person holds 25 / 1.85 = 13.5, rounded up to **14 people**, not 25 × 1.85.
  - Rounding up is the tool's assumption; the table does not say how to round.
  - Other values in the table: offices 9.30, assembly with non-fixed seats and tables 0.95, standing space 0.40, dining 1.20, reading rooms and lounges 1.85, laboratories in schools 4.60, dormitories 4.60.
  - Clause 3.1.17.1.(1)(c) allows a room designed for fewer people when that is shown. So the count is editable, and the code figure is a starting point (it is a maximum for exits, not a typical day).
- **What follows from the count:** "seats remaining" for furniture (section 3), and each type's preset configurations (section 2).
- **Schedules:** the occupancy schedule decides how many of the people are present at the hour shown. Seats are filled at random but repeatably: the same hour always shows the same people.

### 2. People: Add crowd

- **Add crowd:** a box drawn in plan opens a pop-up with the number of people (or a density), standing or sitting, the schedule and the activity. People are scattered in the box:
  - at least 600 mm from any wall;
  - never overlapping, with a minimum spacing between bodies (Poisson-disk sampling; about 0.6 m between centres for a standing crowd, from the table's 0.40 m² per person standing);
  - grouped or spread as chosen.
- **Presets by occupancy type:** parametric layouts that fill a room to its occupant load: classroom rows, seminar U, meeting table, open-plan desk clusters, lecture rows, dining tables, lounge groups. Each has stated assumptions (desk sizes, aisle widths, circulation path clear of doors) shown in its tooltip.
- **Whole-room occupancy still works:** a room with an occupancy type and no crowds drawn uses a preset, or spreads its people evenly as now.
- **To EnergyPlus:** the room's people, summed from its crowds and seats, written as its People count. EnergyPlus spreads them evenly, as it always does. The tool keeps their positions for the room air.
- **In the room air:** each person is a heat source the size of a body (about 0.45 × 0.3 m, 1.2 m tall seated and 1.7 m standing), giving the air EnergyPlus's convective share of their heat (Thermal gains; item 3 of the EnergyPlus switches). Each also breathes CO₂ at head height. This replaces spreading people's heat through the 0.1–1.8 m layer, and is where local warmth and stale air around groups will show.
- **Metabolism:** activity level in met per crowd (seated quiet, typing, standing, walking), from the ASHRAE 55 / ISO 7730 tables. 1 met = 58.2 W/m², about 104 W for a seated adult (Thermal gains). It drives heat, CO₂ and comfort.
- **Figures:**
  - low-poly, with a sitting and a standing pose, and a walking animation for people moving between seats and doors when the schedule changes;
  - small ambient motions (shifting weight, turning heads, gestures) so a held hour is not frozen.
  - **Reference needed from you:** a style reference, or a rigged low-poly model you have the rights to. Otherwise the tool builds a simple mannequin itself. A loaded model needs three.js's glTF loader (part of three.js, no new dependency) and a licence check of the model.
- **Thermal camera view:** people, surfaces and air shown as an infrared camera would.
  - Skin is about 33–34 °C and clothing about 28–31 °C, so on the cut's legend (typically 19–23 °C) every body saturates. The camera view therefore uses its own fixed range (about 15–37 °C) and an ironbow-style palette, with its own legend, applied to everything shown, not mixed with the air's legend.
  - Body surface temperatures come from the comfort model (section 6).

### 3. Furniture

- **Add furniture** opens a library as a sidebar on the left of the views, in tiles or full screen. Items are dragged into a plan, or clicked and then placed with a second click.
- **Items:** desks, meeting tables, classroom tables, benches, lounge seating, counters; and storage (shelving, cabinets), which holds no one.
- **Seats set the size.** Each item has a number of seats, and the size follows unless overridden. Examples (assumptions, to be checked against a reference):
  - 1 person: a shallow, narrow desk (about 1200 × 600 mm);
  - 4 people: two each side, wider and deeper (about 1600 × 1400 mm);
  - a meeting table grows in length about 600–700 mm a seat.
- **Edit dimensions:** grips on the item's edges and typed figures. These work as Edit window in 3D did, and that code still exists (`app/winedit.js`, after the facade-windows skill): edge grips, typed figures and a gumball for free items.
- **Arrays in two dimensions:** as the window arrays (count or spacing, drag to renumber), with a second direction, and handles on the array's box to resize it. Arrays respect walls, the 600 mm clearance where it applies, and door swings.
- **Seats remaining:** with the room's occupant load set, a counter shows seats placed against the load, so furniture can be laid out until everyone has a seat.
- **Populating:** once seats are placed, people fill them at random by the schedule (section 1).
- **In the room air:** at 0.5 m cells, desks and tables are thin plates that the grid cannot hold, so they block no air. Tall, solid pieces (shelving, cabinets, high counters) can mark cells solid. This is the tool's own rule, flagged as such.

### 4. Equipment

- Equipment load is a property of furniture: each desk can carry a computer or other electronics, with a wattage.
- Drawn as simple objects on the desk surface, giving their heat at desk height.
- **Equipment load remaining:** as seats remaining, against the zone setting's equipment load.
- **To EnergyPlus:** the room's total as ElectricEquipment, with EnergyPlus's radiant and latent fractions. The convective share goes to the room air.

### 5. Lights

- **Lighting load remaining:** the zone setting's total lighting load (W or W/m²) against the lights placed, as with seats.
- **Each light has a wattage**, as people have a metabolism. Each has default sizes, can be resized, and has 2D arrays.
- **Variants:**
  - ceiling (recessed or surface);
  - suspended (a height below the ceiling);
  - floor lamps (on the floor, a head height).
- **To EnergyPlus:** the room's total as Lights, with its return-air, radiant and visible fractions. The convective share is placed at the fitting's height in the room air.

### 6. Comfort

- **Measured where people are:** at each person, or at points on a cut, from the room air's local air temperature and air speed, and EnergyPlus's mean radiant temperature and humidity. The MRT is the zone's mean until a local MRT exists, and the readout says so.
- **Metrics:**
  - PMV/PPD (ISO 7730, ASHRAE 55), with the met and clo of each crowd. Clo by season or schedule: about 0.5 summer, 1.0 winter.
  - The ASHRAE 55 elevated air speed method (SET): still air underestimates comfort when air moves, and air speed is what natural ventilation and fans change.
  - Optionally, the ASHRAE 55 adaptive model for naturally ventilated buildings, which fits system-less buildings.
- **EnergyPlus counterpart:** EnergyPlus computes zone PMV (Fanger) and SET (Pierce two-node) from the People object's met, clo and an air speed. The tool's local figures should be checkable against EnergyPlus's zone figures with the same inputs: a switch, by the EnergyPlus-versus-own rule.
- **Sources to read before building:** ASHRAE 55 (its normative PMV and SET code) and ISO 7730.

### 7. Ceiling fans

- **Placing:** fans placed and arrayed like lights, each with a diameter, a mounting height and a speed setting (air delivered, and motor watts, from the fan's rating).
- **In the room air:** realistic as a momentum source, not as blades. CFD practice for fans and diffusers that are too small to model is a disc of cells that pushes the air (an actuator disc), sized so the air through it matches the fan's rated flow. At 0.5 m cells a 1.3 m fan is 2–3 cells across, enough for:
  - the downdraft column;
  - its spread across the floor;
  - the return up the walls;
  - the higher air speeds that comfort (section 6) needs.

  It cannot show blade swirl or the profile just under the fan. 0.25 m cells near fans would help, and the numerical smearing (METHODS.md) widens the jet.
- **Sources:** published actuator-disc and momentum-source studies of ceiling fans, to be found and read; none cited yet.
- **To EnergyPlus:** the motor's watts as equipment heat. EnergyPlus's well-mixed rooms have no air speed, so a fan's cooling shows only in the tool's comfort figures and in EnergyPlus's comfort outputs when given an air speed.

### 8. Fresh air without systems (discussed 26 Nov)

**Templates from ASHRAE (read 26 Nov).** The user supplied two ASHRAE documents (kept outside the repository):
- **ASHRAE 62.1-2013 with Addendum p (2015), Table 6.2.2.1 (Minimum Ventilation Rates in Breathing Zone).** Each occupancy category gives:
  - a people outdoor-air rate Rp (L/s per person);
  - an area outdoor-air rate Ra (L/s per m²);
  - a default occupant density (people per 100 m²);
  - an air class.

  Examples: office space 2.5 / 0.3 / 5 per 100 m² / class 1; conference/meeting 2.5 / 0.3 / 50; classrooms (age 9 plus) 5 / 0.6 / 35; lecture classroom 3.8 / 0.3 / 65; corridors – / 0.3 / – . These become the occupancy presets, with the source shown.
- **ASHRAE 55-2010 with Addendum g, Table 5.2.1.2 (Metabolic Rates for Typical Tasks)**, from the ASHRAE Handbook – Fundamentals. Examples: seated quiet 1.0 met, typing 1.1, standing relaxed 1.2, walking about 1.7, filing standing 1.4. These become the activity presets for people (section 2).
  - The standard's rules carry over: groups with different activities are not averaged into one rate; a person's activities may be time-averaged over an hour or less; PMV does not apply above 2.0 met.
- **ASTM D6245** (CO₂ as an indicator of ventilation) is not available, so it is not used.

**Two head counts, two purposes.** Vancouver's Table 3.1.17.1 gives the most people a room may hold, for exits. ASHRAE 62.1 gives a default design density, for ventilation. Offices differ by about two times: Vancouver gives 9.30 m² per person, about 10.8 per 100 m², against ASHRAE's 5 per 100 m². The tool shows both; which one sets the default count is an open question below.

**Fresh air.** EnergyPlus, not the tool, decides when windows and doors open. The control program runs each timestep (as the gradual opening does now).

1. **People's share by CO₂.**
   - Windows open in proportion to how far the room's CO₂ is above its limit. Rooms without windows open their doors the same way.
   - Each room's limit comes from its ASHRAE rate and design head count by the steady-state balance: outdoor CO₂ + people × CO₂ per person ÷ (Rp × people + Ra × area). This is a standard mass balance; it does not replace the standard. ASHRAE 62.1 names CO₂ sensors among the ways to reset ventilation to the number of people present (Addendum p, Section 6.2.7.1).
   - EnergyPlus already carries CO₂ between rooms through every door and crack. So air from a stale room does not lower a room's CO₂, and opening a door to it does not count as fresh air.
2. **The floor-area share (Ra × area), by a second tracer.** CO₂ cannot see it: people do not make it.
   - ASHRAE requires it whenever the room is in occupied mode, even with CO₂ control (Addendum p, Section 6.2.7.1.2). Note H would let it fall to zero when occupancy sensors show the room empty, but Vancouver excludes both that exception and Note H (VBBL 6.3.1.1.(2)(a)). So in Vancouver it applies through all occupied hours.
   - **The tracer (agreed 26 Nov):** EnergyPlus's generic contaminant, given off in each room at a rate in proportion to its floor area. The rate is scaled so that a room receiving exactly Ra × area of outdoor air settles at a level of 1.0.
     - This is ASHRAE's rate put in a form a controller can act on each timestep. It is not a prediction of real pollutant levels, and it is shown as "share of ASHRAE's area rate met", never as a concentration.
     - Like CO₂, it travels between rooms with the air, so air from a stale room does not count as fresh.
     - It lags changes as CO₂ does; in steady state it equals the outdoor-air check below.
   - Windows (and doors of rooms without windows) open when either tracer is over its limit.
   - **Check:** each room's actual outdoor air from the network's flows, against Ra × area. Air arriving through other rooms counts only by its share of outdoor air.
3. **Exhaust where a code expects it.** Toilets (and other air class 2 or 3 rooms, such as kitchens) get a small exhaust fan. Its air is replaced through cracks and doors from neighbouring rooms, so air flows into toilets, not out. ASHRAE's air classes say the same: class 2 air may not be moved into class 1 rooms.
   - EnergyPlus models this in its airflow network (`AirflowNetwork:MultiZone:Component:ZoneExhaustFan` with `Fan:ZoneExhaust`). The tool's network adds the same fixed outflow.
   - The rates come from ASHRAE 62.1's exhaust table (Table 6.5), which is **not in the supplied addendum**. Until it is supplied, the rates are editable figures, not presets.
4. **No mechanical supply in system-less buildings.** The ideal-loads units (mechanical outdoor air at outdoor temperature, heat recovery off) are removed in system-less reruns.
   - Mechanical supply returns only as a future option. It would be balanced supply and exhaust with heat recovery (an HRV or ERV), modelled with EnergyPlus's ideal-loads outdoor air with heat recovery on (its sensible and latent effectiveness fields).
   - Supply without heat recovery would bring cold outdoor air straight in during winter, so the tool would not offer it alone.

**Vancouver's ventilation requirements (VBBL 2025, Book I, Section 6.3, supplied 26 Nov):**
- **Three routes to outdoor air** (6.3.1.1.(2)): ASHRAE 62's Ventilation Rate Procedure (Section 6.2, without the 6.2.7.1.2 exception and Note H), its Indoor Air Quality Procedure (6.3), or its **Natural Ventilation Procedure (6.4)**, not for residential occupancies. A system-less building takes the third route.
  - Section 6.4 of ASHRAE 62.1 is not in the documents supplied. From memory, and to be checked against the text, it sets geometric rules: an opening area as a share of the floor area, a maximum distance from openings, and rooms without windows ventilated through permanently unobstructed openings to an adjoining room. If that is right, doors that close would not count, and the tool should check those rules as well as simulate.
- **Exhaust** by ASHRAE 62.1 Section 6.5 (6.3.1.1.(3)): toilets need it.
- **Makeup air** (6.3.2.8): an exhaust system needs provision for makeup air. Air brought straight from outdoors into occupied rooms in winter must be tempered. Makeup drawn from neighbouring rooms, as planned for toilets, is not air straight from outdoors.
- **Filters:** the "Cleaning Devices" article in 6.3.2 requires the required ventilation to come through a system with MERV 13 filtration (ASHRAE 52.2) before outdoor air enters occupied spaces. Windows cannot filter. How the City applies this to the Natural Ventilation Procedure cannot be told from the excerpt; it is an open question.
- **HRVs** of 25–200 L/s follow Subsection 9.32.3 (6.3.1.4).

**Compute time.** Not noticeable:
- EnergyPlus's CO₂ balance is one more number per room per timestep, and the control program a few lines per room.
- The tool's room air already carries CO₂, so no new field is needed there.
- The outdoor-air check is a balance over the network's rooms, taking microseconds.
- An exhaust fan is one more fixed flow, in the network and on the grid's faces.

### Demo draft (built 26 Nov)

Drawing tools only, for showing the idea; nothing here is written to EnergyPlus or given to the room air yet, and the pop-ups say so. The steps below still stand; this draft is a head start on parts of steps 2 and 4.
- **People** (Create ▸ People): a box dragged in a plan is filled with people, 600 mm from the walls and 0.65 m (standing) or 0.85 m (seated) apart, scattered at random but repeatably (Shuffle for another scatter). As many as the room's own density gives for the box, editable. Seated, standing or mixed; activity from ASHRAE 55's metabolic rates, giving each person's heat and the crowd's. Low-poly figures on chairs or standing, with small idle movements; drawn in plans as circles (seated with the chair behind). In 3D they show whole through clipping planes.
- **Lights** (Create ▸ Light): clicked into a plan; ceiling, suspended (0.7 m below the ceiling, on cables) or floor lamp; wattage, size and a 2D array (number and spacing each way, along the building's axes). Hung under the room's ceiling build-up. Drawn in plans with the luminaire cross.
- A zone's info lists the people and light wattage drawn in it.
- **27 Nov, the drawing tools filled in:**
  - People's boundary: Rectangle (Shift: square), Ellipse (Shift: circle), Lines (Chain on: one outline, closed on the first corner or Enter; off: separate lines, made into a boundary once they close a loop) or Pick walls (a room's walls). Drawn along the plan's right and up, so along world or building north as the plan shows it.
  - Spread (gathered at the middle to throughout) and Seed (another arrangement); Shuffle picks a seed.
  - Selected in a plan: grips on the outline (corners, edges, a polygon's points), a gumball (arrows along the plan's axes, a square for a free move, a round grip to turn it; 50 mm and 5° steps, 15° with Shift).
  - Lights: a click places one, a box dragged makes an array. Each way it is set out as a window array is (the facade-windows skill): by Number (spread evenly over the box) or by Spacing (as many as fit), justified Start, Centre or End. Bracketed like a window array: a dotted line, ticks, `6 lights` and `@ 1800 mm`, each dragged along it (the number adds or takes away fittings at the same spacing; the spacing widens or closes them) or clicked and typed (a number sets it out by number, a spacing by spacing). The array holds at its justification as it changes, and its gumball stands there. Edge grips stretch the box.
  - (28 Nov) People's boundary settings are a bar at the top of the active view, as Wall's and Roof's; the number of people in the pop-up is dragged left or right (one undo step a slide).
  - (28 Nov, later) Light arrays: one Set out for both ways; a length grip at each end of each bracket (the other end held) in place of the box's edge grips; the box drawn only while selected, a fitting picked to select the array; a fitting dragged sets the spacing as a window of an array sets its pitch (the length kept), and wins over the plan's box selection. Gumballs (arrays and crowds) are the floor gumball used for storeys, along the array's or boundary's own axes; clicking an arrow types a move, the arc a turn. People: a Centre toggle draws a rectangle or ellipse from its middle (two clicks).
  - (28 Nov, third round) People: Lines and Pick walls gather loose lines together (Pick walls lights the wall surface under the pointer and puts a line on it; clicked again, takes it off; it never closes a boundary by itself). Enter makes the boundary of the area the lines enclose (`regionOf`: ends joined within 5 cm, lines split where they cross, lines left hanging and lines across the area ignored; loops nested alternate in and out, so a loop inside another is a hole, as a floor around a core). Shown filled while drawing. A crowd's boundary and count are drawn only while it is selected; a click on one of its people selects it. Light: a Light bar at the top of the view (type, wattage, set out by spacing or number for the next array). Array grips: the bracket ends' grips are drawn (they were missing), and a corner grip where the brackets meet sets both lengths (the far corner held; Shift: only the way moved most); a fitting dragged sets both spacings at once (Shift: only the way moved most). Confine to zone(s) (the light pop-up): the zones picked in a plan of the array's level keep its fittings, the rest are left out of it; Enter keeps them, Clear gives the whole array back.
  - Every change is one undo step (Ctrl+Z). Ctrl+C / Ctrl+V: the copy follows the pointer into any plan (any level) until a click places it; Enter or a right click pastes it in place on the level of the plan last pointed at. Everything of Populate selected is copied together, as it lies (8 Dec); an array that would overlap another is not placed. Alt held while dragging a gumball's arrow or square: a copy goes with the pointer (ghosted) and the one dragged stays (8 Dec). Moved or copied, an array goes where the pointer does, over other arrays (only their members can clash, not their boundaries); members that would overlap another's are lit red, and let go there it settles where it was last clear. Carried into another zone, its parent becomes that zone (8 Dec).
  - In 3D, people and fittings are drawn over the cuts' fills (a second pass through the stencil buffer), and are not cut by clipping planes: each shows whole until all of it lies beyond a plane.
- Roofs are shown and edited only in the plans of their eave and ridge levels (27 Nov).
- Kept beside the model in the page: not saved with the model, and gone when another model is opened (`src/model/occupancy.js`, `app/occtools.js`, `app/occupancy3d.js`).

### Next round: libraries, layouts, options and snapshots (agreed 27 Nov)

**What is drawn is not kept in EnergyPlus.** People, furniture and lights are drawn for the room air and counted for EnergyPlus: each zone's totals (people, lighting watts, equipment watts, per area where EnergyPlus wants it) are written to its People, Lights and ElectricEquipment objects at a rerun. The objects themselves live only in the tool's own files.

**People's boundary (built 27 Nov):**
- **Edit boundary** (the crowd's pop-up): the People tool opens again with the crowd's own lines, including lines that crossed it or were left hanging. A line under the pointer is taken off with Delete; Lines and Pick walls add more; Enter makes the boundary again (one undo step). Esc turns to selecting: click a line (Shift: add), drag a selected line to push or pull it square to itself (the lines meeting its ends stretch with it; 50 mm steps), click it to type a distance (out from the area positive), Delete takes the selected ones off; Lines or Pick walls draw again. Esc again leaves the boundary as it was.
- **Tab in Pick walls** cycles what a click takes: the wall under the pointer; its run (walls in line with it, through any junction, and around a corner where no other wall meets it: an L is followed, a T stops it); the walls of the zone on the pointer's side.

**Built 27 Nov (furniture round):** Modelling has a Populate group (People, Light, Furniture). The library sidebar opens with Light or Furniture, or with a light or piece of furniture selected: tiles drawn as in plan, a click picks what is placed next (named in the tool's bar), the picked preset's figures below (name, sizes, wattage, seats and sides, spacings), Duplicate, and Delete for a preset made here and unused. Lights and furniture carry a copy of their preset's figures and follow every change to it (one undo step). Furniture: chair, desk and meeting table, with chairs at the seats (one side, two, or four with the ends), arrays as lights', Confine to zone(s), drawn in plan and 3D. Pop-ups: the preset (switch or Duplicate for this one alone), its figures (linked), Edit dimensions (edge grips on one member and its width and depth to type: the preset's sizes). The library lives with the page: kept when another model opens, gone on reload until the project file. Boundary lines snap as Draw wall does (`app/snap.js`, shared with Draw wall). An imported model's plans open with the building's north up.

**Built 27 Nov (later):**
- **Buffer.** An array confined to zones keeps a member only when its whole footprint (a fitting's or table's outline with its chairs) lies over the zones' floors, at least the buffer in from their edges (the pop-up's Buffer, dragged or typed; a zone's floor pieces count as one floor). A crowd's Buffer replaces Spread: people are held that far in from the boundary, none taken away while they fit. People's 600 mm from walls now ignores the seams between pieces of a zone's floor.
- **Sidebar:** an array's spacing is its own (pop-up and brackets), so the library no longer shows spacings; new arrays start from the preset's.
- **Reflected ceiling plans:** each plan is in the view list again as its ceiling plan ("Level 2 ceiling plan"): the drawing halftoned, ceiling and suspended lights drawn and edited there. In a plan those show only while selected; floor lamps, people and furniture stay in the plan.
- **Filling:** Populate's Full / By schedule. Full shows every seat taken and every crowd whole. By schedule shows, in each zone, round(places x the zone's occupancy schedule at the hour shown) of its places (furniture's seats and crowds' people), the lowest fixed ranks, redrawn as the hour changes. Seats are taken by seated figures (the furniture's own chair). A zone's info gives its places, seats and how many the schedule has there now.
- **Buffer line:** a selected crowd's or confined array's buffer is drawn as a grey dotted line inside its boundary or zones (`insetLoops`: each edge moved in, corners mitred).
- **No overlaps:** arrays on one layer (overhead lights; furniture and floor lamps) may not overlap. A drag (ends, corner, a member, the figures, the gumball) stops at the last state that overlapped no more than at its start; a number typed or slid that would overlap is lowered until it does not; other figures, moves and turns that would are refused (a message says so). An array is not placed, nor pasted, where it would overlap another; one already overlapping (drawn before this rule) can only be brought clear, never further in. The pop-up's number and spacing inputs went (they are on the brackets in the view); Set out and the justifications are buttons.
- **Boundary (28 Nov):** Light and Furniture bars have Box | Boundary. With Boundary the People bar's drawing settings show (titled Boundary) and the array is laid in what is drawn: along its main directions (a box's or ellipse's own; an outline's, the way most of its edges' length runs), its box the boundary's extent, kept within it as Confine to zone(s) keeps one in zones (confine.shape; buffer and buffer line as for zones). The boundary moves and turns with the array, and goes with a copy; a copy confined to zones is freed of them. The pop-up shows Boundary with Clear.
- **Edit boundary for arrays (28 Nov)** replaces Confine to zone(s): the light's or piece's tool opens set to Boundary with the lines of its boundary (or of its box), to edit as a crowd's (Delete, draw, pick walls, take zones; Esc to select lines); Enter keeps it, the array laid along it again. The pop-up holds only the array's own settings (set out, justification, boundary with Clear and Edit boundary, buffer, totals, Edit in view, Delete); its preset, sizes, wattage and seats are the sidebar's. With a light or piece selected, a tile picked in the sidebar makes it of that preset, and Duplicate gives it the copy.
- **Drawing boundaries (28 Nov, later):** a rectangle or ellipse by clicks: a corner, then the opposite corner (press and drag still works). 3 point: a corner, the next corner (its first side at any angle), then the far side (with Centre: the middle, the middle of a side, the width). Snap (on by default) snaps every click and drag as Draw wall does, rectangles and ellipses included; off, the pointer (Shift still 45° steps). Plans' Layers has Zone names, on or off, with an opacity figure to drag or type.
- **Landing page (28 Nov):** the page opens asking where to start: open or drop a model (.epJSON, .idf, .3dm), draw from scratch (a new massing, Draw wall on in its Level 1 plan), or an example (the bundled ones, the example massing, the Rhino example). File offers the same afterwards. Plans open with the building's north up for every model (massings too) unless a plan chooses another. Boundary snapping takes the walls and what is drawn (ends, middles, square onto, on) and lines up only with drawn points, along the plan's right and up as shown; Shift's 45° steps are from them too (snap.js options axes and alignTo; Draw wall keeps its own rules).
- **3D view (28 Nov):** the legend under it keeps only colour scales (surface colours, CO₂, occupancy, pressure, cut and particle gradients, weather hours, geometry faults); the wind rose's speeds and this hour's wind show in a tip on pointing at a petal or the arrow. Each Labels box in Layers has its own opacity figure (sky, sun, selection preview, wind rose). The sky starts with only the sun, its paths and the compass (hour lines, rings and meridians off). The wind rose starts off; this hour's wind is a gust blowing from a cloud (the cloud the handle, dragged round for direction and in or out for speed), shown with or without the rose (Layers: Wind rose ▸ This hour's wind). Dropdown menus taller or wider than the window are held within it and scroll.
- **Zone** in boundary drawing (People, Light, Furniture): click zones to take them, Enter makes the boundary the outline of their floors joined (holes kept: the office around its core).
- Window pop-up: the Opening text read the angle back from the free share of the opening, which a wide sash reaches before its travel ends (100% and 90° shown with the slider at a quarter); it now reads the slider's own amount where one is set.
- Plans turned to building north keep the view's frame square (its edges were drawn turned).
- Not done: the project file and autosave; design options; snapshots. Pop-ups live in the 3D view's panel, so with no 3D view showing they do not appear (as before).

**Library sidebar:**
- Light, and a new Furniture command, open a sidebar on the left of the views with the presets as tiles. Each preset holds its sizes and wattage. Presets are linked, as in the shading tool: changing one changes every placed copy; Duplicate makes a variant. Edit dimensions (a button in the view) gives the selected item's grips and typed figures.
- Starting presets (the tool's own defaults, editable):

  | Preset | Size | Other |
  |---|---|---|
  | Ceiling light | 600 × 600 | 30 W, 1.8 m spacing |
  | Suspended light | 1200 × 200 | 40 W, 700 mm below the ceiling, 2.4 m spacing |
  | Floor lamp | Ø 400, 1.6 m tall | 20 W, 3 m spacing |
  | Chair | 500 × 500 | seat 450 high |
  | Desk | 1200 × 600, 740 high | 1 seat, 1 side |
  | Meeting table | 2400 × 1200 | 6 seats, 2 sides |
- Seats and sides: 1 side (one long side), 2 (both long sides) or 4 (the ends too). A table grows about 700 mm a seat along a side unless sized by hand. Chairs are drawn at the seats.
- Desk and table arrays work as light arrays: brackets, number or spacing, end and corner grips, a member dragged, Confine to zone(s).
- **Templates tab (8 Dec):** the space uses and assembly sets (the zone pop-up's two template lists) as rows in the library, with a search (any words of a name or group). A row clicked goes to the selected zones; dragged onto a zone in a plan or in 3D, to that zone, or to all the selected zones when dropped on one of them. The selected zones' own are outlined. Selecting a zone leaves the library on this tab.
- **Carrying the library between sessions:** three layers.
  1. The bundled defaults (the table above), in the repository, so every copy of the tool starts with them.
  2. Your own presets, kept automatically in the browser's storage (IndexedDB). This is per browser on one computer (each browser profile its own), not per person and not by IP address: the tool has no accounts, and GitHub Pages serves files only, with nowhere to keep anyone's data. A browser keeps it per site, so the local tool and the GitHub Pages copy keep separate libraries, and clearing site data empties it. Libraries that follow a person between computers would need sign-in and a server (for example a small hosted database), a later choice.
  3. Export library / Import library as a file, for moving to another computer or handing a class a library. A project file (below) also carries copies of the presets it uses, so it opens complete anywhere.

**Target and measured (agreed 28 Nov; replaces the first idea of filling seats):**
- **Target:** the zone's settings: its people (density × floor area), lighting power and equipment power. The target decides what is seen while configuring: at the hour shown, round(target × the zone's occupancy schedule) people are present (Full: the whole target).
- **Measured:** what is drawn within the zone's floor (each seat, crowd person and fitting counted in the zone it stands in): its people (places) and lighting watts. The measured loads are what EnergyPlus gets at a rerun, so the drawing does change the simulation. Where nothing of a kind is drawn in a zone, measured is its target, and its pop-up says that no such loads are modelled.
- **Remaining:** a zone's pop-up shows target, measured and the difference; a light's, piece's or crowd's pop-up shows the same for the zone(s) it stands in.
- **Who sits where:** of the people present, places are taken seats first (each piece of furniture filling whole before the next: a meeting table is in use or not; desks one by one), then crowds' places, each in a fixed random order, so the same hour shows the same people and none move as more arrive. More present than places: the rest are unplaced (their heat spread evenly in the room air). More places than present at the target: spare seats, shown.
- **To EnergyPlus:** a zone with people drawn gets its People object(s) set to that count (the schedule and activity kept); with lights drawn, its Lights set to that power. A People or Lights object shared by a zone list cannot be set for one zone: the rerun keeps its target, and the pop-up says so.
- **Occupancy schedule editor:** the occupancy schedule opens into its own pop-up: each day profile it uses (a weekday, a weekend...) as 24 bars, 0.00–1.00, each pushed or pulled up or down, typed, or slid; Duplicate and New; beside them, the number of people each bar gives at the zone's target and at its measured count.
  - *Built (28 Nov – 3 Dec):* in the zone pop-up and the Zones window, under the schedule picker (no pop-up of its own); the bars fill the width, the pop-up resizes; the hour picked darker with a dot.
  - *Stage 1, built 3 Dec:* a week strip (Sunday to Saturday and holidays, each with its profile drawn small) for the week schedule the day picked falls in; the chosen day's profile as the bars; **Applies to** ticks: ticking a day gives it this profile, unticking gives it a copy of its own; a profile no week uses any more is taken out.
  - *Stage 2, built 4 Dec (src/model/schedrules.js, app/schededit.js):* the schedule is the tool's own rules, written as EnergyPlus's Schedule:Year, Week:Daily and Day:Hourly at every change and read back from them for a model opened (one rule per profile and period, joined; the profile on most days the default). Cards, highest first: a profile and either *Repeats* (day circles, every N weeks counted from the week of its From date, From and To; a range may run across the new year) or an *event* (dates picked on the calendar: a click a day, a drag a run). A higher card takes the days it shares with those below; each card says on how many days it applies and how many a card above covers ("never applies" when none); the Default card, last, takes the rest. New events go to the top, new rules under the events; cards reorder by their grip. The year calendar (a column a week) colours each day by its profile; for the chosen card, days outside its dates faint, days it takes outlined, days a card above takes from it hatched; dragging sets From and To. Rules are kept in the model as the tool's own object type (NVV:ScheduleRules), so they undo with it, and are stripped from exports and runs (export-epjson.js stripToolData).
  - *4 Dec, after review:* the cards are called *schedules* (+ Schedule, + Event) and are named: a name typed, else one suggested from the days (Weekdays, Weekends, Saturdays, Event; Tab takes it); the Default card renamable too. The year strip is gone: dates are picked on a month calendar that opens from a card (From / to on a repeating schedule, + Dates on an event, each run of dates a chip with ×): two months at a time, each day tinted by the schedule that takes it; the first click opens the range, which follows the pointer until the last day is clicked (Esc starts again); the year is changed there. Schedules read from EnergyPlus get ids from where they came (p0, e0), so a card chosen is found again before it is first edited.
  - *5 Dec:* the words: a *schedule* is what a zone's people, lights or equipment follow (a Schedule:Year); it is made of *calendars* (the cards: when; + Calendar, + Event) each giving a *profile* (a day's 24 hours: how much). The month calendar shows one month (‹ › round the year; Year ‹ ›). Profiles with ClimateStudio's random ids are shown by a name from the schedule using them and its days ("OfficeMedium BLDG_OCC_SCH · Saturdays", those of people, lights and equipment first); a profile's name box renames it everywhere, Name its profiles names them all at once. Lighting and equipment schedules have the same editor, under their pickers in Loads: one editor shows at a time (occupancy at first; Edit schedule on another opens it there), in watts at the target and as drawn.
  - *Calendar year:* a typical weather year has none of its own (the Vancouver CWEC file's months come from twelve years), so the year is chosen (‹ ›; at first the latest year whose 1 January falls on the RunPeriod's start day) and its weekday written into every RunPeriod's start day; changing it rewrites every schedule kept as rules (events stay on their dates). EnergyPlus's year has 365 days: in a leap year 29 February is left out.
  - *Special days:* dates EnergyPlus treats as holidays or custom days (RunPeriodControl:SpecialDays) are read as events, and each is written as a period of its own whose every slot names its profile, so the run matches the calendar. Weather-file holidays (when the RunPeriod uses them) are not read yet.

**Typical and Max (agreed and built 5 Dec; replaces Target, Measured and Who sits where above for people):**
- **Typical** is a zone's people from ASHRAE 62.1's default density (a typical figure) or typed; **Max** its occupant load from the VBBL table (a maximum, for exits) or typed. With no Max, Max is Typical. Max under Typical is flagged ("under Typical").
- **The occupancy schedule runs 0 to 2 on a scale of its own for each zone:** 0 to 1 is a share of Typical; 1 to 2 is the way from Typical to Max. Typical 20 and Max 40 at 1.5 give 30; Max 30 at 1.5 gives 25. The editor draws 1 to 2 shorter above a heavier 1.00 line and labels the people at each line (typical, max).
- **Drawing seats does not set the people:** Typical and the schedule decide how many are present; places drawn only decide where they are. More present than places: the rest are unplaced (counted, their heat spread in the room air). *(Changed 7 Dec: where any places are drawn, they cap the people each hour, below.)*
- **Fill priority:** every furniture array and crowd has a priority in its zone (1 to the number of arrays there; furniture 1, crowds 2 at first). Strict tiers: priority 1 takes people until full, then 2, and so on. Arrays in one tier fill equally full by share of their places (largest remainders for the rounding); within an array, one table fills whole before the next, desks one by one, a crowd in its fixed order.
- **Parent zone:** each array and crowd belongs to one zone (the zone under it when drawn; changed in its pop-up). It is kept within that zone's floor (members over its edge left out) and only that zone's people fill it. While it is drawn the zone is lit with its name in the note. One moved wholly out of its zone, so nothing of it shows, lights that zone's outline in orange and its own box faint, and is picked inside the box. Spanning zones was considered: the one case (an open plan split into core and perimeter zones) is two arrays.
- **To EnergyPlus:** the zone's first People object gets the peak (the people at the schedule's highest value), the others 0; where the schedule goes above 1 the zone gets a copy of it ("name (zone)") rescaled to people(v) / peak, so each hour EnergyPlus has the same people as the plan. Lights are still what is drawn.

**Arrays are their boundaries (agreed and built 5 Dec; replaces Box | Boundary, the array box and its grips):**
- Every array of lights or furniture is laid in a boundary (a rectangle, ellipse or outline). Its box is always the boundary's extent along the boundary's main direction (a rectangle's or ellipse's own; an outline's, the way most of its edge length runs); its members fill it, both ways, at its spacing (as many as fit) or number (spread over it), justified start, centre or end, and only those wholly inside it (less its buffer), over the building's floor and in its parent zone are kept.
- Drawing: Light and Furniture use People's ways of drawing a boundary (Rectangle, Ellipse, Lines, Pick walls, Zone) and **One**, a click placing one alone. One alone has no boundary; its pop-up's Array (or a number typed on it) makes it an array in a rectangle round three (or that many) along.
- Selected, the boundary is drawn dotted and edited directly: a rectangle's corners and edges, an ellipse's four grips (width and height), an outline's corners and the middle of each edge (pushed or pulled square to itself; crowds' outlines too). The brackets keep the number and spacing figures, dragged or typed, but no grips of their own. The gumball moves and turns the boundary and the array together. Edit boundary redraws it from its lines. With nothing showing, the boundary is drawn orange and picked inside.
- Justification in an ellipse or outline is along the boundary's box: start packs the grid against one side of the box, where the curve leaves least room, so centre is the useful one there.

**Ribbon, the Openings library and the opening factor (agreed and built 5 Dec):**
- Modelling's groups: **Draw** (Wall, Zone, Roof), **Openings** (Window, Door, Airflow path, and a small button opening the library at Openings), **Populate** (People, Furniture, Lights, each drawing what the library has picked, and a small button opening the library at Populate). Populate's Full / By schedule is gone: who is present is always the zone's Typical and Max on its schedule at the hour shown.
- The library has two tabs, Populate and Openings. Openings holds window types (Casement, Awning, Hopper: size, sill, sash) and door types (Door, Double door: size), each with a **maximum opening factor**; a tile clicked places that type (Window and Door in the ribbon place the type last picked). A placed one keeps its type; a window's or door's pop-up picks another, or the model's own. Types live for the session (not yet in a project file).
- The Opening slider is a share of the maximum opening factor, 0 to 1 (METHODS.md), so it can no longer turn a sash past the angle that already frees the whole opening.
- Doors are drawn grey (#6E6E6E in 3D, #3A3A3A for the leaf in plans) and keep their angles through an edit: they swing only when opened or shut.
- A boundary's grips snap to the walls of its level (within 8 px), its side or corner put on the wall's line; the figures of a bracket running up the sheet stand beyond it, clear of the edge's grip; nothing under the pointer is lit while a grip is dragged.

**The library changes what is selected; Assemblies in the library (agreed and built 5 Dec):**
- With an array, a piece or light alone, or a crowd selected (no tool on), a tile of its kind gives it that item instead of drawing a new one: an array keeps its boundary, set-out, justification and parent zone and takes the preset's spacing (by number it keeps its number); a crowd takes the posture and its activity. One undo step.
- With one selected, the preset's Duplicate is **Save as new**: a copy with the array's spacing as laid out (an opening's: its size), given to the selection alone; the preset stays as it was.
- Window and door types have their size: a type given to a window or door (a tile, or its pop-up's Type, the two kept in step) sets its sash, maximum opening factor and size, centred where it is (a window on the type's sill; a massing's window: its side's array). A door the tool adds keeps its size.
- The library follows the selection when it is open: an array, crowd or light at Populate, a window or door at Openings, a wall, roof or floor at Assemblies, the selection's item lit.
- **Assemblies** is the library's third tab, in place of the Materials and assemblies window's: Walls, Roofs, Floors (each assembly by the surfaces using it most; unused, by its name) and Glazing, each a tile drawn in section with its R and thickness; the one selected or last clicked opens below with its section and layers, its name, Duplicate (a copy with materials of its own; given to the selection when it has this one) and, unused, Delete; New assembly under the tiles. A tile clicked with a surface or drawn wall selected gives it that assembly (glazing to a window); with nothing selected, a wall's starts Draw wall with it. Settings has Assemblies (the library at that tab) and **Materials**, now a window of its own, each material with Duplicate.

**The library always beside the views; Max typed three ways (agreed and built 6 Dec):**
- The library has no close button and the ribbon no small buttons opening it: with a model it is always there, open or folded to the side (its ‹ and ›). A tool with things in it opens it at them: Window and Door at Openings; People, Furniture and Lights at Populate; Wall at Assemblies. The ribbon's Assemblies opens it at Assemblies, and folds it again. Its right edge drags to make it wider or narrower (190 px to half the window, kept in this browser); the views beside it follow.
- (Replaced the same day by New, below.) A window or door without a type lit the type it was like.
- A zone's pop-up: **Typical** (its list: Custom or ASHRAE 62.1) and **Max** (Not set, Custom or VBBL 2025), each with Number, Density and Area each indented under it. Any one of Max's three typed sets the others from the floor area; the number is kept, with which was typed (outlined). Empty: not set, Typical's figures shown greyed.
- Folded, the library reads **Library** (not its tab).
- Windows and Doors each end in a **New** tile (dashed): a type not saved yet. A window or door without a type (the model's own, from before the types) lights New when selected, and New's settings are filled from it (its size, a window's sill and sash, its maximum opening factor); Save makes them a type and gives it to the selection. New clicked over ones that have a type fills it from them too; with nothing selected, from the type placed next. Saved with nothing selected, the type is picked to place next.
- **Many selected** (windows, doors, crowds, arrays, lights): each one's type is lit in the library, and the settings pane opens with their number and, for the tab's kinds, how many and which types (one type: its settings below; mixed: none). A tile clicked gives its type to all the selected of its kind, in one undo; New saved gives its type to all the selected of its kind.

**Assembly types, the layer list and the library's templates (agreed and built 6 Dec):**
- Each assembly has a **Type** (its settings in the library): Exterior walls, Interior walls, Roofs, Interior floors, Exposed floors, Ground floors - ClimateStudio's construction types. It only sorts: the library's sections, and the assembly lists (a wall's or roof's pop-up, a zone's classes, Draw wall's), grouped by type with the surface's own class first. Any opaque assembly can go on any wall, roof or floor; glazing stays apart (EnergyPlus refuses a glass layer in an opaque surface, and a wall's layers in a window). Without a type set: the class of the surfaces using it most, else its name (METHODS.md).
- Any assembly's tile opens it below to change or duplicate. While drawing walls, any opaque tile draws them of it; with a surface selected, gives it to the surface; with nothing selected, an exterior or interior wall's starts Draw wall.
- An assembly's layers are a list dragged by each layer's handle (⠿), each with ✎ (its material in Materials, lit) and ×, and New layer under it (the up and down arrows gone); in the library and in a surface's pop-up alike.
- **Templates**: the Assemblies tab's "From the library…" brings in any of 492 assemblies and 217 simple glazings read from ClimateStudio's library export (generic, the user library, ASHRAE 90.1-2019 and NECB 2020 by climate zone, the DOE reference buildings by climate zone), with their materials and type; Materials' "From the library…" any of 347 materials (100 mm thick). They are the tool's own copy (src/model/cs-library.js, made by tools/cslibrary.mjs): ClimateStudio is not needed.
- Not taken from the export: its 96 spectral glass panes and gases (no layered glazing editor, and no assembly there uses them), its zone construction sets (ASHRAE, NECB and DOE, one per building type and climate zone), its schedules and space-use templates.

**Thickness in assemblies, glazing and door assemblies on types, searched templates (agreed and built 6 Dec):**
- The templates ship without the export's user library (a user's own assemblies, for testing only) and without ClimateStudio's own generic assemblies and glazing: 21 sets, 461 assemblies, 212 simple glazings (ASHRAE 90.1-2019 and NECB 2020 by climate zone, the DOE reference buildings by climate zone); the materials are the standards' files' (347).
- A layer's thickness is set in its assembly only: the Materials window has no Thickness column. A thickness typed takes a material the same but for being that thick, named by it ("Concrete 150mm", or "_0.15_" where the name carried metres): one already in the model, else the material changed and renamed when only that layer uses it, else a copy. A template material picked on its own comes in 100 mm thick, named so.
- A layer's row: handle, material, a short thickness box, ⧉ (another layer of it after this one) and ×; under the list, New layer and **Materials** (opens the window).
- A wall assembly's tile only opens it, like any other; it draws walls of it only while Draw wall is on (with a surface selected it is still given to it).
- "From the library…" is a search box: each typed word found anywhere in a name, its set or its type; the list shows up to 300 by set, the arrows move through it, Enter or a click brings one in (assemblies and glazing in the library, materials in the Materials window).
- Window types have a **Glazing** (the model's glazings) and door types an **Assembly** (any opaque one); "As each is" keeps each one's own. A type given to windows or doors gives them its glazing or assembly too, one placed takes it, and a change to it reaches every one placed of that type. On a massing it is kept with what makes the window (its array's side, the whole side) or the door; a door between rooms takes it on both sides.
- Glazing is taken as tested: its figures are not changed in the library or the Materials window (shown, greyed), and Materials makes no new glazing. Other figures: bring another glazing in from the templates.
- Doors placed by the tool are written as EnergyPlus doors with a construction (a type's, the model's door, or a 40 mm wood door); the interior doors the tool adds between rooms for the airflow are openings only, with no construction of their own.
- Next, asked for: zone assembly sets (one set of assemblies given to a zone's surfaces by class) and space-use templates (occupancy, ventilation, loads and schedules given to a zone), both from the export's zone templates, for imported Rhino models especially.

**Zone templates, the library dragged, glazing from the library (agreed and built 6 Dec):**
- A zone's **Assemblies** tab begins with its **Zone assemblies template**: the model's own sets, the tool's typical ones and the library's (123 from the export's zone construction templates, by set). Picked, it is given at once to the zone, or to every selected zone (no Apply, no Every zone). While what the zone has is still the set's, the set shows; changed, it reads **Custom · changed from** the set, with a name box and **Save** (saved as one of the model's own; left as the set's own name, that set takes the zone's and every zone of it follows). The model's own: its name to rename it, **Duplicate**, **Delete**; the library's: **Duplicate** (a copy of the model's own to change).
- Under it, every class of surface, each with a picture of the zone in section with the class drawn heavy: exterior walls, roofs, interior floors, ground floors, exposed floors, interior walls, ground walls. A class the zone has no surface of is shown greyed, with its pick kept for it and saved with the set.
- A zone's **Space use** tab begins with its **Space use template** the same way: the model's own or the library's 300 (ASHRAE 90.1-2019 and NECB 2020 space types, the DOE reference buildings' loads), giving people per m², lighting and equipment W/m², their three schedules and the outdoor air per person and per m². Given to a zone, its schedules come in as library schedules.
- A window type's **Glazing** lists the model's ("In this model") first, then every library glazing by set; picked, a library one is brought in. A door type's **Assembly** likewise lists the library's walls after the model's assemblies.
- A library tile clicked no longer starts a command: it opens below (or is given to the selection; while its kind is being drawn, drawn of it instead). Dragged into a view, it starts there: the next click places it, Esc stops.
- Dragged onto a thing it can be given to, a tile lights it as a hover does and, let go, gives it at once, with nothing selected first: a window type or a glazing to a window, a door type to a door, an opaque assembly to a wall, roof or floor (in a plan, a window stands for its wall too), a preset to an array or crowd of its kind. Let go over nothing it fits, its command starts as above.
- A glazing in the library shows its layers outside to inside with their thicknesses (glass and gas), greyed: not changed. A simple glazing is one layer with no thickness (EnergyPlus takes its U, SHGC and VT for the whole window).
- A type's Glazing or Assembly is a search box as the library's own: "As each is", the model's, then the library's by set.
- Next (agreed 6 Dec): a Rhino massing given assembly sets and space-use templates, run in EnergyPlus; then the imported model populated with people, lights and equipment and run; then the analysis tools.

**Drag to place; the Rhino model with templates run (agreed and built 6 Dec):**
- A library tile dragged starts its command as the drag begins: over a view its preview follows the pointer (the window or door offered on the wall, the wall or boundary tool's cursor); let go, it is placed (the command's first click: a window or door put, a wall or boundary begun), the command left on for more (Esc stops). Over a thing it would replace, only that is lit (no other hover); let go, it is replaced and the command stops. Let go away from the views, the command stops.
- The library's tabs stay at its top as the tiles scroll; the tile open below is outlined; the library search lists each assembly's type and RSI (glazing: its U); a glazing is drawn in section (glass and gaps as thick as they are), read only.
- Tested: the Rhino example given an ASHRAE 90.1 CZ 5 assembly set and NECB 2020 Office (whole building) in the zone pop-ups, run for a year from the page (18 s, 0 severe errors), its results read in. Found and fixed: the windows' CO₂ limit took Sizing:Zone's outdoor air only, so a Rhino model (whose rates sit on its ideal loads units) and a space use's were passed over for office defaults.
- A fresh model (no results yet) runs a whole year only: the week run lays itself over results.
- The zone templates hold no glazing (ClimateStudio's construction templates have none): windows keep theirs (a type's Glazing, or the glazing tile dropped on them).

**Several zones at once; searchable templates; glazing in sets and copies (agreed and built 6 Dec):**
- Several zones selected: the pop-up shows the zone settings of the one selected first, titled "N zones selected" (no list of names). That zone is outlined strong, in plans and in 3D; the others lighter (plans: dashed). A field where the zones differ reads "varies"; clicked, it starts from the first zone's figure. Enter gives the field to every zone selected, as one undo step; Esc leaves them as they were (the zones stay selected). A list (a schedule, a template) is given on pick. Typical and Max: the field typed is held per zone (a density gives each zone that density, a number each zone that many people).
- The space use and zone assemblies templates are search boxes (any words of a name or group, as the library's search); the zone's own shows in the box (Custom while it no longer matches one). Space uses list their people, lighting and equipment.
- Assembly sets have a Glazing row, for the zone's windows (and an inside window's other side). The typical sets take the DOE reference buildings' 4C windows (the residential operable one for the wood frame set, the nonresidential fixed one for the others). A library set takes its standard's and climate zone's window, the operable one where there is a choice: this pairing is the tool's own (the export's zone templates carry no glazing). A set without a class (an own set saved before) leaves that class as it is and does not ask it of the zone.
- A layered glazing (glass and gas) stays read only; Duplicate makes the model's own copy, marked not tested (NVV:GlazingCopy). On the copy: each gap's thickness and gas (air, argon, krypton, xenon); panes added on the inside (up to four), taken out with their gap, moved out or in, swapped for another of the model's glass. A pane's thickness is not editable (its optical data were measured at it). EnergyPlus works out U and SHGC from the layers; the tool adds nothing up (a gap's resistance is not in proportion to its thickness).
- Follow-up (6 Dec): the other selected zones lit in 3D as the first is (walls drawn thick: their solids), lighter. Every list of eight options or more in a pop-up, the library or the Zones window opens as a search box over it (any words of an option or its group; nothing typed, the one it has is lit); the list underneath keeps its value and gets the change. Something selected in a view that the library holds (a surface's assembly, a window's type, an array's preset): its section opened and scrolled to, on its own tab. A glazing's tile is drawn in section, panes and gaps to thickness.
- Next (agreed 6 Dec): the imported model populated with people, lights and equipment and run; then the analysis tools.

**Populate into EnergyPlus: the rules (agreed 6 Dec):**
- A zone with nothing drawn uses its Typical, its space use and their schedules and profiles.
- **People.** The user always chooses Max (VBBL's occupant load, typed, or not set: Typical). *(Changed 7 Dec, with configurations:)* the schedule × Typical (towards Max above 1) says how many come; the places drawn (seats and crowds' places) cap that each hour, in the drawing and for EnergyPlus. Typical 20, 10 seats: 0.5 gives 10, 0.3 gives 6. The ones expected beyond the places are left out and the zone says so ("n more expected than places"). No places drawn: uncapped, none placed. Typical stays a design figure, unchanged by what is drawn, so a configuration with more or fewer seats only changes how many fit. More places than Max is fine: the places beyond Max are never filled.
- **Lights.** Typical is the space use's W/m² × floor area (the lighting power allowance): the user draws towards it. A zone's "As drawn" (off at first) gives EnergyPlus the fittings' watts in place of the template's, never more than Typical: that is the schedule's 1.0. Fittings over Typical are flagged and stay off. Each lights array has an on order (priority, as people's fill): order 1 comes on fully before order 2. **Dimming** (the zone's lighting setting; on at first): the arrays of an order dim together, evenly, so the lit watts are exactly the schedule's share. Off (switched): whole fittings come on in a fixed order, the arrays of an order taking turns; with As drawn, EnergyPlus gets the zone's own copy of the lights schedule rounded to whole fittings, so it has what the drawing shows.
- **Activity.** One per zone: Min, Typical and Max activity levels, each from a searchable list of baselines (ASHRAE 55's metabolic rates for typical tasks); its activity profile on the occupancy's scale (0 Min, 1 Typical, 2 Max). Not set: the model's own activity schedule. EnergyPlus gets the zone's activity schedule in W/person (its CO₂ follows, as EnergyPlus's is per watt of activity). Crowds no longer carry an activity of their own: they show their zone's.
- **Clothing** stays separate from activity (it follows season and dress, not effort): with the analysis tools, EnergyPlus's dynamic clothing model (ASHRAE 55) by default, or a value or schedule.

**Built (6 Dec):** the zone pop-up's Lights row has As drawn and Dimming; the budget shows Typical, Drawn (over Typical: flagged, stays off), Now and what EnergyPlus gets. A lights array has an On order. Each fitting is drawn as lit as it is at the hour shown (plans: its fill; 3D: between unlit and lit, in quarters). The zone's Activity section: Typical (not set: the model's), Min and Max, and a schedule (Typical all day, or one of the model's, edited with the schedule editor on the 0–2 scale in W/person). Crowds show their zone's activity; the library's people lose theirs. The lights, people and activity are written in the rerun and both exports (occApplyLoads). EnergyPlus runs on the Rhino test building and Emmenweid: 0 severe errors.
- Then (6 Dec): the tool's own CO₂ balance and the room air's CO₂ follow the people populated (Typical, Max, the schedule) and the zone's activity. "Typical all day" is a schedule at 1.0 (Activity typical all day), shown in the editor as a starting point: its first edit gives the zone a copy. Picking a schedule in a zone's pop-up opens its editor.
- Then (6 Dec): the room air's heat from people and lights follows what is populated too (zone totals, as EnergyPlus is given them); a populate edit solves the air again.
- Then (6 Dec, agreed): the room air's people and lights at their places. EnergyPlus and the balance keep the zone averages; the places only set how they are spread within the room. Each person present (seated or standing) gives an equal share of the zone's people heat and CO₂ in the cells of their column; each fitting lit its watts in the cell it hangs in; zones with nothing drawn keep the even spread. The activity list beyond the six read rates is to be checked against ASHRAE 55's table.



**Zone configurations and keyframes (agreed 7 Dec; configurations, keyframes and their EnergyPlus built 7–8 Dec, windows 8 Dec):**
- **A configuration** is one zone's people, furniture and lights saved under a name (occupancy.js: saveConfig, openConfig, overwriteConfig, deleteConfig, configStatus). It belongs to its zone and opens only there (reuse in another zone of the same shape: later). A light array belongs to the zone it is mostly over (it has no parent zone of its own).
- **The library** (Populate ▸ Configurations): the selected zones' configurations (a zone, or the zone of a surface, crowd or array selected), else every zone's, grouped under its name; each a plan thumbnail with its places and lights. A tile clicked opens it in its zone (what the zone held is replaced, one undo step); New saves the zone as it is. The one clicked opens below: its name, Save (made what the zone holds now) and Delete. The zone's open one is outlined; changed since it was saved, its name takes a *. A zone changed back to what was saved is no longer changed.
- **Saving is the user's:** configurations are saved apart from keyframes; to keep what a zone holds, save it before moving to another keyframe. A configuration can be opened again at any keyframe to override it.
- **Who is present is unchanged:** Typical and Max are the zone's, and the schedule gives how many are present; a configuration's places only decide where they are (Typical and Max, above).
- **Keyframes (built):** each zone has its own track of keyframes, each a date and hour pointing to a configuration and held until the next (before the first: the last, the year round). Changes made after a keyframe do not change it until it is keyframed again. Made with ◆ Keyframe in a configuration's pane or menu (it opens there if the zone holds another), ◆ Keyframe all in view, or the calendar's Keyframe selected and Keyframe all in view. A zone whose changes are not saved can be keyframed too: the keyframe keeps what the zone holds (a snapshot, `items`, no configuration); deleting a configuration turns its keyframes into snapshots. As the hour reaches another of a zone's keyframes, the zone opens its configuration; changes not saved there are replaced as one undo step, and a notice says so. Kept in the model's Populate record (`keys`). **EnergyPlus by keyframe (built 8 Dec):** a keyframed zone's year is split into spans, keyframe to keyframe; each span gets its own People (when the places differ between spans) and Lights object (when its lights are As drawn), with that span's peak and watts, on a copy of the schedule that is the span's own inside it and 0 outside (a Schedule:Year names at most 53 weeks, so one copy for the year is not possible; loads.js bySpans, spanCopy). The room air at an hour and the CO₂ balance use the places of the keyframe then.
- **The calendar (built):** Calendar beside the date (Environment), with ‹◆ and ◆› to jump; it stays open as you work. Week (each day a column, the weekday letter above its date), month and year (by month) views; drawn above the views' pop-ups. The zones shown (the selected zones, else all keyframed) share one lane: keyframes at the same hour are one mark, each zone's diamond stacked in it, so dragging one drags all; to edit one zone's, select only that zone first. Click, Shift (add), Ctrl (take out) and a box drawn over the marks (with Shift or Ctrl the same) pick keyframes; dragging moves those picked, Alt+drag copies them; Delete takes them out; Ctrl+A picks all. ‹◆ and ◆› jump to the previous and next keyframe (no Go to). A keyframe dragged to another date keeps its hour; in the week view it also moves within the day, an hour at a time. Double-clicking a date or a keyframe goes there.
- **Events and people in the calendar (8 Dec):** two toggles in its header. *Events*: the events of the zones' occupancy schedules (the zones selected, else every zone) as named bars over their days, each its own colour along a gradient, their days tinted; an event's bar clicked offers to keyframe the zones over it (the zones selected that follow its schedule, else the one that does): to what each holds now, or (one zone) to one of its configurations, at hour 0 of its first day, and back to the layout before it the day after it ends. Those keyframes stay tied to the event: moved or lengthened in the schedule, they follow; dragged by hand, the tie is let go. *People*: the people expected (schedule × Typical, to Max) against the places drawn then, the zones' worst, as a strip down each day (a week) or the day tinted by its worst hour (a month, the year): warm where more people are expected than there are places, cool where places are spare. The mouse wheel over the calendar steps the date by an hour, a day or a month.
- **Window keyframes (agreed and built 8 Dec):** each window's opening (a share of fully open) kept at an hour of the year, held until that window's next keyframe (before its first: its last). Kept in `occ.keys` beside the zones' own, as `{ zone, h, wins: { window: amount } }` (occupancy.js setWinKey, winKeyAt, winKeyHours), saved with the model, one undo step each. Made for every window (◆ Keyframe under Windows and doors), a zone's windows (its Ventilation: a Windows slider for all of them, "varies" where they differ, and ◆ Keyframe windows), some windows (a window's pop-up: those selected), or by the calendar's Keyframe with Windows ticked in its menu (Objects on, Windows off by default). The calendar's Windows toggle shows them (blue marks). They replace the old daily window keyframes (hour of the day, not saved).
  - **Priority:** a keyframe is a floor. The zone's venting ("Windows open above", and in a run without systems the fresh air by CO2 and area) may open the window further, to fully open, and as it lets go the window returns to the keyframe's opening. EnergyPlus: the keyframed window's surface Constant, its opening set each timestep by EMS to factor × max(venting, keyframe) (airflow-network.js windowKeyframes, keyframeVenting). A "kept shut" keyframe (the venting not allowed to open it) is a possible follow-up.
  - **By hand:** a window set by hand holds until the hour reaches its next keyframe, which lets it go (followWinKeys).

**Activity by people and furniture (agreed and built 9 Dec; replaces Min, Typical and Max on a 0-2 profile, and the same day's activity by configuration):** what people are doing belongs to them: each crowd its activity (its pop-up; the library's People set the next one drawn: seated, quiet or standing, relaxed), each piece of furniture its library item's (Desk, Chair, Meeting table: seated, quiet; duplicated for another, e.g. a Typing desk; set in the library or the array's pop-up, every array of the item following). No zone default: a zone with nothing drawn keeps the model's own activity. A zone's W per person is the mean of those present (seats fill first, so a standing group counts only once they are taken); EnergyPlus gets it hour by hour, so it changes with occupancy and at keyframes (a configuration's furniture and crowds carry their activities). The room air shares the people's heat by each one's watts; PMV on each figure is at their own activity. The zone pop-up's Configuration section lists the zone's configurations (another opens it) with Save (over the one open) or Save as new, and the W per person now. The model's own library items travel with its Populate record (a Typing desk in the populated example).

**Outdoor limits (9 Dec):** a zone's windows open for warmth only with outdoors between its minimum and maximum outdoor temperature (the model's, e.g. 10 and 27 °C), shown under Windows open above; applied in every run. Fresh air by CO2 and area opens them whatever the weather.

**Window reveals (agreed and built 9 Dec):** EnergyPlus runs get each outside window set back by its wall's thickness (glass at the inside face), so the reveal shades the glass. The model keeps its windows in the wall's plane. Display: with thickness off, Walls ▸ Reveals (on by default) draws the reveal standing out from the wall (the glass in the wall's plane); with thickness on, the walls draw it as before. Windows at (Display settings) sets the depth: the part of the wall outside the glass (interior face the whole thickness, centre half, exterior face none), drawn and given to EnergyPlus alike. Per window or per window type (library), with the inside part catching sun before the floor: to come with the sun patch.

**Sun patch (agreed 9 Dec, not built):** each window's direct sun (EnergyPlus's transmitted beam, per window) projected with its reveal along the sun onto its zone's floor; the floor's EnergyPlus mean surface temperature kept, the patch warmer by the sun it absorbs over the floor's surface heat exchange and its storage (ISO 13786 from the floor's layers), the rest of the floor cooler to keep the mean; sun not on a patch spread over the floor. It traces back in time: where the patch was in earlier hours stays warm, fading at the floor's own rate (ISO 13786's time constant). The floor's heat to the air moved onto the patch's cells, so a plume rises from it.
