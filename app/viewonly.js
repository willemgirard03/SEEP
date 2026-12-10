// View only: on a touch device (a phone or a tablet: a coarse pointer and no fine one, so a laptop
// with a touchscreen and a mouse keeps everything) every control is there, but a change that would need
// EnergyPlus run again is not made: a notice says it requires a rerun (import.js, rerunRefused). Those
// are the model's edits (applyEdit, massingChange: the modelling tools, zone settings, assemblies,
// materials, schedules), windows set apart from the results and windows keyframed. What is worked out
// live is changed as anywhere: views, Colour by, cuts, date, hour and Play, comfort, doors, and people,
// furniture and lights.
//
// ?viewonly in the address turns it on anywhere (to see what a phone shows); ?edit turns it off.
// html.viewonly (styles.css) hides the controls; import.js and workspace.js read VIEW_ONLY.

function viewOnly() {
  try {
    const q = new URLSearchParams(location.search);
    if (q.has('edit')) return false;
    if (q.has('viewonly')) return true;
    return matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
  } catch { return false; }
}
export const VIEW_ONLY = viewOnly();
// a phone (its screen's short side under 600 px), not a tablet: where the screen is too small for both
// the views and the settings or the library at their side
export const PHONE = VIEW_ONLY && (() => { try { return Math.min(screen.width, screen.height) < 600; } catch { return false; } })();
if (VIEW_ONLY) document.documentElement.classList.add('viewonly');
