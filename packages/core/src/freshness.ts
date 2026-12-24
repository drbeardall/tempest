/**
 * Freshness. "Checked five minutes ago" is not "measured five minutes ago":
 * the label always says which clock it is reading.
 */
import type { DataKind, Provenance } from "./model.ts";
import { fmtAge, fmtClock, fmtMonthDay, sameLocalDay } from "./time.ts";
import type { Zone } from "./time.ts";

export type Freshness = "fresh" | "aging" | "stale";

/** Minutes after retrieval at which a source stops being fresh / becomes stale. */
const LIFETIME_MIN: Record<DataKind, [number, number]> = {
  observation: [60, 180],
  model: [90, 360],
  forecast: [180, 720],
  "official-notice": [20, 90],
  "user-entry": [Infinity, Infinity],
  "device-reading": [15, 30],
  calculation: [Infinity, Infinity],
  demo: [Infinity, Infinity],
};

export function freshness(kind: DataKind, retrievedAt: number, now: number): Freshness {
  const [fresh, stale] = LIFETIME_MIN[kind];
  const ageMin = (now - retrievedAt) / 60_000;
  if (ageMin <= fresh) return "fresh";
  if (ageMin <= stale) return "aging";
  return "stale";
}

const KIND_WORD: Record<DataKind, string> = {
  observation: "Observed",
  model: "Model estimate",
  forecast: "Forecast",
  "official-notice": "Official notice",
  "user-entry": "You entered",
  "device-reading": "Device reading",
  calculation: "Calculated",
  demo: "Demo data",
};

export interface SourceLine {
  state: Freshness;
  /** e.g. "Forecast · Open-Meteo · retrieved 6:09 PM (12 min ago)" */
  text: string;
  kindWord: string;
  ageText: string;
}

export function sourceLine(prov: Provenance, now: number, zone: Zone): SourceLine {
  const state = prov.kind === "demo" ? "fresh" : freshness(prov.kind, prov.retrievedAt, now);
  const kindWord = KIND_WORD[prov.kind];
  if (prov.kind === "demo") {
    return { state, kindWord, ageText: "", text: `Demo data · invented for this example · not a forecast` };
  }
  const when = sameLocalDay(prov.retrievedAt, now, zone)
    ? fmtClock(prov.retrievedAt, zone)
    : `${fmtMonthDay(prov.retrievedAt, zone)}, ${fmtClock(prov.retrievedAt, zone)}`;
  const ageText = fmtAge(prov.retrievedAt, now);
  return { state, kindWord, ageText, text: `${kindWord} · ${prov.sourceName} · retrieved ${when} (${ageText})` };
}
