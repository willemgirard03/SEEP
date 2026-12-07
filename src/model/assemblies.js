// Typical assemblies, in sets for a whole building or zone, as a BIM tool's wall, floor and roof types
// would be: a residential wood frame, a commercial steel stud and brick, and a commercial concrete one.
// Each set has an assembly for each class of surface (ClimateStudio's zone construction classes):
// walls to the outside (facade), roofs, floors between zones (slab), floors on the ground, floors over
// the outside (exposed), walls between zones (partition) and walls against the ground.
//
// Layers are listed outside (or top) first. A floor over a zone takes the slab's reversed twin
// (_FLIPPED), its ceiling the slab itself, as the massings do.
//
// Sources (see METHODS.md): figures from the US DOE commercial reference buildings (public), climate 4C
// (Seattle, a marine climate like Vancouver's), for stucco, concrete, gypsum, siding, membrane, deck,
// carpet pad, ceiling tile and their insulation; brick and plywood from the ASHRAE Handbook of
// Fundamentals 2005 values as quoted in a ClimateStudio user library (not read at the source); a wood
// frame's stud bay taken as one layer by the parallel-path method (own estimate). Framing is not
// otherwise modelled, as EnergyPlus layers are uniform.

// name: [thickness m, conductivity W/m·K, density kg/m³, specific heat J/kg·K]
const DOE_INS = [0.049, 265, 836.8]; // DOE reference buildings' insulation (k, density, specific heat)
// a wood stud or joist bay: 77% batt (k 0.040) and 23% softwood framing (k 0.12), in parallel
const BAY_K = +(0.77 * 0.04 + 0.23 * 0.12).toFixed(4);
export const TYPICAL_MATERIALS = {
  'Stucco 25mm': [0.0253, 0.6918, 1858, 837],
  'Concrete 203mm': [0.2032, 1.311, 2240, 836.8],
  'Concrete 102mm': [0.1016, 1.311, 2240, 836.8],
  'Gypsum board 13mm': [0.0127, 0.16, 784.9, 830],
  'Wood siding 10mm': [0.01, 0.11, 544.62, 1210],
  'Roof membrane 10mm': [0.0095, 0.16, 1121.29, 1460],
  'Metal deck 1.5mm': [0.0015, 45.006, 7680, 418.4],
  'Carpet and pad 10mm': [0.01, 0.0462, 200, 1800],
  'Ceiling tile 13mm': [0.0127, 0.057, 288, 1339],
  'Roof insulation 125mm': [0.1247, ...DOE_INS],
  'Rigid insulation 75mm': [0.075, ...DOE_INS],
  'Rigid insulation 50mm': [0.05, ...DOE_INS],
  'Mass wall insulation 37mm': [0.0365, ...DOE_INS],
  'Steel stud bay, insulated 54mm effective': [0.0539, ...DOE_INS],
  'Brick 90mm': [0.09, 0.89, 1920, 790],
  'Plywood 13mm': [0.0127, 0.12, 544, 1210],
  'Plywood 19mm': [0.019, 0.12, 544, 1210],
  'Wood stud bay 140mm, insulated': [0.14, BAY_K, 160, 1500],
  'Wood joist bay 235mm, insulated': [0.235, BAY_K, 160, 1500],
};

// The sets: for each class, [assembly name, layers outside (or top) first]
export const ASSEMBLY_SETS = {
  'Residential, wood frame': {
    facade: ['Exterior - Wood Stud 140 with Siding', ['Wood siding 10mm', 'Plywood 13mm', 'Wood stud bay 140mm, insulated', 'Gypsum board 13mm']],
    roof: ['Roof - Wood Rafter 235, Membrane, Insulated', ['Roof membrane 10mm', 'Plywood 13mm', 'Wood joist bay 235mm, insulated', 'Gypsum board 13mm']],
    slab: ['Floor - Wood Joist 235, Plywood', ['Plywood 19mm', 'Wood joist bay 235mm, insulated', 'Gypsum board 13mm']],
    ground: ['Floor - Slab on Grade 102, Insulated', ['Rigid insulation 50mm', 'Concrete 102mm', 'Carpet and pad 10mm']],
    exposed: ['Floor - Wood Joist 235, Exposed', ['Plywood 13mm', 'Wood joist bay 235mm, insulated', 'Plywood 19mm']],
    partition: ['Interior - Wood Stud Partition', ['Gypsum board 13mm', 'Gypsum board 13mm']],
    groundwall: ['Foundation - Concrete 203, Insulated', ['Rigid insulation 50mm', 'Concrete 203mm']],
  },
  'Commercial, steel stud and brick': {
    facade: ['Exterior - Brick on Steel Stud', ['Brick 90mm', 'Rigid insulation 75mm', 'Gypsum board 13mm', 'Steel stud bay, insulated 54mm effective', 'Gypsum board 13mm']],
    roof: ['Roof - Steel Joist, Metal Deck, Membrane', ['Roof membrane 10mm', 'Roof insulation 125mm', 'Metal deck 1.5mm']],
    slab: ['Floor - Concrete on Metal Deck 102, Carpet', ['Carpet and pad 10mm', 'Concrete 102mm', 'Ceiling tile 13mm']],
    ground: ['Floor - Slab on Grade 102', ['Concrete 102mm', 'Carpet and pad 10mm']],
    exposed: ['Floor - Concrete 102, Exposed, Insulated', ['Rigid insulation 75mm', 'Concrete 102mm', 'Carpet and pad 10mm']],
    partition: ['Interior - Steel Stud Partition', ['Gypsum board 13mm', 'Gypsum board 13mm']],
    groundwall: ['Foundation - Concrete 203, Insulated', ['Rigid insulation 50mm', 'Concrete 203mm']],
  },
  'Commercial, concrete': {
    facade: ['Exterior - Concrete 203, Insulated, Stucco', ['Stucco 25mm', 'Concrete 203mm', 'Mass wall insulation 37mm', 'Gypsum board 13mm']],
    roof: ['Roof - Concrete 203, Insulated, Membrane', ['Roof membrane 10mm', 'Roof insulation 125mm', 'Concrete 203mm']],
    slab: ['Floor - Concrete 203, Carpet', ['Carpet and pad 10mm', 'Concrete 203mm']],
    ground: ['Floor - Slab on Grade 102', ['Concrete 102mm', 'Carpet and pad 10mm']],
    exposed: ['Floor - Concrete 203, Exposed, Insulated', ['Rigid insulation 75mm', 'Concrete 203mm', 'Carpet and pad 10mm']],
    partition: ['Interior - Steel Stud Partition', ['Gypsum board 13mm', 'Gypsum board 13mm']],
    groundwall: ['Foundation - Concrete 203, Insulated', ['Rigid insulation 50mm', 'Concrete 203mm']],
  },
};
// Each set's glazing, for its windows: a simple glazing system (U W/m²·K, SHGC, visible transmittance)
// with the US DOE commercial reference buildings' figures for climate 4C (as the sets' opaque layers;
// their windows as a ClimateStudio library export gives them, not read at the source): the residential
// operable window for the wood frame set, the nonresidential fixed one for the others.
export const TYPICAL_GLAZING = {
  'Glazing - Residential (DOE 4C)': [3.80426, 0.39, 0.898],
  'Glazing - Nonresidential (DOE 4C)': [3.23646, 0.39, 0.898],
};
export const SET_GLAZING = {
  'Residential, wood frame': 'Glazing - Residential (DOE 4C)',
  'Commercial, steel stud and brick': 'Glazing - Nonresidential (DOE 4C)',
  'Commercial, concrete': 'Glazing - Nonresidential (DOE 4C)',
};
// A typical glazing put into the model (its simple glazing system and its construction), unless it is there.
export function addTypicalGlazing(tx, name) {
  const g = TYPICAL_GLAZING[name];
  if (!g) throw new Error(`No typical glazing ${name}.`);
  const ep = tx.epjson;
  if (ep.Construction?.[name]) return name;
  if (!ep['WindowMaterial:SimpleGlazingSystem']?.[name]) Object.assign(tx.get('WindowMaterial:SimpleGlazingSystem', name, true), { u_factor: g[0], solar_heat_gain_coefficient: g[1], visible_transmittance: g[2] });
  tx.get('Construction', name, true).outside_layer = name;
  return name;
}

// the surface classes (as import-epjson's classifySurface names them) and the set's key for each
export const CLASS_KEY = { Facade: 'facade', Roof: 'roof', Slab: 'slab', 'Ground Slab': 'ground', 'External Floor': 'exposed', Partition: 'partition', 'Ground Wall': 'groundwall' };

const LAYER_FIELDS = ['outside_layer', ...Array.from({ length: 9 }, (_, i) => `layer_${i + 2}`)];
// Every typical assembly, by name: its layers.
export const TYPICAL_ASSEMBLIES = Object.fromEntries(Object.values(ASSEMBLY_SETS).flatMap((set) => Object.values(set)));

// A typical assembly put into the model (with its materials and its reversed twin), unless it is there.
export function addTypicalAssembly(tx, name) {
  const layers = TYPICAL_ASSEMBLIES[name];
  if (!layers) throw new Error(`No typical assembly ${name}.`);
  const ep = tx.epjson;
  for (const m of layers) {
    if (ep.Material?.[m]) continue;
    const [t, k, rho, c] = TYPICAL_MATERIALS[m];
    Object.assign(tx.get('Material', m, true), { roughness: 'MediumRough', thickness: t, conductivity: k, density: rho, specific_heat: c, thermal_absorptance: 0.9, solar_absorptance: 0.7, visible_absorptance: 0.7 });
  }
  if (!ep.Construction?.[name]) Object.assign(tx.get('Construction', name, true), Object.fromEntries(layers.map((l, i) => [LAYER_FIELDS[i], l])));
  if (!ep.Construction?.[`${name}_FLIPPED`]) Object.assign(tx.get('Construction', `${name}_FLIPPED`, true), Object.fromEntries([...layers].reverse().map((l, i) => [LAYER_FIELDS[i], l])));
  return name;
}
