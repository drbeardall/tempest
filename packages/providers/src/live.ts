/** Independent live requests, selective refresh and honest last-success preservation. */
import type { Coverage, LiveSource, PlaceRef, Provenance, World } from "../../core/src/model.ts";
import { provenanceFreshness } from "../../core/src/freshness.ts";
import { localParts } from "../../core/src/time.ts";
import { nearestStation, normalizeTides, tidesUrl } from "./coops.ts";
import { alertsUrl, normalizeAlerts, outOfCoverage, unavailable } from "./nws.ts";
import { airUrl, forecastUrl, marineUrl, normalizeAir, normalizeForecast, normalizeMarine, ProviderError } from "./openMeteo.ts";
import { inPollenCoverage, normalizePollen, POLLEN_OUTSIDE_COVERAGE, pollenUrl } from "./pollen.ts";
import { inNwsCoverage } from "./places.ts";
import { waterFor } from "./waterSources.ts";

export type { LiveSource } from "../../core/src/model.ts";
export type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;
export interface LiveDeps { fetch: FetchLike; now: () => number; timeoutMs?: number }
export interface LoadOptions { sources?: readonly LiveSource[]; previous?: World }
export interface LoadResult { world: World; errors: { source: string; message: string }[] }
const SOURCES: readonly LiveSource[] = ["weather", "air", "pollen", "alerts", "marine", "tides"];
const IDS: Record<LiveSource, string> = { weather: "open-meteo", air: "open-meteo-air", pollen: "open-meteo-pollen", alerts: "nws", marine: "open-meteo-marine", tides: "noaa-coops" };

async function getJson(url: string, deps: LiveDeps, signal: AbortSignal | undefined, source: string): Promise<unknown> {
  if (signal?.aborted) throw new ProviderError(source, "cancelled");
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  signal?.addEventListener("abort", onAbort, { once: true });
  const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 12_000);
  try {
    const res = await deps.fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new ProviderError(source, `HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError(source, signal?.aborted ? "cancelled" : "request failed or timed out");
  } finally { clearTimeout(timer); signal?.removeEventListener("abort", onAbort); }
}

async function withRetry<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  try { return await run(); }
  catch (first) {
    if (signal?.aborted || (first instanceof Error && /HTTP 4(?!08|29)\d{2}/.test(first.message))) throw first;
    await new Promise<void>((resolve) => {
      const finish = () => { clearTimeout(timer); signal?.removeEventListener("abort", finish); resolve(); };
      const timer = setTimeout(finish, 400 + Math.random() * 500);
      signal?.addEventListener("abort", finish, { once: true });
    });
    if (signal?.aborted) throw first;
    return run();
  }
}

function emptyWorld(place: PlaceRef, now: number): World {
  return {
    place, now, weather: null, weatherCoverage: "not-connected", air: null, airCoverage: "not-connected",
    alerts: unavailable("An official alert check has not completed."), tides: null, tidesCoverage: "not-connected", marine: null, marineCoverage: "not-connected",
    water: waterFor(place, now), pollen: null, pollenCoverage: inPollenCoverage(place.lat, place.lon) ? "not-connected" : "out-of-coverage",
    pollenReason: inPollenCoverage(place.lat, place.lon) ? "A pollen model request has not completed." : POLLEN_OUTSIDE_COVERAGE,
    sourceChecks: {}, demo: null, recorded: null,
  };
}
const aged = (coverage: Coverage, prov: Provenance | undefined, now: number): Coverage => coverage === "available" && prov && provenanceFreshness(prov, now) === "stale" ? "stale" : coverage;

/** Re-evaluate aging without network requests or rewriting provider timestamps. */
export function ageWorld(world: World, now: number): World {
  return {
    ...world, now,
    weatherCoverage: aged(world.weatherCoverage, world.weather?.prov, now),
    airCoverage: aged(world.airCoverage, world.air?.prov, now),
    pollenCoverage: aged(world.pollenCoverage, world.pollen?.prov, now),
    marineCoverage: aged(world.marineCoverage ?? (world.marine ? "available" : "not-connected"), world.marine?.prov, now),
    tidesCoverage: aged(world.tidesCoverage ?? (world.tides ? "available" : "not-connected"), world.tides?.prov, now),
    alerts: { ...world.alerts, coverage: aged(world.alerts.coverage, world.alerts.prov ?? undefined, now) },
  };
}

export async function loadWorld(place: PlaceRef, deps: LiveDeps, signal?: AbortSignal, options: LoadOptions = {}): Promise<LoadResult> {
  if (!Number.isFinite(place.lat) || !Number.isFinite(place.lon) || Math.abs(place.lat) > 90 || Math.abs(place.lon) > 180) throw new ProviderError("location", "invalid coordinates");
  const t0 = deps.now();
  const prior = options.previous;
  const eligible = prior && !prior.demo && !prior.recorded && prior.place.id === place.id && prior.place.lat === place.lat && prior.place.lon === place.lon;
  const world: World = eligible ? { ...prior, place, now: t0, sourceChecks: { ...prior.sourceChecks }, alerts: { ...prior.alerts }, demo: null, recorded: null } : emptyWorld(place, t0);
  const checks = world.sourceChecks ?? {};
  world.sourceChecks = checks;
  const selected = new Set(options.sources ?? SOURCES);
  const get = (source: LiveSource, url: string) => withRetry(() => getJson(url, deps, signal, IDS[source]), signal);
  const success = (source: LiveSource, status: Coverage) => { checks[source] = { attemptedAt: t0, lastSuccessfulAt: deps.now(), status }; };
  const fail = (source: LiveSource, e: unknown) => {
    const message = e instanceof ProviderError ? e.message : `${IDS[source]}: request or response validation failed`;
    checks[source] = { attemptedAt: t0, lastSuccessfulAt: checks[source]?.lastSuccessfulAt ?? null, status: "source-unavailable", error: message };
    if (source === "weather") world.weatherCoverage = world.weather ? "stale" : "source-unavailable";
    if (source === "air") world.airCoverage = world.air ? "stale" : "source-unavailable";
    if (source === "pollen") { world.pollenCoverage = world.pollen ? "stale" : "source-unavailable"; world.pollenReason = "Pollen refresh failed. Any retained model values have their original timestamp; current local exposure is unknown."; }
    if (source === "marine") world.marineCoverage = world.marine ? "stale" : "source-unavailable";
    if (source === "tides") world.tidesCoverage = world.tides ? "stale" : "source-unavailable";
    if (source === "alerts") world.alerts = world.alerts.prov ? { ...world.alerts, coverage: "stale", reason: "The latest official alert check failed. Previously received notices are retained with their original dates; new or cancelled notices may be missing." } : unavailable("The National Weather Service did not answer. This is not the same as no alerts.");
  };
  const fetchOne = async (source: LiveSource) => {
    if (!selected.has(source)) return;
    try {
      if (source === "weather") {
        world.weather = normalizeForecast(await get(source, forecastUrl(place.lat, place.lon)), deps.now());
        world.weatherCoverage = "available"; success(source, "available");
      } else if (source === "air") {
        world.air = normalizeAir(await get(source, airUrl(place.lat, place.lon)), deps.now());
        world.airCoverage = world.air.current.usAqi == null ? "missing" : "available"; success(source, world.airCoverage);
      } else if (source === "pollen") {
        if (!inPollenCoverage(place.lat, place.lon)) { world.pollen = null; world.pollenCoverage = "out-of-coverage"; world.pollenReason = POLLEN_OUTSIDE_COVERAGE; success(source, "out-of-coverage"); return; }
        world.pollen = normalizePollen(await get(source, pollenUrl(place.lat, place.lon)), deps.now());
        world.pollenCoverage = world.pollen.coverage; world.pollenReason = world.pollen.reason; success(source, world.pollenCoverage);
      } else if (source === "alerts") {
        world.alerts = inNwsCoverage(place.lat, place.lon) ? normalizeAlerts(await get(source, alertsUrl(place.lat, place.lon)), deps.now()) : outOfCoverage();
        success(source, world.alerts.coverage);
      } else if (source === "marine") {
        world.marine = place.coastal ? normalizeMarine(await get(source, marineUrl(place.lat, place.lon)), deps.now()) : null;
        world.marineCoverage = place.coastal ? "available" : "out-of-coverage"; success(source, world.marineCoverage);
      } else if (source === "tides") {
        const station = place.coastal ? nearestStation(place.lat, place.lon) : null;
        const p = localParts(t0, place.zone);
        const ymd = `${p.year}${String(p.month).padStart(2, "0")}${String(p.day).padStart(2, "0")}`;
        world.tides = station ? normalizeTides(await get(source, tidesUrl(station.id, ymd)), station, place.zone, deps.now()) : null;
        world.tidesCoverage = station ? "available" : "out-of-coverage"; success(source, world.tidesCoverage);
      }
    } catch (e) { fail(source, e); }
  };
  await Promise.all(SOURCES.map(fetchOne));
  const errors = SOURCES.flatMap((source) => checks[source]?.error ? [{ source: IDS[source], message: checks[source]?.error as string }] : []);
  return { world: ageWorld(world, deps.now()), errors };
}

export function latestOnly() {
  let seq = 0;
  let ctl: AbortController | null = null;
  return {
    begin(): { id: number; signal: AbortSignal } { ctl?.abort(); ctl = new AbortController(); seq += 1; return { id: seq, signal: ctl.signal }; },
    isCurrent(id: number): boolean { return id === seq; },
    cancel(): void { ctl?.abort(); seq += 1; },
  };
}
/** A failed initial load has no substituted recording or invented values. */
export function isBlackout(result: LoadResult): boolean {
  return result.world.weather == null && result.world.air == null && result.world.alerts.coverage === "source-unavailable";
}
