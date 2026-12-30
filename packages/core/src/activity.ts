/** Foreground session distance from actual device location fixes. Filters are engineering heuristics, not accuracy guarantees. */
import { haversineKm, validCoordinates } from "./nav.ts";
import type { PositionFix } from "./nav.ts";

export interface DistanceFilter {
  maxAccuracyM: number;
  maxSpeedMps: number;
  maxGapMs: number;
  minMovementM: number;
  maxFixAgeMs: number;
  futureToleranceMs: number;
}

/** Walking/running defaults. They do not infer transport mode or certify location precision. */
export const DEFAULT_DISTANCE_FILTER: Readonly<DistanceFilter> = {
  maxAccuracyM: 40,
  maxSpeedMps: 12,
  maxGapMs: 30_000,
  minMovementM: 3,
  maxFixAgeMs: 15_000,
  futureToleranceMs: 2_000,
};

export type DistanceBreakReason = "paused" | "background" | "unavailable" | "mode-change";
export type DistanceStatus = "waiting" | "anchored" | "measured" | "below-movement-floor" | "invalid" | "stale" | "future" | "out-of-order" | "before-segment" | "poor-accuracy" | "jump" | "gap" | DistanceBreakReason;

export interface DistanceTrack {
  startedAt: number;
  /** Null until a pair of usable fixes exists; zero means the filter found no measurable displacement. */
  distanceM: number | null;
  /** Latest usable fix in the current segment, used for time/speed checks. */
  lastFix: PositionFix | null;
  /** Last counted point. Kept across small changes so slow movement can accumulate beyond the jitter floor. */
  anchor: PositionFix | null;
  acceptedFixes: number;
  skippedFixes: number;
  /** Valid readings below the displacement filter, not missing or invalid positioning. */
  filteredFixes: number;
  gapCount: number;
  lastAcceptedAt: number | null;
  lastObservedAt: number | null;
  /** Cached points from before a start/resume boundary must not enter a new segment. */
  notBeforeAt: number;
  lastStatus: DistanceStatus;
  lastReason: string;
}

const validTime = (t: number): boolean => Number.isFinite(t) && t >= 0 && t <= 8.64e15;

export function createDistanceTrack(startAt: number): DistanceTrack {
  if (!validTime(startAt)) throw new RangeError("A valid session start time is required.");
  return { startedAt: startAt, distanceM: null, lastFix: null, anchor: null, acceptedFixes: 0, skippedFixes: 0, filteredFixes: 0, gapCount: 0, lastAcceptedAt: null, lastObservedAt: null, notBeforeAt: startAt, lastStatus: "waiting", lastReason: "Waiting for current, sufficiently accurate device location fixes. No distance has been measured yet." };
}

const BREAK_TEXT: Record<DistanceBreakReason, string> = {
  paused: "Session paused. Distance during the pause is not counted; resume starts a new segment.",
  background: "Location tracking paused while the app is in the background. The missing interval will not be joined by a straight line.",
  unavailable: "Device location is unavailable. Accepted distance is preserved; a new usable fix will start another segment.",
  "mode-change": "Tracking mode changed. The next usable fix will start a new segment without joining the gap.",
};

/** Call on pause, permission loss, backgrounding and again at resume before accepting callbacks. */
export function breakDistanceTrack(track: DistanceTrack, at: number, reason: DistanceBreakReason = "paused"): DistanceTrack {
  return {
    ...track,
    lastFix: null,
    anchor: null,
    lastObservedAt: null,
    notBeforeAt: validTime(at) ? Math.max(track.notBeforeAt, at) : track.notBeforeAt,
    gapCount: track.gapCount + (track.lastFix ? 1 : 0),
    lastStatus: reason,
    lastReason: BREAK_TEXT[reason],
  };
}

function filterSettings(input: Partial<DistanceFilter>): DistanceFilter {
  const out = { ...DEFAULT_DISTANCE_FILTER };
  for (const key of Object.keys(out) as (keyof DistanceFilter)[]) {
    const value = input[key];
    const zeroAllowed = key === "minMovementM" || key === "futureToleranceMs";
    if (typeof value === "number" && Number.isFinite(value) && (zeroAllowed ? value >= 0 : value > 0)) out[key] = value;
  }
  return out;
}

/** All clocks are supplied by the caller; no synthetic steps or inferred missing distance. */
export function appendDistanceFix(track: DistanceTrack, fix: PositionFix, now: number, options: Partial<DistanceFilter> = {}): DistanceTrack {
  const policy = filterSettings(options);
  const rejected = (status: DistanceStatus, reason: string, breakSegment = true, observedAt: number | null = null): DistanceTrack => ({
    ...track,
    skippedFixes: track.skippedFixes + 1,
    lastFix: breakSegment ? null : track.lastFix,
    anchor: breakSegment ? null : track.anchor,
    gapCount: track.gapCount + (breakSegment && track.lastFix ? 1 : 0),
    lastObservedAt: observedAt ?? track.lastObservedAt,
    lastStatus: status,
    lastReason: reason,
  });

  if (!validTime(now) || !validTime(fix.at)) return rejected("invalid", "Location timestamp or device clock is invalid. No distance was added.");
  if (fix.at < track.notBeforeAt) return rejected("before-segment", "A cached fix from before this segment was ignored.", false);
  if (track.lastObservedAt != null && fix.at <= track.lastObservedAt) return rejected("out-of-order", "A repeated or older location fix was ignored; it was not counted twice.", false);
  if (fix.at > now + policy.futureToleranceMs) return rejected("future", "The location timestamp is ahead of the device clock. No distance was added.");
  if (now - fix.at > policy.maxFixAgeMs) return rejected("stale", "The location fix is too old. A new usable fix will start another segment.", true, fix.at);
  if (!validCoordinates(fix.lat, fix.lon)) return rejected("invalid", "Location coordinates are invalid. No distance was added.", true, fix.at);
  if (fix.accuracyM == null || !Number.isFinite(fix.accuracyM) || fix.accuracyM < 0 || fix.accuracyM > policy.maxAccuracyM) {
    return rejected("poor-accuracy", `Location accuracy is unknown or worse than the ${policy.maxAccuracyM} m session filter. The uncertain interval will not be counted.`, true, fix.at);
  }

  const point: PositionFix = { lat: fix.lat, lon: fix.lon, accuracyM: fix.accuracyM, at: fix.at };
  const accepted = { ...track, acceptedFixes: track.acceptedFixes + 1, lastFix: point, lastAcceptedAt: fix.at, lastObservedAt: fix.at };
  if (!track.lastFix || !track.anchor) {
    return { ...accepted, anchor: point, lastStatus: "anchored", lastReason: "Usable device position saved. Another current fix is needed to measure this segment; any preceding gap remains uncounted." };
  }

  const elapsedMs = fix.at - track.lastFix.at;
  if (elapsedMs > policy.maxGapMs) {
    return { ...accepted, anchor: point, gapCount: track.gapCount + 1, lastStatus: "gap", lastReason: `Location fixes were more than ${policy.maxGapMs / 1000} seconds apart. A new segment starts here; the gap is not counted.` };
  }
  const adjacentM = haversineKm(track.lastFix.lat, track.lastFix.lon, fix.lat, fix.lon) * 1000;
  if (adjacentM / (elapsedMs / 1000) > policy.maxSpeedMps) {
    return rejected("jump", `The position change exceeded the ${policy.maxSpeedMps} m/s session filter. It may be a location jump or movement outside this walking/running mode; no distance was added.`, true, fix.at);
  }

  const displacementM = haversineKm(track.anchor.lat, track.anchor.lon, fix.lat, fix.lon) * 1000;
  const movementFloorM = Math.max(policy.minMovementM, ((track.anchor.accuracyM ?? 0) + fix.accuracyM) / 2);
  if (displacementM < movementFloorM) {
    return { ...accepted, distanceM: track.distanceM ?? 0, filteredFixes: track.filteredFixes + 1, lastStatus: "below-movement-floor", lastReason: `Movement is below the ${movementFloorM.toFixed(1)} m location filter. The measured total is unchanged; short or curved movements may be missed.` };
  }
  return { ...accepted, distanceM: (track.distanceM ?? 0) + displacementM, anchor: point, lastStatus: "measured", lastReason: "Distance was added from current device location fixes. This filtered session estimate can miss turns and short movements; it is not a surveyed route length." };
}
