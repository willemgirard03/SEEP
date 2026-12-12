# Seep

[![Seep: people in a room and the air's temperature around them, in 3D. Click to watch the demo (8 min)](docs/demo.jpg)](https://drive.google.com/file/d/1rfyTRNhR3f0fmI-ol5vShm4N_eEqA-js/view?usp=sharing)

*[Watch the demo (8 min)](https://drive.google.com/file/d/1rfyTRNhR3f0fmI-ol5vShm4N_eEqA-js/view?usp=sharing)*

Seep is a tool for analysing how air and heat move through a building, inspired by Baumschlager Eberle's Haus 2226 in Lustenau, which keeps its rooms between 22 and 26 °C with no heating, cooling or mechanical ventilation. You design the space use, how the rooms are set up through the day and the year, and the natural ventilation strategy, and Seep shows the air and temperature flowing through them, in plan, section and 3D, from an EnergyPlus model.

Building without conventional mechanical systems means fewer moving parts: fewer points of failure and less maintenance. It also lets the construction and its materials do the work, used more efficiently and with intent.

Seep is designed for architecture students early in a design, when the building can still change, and can be used by professionals.

**Open Seep: <https://willemgirard03.github.io/SEEP/>**

It runs in the browser. Nothing is uploaded: your files stay on your computer.

## What it does

- **Opens your model.** EnergyPlus `.epJSON` and `.idf` files (ClimateStudio's among them) and Rhino `.3dm` files. Or draw a massing in Seep.
- **Models and edits the building.** Walls, zones, windows and doors in plans and 3D: push and pull, merge, align, roofs and cuts.
- **Assemblies and materials.** Walls, floors and roofs from a library of assemblies, dropped onto rooms; each face's materials, and how much thermal mass is exposed to the room.
- **People, lights and furniture.** Drawn into rooms, each room with its typical and maximum number of people and its space use. Schedules say when rooms fill and lights are on, and layouts can change through the year: a workday, an open house.
- **Runs EnergyPlus.** A year or a week, with an airflow network through every window, door and crack, and no heating or cooling unless you add it. Windows open for fresh air by CO₂ and by the floor area's share. The results come back into the same model.
- **Air flow.** Particles carried by the air inside the rooms, worked out on a 3D grid from EnergyPlus's flows and temperatures; plans and cuts coloured by air temperature or speed; a wind rose from the weather file; a day played hour by hour.
- **Heat flow.** Each surface's temperature through the day, the heat gained from sun, people, lights and equipment, and where it goes.
- **Comfort.** People coloured by how comfortable they are, by the adaptive model or PMV, and moving as they feel: panting and wiping their foreheads when too warm, shivering and warming their hands when too cold.

How each of these is worked out, where the method comes from, and how it has been checked against EnergyPlus: [METHODS.md](METHODS.md).

Not in scope: HVAC design, energy compliance, or validated CFD. Seep is for seeing and comparing, early.

## Run EnergyPlus from the browser

Seep runs EnergyPlus on your own computer through a small launcher.

1. Install [EnergyPlus](https://github.com/NREL/EnergyPlus/releases/tag/v23.1.0). 23.1 runs models as they are; a newer version also works, with each model converted first, which adds about a minute.
2. Install the launcher (Windows): [SeepSetup.exe](https://github.com/willemgirard03/SEEP/releases/latest/download/SeepSetup.exe). It installs for you alone, with no administrator rights, and needs nothing else.
3. Press **Run** in Seep. The launcher starts by itself, and its window says **Live** while it links Seep to EnergyPlus.

The launcher is not code-signed yet, so Windows SmartScreen may warn the first time: **More info ▸ Run anyway**. A macOS launcher is planned.

## Look around on a phone or tablet

The examples open on phones and tablets too: orbit, pan and zoom with your fingers, move cuts and clipping planes, read a cut's data with a tap, change the date and hour, and play the day. Changes that would need EnergyPlus to run again are turned off there. A tablet in landscape gives the most room.

## Computers and browsers

Seep is built and tested in Chrome and Edge; current Firefox and Safari should work. Running EnergyPlus needs the launcher, which is for Windows only for now: macOS and Linux may not yet be supported. There, opening models, editing them and looking at results works in the browser, and runs need the local runner from the Developing section below.

## Try it without a model

The start page has examples, among them a Rhino model already filled with people, furniture and lights. File ▸ New massing starts from nothing.

## Developing

Needs [Node.js](https://nodejs.org) 22 or later. There is no build step: the page is plain JavaScript modules.

```
npm test        # the tests
npm run serve   # serves Seep at http://localhost:8000/app/import.html and runs EnergyPlus for it
```

| Path | What it holds |
| --- | --- |
| `app/` | The page: views, modelling tools, people and furniture, schedules, the room air's worker |
| `src/model/` | The model: reading and writing EnergyPlus files, massings, edits, occupancy, the airflow network, results, comfort |
| `src/solver/` | The airflow network solver, the 3D room air grid and the particle tracer |
| `tools/serve.mjs` | The local runner: serves the page and runs EnergyPlus |
| `tools/launcher/` | The Windows launcher and its installer (`node tools/launcher/build.mjs`) |
| `tests/` | Automated tests, including checks against EnergyPlus's own results |
| `METHODS.md` | Every method, its source and how it was tested |
| `PLAN.md` | Decisions and what was built when |

## Credits

- [EnergyPlus](https://energyplus.net), the U.S. Department of Energy's building energy simulation program (NREL, LBNL, ORNL and others): Seep writes its models for it and reads its results back. Its object and field definitions are included under its licence ([src/model/ENERGYPLUS-LICENSE.txt](src/model/ENERGYPLUS-LICENSE.txt)).
- [three.js](https://threejs.org) for the 3D views, [rhino3dm](https://github.com/mcneel/rhino3dm) (Robert McNeel & Associates) for reading Rhino files, and [polygon-clipping](https://github.com/mfogel/polygon-clipping) for plan geometry, all MIT licensed.
- The schedules in the library: the ASHRAE 90.1-2019 prototype buildings (PNNL) and the DOE commercial reference buildings (NREL, PNNL and LBNL), from the example files EnergyPlus ships with.
- Assemblies, materials and space uses by standard (ASHRAE 90.1-2019, NECB 2020, the DOE reference buildings), read from a ClimateStudio library export: names and values only.
- Weather: Vancouver's CWEC 2020 typical year (Environment and Climate Change Canada), and typical years at 1 °C and 2 °C of global warming (National Research Council Canada, 2022).
- The 2226 idea: Baumschlager Eberle Architekten, Haus 2226 (Lustenau, 2013).

## License

[MIT](LICENSE) © 2026 Willem Girard
