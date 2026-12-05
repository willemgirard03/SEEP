// Writes the project model back to EnergyPlus .epJSON.
//
// Edits change the model's .epJSON objects directly (edit.js), so the export is those objects as
// they stand: unchanged when nothing was edited.

// The tool's own data kept in the model (object types beginning "NVV:", such as the occupancy schedules'
// rules: schedrules.js) is not EnergyPlus's: taken out of what EnergyPlus or another program reads.
export function stripToolData(epjson) {
  for (const k of Object.keys(epjson)) if (k.startsWith('NVV:')) delete epjson[k];
  return epjson;
}

export function exportEpJSON(model) {
  return stripToolData(structuredClone(model.epjson));
}

export function serializeEpJSON(epjson) {
  return JSON.stringify(epjson, null, 2);
}
