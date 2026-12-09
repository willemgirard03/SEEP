// Removes the objects in an EnergyPlus model that run code of their own on the computer: Python
// plugins (Python run by EnergyPlus, with all Python can do) and external interfaces (co-simulation with
// other programs, FMUs). A runner on someone's computer takes models from a web page, so it runs neither.
// The Energy Management System's programs stay: written in EnergyPlus's own language (Erl), they only
// read and set the simulation's values, and the tool's own models use them (keyframes, controls).

const CODE = [/^PythonPlugin:/, /^ExternalInterface/];

// Returns { epjson, removed }: a copy without those objects, and the object types taken out.
export function stripCode(epjson) {
  const out = {}, removed = [];
  for (const [type, objects] of Object.entries(epjson)) {
    if (CODE.some((re) => re.test(type))) removed.push(type);
    else out[type] = objects;
  }
  return { epjson: out, removed };
}
