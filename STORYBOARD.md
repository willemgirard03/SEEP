# Seep: storyboard for presenting the tool (draft)

A screen film of about 2½–3 minutes: one building is taken from Rhino to people in its rooms, through
the year, then into EnergyPlus and back out as air and comfort. Every beat is something the tool does
today unless it is marked **gap**. Timings are rough.

## The arc

1. **Bring the building in** (beats 1–3): from Rhino to a model with its uses, in under 30 s.
2. **Fill it with people, through the year** (beats 4–9): configurations and keyframes.
3. **See what that does to the air** (beats 10–12): EnergyPlus, room air, comfort.
4. **Change it and see it get better** (beats 13–14): the loop a designer would repeat.

A title card at the start, and one at the end with the tool's name and a single line on what it is for.

## Beats

| # | On screen | Action | What it shows | Time | Notes |
|---|---|---|---|---|---|
| 1 | Rhino viewport, `data/rhino/pancake-slab.3dm`, shaded, dark background | The model spins fast and eases to rest while the camera pushes in | It starts from a designer's own model | 4 s | Render in Rhino: a turntable script (the camera's angle with an ease-out, about 150 frames) saving frames with ViewCaptureToFile. I can write the script and run it in Rhino. |
| 2 | Rhino, then the tool's landing page | A hand cursor grips the model, pulls it out of the viewport and drops it on *Drop a model here*; it lands with a pop | Opening a model is one drop | 4 s | A composite: the model as a transparent PNG from Rhino, animated over the two screen recordings (After Effects, Premiere or Express). The real step is saving the .3dm and dropping the file onto the page, so record that drop for the moment it opens. |
| 3 | The model in 3D, the library's **Templates** tab | Type "office" in the search; Shift-select the office zones; drag *MediumOffice – OpenOffice* onto one of them, and all of them take it; then the same for an assembly set (*Nonresidential CZ 5*) | Space uses and assemblies in two drags | 10 s | Built 8 Dec. Dropped on one of several selected zones, it goes to all of them. Show the zone's pop-up for a second afterwards: Typical people, lights and schedule filled in. |
| 4 | Level 1 plan, **Populate** tab | Drag *Desk* into Room A and draw its boundary until the note reads, for example, "36 of 36 seats (Typical)" | Furniture drawn to the people the space use expects | 10 s | Built 8 Dec: while furniture is drawn, the note gives the zone's seats with it against its Typical. |
| 5 | The library's Configurations | *New* (name it "Workday"), then **◆ Keyframe** | The typical layout, saved and pinned | 6 s | One keyframe holds the whole year. |
| 6 | The zone's pop-up ▸ its occupancy schedule | **+ Event**: "Open house", two days in July, a profile rising to 1.8 in the afternoon | A special event, as the schedule's own | 10 s | Scrub into the event: the zone's note shows more people expected than places (the pop-up's *Now* card says how many more). Use a room with its own schedule: a schedule shared by several zones changes for all of them. |
| 7 | The plan, on the event's first day | Take out desks, draw a standing crowd and meeting tables until the places reach the event's people; *Save as new* ("Open house"), **◆ Keyframe** | The layout redrawn for the event | 15 s | The calendar open beside the date shows the second diamond land at the event's start. |
| 8 | The calendar, Events on | Click the event's bar and pick *◆ Open house*: it lands on the event's first day, and Workday comes back the day after it ends; scrub across the event: the room fills and empties, its layout switching at each end | Layouts following the program | 10 s | Built 8 Dec. Alt+drag (copying the Workday keyframe past the event) is the manual way. Turn *People* on to show the room short of places on the event's days before beat 7, and matched after. The mouse wheel over the calendar steps the hours, which films well. |
| 9 | The library and the calendar | Click between "Workday" and "Open house" (the zone switches); then ‹◆ ◆› jump between the keyframes | Layouts and when they hold, side by side | 6 s | The calendar's Month view reads best on film. |
| 10 | Run ▸ Run EnergyPlus | Run; the progress line; results load | The real simulation, with each keyframe's people and lights | 6 s | A whole year takes about a minute: cut it, or run *Week to date* (about 5 s) live. EnergyPlus gets each keyframe span's own people and lights (built 8 Dec). |
| 11 | A plan or a cut with Data: Temperature, particles on; **Play day** | Watch the air warm, rise and leave through the windows over a day | Air movement, the point of the tool | 15 s | Use the hottest week in the weather file. Particles coloured by temperature read better than the fill alone. |
| 12 | Clipping plane on; 3D view; Layers ▸ Comfort | Clip the roof off, orbit down into the rooms: people tinted by comfort, panting and wiping where too warm | Who is uncomfortable, where | 12 s | Adaptive comfort by default. |
| 13 | The zone's pop-up | Lower the occupancy: drag the Typical number down (it can be dragged since 8 Dec) or lower the schedule's profile | The designer's change | 6 s | Dragging the Typical number reads better on film than editing a profile. |
| 14 | The *Changes require a rerun* line | Rerun; comfort and air shown again | Better, and why | 12 s | **Gap:** no side-by-side of before and after yet (snapshots are not built). Record both runs and split the screen in editing, or hold a still of the "before" for a moment. Check beforehand that the change does improve comfort in the week shown. |

## Suggestions

- **Show the wind and the windows.** As written, most of the film is about occupancy. One beat on
  where air comes in and goes out (the airflow arrows and paths, windows opened in the Modelling
  ribbon, the wind rose) would tie it back to natural ventilation. It fits best between 10 and 11.
- **Pick the week first.** Choose a hot week where the building with Max people is visibly
  uncomfortable and fewer people fix it. Find it before recording: run the year once, then look at
  comfort through July and August.
- **Prepare the model.** Do beats 3–9 once and save the result, so that the take for 10–14 starts
  from a known state and earlier takes can be redone without redoing everything.
- **Recording.** A 1920 × 1080 browser window, the library at a fixed width, the cursor enlarged,
  nothing else on screen. Slow, deliberate pointer moves; pause about half a second on each result.
- **Repeatable takes (optional).** The test hooks (`window.__seep`) can drive the app through a
  whole beat the same way every time. Synthetic events draw no cursor, though, so a scripted take
  needs a drawn cursor overlay (a small demo mode). That is worth it if beats get re-recorded often.
- **Words.** Captions or a voice-over of one short line per beat; no lists on screen.

## Before recording, to decide

1. Which room has the event: Room B (a conference room, its own schedule) reads well.
2. Before and after (beat 14): a split screen in editing, or a compare in the tool?
3. Add the airflow beat?

## Demo mode (built 8–9 Dec)

The beats are scripted (app/demo.js plays app/demobeats.js), so a take is the same every time: a drawn
cursor moves and clicks, drags and types as a user would, at an even pace, waiting on what the page
does rather than on time. Only on this computer's server (it needs the test hooks).

- **In the browser:** `/app/import.html?demo=2-14` plays beats 2 to 14; `?demo=7` fast-forwards 2–6
  (no cursor, no pauses) and plays 7. Add `&hold` to wait for Space before playing (to start a screen
  recorder), `&captions` for a line under each beat, `&pace=0.8` for slower. `?demo` alone shows a
  panel of the beats.
- **To video, with no screen recorder:** `node tools/record-demo.mjs 2-14 --stills 3` (the dev server
  running) opens its own headless Chrome at 1920 × 1080, films the take and writes
  `runs/demo/take-2-14/take-2-14.mp4`, `beats.txt` (each beat's start in the video) and `stills/`.
  Options: `--name`, `--captions`, `--pace`, `--headed`, `--no-video`. The two EnergyPlus waits play
  as a 2.5 s time-lapse (the progress line counting up); `beats.txt` names them.

Changes from the beats above, made while scripting them:

- The event is in **Room A**, on **14–15 August** (Mon–Tue), so the week round it runs on its regular
  schedule; they are among the hottest days in the Vancouver weather file (28.6 and 29.2 °C); 19 July peaks at 23 °C, too mild for comfort to show. Room A's Max is set to
  40 in beat 6, so the event's profile (to 1.8) expects 33.6 people.
- Beat 7 draws two meeting tables (12 seats) and a standing crowd whose number is dragged up to what
  is still short (22): 34 places. It saves "Open house" but does not keyframe it: beat 8's event bar
  does, at the event's first day and back to Workday after it.
- Beat 11 plays 08:00–18:00 at the fastest speed; the fill's and particles' upper limits are typed
  over (23 → 26 °C, the 19 °C low end kept) and both are given another gradient (Spectral).
- Beat 12 turns on the people's comfort colours and their signs (a thermometer with drops: too hot;
  a snowflake: too cold; a smiling face: comfortable), then syncs the range (about comfortable).
- Beats 13–14 do **not** show an improvement: with every window open, Room A changes its air about
  32 times an hour and sits at the outdoor temperature (29.3 °C at 15:00 with Max 40, 29.2 °C with
  Max 20). A change that matters needs choosing (see the review notes in runs/demo/).
