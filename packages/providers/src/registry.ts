/** Reviewed provider catalog. A listed official link is not a connected data feed. */
import type { Coverage, LiveSource, Provenance, World } from "../../core/src/model.ts";
import { provenanceFreshness } from "../../core/src/freshness.ts";
import { POLLEN_DOCUMENTATION, US_POLLEN_HISTORY, US_POLLEN_SOURCE } from "./pollen.ts";

export interface ProviderDefinition {
  id: string;
  label: string;
  channel: LiveSource | "geocoding" | "water" | "traffic" | "public-safety" | "pollen-history";
  integration: "live-adapter" | "official-link" | "not-configured" | "historical-link";
  access: "no-key" | "registration-key" | "licensed-access" | "public-page";
  documentationUrl: string;
  termsUrl: string;
  attribution: string;
  coverage: string;
  defaultRefreshMinutes: number | null;
  notes: string;
  checkedOn: "2026-12-30";
}
const OPEN_METEO_TERMS = "https://open-meteo.com/en/terms";
const checkedOn = "2026-12-30" as const;
export const PROVIDER_REGISTRY: readonly ProviderDefinition[] = [
  { id: "open-meteo", label: "Weather forecast", channel: "weather", integration: "live-adapter", access: "no-key", documentationUrl: "https://open-meteo.com/en/docs", termsUrl: OPEN_METEO_TERMS, attribution: "Weather data by Open-Meteo", coverage: "Global weather model grids; resolution varies", defaultRefreshMinutes: 15, notes: "Current values are model estimates. Free hosted access is noncommercial/prototype use with limits; public commercial hosting needs compliant licensing or an alternative. Faster polling does not make the model update faster.", checkedOn },
  { id: "open-meteo-air", label: "Air quality", channel: "air", integration: "live-adapter", access: "no-key", documentationUrl: POLLEN_DOCUMENTATION, termsUrl: OPEN_METEO_TERMS, attribution: "CAMS ENSEMBLE / CAMS global data via Open-Meteo", coverage: "European regional and global model grids; not a nearby monitor", defaultRefreshMinutes: 30, notes: "US AQI scale and modeled PM2.5; source-valid time is separate from retrieval. Hosted usage limits and attribution apply.", checkedOn },
  { id: "open-meteo-pollen", label: "Pollen forecast", channel: "pollen", integration: "live-adapter", access: "no-key", documentationUrl: POLLEN_DOCUMENTATION, termsUrl: OPEN_METEO_TERMS, attribution: "CAMS regional pollen forecasts via Open-Meteo", coverage: "CAMS European model region (25°W–45°E, 30°N–72°N); missing species remain unknown", defaultRefreshMinutes: 60, notes: "Six species, grains/m³, approximately 11-km experimental model forecast. Not current US station counts. Availability varies by model/season. No generic allergy score is derived.", checkedOn },
  { id: "nws", label: "Official weather alerts", channel: "alerts", integration: "live-adapter", access: "no-key", documentationUrl: "https://www.weather.gov/documentation/services-web-api", termsUrl: "https://www.weather.gov/disclaimer", attribution: "National Weather Service / NOAA", coverage: "Supported US locations and territories; point/zone coverage applies", defaultRefreshMinutes: 5, notes: "Public government data, rate limited. Five minutes is an app default, not a guarantee of hazard detection. Keep official WEA/weather-radio channels enabled.", checkedOn },
  { id: "open-meteo-marine", label: "Offshore waves", channel: "marine", integration: "live-adapter", access: "no-key", documentationUrl: "https://open-meteo.com/en/docs/marine-weather-api", termsUrl: OPEN_METEO_TERMS, attribution: "Marine models via Open-Meteo", coverage: "Available ocean model cells; not surf at the beach", defaultRefreshMinutes: 30, notes: "Wave height and period are model context, not a personal sneaker-wave or swimming-risk forecast.", checkedOn },
  { id: "noaa-coops", label: "Tide predictions", channel: "tides", integration: "live-adapter", access: "no-key", documentationUrl: "https://api.tidesandcurrents.noaa.gov/api/prod/", termsUrl: "https://www.noaa.gov/disclaimer", attribution: "NOAA CO-OPS", coverage: "Configured nearby tide stations, with stated station and datum", defaultRefreshMinutes: 360, notes: "Astronomical high/low tide predictions are not observed storm surge or water quality. Station coverage is explicit.", checkedOn },
  { id: "odot-tripcheck", label: "Oregon road incidents", channel: "traffic", integration: "not-configured", access: "registration-key", documentationUrl: "https://www.tripcheck.com/Pages/API", termsUrl: "https://apiportal.odot.state.or.us/", attribution: "Oregon Department of Transportation / contributing agencies", coverage: "Oregon reported highway and participating local-road incidents", defaultRefreshMinutes: null, notes: "ODOT publishes free XML/JSON data, but API enrollment and a subscription key are needed. This build links to the official service; it does not fabricate congestion or route ETA.", checkedOn },
  { id: "portland-police-history", label: "Reported crime history", channel: "public-safety", integration: "historical-link", access: "public-page", documentationUrl: "https://www.portland.gov/police/open-data/reported-crime-data", termsUrl: "https://www.portland.gov/police/open-data/reported-crime-data", attribution: "Portland Police Bureau", coverage: "Portland reported data, approximately one month after month end; not Canby live incidents", defaultRefreshMinutes: null, notes: "Historical reports and reporting gaps cannot establish individual crime likelihood or a safest route.", checkedOn },
  { id: "oha-beaches", label: "Beach water notices", channel: "water", integration: "official-link", access: "public-page", documentationUrl: "https://www.oregon.gov/oha/ph/HealthyEnvironments/Recreation/BeachWaterQuality/Pages/status.aspx", termsUrl: "https://www.oregon.gov/oha/ph/HealthyEnvironments/Recreation/BeachWaterQuality/Pages/status.aspx", attribution: "Oregon Health Authority / Oregon DEQ", coverage: "Selected Oregon beaches, seasonal sampling", defaultRefreshMinutes: null, notes: "The app does not automatically ingest this page. No-monitoring and no advisory are not proof of safe water.", checkedOn },
  { id: "nab-pollen", label: "US pollen station reports", channel: "pollen", integration: "official-link", access: "licensed-access", documentationUrl: US_POLLEN_SOURCE, termsUrl: "https://allergist.aaaai.org/forms/NABDataReleaseInformation.pdf", attribution: "AAAAI National Allergy Bureau and contributing stations", coverage: "Participating station reports, with local measurement dates", defaultRefreshMinutes: null, notes: "Current report access and reuse are subject to station/AAAAI permissions. No scraped or licensed US counts are included in this build.", checkedOn },
  { id: "cdc-pollen-history", label: "US historical pollen context", channel: "pollen-history", integration: "historical-link", access: "public-page", documentationUrl: US_POLLEN_HISTORY, termsUrl: US_POLLEN_HISTORY, attribution: "CDC / AAAAI National Allergy Bureau", coverage: "Selected US cities and years 2003–2024", defaultRefreshMinutes: null, notes: "Official historical dataset link. This is not a live pollen forecast or today's count; this build does not import its records automatically.", checkedOn },
];

export interface SourceManifestEntry {
  channel: LiveSource;
  sourceId: string;
  coverage: Coverage;
  retrievedAt: number | null;
  validAt: number | null;
  issuedAt: number | null;
  validUntil: number | null;
  freshness: string;
  sourceKind: string | null;
  sourceUrl: string | null;
  lastAttemptAt: number | null;
  lastSuccessfulAt: number | null;
  lastError: string | null;
}
function sourceDocumentation(sourceId: string): string | null {
  return PROVIDER_REGISTRY.find((p) => p.id === sourceId)?.documentationUrl ?? null;
}
function exportProvenance(prov: Provenance): Provenance {
  // Export documentation, never a possibly coordinate-bearing request URL.
  return { ...prov, url: sourceDocumentation(prov.sourceId) };
}
export function worldSourceManifest(world: World): SourceManifestEntry[] {
  const entries: [LiveSource, string, Coverage, Provenance | null | undefined][] = [
    ["weather", "open-meteo", world.weatherCoverage, world.weather?.prov],
    ["air", "open-meteo-air", world.airCoverage, world.air?.prov],
    ["pollen", "open-meteo-pollen", world.pollenCoverage, world.pollen?.prov],
    ["alerts", "nws", world.alerts.coverage, world.alerts.prov],
    ["marine", "open-meteo-marine", world.marineCoverage ?? (world.marine ? "available" : "out-of-coverage"), world.marine?.prov],
    ["tides", "noaa-coops", world.tidesCoverage ?? (world.tides ? "available" : "out-of-coverage"), world.tides?.prov],
  ];
  return entries.map(([channel, sourceId, coverage, prov]) => ({
    channel, sourceId, coverage, retrievedAt: prov?.retrievedAt ?? null, validAt: prov?.validAt ?? null, issuedAt: prov?.issuedAt ?? null,
    validUntil: prov?.validUntil ?? null, freshness: prov ? provenanceFreshness(prov, world.now) : "unavailable", sourceKind: prov?.kind ?? null,
    sourceUrl: sourceDocumentation(sourceId),
    lastAttemptAt: world.sourceChecks?.[channel]?.attemptedAt ?? null, lastSuccessfulAt: world.sourceChecks?.[channel]?.lastSuccessfulAt ?? null,
    lastError: world.sourceChecks?.[channel]?.error ?? null,
  }));
}

/** User-initiated public-data export. No preferences, health readings, tokens or route history. */
export function worldSnapshotManifest(world: World, options: { includeCoordinates?: boolean } = {}) {
  return {
    schema: "veyentra.public-data-snapshot.v1",
    createdAt: new Date(world.now).toISOString(),
    notice: "Public provider snapshot with original timestamps and explicit gaps. It is not a current alert service, clinical assessment or proof of safety.",
    place: { name: world.place.name, region: world.place.region ?? null, zone: world.place.zone.tz, ...(options.includeCoordinates ? { latitude: world.place.lat, longitude: world.place.lon } : {}) },
    // Errors can originate in provider text. Keep failure state without exporting
    // request details that might echo the user's coordinates.
    sources: worldSourceManifest(world).map((source) => ({ ...source, lastError: source.lastError ? "The last provider request failed; request details are excluded from this public-data export." : null })),
    registry: PROVIDER_REGISTRY,
    data: {
      weather: world.weather ? { ...world.weather, prov: exportProvenance(world.weather.prov) } : null,
      air: world.air ? { ...world.air, prov: exportProvenance(world.air.prov) } : null,
      pollen: world.pollen ? { ...world.pollen, prov: exportProvenance(world.pollen.prov) } : null,
      alerts: { ...world.alerts, prov: world.alerts.prov ? exportProvenance(world.alerts.prov) : null },
      marine: world.marine ? { ...world.marine, prov: exportProvenance(world.marine.prov) } : null,
      tides: world.tides ? { ...world.tides, prov: exportProvenance(world.tides.prov) } : null,
      water: { ...world.water, records: world.water.records.filter((r) => r.verificationState === "official" && r.extractionMethod !== "user-report") },
    },
  };
}
