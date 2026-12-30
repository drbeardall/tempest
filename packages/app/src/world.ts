/** Runtime worlds use real provider results only. Legacy demo preferences are ignored. */
import type { PlaceRef, World } from "../../core/src/model.ts";
import { ageWorld } from "../../providers/src/live.ts";
import { unavailable } from "../../providers/src/nws.ts";
import { inPollenCoverage, POLLEN_OUTSIDE_COVERAGE } from "../../providers/src/pollen.ts";
import { waterFor } from "../../providers/src/waterSources.ts";

/** Legacy labels remain type-compatible; this module never returns demo/recorded. */
export type WorldStatus = "live" | "loading" | "unavailable" | "recorded" | "demo";
export interface LiveWorld { key: string; world: World; errors: { source: string; message: string }[] }
export function worldKey(_legacyScenario: string | null, place: PlaceRef): string { return `place:${place.id}`; }

export function unavailableWorld(place: PlaceRef, now: number, reason: string): World {
  return {
    place, now, weather: null, weatherCoverage: "source-unavailable", air: null, airCoverage: "source-unavailable",
    alerts: unavailable(reason), tides: null, tidesCoverage: "source-unavailable", marine: null, marineCoverage: "source-unavailable",
    water: waterFor(place, now), pollen: null,
    pollenCoverage: inPollenCoverage(place.lat, place.lon) ? "source-unavailable" : "out-of-coverage",
    pollenReason: inPollenCoverage(place.lat, place.lon) ? reason : POLLEN_OUTSIDE_COVERAGE,
    sourceChecks: {}, demo: null, recorded: null,
  };
}
export interface DisplayInput {
  /** Ignored legacy preference. Production offers no demo or recording fallback. */
  scenario: string | null;
  place: PlaceRef;
  live: LiveWorld | null;
  failedKey: string | null;
  canFetch: boolean;
  noFetchReason: string;
  now: number;
}
export interface DisplayWorld { world: World; status: WorldStatus; errors: LiveWorld["errors"] }
export function displayWorld(i: DisplayInput): DisplayWorld {
  const key = worldKey(null, i.place);
  if (i.live && i.live.key === key && !i.live.world.demo && !i.live.world.recorded && i.live.world.place.lat === i.place.lat && i.live.world.place.lon === i.place.lon) {
    return { world: ageWorld(i.live.world, i.now), status: "live", errors: i.live.errors };
  }
  const failed = i.failedKey === key;
  const reason = !i.canFetch ? i.noFetchReason : failed ? "Live sources could not be reached. This is not an all-clear." : "Loading live information for this place.";
  return { world: unavailableWorld(i.place, i.now, reason), status: failed || !i.canFetch ? "unavailable" : "loading", errors: [] };
}
