/**
 * Recorded snapshot: real provider responses captured on Dec 23, 2026 at 6:09 PM
 * PST. Used when live data cannot be fetched (offline, or a host that blocks
 * network access), and as fixtures in tests. It is never presented as live:
 * every World built from it says it is a recording and how old it is.
 */
import type { World } from "../../core/src/model.ts";
import { TIDE_STATIONS, normalizeTides } from "./coops.ts";
import { normalizeAlerts } from "./nws.ts";
import { normalizeAir, normalizeForecast, normalizeMarine } from "./openMeteo.ts";
import { CANBY, NEWPORT } from "./places.ts";
import { CANBY_AIR, CANBY_ALERTS, CANBY_FORECAST, NEWPORT_ALERTS, NEWPORT_FORECAST, NEWPORT_MARINE, SOUTH_BEACH_TIDES } from "./recorded.data.ts";
import { waterFor } from "./waterSources.ts";

export const RECORDED_AT = Date.UTC(2026, 11, 24, 2, 9, 0);
export const RECORDED_NEWPORT_AT = Date.UTC(2026, 11, 24, 2, 38, 20);
/** Last hour the recorded Canby forecast covers. */
export const RECORDED_UNTIL = 1798614000 * 1000 + 3_600_000;

export type RecordedPlaceId = "canby" | "newport";

/**
 * A World from the recording, evaluated at `now`. If `now` is past the end of the
 * recorded forecast the clock is pinned to the recording time, and the note says so.
 */
export function recordedWorld(placeId: RecordedPlaceId, now: number, why = "Live data isn't reachable here."): World {
  const pinned = now >= RECORDED_UNTIL - 6 * 3_600_000 || now < RECORDED_AT - 18 * 3_600_000;
  const clock = pinned ? RECORDED_AT : now;
  const reason = pinned
    ? `${why} Showing a recording from Dec 23, 2026, 6:09 PM, as it stood then: its forecast no longer covers today.`
    : `${why} Showing a recording from Dec 23, 2026, 6:09 PM. Nothing here has been refreshed since.`;

  if (placeId === "newport") {
    const place = NEWPORT;
    const station = TIDE_STATIONS[0] as (typeof TIDE_STATIONS)[number];
    return {
      place,
      now: clock,
      weather: normalizeForecast(NEWPORT_FORECAST, RECORDED_NEWPORT_AT),
      weatherCoverage: "available",
      air: null,
      airCoverage: "missing",
      alerts: normalizeAlerts(NEWPORT_ALERTS, RECORDED_AT + 63_000),
      tides: normalizeTides(SOUTH_BEACH_TIDES, station, place.zone, RECORDED_AT + 50_000),
      marine: normalizeMarine(NEWPORT_MARINE, RECORDED_AT + 55_000),
      water: waterFor(place, clock),
      pollenCoverage: "not-connected",
      demo: null,
      recorded: { reason },
    };
  }
  const place = CANBY;
  return {
    place,
    now: clock,
    weather: normalizeForecast(CANBY_FORECAST, RECORDED_AT),
    weatherCoverage: "available",
    air: normalizeAir(CANBY_AIR, RECORDED_AT + 46_000),
    airCoverage: "available",
    alerts: normalizeAlerts(CANBY_ALERTS, RECORDED_AT + 60_000),
    tides: null,
    marine: null,
    water: waterFor(place, clock),
    pollenCoverage: "not-connected",
    demo: null,
    recorded: { reason },
  };
}
