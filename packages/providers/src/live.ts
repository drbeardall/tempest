/**
 * Live loading. One call fetches every source for a place in parallel. Each
 * source succeeds or fails on its own: a dead air-quality endpoint never blanks
 * the forecast, and a failed source is reported as "source unavailable", never
 * as an empty (clean) result.
 *
 * `fetch` and the clock are injected so this runs the same in a browser, in
 * React Native and under test.
 */
import type { AirSnapshot, AlertSet, MarineSnapshot, PlaceRef, TideSet, WeatherSnapshot, World } from "../../core/src/model.ts";
import { localParts } from "../../core/src/time.ts";
import { nearestStation, normalizeTides, tidesUrl } from "./coops.ts";
import { alertsUrl, normalizeAlerts, outOfCoverage, unavailable } from "./nws.ts";
import { airUrl, forecastUrl, marineUrl, normalizeAir, normalizeForecast, normalizeMarine, ProviderError } from "./openMeteo.ts";
import { inNwsCoverage } from "./places.ts";
import { waterFor } from "./waterSources.ts";

export type FetchLike = (url: string, init?: { signal?: AbortSignal; headers?: Record<string, string> }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export interface LiveDeps {
  fetch: FetchLike;
  now: () => number;
  /** Per-request timeout. */
  timeoutMs?: number;
}

async function getJson(url: string, deps: LiveDeps, signal: AbortSignal | undefined, source: string): Promise<unknown> {
  const ctl = new AbortController();
  const onAbort = () => ctl.abort();
  signal?.addEventListener("abort", onAbort);
  const timer = setTimeout(() => ctl.abort(), deps.timeoutMs ?? 12_000);
  try {
    const res = await deps.fetch(url, { signal: ctl.signal, headers: { Accept: "application/json" } });
    if (!res.ok) throw new ProviderError(source, `HTTP ${res.status}`);
    return await res.json();
  } catch (e) {
    if (e instanceof ProviderError) throw e;
    throw new ProviderError(source, signal?.aborted ? "cancelled" : "request failed or timed out");
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

/** One retry with jitter for transient failures. Cancellation is never retried. */
async function withRetry<T>(run: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  try {
    return await run();
  } catch (first) {
    if (signal?.aborted) throw first;
    await new Promise((r) => setTimeout(r, 400 + Math.random() * 500));
    if (signal?.aborted) throw first;
    return run();
  }
}

export interface LoadResult {
  world: World;
  /** Per-source failures, for diagnostics. Coordinates are never included. */
  errors: { source: string; message: string }[];
}

export async function loadWorld(place: PlaceRef, deps: LiveDeps, signal?: AbortSignal): Promise<LoadResult> {
  const errors: LoadResult["errors"] = [];
  const note = (source: string, e: unknown) => errors.push({ source, message: e instanceof Error ? e.message : "failed" });
  const t0 = deps.now();

  const weatherP = withRetry(() => getJson(forecastUrl(place.lat, place.lon), deps, signal, "open-meteo"), signal).then((raw) => normalizeForecast(raw, deps.now()));
  const airP = withRetry(() => getJson(airUrl(place.lat, place.lon), deps, signal, "open-meteo-air"), signal).then((raw) => normalizeAir(raw, deps.now()));
  const covered = inNwsCoverage(place.lat, place.lon);
  const alertsP: Promise<AlertSet> = covered
    ? withRetry(() => getJson(alertsUrl(place.lat, place.lon), deps, signal, "nws"), signal).then((raw) => normalizeAlerts(raw, deps.now()))
    : Promise.resolve(outOfCoverage());
  const station = place.coastal ? nearestStation(place.lat, place.lon) : null;
  const p = localParts(t0, place.zone);
  const ymd = `${p.year}${String(p.month).padStart(2, "0")}${String(p.day).padStart(2, "0")}`;
  const tidesP: Promise<TideSet | null> = station
    ? withRetry(() => getJson(tidesUrl(station.id, ymd), deps, signal, "noaa-coops"), signal).then((raw) => normalizeTides(raw, station, place.zone, deps.now()))
    : Promise.resolve(null);
  const marineP: Promise<MarineSnapshot | null> = place.coastal
    ? withRetry(() => getJson(marineUrl(place.lat, place.lon), deps, signal, "open-meteo-marine"), signal).then((raw) => normalizeMarine(raw, deps.now()))
    : Promise.resolve(null);

  const [weatherR, airR, alertsR, tidesR, marineR] = await Promise.allSettled([weatherP, airP, alertsP, tidesP, marineP]);
  let weather: WeatherSnapshot | null = null;
  let air: AirSnapshot | null = null;
  let alerts: AlertSet;
  let tides: TideSet | null = null;
  let marine: MarineSnapshot | null = null;
  if (weatherR.status === "fulfilled") weather = weatherR.value;
  else note("open-meteo", weatherR.reason);
  if (airR.status === "fulfilled") air = airR.value;
  else note("open-meteo-air", airR.reason);
  if (alertsR.status === "fulfilled") alerts = alertsR.value;
  else {
    note("nws", alertsR.reason);
    alerts = unavailable("The National Weather Service did not answer. This is not the same as no alerts.");
  }
  if (tidesR.status === "fulfilled") tides = tidesR.value;
  else note("noaa-coops", tidesR.reason);
  if (marineR.status === "fulfilled") marine = marineR.value;
  else note("open-meteo-marine", marineR.reason);

  const now = deps.now();
  const world: World = {
    place,
    now,
    weather,
    weatherCoverage: weather ? "available" : "source-unavailable",
    air,
    airCoverage: air ? (air.current.usAqi == null ? "missing" : "available") : "source-unavailable",
    alerts,
    tides,
    marine,
    water: waterFor(place, now),
    pollenCoverage: "not-connected",
    demo: null,
    recorded: null,
  };
  return { world, errors };
}

/**
 * Keeps only the newest request's result. Switching places quickly must never
 * let an older place's response overwrite the current one.
 */
export function latestOnly() {
  let seq = 0;
  let ctl: AbortController | null = null;
  return {
    begin(): { id: number; signal: AbortSignal } {
      ctl?.abort();
      ctl = new AbortController();
      seq += 1;
      return { id: seq, signal: ctl.signal };
    },
    isCurrent(id: number): boolean {
      return id === seq;
    },
    cancel(): void {
      ctl?.abort();
    },
  };
}

/** True when every key source failed: the caller should fall back to a recording and say so. */
export function isBlackout(result: LoadResult): boolean {
  return result.world.weather == null && result.world.air == null && result.world.alerts.coverage === "source-unavailable";
}
