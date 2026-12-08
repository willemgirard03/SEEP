// Thermal comfort: ASHRAE 55's adaptive model, Fanger's PMV and PPD, and the clothing insulation they
// take. Values are cited from the documents named (not copied from them):
//   ASHRAE 55-2010 Addendum h (2013): Table 5.2.2.2A, the insulation of typical clothing ensembles;
//     Table 5.2.2.2C, the insulation added by sitting on a chair; 5.2.2.2e, a moving occupant's
//     insulation, Icl x (0.6 + 0.4 / M) for 1.2 < M < 2.0 met. (Its data are from the 2009 ASHRAE
//     Handbook - Fundamentals, chapter 9.)
//   ASHRAE 55-2013 section 5.4 (the adaptive model): the comfort temperature 0.31 t_pma(out) + 17.8 degC,
//     the 80 % and 90 % acceptability limits at +-3.5 and +-2.5 K about it, for prevailing mean outdoor
//     temperatures from 10 to 33.5 degC; Table 5.4.2.4, the upper limit raised by air speed (0.6 m/s:
//     1.2 K, 0.9 m/s: 1.8 K, 1.2 m/s: 2.2 K) where the operative temperature is above 25 degC.
//   ISO 7730:2005 Annex D and EnergyPlus's Fanger model (Engineering Reference, Thermal Comfort): PMV
//     and PPD, as EnergyPlus works them out.
//   EnergyPlus's dynamic clothing model (People, Clothing Insulation Calculation Method
//     DynamicClothingModelASHRAE55; Schiavon and Lee 2013): clothing from the outdoor air at 6 am.
import { saturationPressure } from './weather.js';

// The typical ensembles (Addendum h, Table 5.2.2.2A): [label, clo]. All include shoes, socks and briefs
// (the skirts and dresses panty hose), but where noted.
export const ENSEMBLES = [
  ['Trousers, short-sleeve shirt', 0.57],
  ['Trousers, long-sleeve shirt', 0.61],
  ['Trousers, long-sleeve shirt, suit jacket', 0.96],
  ['Trousers, long-sleeve shirt, suit jacket, vest, T-shirt', 1.14],
  ['Trousers, long-sleeve shirt, sweater, T-shirt', 1.01],
  ['Trousers, long-sleeve shirt, sweater, T-shirt, suit jacket, long underwear', 1.30],
  ['Knee-length skirt, short-sleeve shirt (sandals)', 0.54],
  ['Knee-length skirt, long-sleeve shirt, full slip', 0.67],
  ['Knee-length skirt, long-sleeve shirt, half slip, sweater', 1.10],
  ['Knee-length skirt, long-sleeve shirt, half slip, suit jacket', 1.04],
  ['Ankle-length skirt, long-sleeve shirt, suit jacket', 1.10],
  ['Walking shorts, short-sleeve shirt', 0.36],
  ['Long-sleeve coveralls, T-shirt', 0.72],
  ['Overalls, long-sleeve shirt, T-shirt', 0.89],
  ['Insulated coveralls, thermal underwear', 1.37],
  ['Sweat pants, long-sleeve sweatshirt', 0.74],
  ['Pajamas, short robe (slippers)', 0.96],
];
// The insulation a chair adds to a seated person (Addendum h, Table 5.2.2.2C; for ensembles of 0.5 to
// 1.2 clo standing): { key: [label, clo] }
export const CHAIRS = {
  none: ['No chair adjustment', 0],
  metal: ['Metal or net chair', 0],
  stool: ['Wooden stool', 0.01],
  office: ['Standard office chair', 0.10],
  executive: ['Executive chair', 0.15],
};

// Metabolic rate (met) from heat per person (W): 1 met = 58.2 W/m2 of skin, an adult of 1.8 m2 (as
// the zones' activity takes it).
export const metOf = (watts) => watts / (58.2 * 1.8);

// EnergyPlus's dynamic clothing model: clo from the outdoor air temperature at 6 am (degC).
export function cloDynamic(t6) {
  if (t6 < -5) return 1.0;
  if (t6 < 5) return 0.818 - 0.0364 * t6;
  if (t6 < 26) return 10 ** (-0.1635 - 0.0066 * t6);
  return 0.46;
}
// A person's clothing: the ensemble's (or the dynamic model's) clo, plus the chair's when seated, then
// lowered for movement above 1.2 met (Addendum h 5.2.2.2e; to 2.0 met, held beyond).
export function cloOf(base, { seated = false, chair = 'none', met = 1 } = {}) {
  let c = base + (seated ? CHAIRS[chair]?.[1] ?? 0 : 0);
  if (met > 1.2) c *= 0.6 + 0.4 / Math.min(met, 2);
  return c;
}

// PMV and PPD (ISO 7730 Annex D, as EnergyPlus's Fanger model): ta air and tr mean radiant
// temperature (degC), vel relative air speed (m/s), rh relative humidity (%) or pa water vapour
// pressure (Pa), met, clo, wme external work (met). { pmv, ppd }
export function pmvPpd({ ta, tr, vel, rh = 50, pa = null, met, clo, wme = 0 }) {
  const PA = pa ?? (rh / 100) * saturationPressure(ta);
  const icl = 0.155 * clo, m = met * 58.15, w = wme * 58.15, mw = m - w;
  const fcl = icl <= 0.078 ? 1 + 1.29 * icl : 1.05 + 0.645 * icl;
  const hcf = 12.1 * Math.sqrt(Math.max(0, vel));
  const taa = ta + 273, tra = tr + 273;
  let tcla = taa + (35.5 - ta) / (3.5 * icl + 0.1);
  const p1 = icl * fcl, p2 = p1 * 3.96, p3 = p1 * 100, p4 = p1 * taa, p5 = 308.7 - 0.028 * mw + p2 * (tra / 100) ** 4;
  let xn = tcla / 100, xf = tcla / 50, hc = hcf;
  for (let n = 0; Math.abs(xn - xf) > 0.00015 && n < 150; n++) {
    xf = (xf + xn) / 2;
    hc = Math.max(hcf, 2.38 * Math.abs(100 * xf - taa) ** 0.25);
    xn = (p5 + p4 * hc - p2 * xf ** 4) / (100 + p3 * hc);
  }
  const tcl = 100 * xn - 273;
  const hl1 = 3.05e-3 * (5733 - 6.99 * mw - PA);
  const hl2 = mw > 58.15 ? 0.42 * (mw - 58.15) : 0;
  const hl3 = 1.7e-5 * m * (5867 - PA);
  const hl4 = 0.0014 * m * (34 - ta);
  const hl5 = 3.96 * fcl * (xn ** 4 - (tra / 100) ** 4);
  const hl6 = fcl * hc * (tcl - ta);
  const ts = 0.303 * Math.exp(-0.036 * m) + 0.028;
  const pmv = ts * (mw - hl1 - hl2 - hl3 - hl4 - hl5 - hl6);
  return { pmv, ppd: 100 - 95 * Math.exp(-0.03353 * pmv ** 4 - 0.2179 * pmv ** 2) };
}

// Operative temperature as EnergyPlus reports it: the mean of the air and mean radiant temperatures.
export const operative = (ta, tr) => (ta + tr) / 2;

// The prevailing mean outdoor temperature on a day (1 to 365): the mean of the daily mean outdoor
// temperatures over the `days` days before it (the weather file's, taken round the year), as
// EnergyPlus's ASHRAE 55 adaptive model takes it (30 days). hours: the year's 8,760 outdoor
// temperatures (degC).
export function prevailingMean(hours, day, days = 30) {
  let s = 0;
  for (let k = 1; k <= days; k++) {
    const d = (((day - 1 - k) % 365) + 365) % 365;
    let t = 0;
    for (let h = 0; h < 24; h++) t += hours[d * 24 + h];
    s += t / 24;
  }
  return s / days;
}
// How far air speed raises the adaptive model's upper limit (K), where the operative temperature is
// above 25 degC (ASHRAE 55-2013 Table 5.4.2.4): the step at or below the speed (not interpolated).
export function speedAllowance(vel) {
  return vel >= 1.2 ? 2.2 : vel >= 0.9 ? 1.8 : vel >= 0.6 ? 1.2 : 0;
}
// The adaptive model at an operative temperature to (degC), prevailing mean outdoor tpma (degC) and
// air speed vel (m/s): { tcomf, dev (K from the comfort temperature; warm side less the air speed's
// allowance, no lower than 0), applies (tpma from 10 to 33.5 degC), ok80, ok90 }.
// dev is the tool's own composition of the standard's limits: within +-3.5 K is 80 % acceptable,
// within +-2.5 K 90 %, the warm limits raised by the allowance as the standard raises them. **own**
export function adaptive(to, tpma, vel = 0) {
  const tcomf = 0.31 * tpma + 17.8, d = to - tcomf;
  const dev = d > 0 && to > 25 ? Math.max(0, d - speedAllowance(vel)) : d;
  return { tcomf, dev, applies: tpma >= 10 && tpma <= 33.5, ok80: Math.abs(dev) <= 3.5, ok90: Math.abs(dev) <= 2.5 };
}

// Local discomfort from the air's vertical gradient, ASHRAE 55-2023 section 5.3.5.4 and Informative
// Appendix I4 (read 7 Dec 2026): the gradient from ankle (0.1 m) to head (1.1 m seated, 1.7 m standing),
// grad in K/m, head warmer positive; ts the whole body's thermal sensation (PMV over the two upper
// heights). The percentage dissatisfied with it, PPD = 100 e^x / (1 + e^x) - 34.5 % (no lower than 0),
// x = 0.13 (ts - 1.91)^2 + 0.15 grad - 1.6; the limit (5 % dissatisfied) 7.82 - 0.87 (ts - 1.91)^2 K/m.
// It applies below 1.3 met and 0.7 clo (conservative above, Appendix I1) and not with elevated air speed
// (above 0.1 m/s, section 5.3.4).
export function verticalGradient(tAnkle, tHead, headHeight, ts) {
  const grad = (tHead - tAnkle) / (headHeight - 0.1), d2 = (ts - 1.91) ** 2;
  const x = 0.13 * d2 + 0.15 * grad - 1.6;
  const ppd = Math.max(0, (100 * Math.exp(x)) / (1 + Math.exp(x)) - 34.5), limit = 7.82 - 0.87 * d2;
  return { grad, ppd, limit, ok: grad < limit };
}

// The heights a person's air is taken at, averaged (ASHRAE 55: ankle, waist or chest and head): seated
// 0.1, 0.6 and 1.1 m; standing 0.1, 1.1 and 1.7 m above the floor.
export const HEIGHTS = { seated: [0.1, 0.6, 1.1], standing: [0.1, 1.1, 1.7] };

// A zone's mean radiant temperature from its surfaces' inside faces, weighted by area (windows taken
// from their walls): an estimate where EnergyPlus's own (Zone Mean Radiant Temperature, area and
// emissivity weighted) is not in the results. model: surfaces and windows with zone and area;
// inside: { name: degC }. { zone: degC } for the zones with any. **own**
export function radiantMeans(model, inside) {
  const sum = {}, area = {}, add = (z, a, t) => { if (!z || !(a > 0) || !Number.isFinite(t)) return; sum[z] = (sum[z] || 0) + a * t; area[z] = (area[z] || 0) + a; };
  const glazed = {};
  for (const w of Object.values(model.windows || {})) glazed[w.parent] = (glazed[w.parent] || 0) + (w.area || 0);
  for (const [n, s] of Object.entries(model.surfaces || {})) add(s.zone, (s.area || 0) - (glazed[n] || 0), inside[n]);
  for (const [n, w] of Object.entries(model.windows || {})) add(w.zone, w.area, inside[n]);
  return Object.fromEntries(Object.keys(sum).map((z) => [z, sum[z] / area[z]]));
}
