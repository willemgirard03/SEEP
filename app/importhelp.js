// Modelling conventions for import (the landing page's help, import.html #land-help): how a model must be
// made for the tool to read it, with a small drawing of each rule. A Rhino model is read by its geometry
// alone (read3dm.js, fromrooms.js): closed solids are rooms, flat surfaces in their walls are openings, a
// flat surface across a room divides it. An EnergyPlus model is read as it stands (import-epjson.js).
//
// importHelp(panelEl) -> { open(), close() }

// isometric: x to the lower right, y to the lower left, z up (screen y down)
const C = Math.cos(Math.PI / 6), S = 0.5;
const P = ([x, y, z]) => [(x - y) * C, (x + y) * S - z];
const pts = (list) => list.map((p) => P(p).map((v) => v.toFixed(2)).join(',')).join(' ');
const INK = 'var(--ink)', GLASS = 'var(--glass)';

// a box's three faces in view (top, the y = y1 face, the x = x1 face)
function box([x0, y0, z0, x1, y1, z1], o = {}) {
  const st = `stroke="${INK}" stroke-width="0.06" stroke-linejoin="round"`;
  return `<polygon points="${pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])}" fill="${o.left || '#E9EDEB'}" ${st}/>`
    + `<polygon points="${pts([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]])}" fill="${o.right || '#DCE2DF'}" ${st}/>`
    + `<polygon points="${pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])}" fill="${o.top || '#FDFDFC'}" ${st}/>`;
}
// a flat surface (corners in order): solid teal, or a dashed outline where it is behind a face
const sheet = (corners, hidden = false) => `<polygon points="${pts(corners)}" fill="${GLASS}" fill-opacity="${hidden ? 0.12 : 0.35}" stroke="${GLASS}" stroke-width="0.07"${hidden ? ' stroke-dasharray="0.25 0.18"' : ''}/>`;
// a crossed-out mark
const cross = (p, r = 0.5) => { const [x, y] = P(p); return `<path d="M${x - r} ${y - r}L${x + r} ${y + r}M${x + r} ${y - r}L${x - r} ${y + r}" stroke="#C0442B" stroke-width="0.12"/>`; };
// an svg fitted round what it draws
function fig(g, [x0, y0, x1, y1]) {
  return `<svg viewBox="${x0} ${y0} ${x1 - x0} ${y1 - y0}" class="lhfig" aria-hidden="true">${g}</svg>`;
}

const FIGS = [
  {
    title: 'A closed solid is a room',
    text: 'Model each room as one closed polysurface (or a closed extrusion): its air volume, to the inside or centre of its walls, with no wall thickness. Each becomes a zone. Its faces become walls where upright, a floor where they face down and a roof where they face up (sloping ones too).',
    svg: fig(box([0, 0, 0, 4, 3, 2.6]), [-3.2, -3.4, 4.4, 3.8]),
  },
  {
    title: 'Rooms touch, face to face',
    text: 'Rooms side by side or stacked share faces exactly where they meet: no gaps, no overlaps. Faces lying against each other are matched, split where they overlap only in part, and become interior walls and slabs; the rest face outside. The lowest floors stand on the ground.',
    svg: fig(box([0, 0, 0, 3, 3, 2.6]) + box([3, 0, 0, 6, 3, 2.6], { right: '#DCE2DF' }) + box([0, 0, 2.6, 3, 3, 5.2], { top: '#FDFDFC' }) + sheet([[3, 0, 0], [3, 3, 0], [3, 3, 2.6], [3, 0, 2.6]], true), [-3.2, -6, 6, 5.2]),
  },
  {
    title: 'A flat surface in an outside wall is a window',
    text: 'Draw each window as a flat surface lying in the plane of an outside wall (within 20 mm of it) and inside its outline. It is cut into the wall as a window, and opens for natural ventilation by its operable share.',
    svg: fig(box([0, 0, 0, 4, 3, 2.6]) + sheet([[0.7, 3, 0.9], [2.1, 3, 0.9], [2.1, 3, 2.1], [0.7, 3, 2.1]]) + sheet([[4, 0.8, 0.9], [4, 2.2, 0.9], [4, 2.2, 2.1], [4, 0.8, 2.1]]), [-3.2, -3.4, 4.4, 3.8]),
  },
  {
    title: 'In a wall between rooms, a door',
    text: 'The same flat surface lying in a wall two rooms share becomes a door, on both sides of it, letting air pass from one room to the other.',
    svg: fig(box([0, 0, 0, 3, 3, 2.6]) + box([3, 0, 0, 6, 3, 2.6]) + sheet([[3, 1, 0], [3, 2, 0], [3, 2, 2.1], [3, 1, 2.1]], true), [-3.2, -3.4, 6, 5.2]),
  },
  {
    title: 'Across a room, full height, an interior wall',
    text: 'A flat surface standing across a room from wall to wall, its full height, divides it: the room is split into two zones along it.',
    svg: fig(box([0, 0, 0, 6, 3, 2.6]) + sheet([[3, 0, 0], [3, 3, 0], [3, 3, 2.6], [3, 0, 2.6]], true), [-3.2, -3.4, 6, 5.2]),
  },
  {
    title: 'What is not read',
    text: 'Layers, colours and materials are not read: what an object is comes from its shape. Meshes, curves, points and blocks are passed over, as is a flat surface that is none of the above (a table top, a stray plane); each is listed after opening. Any unit works: the model is read in metres.',
    svg: fig(box([0, 0, 0, 4, 3, 2.6]) + `<polygon points="${pts([[0.8, 1, 3.4], [3.4, 1, 3.4], [3.4, 2.4, 3.4], [0.8, 2.4, 3.4]])}" fill="none" stroke="${INK}" stroke-width="0.06" stroke-dasharray="0.25 0.18"/>` + cross([2.1, 1.7, 3.4]), [-3.2, -4.6, 4.4, 3.8]),
  },
];

export function importHelp(panel) {
  panel.innerHTML = `<div class="lhcard" role="dialog" aria-modal="true" aria-labelledby="lh-title">
    <div class="lhhd"><b id="lh-title">Modelling conventions</b><button type="button" class="popx" data-lh="close" title="Close (Esc)">×</button></div>
    <h3>Rhino (.3dm)</h3>
    <div class="lhgrid">${FIGS.map((f) => `<figure>${f.svg}<figcaption><b>${f.title}</b><span>${f.text}</span></figcaption></figure>`).join('')}</div>
    <h3>EnergyPlus (.epJSON or .idf)</h3>
    <ul class="lhlist">
      <li>Read as it stands: each Zone with its BuildingSurface:Detailed surfaces, and windows and doors as FenestrationSurface:Detailed in them.</li>
      <li>Surfaces between zones are paired (outside boundary condition Surface, each naming the other), as EnergyPlus needs them.</li>
      <li>Its people, lights, equipment, schedules and assemblies are kept and drive the run.</li>
      <li>EnergyPlus models exported from tools such as ClimateStudio, Honeybee or OpenStudio follow these.</li>
    </ul>
  </div>`;
  const close = () => { panel.hidden = true; removeEventListener('keydown', key, true); };
  const key = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); close(); } };
  panel.addEventListener('click', (e) => { if (e.target === panel || e.target.closest('[data-lh="close"]')) close(); });
  return {
    open() { panel.hidden = false; addEventListener('keydown', key, true); panel.querySelector('[data-lh="close"]').focus(); },
    close,
  };
}
