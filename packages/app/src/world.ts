/**
 * Which World a client shows, and what to call it. One rule for web and phone:
 * a demo is labeled a demo, a recording is labeled a recording, and a place
 * nothing could be fetched for shows every source as unavailable, never as clear.
 */
import type { PlaceRef, World } from "../../core/src/index.ts";
import { recordedWorld, scenarioWorld, unavailable, waterFor } from "../../providers/src/index.ts";
import type { RecordedPlaceId, ScenarioId } from "../../providers/src/index.ts";

export type WorldStatus = "live" | "loading" | "recorded" | "demo";

export interface LiveWorld {
  /** The place or scenario this result belongs to. */
  key: string;
  world: World;
  errors: { source: string; message: string }[];
}

export function worldKey(scenario: ScenarioId | null, place: PlaceRef): string {
  return scenario ? `demo:${scenario}` : `place:${place.id}`;
}

/** A World for a place nothing could be fetched for. */
export function unavailableWorld(place: PlaceRef, now: number, reason: string): World {
  return {
    place,
    now,
    weather: null,
    weatherCoverage: "source-unavailable",
    air: null,
    airCoverage: "source-unavailable",
    alerts: unavailable(reason),
    tides: null,
    marine: null,
    water: waterFor(place, now),
    pollenCoverage: "not-connected",
    demo: null,
    recorded: null,
  };
}

export interface DisplayInput {
  scenario: ScenarioId | null;
  place: PlaceRef;
  /** The latest live result, if any. */
  live: LiveWorld | null;
  /** The key whose last live attempt failed outright, if any. */
  failedKey: string | null;
  /** Whether this client can reach the providers at all. */
  canFetch: boolean;
  /** Why not, in the user's terms. */
  noFetchReason: string;
  now: number;
}

export interface DisplayWorld {
  world: World;
  status: WorldStatus;
  errors: LiveWorld["errors"];
}

export function displayWorld(i: DisplayInput): DisplayWorld {
  if (i.scenario) {
    try {
      return { world: scenarioWorld(i.scenario), status: "demo", errors: [] };
    } catch {
      /* an unknown scenario id falls through to the saved place */
    }
  }
  const key = worldKey(null, i.place);
  if (i.live && i.live.key === key) return { world: { ...i.live.world, now: i.now }, status: "live", errors: i.live.errors };
  const failed = i.failedKey === key;
  const recordedId: RecordedPlaceId | null = i.place.id === "canby" || i.place.id === "newport" ? i.place.id : null;
  if (!recordedId) {
    const reason = !i.canFetch ? i.noFetchReason : failed ? "No source answered for this place. This is not the same as no alerts." : "Loading live data for this place.";
    return { world: unavailableWorld(i.place, i.now, reason), status: failed || !i.canFetch ? "recorded" : "loading", errors: [] };
  }
  if (!i.canFetch) return { world: recordedWorld(recordedId, i.now, i.noFetchReason), status: "recorded", errors: [] };
  if (failed) return { world: recordedWorld(recordedId, i.now, "Live data couldn't be reached just now."), status: "recorded", errors: [] };
  return { world: recordedWorld(recordedId, i.now, "Loading live data."), status: "loading", errors: [] };
}
