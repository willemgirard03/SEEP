# Changes

How each method is worked out, where it comes from and how far it has been checked: [METHODS.md](METHODS.md).

## 25 November 2026

### Room air
- **Heat no longer leaks through walls, floors and ceilings.** When the room air solver carried temperature and CO₂ along with the air, it read the cells around each point, including the room on the other side of a wall. Those cells touch, because walls have no thickness in the solver, so heat passed between rooms. It now reads only the room the air is in, and the room it came from through an open door. On Emmenweid 2226 at 3–4 am in July, the heat the solver had to add or remove to keep each room at EnergyPlus's temperature fell from 118 kW to 25 kW across the building.
- **Surface heat from EnergyPlus.** Walls, floors, ceilings, roofs and windows give the air beside them the heat EnergyPlus works out for each, from its assembly, mass and sun. Run ▸ Room air ▸ **Surface heat** switches between **EnergyPlus** (the default) and **Tool (3 W/m²K)**, the tool's earlier simplification. It needs a new EnergyPlus rerun (Run ▸ EnergyPlus). Results from older reruns use the tool's way.
- **Known limit:** the room air still adds or removes some heat evenly through each room to keep its average at EnergyPlus's temperature. The pattern inside a room is a picture of how air moves, not yet a measured prediction. METHODS.md, section 7, lists what has and has not been checked.

### Cuts and views
- **Cells or gradient.** Each clipping plane's pop-up has **Show: Gradient / Cells**. Gradient blends values between the centres of the room air's cells, so the fill is smooth. Cells fills each cell with its own value, as the solver holds it, and pointing at a cell reads that cell's values.
- **Cell arrows.** A checkbox in the same pop-up draws an arrow in each cell the cut passes through, along the air's velocity in the plane of the cut. Pointing at a cell gives all three parts of its velocity. Arrows show in 3D and in the linked plan and section views.

### Checks added
- `tools/check_door_exchange.mjs`: two-way flow through an open door, the room air solver against the airflow network.
- `tools/check_heat_shares.mjs`: where each room's air gets its heat (people and equipment, surfaces, air in and out, and the even correction).

## 17–24 November 2026

- **Roofs.** A roof tool for massings and imported models: a capped loft from an eave boundary up to a ridge or a flat deck. Imported roofs can be edited; boundaries have edge grips; rectangles are drawn square to the plan.
- **Views as tabs.** A tab under each view: click it for full screen, double-click to go back to tiles. + places a new view. Plans and sections can be open more than once. Model details is a view. The active view is outlined.
- **Modelling ribbon.** Create / Modify / Views groups on the Modelling tab. Walls are drawn in plan views. Clipping planes show in plans as section lines.
- **Levels.** Found from an imported model's geometry, shown on the 3D view and moved there. Each level has a plan. The view cube and level marks follow the building's north.
- **Editing imported models.** Walls pushed and pulled in plan and 3D, rooms cut by a drawn wall, corners dragged, zones drawn against existing walls.
- **Room air runs again** after level detection moved out of its way.
