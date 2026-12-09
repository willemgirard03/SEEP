# Seep

Seep shows how air moves through a building. Draw a massing or open your own model, put people, furniture and lights in its rooms, run it through the year in EnergyPlus, and watch the air come in, warm, rise and leave, in plan, section and 3D, with the comfort of the people in each room.

It is made for architects and architecture students working on natural ventilation: windows, stacks, atria and cross ventilation, early in a design, when the building can still change.

**Open Seep: <https://willemgirard03.github.io/SEEP/>**

It runs in the browser. Nothing is uploaded: your files stay on your computer.

## What it does

- **Opens your model.** EnergyPlus `.epJSON` and `.idf` files (ClimateStudio's among them) and Rhino `.3dm` files. Or draw a massing in Seep.
- **Models and edits the building.** Walls, zones, windows and doors in plans and 3D: push and pull, merge, align, roofs and cuts. Assemblies and space uses come from a library, dropped onto rooms.
- **Puts people in it.** People, furniture and lights are drawn into rooms. Each room has its typical and maximum number of people. Schedules say when the rooms fill, and layouts can change through the year: a workday, an open house.
- **Runs EnergyPlus.** A year or a week, with an airflow network through every window, door and crack. Windows open to bring in fresh air, by CO₂ and by the floor area's share. The results come back into the same model.
- **Shows the air.** Particles carried by the air inside the rooms, worked out on a 3D grid from EnergyPlus's flows and temperatures. Plans and cuts coloured by temperature or air speed. A wind rose from the weather file. A day played hour by hour.
- **Shows comfort.** People coloured by how comfortable they are, by the adaptive model or PMV, and moving as they feel: panting and wiping their foreheads when too warm, shivering and warming their hands when too cold.

How each of these is worked out, where the method comes from, and how it has been checked against EnergyPlus: [METHODS.md](METHODS.md).

Not in scope: HVAC design, energy compliance, or validated CFD. Seep is for seeing and comparing, early.

## Run EnergyPlus from the browser

Seep runs EnergyPlus on your own computer through a small launcher.

1. Install [EnergyPlus](https://github.com/NREL/EnergyPlus/releases/tag/v23.1.0). 23.1 runs models as they are; a newer version also works, with each model converted first, which adds about a minute.
2. Install the launcher (Windows): [SeepSetup.exe](https://github.com/willemgirard03/SEEP/releases/latest/download/SeepSetup.exe). It installs for you alone, with no administrator rights, and needs nothing else.
3. Press **Run** in Seep. The launcher starts by itself, and its window says **Live** while it links Seep to EnergyPlus.

The launcher is not code-signed yet, so Windows SmartScreen may warn the first time: **More info ▸ Run anyway**. A macOS launcher is planned.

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

## License

[MIT](LICENSE) © 2026 Willem Girard
