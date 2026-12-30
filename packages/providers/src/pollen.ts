/** Documented CAMS regional pollen forecast via Open-Meteo. No US counts are invented. */
import { POLLEN_SPECIES } from "../../core/src/model.ts";
import type { PollenPoint, PollenSnapshot, PollenSpecies } from "../../core/src/model.ts";
import { pollenHasValues } from "../../core/src/pollen.ts";
import { ProviderError } from "./openMeteo.ts";

export const POLLEN_DOCUMENTATION = "https://open-meteo.com/en/docs/air-quality-api";
export const US_POLLEN_SOURCE = "https://pollen.aaaai.org/";
export const US_POLLEN_HISTORY = "https://data.cdc.gov/National-Center-for-Environmental-Health/Historical-Averages-of-Pollen-Season-Timing-and-Co/7xz4-qgju";
export const POLLEN_OUTSIDE_COVERAGE = "The connected CAMS pollen model covers the European region, not this location. Current local pollen is unavailable here, not low. US station reports require separate authorized access; historical CDC data are not today's counts.";

/** CAMS regional domain: 25W/30N/45E/72N. Cells may still return missing species. */
export function inPollenCoverage(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lon) && lat >= 30 && lat <= 72 && lon >= -25 && lon <= 45;
}

export function pollenUrl(lat: number, lon: number): string {
  if (!inPollenCoverage(lat, lon)) throw new ProviderError("open-meteo-pollen", "outside the connected regional pollen model domain");
  const variables = POLLEN_SPECIES.map((s) => `${s}_pollen`).join(",");
  const q = new URLSearchParams({ latitude: lat.toFixed(4), longitude: lon.toFixed(4), domains: "cams_europe", timezone: "auto", timeformat: "unixtime", forecast_days: "4", hourly: variables });
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${q}`;
}

type Rec = Record<string, unknown>;
const record = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const concentration = (v: unknown): number | null => typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
const blank = (): Record<PollenSpecies, number | null> => ({ alder: null, birch: null, grass: null, mugwort: null, olive: null, ragweed: null });

export function normalizePollen(raw: unknown, retrievedAt: number): PollenSnapshot {
  if (!record(raw) || raw.error === true || !record(raw.hourly) || !record(raw.hourly_units)) throw new ProviderError("open-meteo-pollen", "missing pollen forecast or units");
  const h = raw.hourly;
  const units = raw.hourly_units;
  if (!Array.isArray(h.time) || !h.time.length) throw new ProviderError("open-meteo-pollen", "missing time axis");
  const times = h.time.map((v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new ProviderError("open-meteo-pollen", "time values must be unix seconds");
    return v * 1000;
  });
  for (let i = 1; i < times.length; i++) if ((times[i] as number) <= (times[i - 1] as number)) throw new ProviderError("open-meteo-pollen", "time axis is not increasing");
  const values = {} as Record<PollenSpecies, (number | null)[]>;
  for (const species of POLLEN_SPECIES) {
    const field = `${species}_pollen`;
    const series = h[field];
    if (series !== undefined && (!Array.isArray(series) || series.length !== times.length)) throw new ProviderError("open-meteo-pollen", `invalid ${species} series length`);
    if (Array.isArray(series) && !["grains/m³", "grains/m3", "grains m-3"].includes(String(units[field]))) throw new ProviderError("open-meteo-pollen", `unrecognized ${species} concentration unit`);
    values[species] = Array.isArray(series) ? series.map(concentration) : times.map(() => null);
  }
  const hourly: PollenPoint[] = times.map((t, i) => ({ t, concentrations: Object.fromEntries(POLLEN_SPECIES.map((s) => [s, values[s][i] ?? null])) as Record<PollenSpecies, number | null> }));
  const represented = hourly.find((p) => p.t <= retrievedAt && retrievedAt < p.t + 3_600_000);
  const current = represented ?? { t: Math.floor(retrievedAt / 3_600_000) * 3_600_000, concentrations: blank() };
  const currentAvailable = pollenHasValues(represented);
  return {
    current, hourly, unit: "grains/m³", model: "CAMS European pollen forecast",
    coverage: currentAvailable ? "available" : "missing",
    reason: currentAvailable ? "Species-specific regional model concentrations. Experimental forecast, not a local station count or a diagnosis." : "The provider did not return current pollen values for this place and time. This can reflect coverage, season or missing model data; it does not mean zero pollen.",
    prov: {
      sourceId: "open-meteo-pollen", sourceName: "Open-Meteo / CAMS regional pollen", kind: "model", retrievedAt,
      validAt: represented?.t ?? null, validUntil: (times.at(-1) as number) + 3_600_000,
      url: POLLEN_DOCUMENTATION, representativeness: "European regional model grid, approximately 11 km; not a personal exposure or local sampler.",
      note: "Concentrations in grains/m³ for six taxa. Missing taxa remain unknown. Provider/model licensing and update schedules apply.",
    },
  };
}
