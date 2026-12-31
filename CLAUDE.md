# Seep: working notes for a new session

Seep (the natural ventilation visualizer) shows how air moves through a building from an EnergyPlus
model: it opens .epJSON, .idf and Rhino .3dm models or a massing drawn in it, models and edits the
building, and runs EnergyPlus and its own room air. Read this first; read PLAN.md (decisions, what
was built when) and METHODS.md (every method and its source) only for the part you are changing.

## Working fast

- **One request at a time, smallest change that does it.** Don't add tools or options that weren't
  asked for; name follow-ups instead.
- **Checking a change.** A small fix: `npm test` (node's runner, ~150 tests, a few seconds) and the
  user looks in their own browser pane. A risky change (geometry, the solver, a new tool): check it in
  the browser with the test hooks below, in a **background tab** (the user works in the pane's front
  tab), and reset any viewport size you set.
- **Test hooks:** on localhost the page has `window.__seep` (app/devhooks.js). Points are model plan
  coordinates in the active plan view; each action returns the notes drawn then. A whole check is
  one or two `javascript_tool` calls:

  ```js
  const S = __seep;
  await S.open('Emmenweid'); await S.view('Level 1 plan');
  await S.tool('wall');
  const c = S.centre('GF_Office_2_1');
  await S.click([c[0] - 2, c[1] + 2]);
  await S.move([c[0], c[1] - 3], { shift: true });   // -> { notes: ['5195 mm | 276°', ...], tool }
  await S.lib('furniture', 'desk'); await S.drag([c[0] - 4, c[1] + 2], [c[0] + 4, c[1] - 2]);
  S.state();   // { tool, selected, undo, last: 'array of furniture drawn', zones, notice, ... }
  await S.undo();
  ```

  Also `select(['Room A', 'furn:1'])`, `pops(false)` (pop-ups hidden: in a small window they cover
  the plan), `key('Escape')`, `cursor()`, `notes()`, `zones()`, `surfaces({ zone, type })`,
  `wallMid(name)`, `screen(p)`, and `__seep.app` (tools, view, model, massing, occ). Hidden tabs, and
  the pane's background tabs (which say they are visible but get no frames), get their animation
  frames on a timer there, so no workaround is needed. Don't emulate a viewport size in a background
  tab: the hooks hung there. Pointer events sent to `window` itself (not an element) throw in the
  page's own pointermove listener; send them to an element, as the hooks do. Clicks land on whatever is
  drawn at the point; one covered by a pop-up or the library throws, naming it.
- **Servers:** `.claude/launch.json` one folder up has `natvent` (port 8000) and `natvent-2` (8010),
  both `tools/serve.mjs`; the app is `/app/import.html`. Examples are on the landing page;
  `S.open('populated')` opens the Rhino example already set up (assemblies, space uses, Max, people
  (a Typing desk, standing groups: activity is each person's), furniture and lights), made by `node tools/populated-example.mjs`. It opens with a year of EnergyPlus results,
  `data/rhino/pancake-slab populated.eso` (listed in data/index.json; .eso files are ignored by Git):
  run in the page (Run ▸ whole year, Windows: As in results, weather gw1.0: data/weatherfile-fsstat-typical-year-gw1.0-1108395.epw, the examples' own but Emmenweid's, which is the TDY; last run 10 Dec, with the tool's EMS programs (fresh-air control, the door keyframe) and the heat balance outputs) and copied from
  runs/live. Run it again whenever the example is made again.
- **Patching big files:** prefer Edit; for many replacements write a Python script to the scratchpad
  and run it (heredocs inside heredocs fail in this shell).

## Rules the user has set

- Commit or push only when asked. This **is** a git repository (F: needs a `safe.directory`
  entry, already in the global git config; a tool may report "not a git repository" anyway). The last
  commit is 25 Nov 2026; much since then is uncommitted.
- The tool never mentions the course, its lectures or ARCH 513. ASHRAE and VBBL documents stay out of
  the repository (names and values with citations only). ClimateStudio is a one-way, optional source;
  the tool never depends on it. Never commit anything from `F:\ARCH 540\A2` outside this folder.
- METHODS.md gets a row for each simulation, geometry or data method added or changed: what it does,
  its source (read or not), "own" where it is the tool's own, and how it was tested. UI changes don't.
- Where the tool's own method has an EnergyPlus equivalent, prefer EnergyPlus's and flag "own" ones.
- The UI follows the A1 v9 Solar Shading Explorer (skill `shading-tool-ui`): explanations in hover
  tooltips, not hint text; short plain labels; figures typed on the drawings.
- Colours in the UI are never true to life: every Colour by (and any view mode) is either data along a
  gradient (palette, range, Sync, caps, as the cuts have) or categories each given its own colour spread
  along a gradient palette. Shadows multiply the colour beneath, never lighten it.
- Words in the UI: a *schedule* is made of *calendars* (cards: when) giving *profiles* (a day's
  hours); never "rules" (the code's schedrules.js keeps that name inside).
- Downloading anything needs the user's yes (file, source, size).

## Where things are

| File | What it holds |
| --- | --- |
| app/import.js (≈5,900 lines) | the page: loading, selection and pop-ups, undo, views, Populate, the tools' callbacks (`tools = new ModelTools(view, {...})`, `imported: {...}`) |
| app/modeltools.js | the modelling tools (wall, zone, push, align, merge, seam, roof, cut...) in plans and 3D |
| app/occtools.js | People, lights and furniture tools: boundaries, arrays, Edit boundary |
| app/planedit.js, app/workspace.js | plan views: drawing, picking (`pickAt`), grips; the views' layout |
| app/objlib.js | the Populate library sidebar |
| src/model/massing.js | massings (the tool's own model) and their edits |
| src/model/editgeo.js | edits of an imported model's own surfaces; every edit ends in `finish()` (weld, rematch, closed check) |
| src/model/occupancy.js | crowds, arrays, fittings, buffers |
| src/model/airflow-network.js, app/grid-worker.js | the airflow network and the room air |
| src/model/schedrules.js, app/schededit.js | schedules, calendars and profiles |

Pitfalls: modules loaded by import-epjson.js run in the room air's worker, which has no import map:
never import polygon-clipping (or anything the page's import map resolves) there. Imported models
have coordinates about 110 m from the origin, so test planes by corner distances, not normals.

## Where it stands (5 Dec 2026)

Built this week: library profiles (ASHRAE, DOE) in each calendar's Profile list; previews while
drawing people, furniture and lights; arrays move as they are inside their boundary (members over the
edge cut off); Edit boundary with its own gumball and Corner / Extend / Align; the Populate library as
a persistent sidebar (Library button; Esc only stops drawing); on imported models, walls drawn with
their thickness and snapped along the plan's north, and Align, Merge zones, Merge surfaces and Remove
seam; the test hooks; Typical and Max people (schedules 0–2), fill priority in tiers and a parent zone for
each array (PLAN.md, Typical and Max).

Open:
- The local runner (tools/serve.mjs) let the tool's EMS programs through from 10 Dec (it removes only
  Python plugins and external interfaces, and says so); runs before that lost them (their windows ran
  Constant).
- Split wall on imported models (needs new side walls: Push/pull moves a zone's whole wall plane).
- The imported-model merges have unit tests but no EnergyPlus run yet (the per-zone schedule copies
  for Max ran on 7 Dec).
- Asked, not answered: keep the source days (e.g. "(Weekdays)") as a hint in the profile list?
- Not built: the project file and autosave, design options, snapshots. Agreed for later (PLAN.md, Future plan):
  humidity, ceiling fans, the project file, and mechanical layouts, sizing and airflows.
- Zone configurations and keyframes (built 7–8 Dec; PLAN.md, Zone configurations and keyframes):
  EnergyPlus gets each keyframe span's people and lights (own objects per span; a week ran, 0 severe).
  Windows as keyframes in the same calendar: to come.
- Analysis, under way (agreed order): Colour by Surface temperature, each face its own, and Assembly and Face
  material (exposed thermal mass), with a gradient per mode (built 7 Dec); comfort (8 Dec,
  src/model/comfort.js): people tinted by it (Layers ▸ Comfort: Adaptive by default, or PMV with
  Addendum h's clothing or EnergyPlus's dynamic model), in 3D and plans, moving by how uncomfortable
  they are (panting, wiping, shivering, warming hands), and a cut's Data, Comfort: adaptive or PMV.
  Then presenting the tool: STORYBOARD.md (a draft, 8 Dec; its open questions at the end; kept locally with the scripted demo, not in the repository).
