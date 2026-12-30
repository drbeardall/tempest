/**
 * Normalized domain model. Provider response types never leave packages/providers;
 * every screen and engine works on these shapes.
 */
import type { Zone } from "./time.ts";

/* ───────────── provenance ───────────── */

/** What kind of thing a value is. The UI must never present one kind as another. */
export type DataKind =
  | "observation" // measured by an instrument at a place and time
  | "forecast" // a provider's forecast for a future interval
  | "model" // a model estimate for now (not an instrument reading)
  | "official-notice" // a warning, advisory or closure from an authority
  | "user-entry" // typed in by the user
  | "device-reading" // from an authorized personal device
  | "calculation" // computed locally from other values
  | "demo"; // invented for demonstration; never real

export interface Provenance {
  sourceId: string;
  /** Attribution text shown to the user. */
  sourceName: string;
  kind: DataKind;
  /** When this app fetched it. Not when it was measured. */
  retrievedAt: number;
  /** When the provider issued, observed or sampled it, if stated. */
  issuedAt?: number | null;
  /** Time represented by the current value. Never replace with retrieval time. */
  validAt?: number | null;
  /** End of the supplied forecast/data horizon, when known. */
  validUntil?: number | null;
  url?: string | null;
  /** Spatial representativeness, stated plainly. */
  representativeness?: string | null;
  note?: string | null;
}

/** Why a value is not there. A gap is never rendered as zero, "good" or "safe". */
export type Coverage =
  | "available"
  | "stale"
  | "missing" // source answered without this value
  | "out-of-coverage" // the source does not cover this place or season
  | "not-connected" // no adapter is configured for this source
  | "source-unavailable"; // the request failed

export interface PlaceRef {
  id: string;
  name: string;
  region?: string;
  lat: number;
  lon: number;
  elevationM?: number | null;
  zone: Zone;
  terrain: "valley" | "ridge" | "coast" | "city";
  /** True when the place is on the ocean: coastal panels apply. */
  coastal?: boolean;
}

/* ───────────── weather ───────────── */

export interface HourPoint {
  t: number;
  tempC: number | null;
  apparentC: number | null;
  humidity: number | null;
  precipProb: number | null;
  precipMm: number | null;
  code: number | null;
  cloud: number | null;
  windKmh: number | null;
  gustKmh: number | null;
  uv: number | null;
}

export interface CurrentPoint extends HourPoint {
  pressureHpa: number | null;
  windDir: number | null;
  isDay: boolean | null;
}

export interface DayPoint {
  /** Local midnight that starts the day. */
  t: number;
  code: number | null;
  tMaxC: number | null;
  tMinC: number | null;
  precipProbMax: number | null;
  precipSumMm: number | null;
  sunrise: number | null;
  sunset: number | null;
  uvMax: number | null;
  gustMaxKmh: number | null;
}

export interface WeatherSnapshot {
  current: CurrentPoint;
  hourly: HourPoint[];
  daily: DayPoint[];
  prov: Provenance;
}

export interface AirPoint {
  t: number;
  usAqi: number | null;
  pm25: number | null;
}

export interface AirSnapshot {
  current: AirPoint & { pm10: number | null; ozone: number | null };
  hourly: AirPoint[];
  prov: Provenance;
}

export const POLLEN_SPECIES = ["alder", "birch", "grass", "mugwort", "olive", "ragweed"] as const;
export type PollenSpecies = (typeof POLLEN_SPECIES)[number];
export interface PollenPoint {
  t: number;
  concentrations: Record<PollenSpecies, number | null>;
}
export interface PollenSnapshot {
  current: PollenPoint;
  hourly: PollenPoint[];
  unit: "grains/m³";
  model: "CAMS European pollen forecast";
  coverage: Coverage;
  reason: string;
  prov: Provenance;
}

/** Independent request channels: refreshes never substitute one source for another. */
export type LiveSource = "weather" | "air" | "pollen" | "alerts" | "marine" | "tides";
export interface SourceCheck {
  attemptedAt: number;
  lastSuccessfulAt: number | null;
  status: Coverage;
  error?: string;
}

export type AlertSeverity = "Extreme" | "Severe" | "Moderate" | "Minor" | "Unknown";

export interface OfficialAlert {
  id: string;
  event: string;
  headline: string;
  severity: AlertSeverity;
  urgency: string;
  certainty: string;
  areaDesc: string;
  sent: number | null;
  onset: number | null;
  /** Issuer's stated end of the hazard (not the message expiry). */
  ends: number | null;
  expires: number | null;
  /** Issuer's text, verbatim. Untrusted input: rendered as text, never interpreted. */
  description: string;
  instruction: string;
  senderName: string;
  url: string | null;
}

export interface AlertSet {
  coverage: Coverage;
  alerts: OfficialAlert[];
  /** What was checked, e.g. "NWS active alerts for this point". */
  scope: string;
  prov: Provenance | null;
  reason?: string;
}

export interface TideEvent {
  t: number;
  heightFt: number;
  type: "H" | "L";
}

export interface TideSet {
  station: string;
  stationName: string;
  datum: string;
  events: TideEvent[];
  prov: Provenance;
}

export interface MarineSnapshot {
  current: {
    t: number;
    waveHeightM: number | null;
    wavePeriodS: number | null;
    waveDir: number | null;
    swellHeightM: number | null;
    swellPeriodS: number | null;
    swellDir: number | null;
    seaTempC: number | null;
  };
  hourly: { t: number; waveHeightM: number | null; swellPeriodS: number | null }[];
  prov: Provenance;
}

/* ───────────── water quality ───────────── */

export type WaterHazardType =
  | "recreational-bacteria"
  | "sewage"
  | "harmful-algal-bloom"
  | "chemical-spill"
  | "boil-water"
  | "do-not-drink"
  | "do-not-use"
  | "fish-consumption"
  | "shellfish-harvest"
  | "site-notice";

export type WaterActivity = "water-contact" | "swallowing" | "drinking" | "harvest" | "pets" | "all-use" | "shore-walking";

/** Explicit status vocabulary. "No record" and "not monitored" are different states. */
export type WaterStatus =
  | "active-advisory"
  | "closed-by-authority"
  | "rescinded-by-authority"
  | "no-active-advisory-found"
  | "monitoring-unavailable"
  | "stale-unconfirmed"
  | "source-unavailable";

export interface WaterAdvisory {
  id: string;
  sourceId: string;
  issuingAuthority: string;
  jurisdiction: string;
  waterBodyOrUtilityId: string;
  placeName: string;
  boundaryPrecision: "official-polygon" | "named-segment" | "point" | "service-area" | "unknown";
  hazardType: WaterHazardType;
  contaminantOrIndicator: string | null;
  status: WaterStatus;
  applicableActivities: WaterActivity[];
  affectedSpeciesOrPopulations: string | null;
  issuedAt: number | null;
  effectiveAt: number | null;
  updatedAt: number | null;
  expiresAt: number | null;
  rescindedAt: number | null;
  sampleCollectedAt: number | null;
  labReportedAt: number | null;
  sampleLocation: string | null;
  resultValue: number | null;
  resultUnit: string | null;
  thresholdBasis: string | null;
  /** Issuer's words, verbatim. Untrusted input. */
  originalActionText: string;
  sourceLink: string | null;
  fetchedAt: number;
  lastSuccessfulCheck: number | null;
  monitoringSeason: string | null;
  coverageState: "current" | "seasonal-gap" | "unknown";
  extractionMethod: "structured-feed" | "manual-entry" | "page-read" | "user-report" | "demo";
  parserVersion: string;
  verificationState: "official" | "unverified-user-report" | "demo";
}

export interface WaterAdvisorySet {
  coverage: Coverage;
  records: WaterAdvisory[];
  scope: string;
  reason?: string;
}

/* ───────────── the world at a place ───────────── */

export interface World {
  place: PlaceRef;
  /** The clock the engines evaluate against. Injected, never read from Date.now(). */
  now: number;
  weather: WeatherSnapshot | null;
  weatherCoverage: Coverage;
  air: AirSnapshot | null;
  airCoverage: Coverage;
  alerts: AlertSet;
  tides: TideSet | null;
  marine: MarineSnapshot | null;
  water: WaterAdvisorySet;
  pollenCoverage: Coverage;
  pollen?: PollenSnapshot | null;
  pollenReason?: string;
  marineCoverage?: Coverage;
  tidesCoverage?: Coverage;
  /** Request state is separate from the age of the underlying measurements. */
  sourceChecks?: Partial<Record<LiveSource, SourceCheck>>;
  /** Test-fixture marker. Production loaders reject worlds carrying this marker. */
  demo: { label: string; note: string } | null;
  /** Recorded-test-fixture marker. Runtime uses unavailable/retained live data, never a recording fallback. */
  recorded: { reason: string } | null;
}

/* ───────────── recommendations ───────────── */

/** The action vocabulary. Every action names its trigger and its scope. */
export type Action =
  | "none" // nothing found that restricts this, in the sources checked
  | "prepare"
  | "extra-caution"
  | "change-time-or-route"
  | "avoid"
  | "stop-and-assess"
  | "urgent-help"
  | "emergency"
  | "cannot-assess";

export const ACTION_LABEL: Record<Action, string> = {
  none: "No restriction found",
  prepare: "Prepare",
  "extra-caution": "Use extra caution",
  "change-time-or-route": "Change time or route",
  avoid: "Avoid this under these conditions",
  "stop-and-assess": "Stop and assess",
  "urgent-help": "Seek urgent help",
  emergency: "Emergency action",
  "cannot-assess": "Cannot assess: information unavailable",
};

/** Rank for ordering only. It is never summed into a score. */
export const ACTION_RANK: Record<Action, number> = {
  none: 0,
  prepare: 1,
  "cannot-assess": 2,
  "extra-caution": 3,
  "change-time-or-route": 4,
  avoid: 5,
  "stop-and-assess": 6,
  "urgent-help": 7,
  emergency: 8,
};

/** Dimensions are reported side by side. A good one never cancels a bad one. */
export type Dimension =
  | "official-alerts"
  | "comfort"
  | "sun"
  | "uv"
  | "air"
  | "heat-cold"
  | "wind"
  | "water"
  | "coast"
  | "daylight"
  | "data";

export interface Finding {
  id: string;
  dimension: Dimension;
  action: Action;
  /** Short status, e.g. "AQI 33 (modeled)". */
  headline: string;
  /** One or two plain sentences. */
  detail: string;
  /** What set this off, e.g. "Gusts to 44 mph, 5–10 AM". */
  trigger: string;
  /** What it applies to, e.g. "Walking in open areas", "Water contact at this beach". */
  scope: string;
  evidence: EvidenceRef[];
  missing: string[];
  ruleId: string;
  /** Valid interval, when the finding is tied to a time window. */
  from?: number | null;
  to?: number | null;
}

export interface EvidenceRef {
  /** Evidence registry id (S01…) or a data source id (open-meteo, nws…). */
  id: string;
  label: string;
  kind: DataKind | "guidance" | "heuristic";
  at?: number | null;
}

export type ItemClass = "wear" | "carry" | "optional" | "not-suitable" | "not-needed";

export interface GearItem {
  id: string;
  label: string;
  cls: ItemClass;
  icon: string;
  reason: string;
  basis: "guidance" | "heuristic";
  sourceIds: string[];
  /** Missing it should trigger a plan review rather than a quiet reminder. */
  critical?: boolean;
  group?: string;
}

export type ActivityKind =
  | "errand"
  | "commute"
  | "walk"
  | "hike"
  | "run"
  | "cycle"
  | "outdoor-work"
  | "beach"
  | "paddle"
  | "event";

export type Intensity = "rest" | "easy" | "moderate" | "hard";

export interface UserPrefs {
  units: "us" | "metric";
  /** -1 runs cold, 0 neutral, +1 runs warm. */
  thermal: -1 | 0 | 1;
  /** Any of the AirNow sensitive groups applies (self-declared; never inferred). */
  airSensitive: boolean;
  fluid: { mode: "none" | "track-only" | "user-goal" | "clinician-plan"; goalL: number | null; maxL: number | null };
  hasGlucosePlan: boolean;
  usesCgm: boolean;
  glucoseUnit: "mg/dL" | "mmol/L";
  profile: "adult" | "child";
}

export const DEFAULT_PREFS: UserPrefs = {
  units: "us",
  thermal: 0,
  airSensitive: false,
  fluid: { mode: "none", goalL: null, maxL: null },
  hasGlucosePlan: false,
  usesCgm: false,
  glucoseUnit: "mg/dL",
  profile: "adult",
};
