/**
 * App state that both clients keep: preferences, the plan being built and the
 * health log. It is plain JSON, stored on the device only. This module is
 * platform-neutral: the web app keeps it in localStorage and the phone app in
 * on-device storage, and both revive it through the same function.
 */
import { DEFAULT_PREFS, FIXTURE_RESERVE_L } from "../../core/src/index.ts";
import type { BpReading, CoordFormat, FluidEntry, GlucoseReading, OutingChoice, PlaceRef, RefillStatus, UserPrefs } from "../../core/src/index.ts";
import { SAVED_PLACES } from "../../providers/src/index.ts";
import { DEFAULT_REFRESH, normalizeRefreshSettings } from "./refresh.ts";
import type { RefreshSettings } from "./refresh.ts";

export const STORAGE_KEY = "veyentra.v1";

/** Legacy identifiers are accepted only so old local saves can be migrated. */
type SavedPlaceId = "canby" | "newport";
type LegacyScenarioId = "trail-clear" | "smoke" | "heat" | "thunder" | "frost" | "beach-advisory";

export interface Settings {
  theme: "system" | "light" | "dark";
  textScale: 1 | 1.15 | 1.3;
  motion: "system" | "reduce";
  coordFormat: CoordFormat;
}

export interface PlanState {
  /** "fixture" is the specification's 10.7-mile demonstration route; "custom" is the user's own numbers. */
  preset: "fixture" | "custom";
  distanceKm: number;
  ascentM: number;
  paceKmh: number;
  /** Whether the pace already includes hills ("known") or is a flat-ground pace ("flat"). */
  paceKind: "known" | "flat";
  breaksMin: number;
  /** Start time, as hours after local midnight on the chosen day. */
  startHour: number;
  startDay: 0 | 1 | 2;
  rateId: string;
  customRate: [number, number];
  reserveL: number;
  capacityL: number | null;
  refillOn: boolean;
  refillStatus: RefillStatus;
  packed: string[];
}

export interface HealthLog {
  bp: BpReading[];
  glucose: GlucoseReading[];
  fluids: FluidEntry[];
  pulse: PulseReading[];
}

export interface PulseReading {
  id: string;
  t: number;
  sampleAt: number;
  bpm: number;
  method: "counted" | "monitor" | "wearable" | "camera-estimate";
  source: string;
}

export interface Saved {
  v: 1;
  /** Which visual design the settings were last saved under. */
  look?: 2;
  /** The first-run welcome has been seen. Absent until then. */
  welcomed?: true;
  /** What to call the person, if they said. Stays on the device. */
  name: string;
  prefs: UserPrefs;
  settings: Settings;
  placeId: SavedPlaceId | "here";
  /** The place made from the device's position, when the user asked for it. */
  here: PlaceRef | null;
  scenario: LegacyScenarioId | null;
  outing: OutingChoice;
  plan: PlanState;
  health: HealthLog;
  /** The user agreed to send the facts on screen to a language model for re-wording. */
  aiConsent: boolean;
  usesHearingDevice: boolean;
  refresh: RefreshSettings;
}

export const DEFAULT_PLAN: PlanState = {
  preset: "custom",
  distanceKm: 0,
  ascentM: 0,
  paceKmh: 2.0 * 1.609344,
  paceKind: "known",
  breaksMin: 0,
  startHour: 8,
  startDay: 1,
  rateId: "custom",
  customRate: [0, 0],
  reserveL: FIXTURE_RESERVE_L,
  capacityL: null,
  refillOn: false,
  refillStatus: "unverified",
  packed: [],
};

export const DEFAULT_SAVED: Saved = {
  v: 1,
  prefs: DEFAULT_PREFS,
  look: 2,
  name: "",
  settings: { theme: "dark", textScale: 1, motion: "system", coordFormat: "dd" },
  placeId: "canby",
  here: null,
  scenario: null,
  outing: { activity: "walk", durationH: 1 },
  plan: DEFAULT_PLAN,
  health: { bp: [], glucose: [], fluids: [], pulse: [] },
  aiConsent: false,
  usesHearingDevice: false,
  refresh: DEFAULT_REFRESH,
};

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** True when a stored value looks like this app's saved state. */
export function isSaved(x: unknown): boolean {
  return isObject(x) && x.v === 1;
}

/** Merge whatever was stored over the defaults, so an old or damaged save never breaks the app. */
export function reviveSaved(raw: unknown): Saved {
  if (!isObject(raw) || raw.v !== 1) return DEFAULT_SAVED;
  const r = raw as Partial<Saved>;
  const health = isObject(r.health) ? (r.health as Partial<HealthLog>) : {};
  const prefs = isObject(r.prefs) ? (r.prefs as Partial<UserPrefs>) : {};
  return {
    ...DEFAULT_SAVED,
    ...r,
    prefs: { ...DEFAULT_PREFS, ...prefs, fluid: { ...DEFAULT_PREFS.fluid, ...(isObject(prefs.fluid) ? prefs.fluid : {}) } },
    // The dusk look arrived with look 2: anything saved before it moves to dark once, and the choice is the user's after that.
    look: 2,
    welcomed: r.welcomed === true ? true : undefined,
    name: typeof r.name === "string" ? r.name.slice(0, 40) : "",
    settings: { ...DEFAULT_SAVED.settings, ...(isObject(r.settings) ? r.settings : {}), ...(r.look === 2 ? {} : { theme: "dark" as const }) },
    outing: { ...DEFAULT_SAVED.outing, ...(isObject(r.outing) ? r.outing : {}) },
    scenario: null,
    aiConsent: false,
    refresh: normalizeRefreshSettings(r.refresh),
    plan: { ...DEFAULT_PLAN, ...(isObject(r.plan) && r.plan.preset !== "fixture" ? r.plan : {}), preset: "custom", rateId: isObject(r.plan) && r.plan.rateId !== "fixture" && typeof r.plan.rateId === "string" ? r.plan.rateId : "custom", packed: isObject(r.plan) && Array.isArray((r.plan as Partial<PlanState>).packed) ? ((r.plan as PlanState).packed as string[]).filter((x) => typeof x === "string").slice(0, 500) : [] },
    health: { bp: Array.isArray(health.bp) ? health.bp : [], glucose: Array.isArray(health.glucose) ? health.glucose : [], fluids: Array.isArray(health.fluids) ? health.fluids : [], pulse: Array.isArray(health.pulse) ? health.pulse.filter((x) => isObject(x) && typeof x.bpm === "number" && Number.isFinite(x.bpm) && x.bpm > 0 && x.bpm <= 300 && Number.isFinite(x.sampleAt) && typeof x.source === "string" && ["counted", "monitor", "wearable", "camera-estimate"].includes(x.method)).slice(0, 500) : [] },
    placeId: r.placeId === "newport" ? "newport" : r.placeId === "here" && isObject(r.here) ? "here" : "canby",
    here: isObject(r.here) ? (r.here as unknown as PlaceRef) : null,
  };
}

/** The place the saved state points at. */
export function resolvePlace(saved: Saved): PlaceRef {
  if (saved.placeId === "here" && saved.here) return saved.here;
  return SAVED_PLACES.find((p) => p.id === saved.placeId) ?? (SAVED_PLACES[0] as PlaceRef);
}
