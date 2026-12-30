/**
 * NOAA CO-OPS tide predictions. Astronomical predictions for a station and datum:
 * they exclude wind, surge and swell, and say nothing about whether a beach or
 * headland can be passed.
 */
import type { TideEvent, TideSet } from "../../core/src/model.ts";
import { fromLocal } from "../../core/src/time.ts";
import type { Zone } from "../../core/src/time.ts";
import { ProviderError } from "./openMeteo.ts";

export interface TideStation {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

/** Stations this build knows about. Extend with the CO-OPS station list. */
export const TIDE_STATIONS: TideStation[] = [
  { id: "9435380", name: "South Beach, Yaquina River, OR", lat: 44.625, lon: -124.043 },
  { id: "9439040", name: "Astoria, OR", lat: 46.207, lon: -123.768 },
  { id: "9432780", name: "Charleston, OR", lat: 43.345, lon: -124.322 },
  { id: "9437540", name: "Garibaldi, OR", lat: 45.555, lon: -123.918 },
];

export function tidesUrl(station: string, beginYmd: string, hours = 168): string {
  const q = new URLSearchParams({
    begin_date: beginYmd, range: String(hours), station, product: "predictions", datum: "MLLW", time_zone: "lst_ldt", interval: "hilo", units: "english", application: "veyentra", format: "json",
  });
  return `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?${q}`;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

export function normalizeTides(raw: unknown, station: TideStation, zone: Zone, retrievedAt: number): TideSet {
  if (!isRec(raw)) throw new ProviderError("noaa-coops", "response is not an object");
  if (isRec(raw.error)) throw new ProviderError("noaa-coops", typeof raw.error.message === "string" ? raw.error.message.slice(0, 160) : "provider error");
  if (!Array.isArray(raw.predictions)) throw new ProviderError("noaa-coops", "no predictions array");
  const events: TideEvent[] = [];
  for (const p of raw.predictions) {
    if (!isRec(p)) continue;
    const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(typeof p.t === "string" ? p.t : "");
    const v = Number.parseFloat(typeof p.v === "string" ? p.v : "");
    if (!m || !Number.isFinite(v) || (p.type !== "H" && p.type !== "L")) continue;
    events.push({ t: fromLocal(Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4]), Number(m[5]), zone), heightFt: v, type: p.type });
  }
  events.sort((a, b) => a.t - b.t);
  return {
    station: station.id,
    stationName: station.name,
    datum: "MLLW",
    events,
    prov: {
      sourceId: "noaa-coops", sourceName: "NOAA CO-OPS tide predictions", kind: "forecast", retrievedAt,
      validUntil: events.at(-1)?.t ?? retrievedAt,
      url: `https://tidesandcurrents.noaa.gov/stationhome.html?id=${station.id}`, representativeness: `Station ${station.id}. Tides differ along the coast and up estuaries.`,
    },
  };
}

/** Nearest known station within `maxKm`, or null. Straight-line distance: a station across a headland may not represent your beach. */
export function nearestStation(lat: number, lon: number, maxKm = 60): TideStation | null {
  let best: TideStation | null = null;
  let bestD = Infinity;
  for (const s of TIDE_STATIONS) {
    const d = Math.hypot((s.lat - lat) * 111.2, (s.lon - lon) * 111.2 * Math.cos((lat * Math.PI) / 180));
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return bestD <= maxKm ? best : null;
}
