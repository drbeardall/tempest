/**
 * Units. Everything is stored in SI-ish base units (°C, km/h, mm, m, km, L, kg)
 * and converted only for display. A missing value is `null`, never 0.
 */

export type UnitSystem = "us" | "metric";

export const cToF = (c: number): number => (c * 9) / 5 + 32;
export const fToC = (f: number): number => ((f - 32) * 5) / 9;
export const kmhToMph = (kmh: number): number => kmh * 0.621371;
export const mphToKmh = (mph: number): number => mph / 0.621371;
export const kmToMi = (km: number): number => km * 0.621371;
export const miToKm = (mi: number): number => mi / 0.621371;
export const mToFt = (m: number): number => m * 3.28084;
export const ftToM = (ft: number): number => ft / 3.28084;
export const mmToIn = (mm: number): number => mm / 25.4;
export const lToGal = (l: number): number => l * 0.264172;
export const lToFlOz = (l: number): number => l * 33.814;
export const kgToLb = (kg: number): number => kg * 2.20462;
export const lbToKg = (lb: number): number => lb / 2.20462;

/** Glucose: molar mass 180.16 g/mol, so 1 mmol/L = 18.016 mg/dL. */
export const MGDL_PER_MMOL = 18.016;
export const mgdlToMmol = (mgdl: number): number => mgdl / MGDL_PER_MMOL;
export const mmolToMgdl = (mmol: number): number => mmol * MGDL_PER_MMOL;

export function round(value: number, digits = 0): number {
  const f = 10 ** digits;
  return Math.round((value + Number.EPSILON) * f) / f;
}

/** Round up, tolerating float noise (4.000000001 stays 4). */
export function ceilTo(value: number, step = 1): number {
  return Math.ceil(value / step - 1e-9) * step;
}

export function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}

const DASH = "—";

export function fmtTemp(c: number | null | undefined, sys: UnitSystem, withUnit = false): string {
  if (c == null || Number.isNaN(c)) return DASH;
  const v = Math.round(sys === "us" ? cToF(c) : c);
  // Avoid "-0°".
  const shown = Object.is(v, -0) ? 0 : v;
  return `${shown}°${withUnit ? (sys === "us" ? "F" : "C") : ""}`;
}

/** A temperature difference (no 32° offset). */
export function fmtTempDelta(deltaC: number, sys: UnitSystem): string {
  const v = Math.round(sys === "us" ? (deltaC * 9) / 5 : deltaC);
  return `${Math.abs(v)}°`;
}

export function fmtSpeed(kmh: number | null | undefined, sys: UnitSystem): string {
  if (kmh == null || Number.isNaN(kmh)) return DASH;
  return sys === "us" ? `${Math.round(kmhToMph(kmh))} mph` : `${Math.round(kmh)} km/h`;
}

export function fmtDistance(km: number | null | undefined, sys: UnitSystem, digits = 1): string {
  if (km == null || Number.isNaN(km)) return DASH;
  return sys === "us" ? `${round(kmToMi(km), digits)} mi` : `${round(km, digits)} km`;
}

export function fmtElevation(m: number | null | undefined, sys: UnitSystem): string {
  if (m == null || Number.isNaN(m)) return DASH;
  return sys === "us"
    ? `${Math.round(mToFt(m)).toLocaleString("en-US")} ft`
    : `${Math.round(m).toLocaleString("en-US")} m`;
}

export function fmtPrecip(mm: number | null | undefined, sys: UnitSystem): string {
  if (mm == null || Number.isNaN(mm)) return DASH;
  return sys === "us" ? `${round(mmToIn(mm), 2)} in` : `${round(mm, 1)} mm`;
}

export function fmtLiters(l: number, digits = 2): string {
  return `${round(l, digits)} L`;
}

export function fmtLiterRange(lo: number, hi: number, digits = 2): string {
  const a = round(lo, digits);
  const b = round(hi, digits);
  return a === b ? `${a} L` : `${a}–${b} L`;
}

export function fmtHours(h: number): string {
  const total = Math.round(h * 60);
  const hh = Math.floor(total / 60);
  const mm = total % 60;
  if (hh === 0) return `${mm} min`;
  if (mm === 0) return `${hh} h`;
  return `${hh} h ${mm} min`;
}

export function fmtGlucose(mgdl: number, unit: "mg/dL" | "mmol/L"): string {
  return unit === "mg/dL" ? `${Math.round(mgdl)} mg/dL` : `${round(mgdlToMmol(mgdl), 1).toFixed(1)} mmol/L`;
}

const COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
export function compassPoint(deg: number): string {
  const i = Math.round((((deg % 360) + 360) % 360) / 22.5) % 16;
  return COMPASS[i] as string;
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
