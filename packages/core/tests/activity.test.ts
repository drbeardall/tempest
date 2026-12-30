import assert from "node:assert/strict";
import test from "node:test";
import { appendDistanceFix, breakDistanceTrack, createDistanceTrack } from "../src/activity.ts";
import type { DistanceTrack } from "../src/activity.ts";
import type { PositionFix } from "../src/nav.ts";

const start = 100_000;
const point = (seconds: number, meters: number, accuracyM: number | null = 3): PositionFix => ({ lat: 0, lon: meters / 111_195.0802335329, accuracyM, at: start + seconds * 1000 });
const append = (track: DistanceTrack, seconds: number, meters: number, accuracyM: number | null = 3) => {
  const fix = point(seconds, meters, accuracyM);
  return appendDistanceFix(track, fix, fix.at);
};
const approx = (actual: number | null, expected: number) => assert.ok(actual != null && Math.abs(actual - expected) < 0.001, `${actual} should be close to ${expected}`);

test("no measurement stays null; a stationary usable pair produces measured zero", () => {
  const empty = createDistanceTrack(start);
  assert.equal(empty.distanceM, null);
  const first = append(empty, 0, 0);
  assert.equal(first.distanceM, null);
  assert.equal(first.acceptedFixes, 1);
  const still = append(first, 5, 0);
  assert.equal(still.distanceM, 0);
  assert.equal(still.acceptedFixes, 2);
  assert.equal(still.lastStatus, "below-movement-floor");
  assert.equal(createDistanceTrack(start + 60_000).distanceM, null, "reset must not keep a prior measured total");
});

test("actual successive segments add distance without converting positions into steps", () => {
  let track = append(createDistanceTrack(start), 0, 0);
  track = append(track, 10, 10);
  track = append(track, 20, 30);
  approx(track.distanceM, 30);
  assert.equal(track.acceptedFixes, 3);
  assert.equal(track.skippedFixes, 0);
  assert.ok(!("steps" in track));
});

test("stationary jitter is filtered while slow real displacement can cross the accumulated floor", () => {
  let track = append(createDistanceTrack(start), 0, 0, 8);
  for (const [seconds, meters] of [[5, 1], [10, -1], [15, 2], [20, 4], [25, 6]]) track = append(track, seconds as number, meters as number, 8);
  assert.equal(track.distanceM, 0);
  track = append(track, 30, 9, 8);
  approx(track.distanceM, 9);
  assert.equal(track.filteredFixes, 5);
  assert.equal(track.lastAcceptedAt, start + 30_000);
});

test("poor accuracy breaks the baseline and does not refresh the last good reading", () => {
  let track = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  const goodAt = track.lastAcceptedAt;
  track = append(track, 20, 500, 90);
  assert.equal(track.lastAcceptedAt, goodAt);
  assert.equal(track.lastFix, null);
  assert.equal(track.anchor, null);
  assert.equal(track.skippedFixes, 1);
  assert.equal(track.gapCount, 1);
  track = append(track, 30, 100);
  approx(track.distanceM, 10);
  assert.equal(track.lastStatus, "anchored");
  track = append(track, 40, 110);
  approx(track.distanceM, 20);
});

test("unknown or invalid accuracy and invalid coordinates cannot contribute distance", () => {
  const valid = append(createDistanceTrack(start), 0, 0);
  for (const accuracyM of [null, -1, NaN, Infinity, 40.1]) {
    const next = append(valid, 10, 10, accuracyM);
    assert.equal(next.distanceM, null);
    assert.equal(next.lastStatus, "poor-accuracy");
    assert.equal(next.lastAcceptedAt, start);
  }
  for (const extra of [{ lat: NaN }, { lat: 91 }, { lon: Infinity }, { lon: -181 }]) {
    const next = appendDistanceFix(valid, { ...point(10, 10), ...extra }, start + 10_000);
    assert.equal(next.distanceM, null);
    assert.equal(next.lastStatus, "invalid");
  }
});

test("a long interval starts a new segment and never counts the straight line across the gap", () => {
  let track = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  track = append(track, 50, 1000);
  approx(track.distanceM, 10);
  assert.equal(track.gapCount, 1);
  assert.equal(track.lastStatus, "gap");
  track = append(track, 60, 1010);
  approx(track.distanceM, 20);
});

test("an implausible jump is rejected, and the next usable point only re-anchors", () => {
  let track = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  track = append(track, 11, 1010);
  approx(track.distanceM, 10);
  assert.equal(track.lastStatus, "jump");
  assert.equal(track.lastAcceptedAt, start + 10_000);
  track = append(track, 20, 20);
  approx(track.distanceM, 10);
  assert.equal(track.lastStatus, "anchored");
  track = append(track, 30, 30);
  approx(track.distanceM, 20);
});

test("duplicate and out-of-order callbacks are ignored without poisoning a later chronological fix", () => {
  let track = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  track = appendDistanceFix(track, point(10, 900), start + 11_000);
  track = appendDistanceFix(track, point(5, 800), start + 12_000);
  assert.equal(track.lastStatus, "out-of-order");
  assert.equal(track.skippedFixes, 2);
  assert.equal(track.gapCount, 0);
  track = append(track, 20, 20);
  approx(track.distanceM, 20);
});

test("stale, future and invalid timestamps never add or refresh a usable measurement", () => {
  const good = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  const stale = appendDistanceFix(good, point(20, 100), start + 40_000);
  assert.equal(stale.lastStatus, "stale");
  assert.equal(stale.lastAcceptedAt, start + 10_000);
  assert.equal(stale.lastFix, null);
  const future = appendDistanceFix(good, point(30, 100), start + 20_000);
  assert.equal(future.lastStatus, "future");
  assert.equal(future.lastAcceptedAt, start + 10_000);
  for (const at of [NaN, Infinity, -1]) {
    const invalid = appendDistanceFix(good, { ...point(20, 20), at }, start + 20_000);
    assert.equal(invalid.lastStatus, "invalid");
    approx(invalid.distanceM, 10);
  }
});

test("pause, background, permission loss and resume barriers preserve totals without bridging", () => {
  const good = append(append(createDistanceTrack(start), 0, 0), 10, 10);
  for (const reason of ["paused", "background", "unavailable", "mode-change"] as const) {
    let track = breakDistanceTrack(good, start + 15_000, reason);
    approx(track.distanceM, 10);
    assert.equal(track.lastStatus, reason);
    assert.equal(track.lastAcceptedAt, start + 10_000);
    track = breakDistanceTrack(track, start + 50_000, "paused");
    track = appendDistanceFix(track, point(49, 900), start + 50_000);
    assert.equal(track.lastStatus, "before-segment");
    track = append(track, 51, 1000);
    approx(track.distanceM, 10);
    track = append(track, 61, 1010);
    approx(track.distanceM, 20);
    assert.equal(track.gapCount, 1, "one interrupted segment is not counted as multiple gaps");
  }
});

test("antimeridian crossings use the short geodesic, not a nearly global jump", () => {
  let track = appendDistanceFix(createDistanceTrack(start), { lat: 0, lon: 179.9999, accuracyM: 3, at: start }, start);
  track = appendDistanceFix(track, { lat: 0, lon: -179.9999, accuracyM: 3, at: start + 10_000 }, start + 10_000);
  approx(track.distanceM, 22.239016);
});

test("append and break are immutable, and malformed filter overrides use conservative defaults", () => {
  const raw = point(0, 0);
  const original = createDistanceTrack(start);
  const first = appendDistanceFix(original, raw, start);
  raw.lon = 12;
  assert.equal(first.lastFix?.lon, 0, "the tracker must own its accepted fix copy");
  Object.freeze(first.lastFix); Object.freeze(first.anchor); Object.freeze(first);
  const next = appendDistanceFix(first, point(10, 10), start + 10_000, { maxAccuracyM: NaN, maxSpeedMps: -1, maxGapMs: Infinity });
  approx(next.distanceM, 10);
  assert.equal(first.distanceM, null);
  assert.equal(breakDistanceTrack(next, start + 20_000).lastFix, null);
  assert.throws(() => createDistanceTrack(NaN), /valid session start/);
});
