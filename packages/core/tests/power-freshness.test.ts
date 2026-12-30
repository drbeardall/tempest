import assert from "node:assert/strict";
import test from "node:test";
import { provenanceFreshness, sourceLine } from "../src/freshness.ts";
import type { Provenance } from "../src/model.ts";
import { normalizePowerSample, powerShouldConserve, summarizePower, unavailablePower } from "../src/power.ts";
import type { PowerSample } from "../src/power.ts";

const now = Date.UTC(2026, 11, 30, 18);
const sample = (at: number, level: number, charging: boolean | null = false): PowerSample => ({ at, level, charging, lowPowerMode: false, source: "native-battery", supported: true });

test("freshly downloading an old observation never refreshes its measurement age", () => {
  const p: Provenance = { sourceId: "station", sourceName: "Station", kind: "observation", retrievedAt: now, issuedAt: now - 5 * 3_600_000 };
  assert.equal(provenanceFreshness(p, now), "stale");
  assert.equal(sourceLine(p, now, { tz: "UTC", fallbackOffsetSec: 0 }).state, "stale");
  assert.match(sourceLine(p, now, { tz: "UTC", fallbackOffsetSec: 0 }).text, /value for/);
});
test("a current-hour model timestamp is separate from request time and horizon expiry", () => {
  const p: Provenance = { sourceId: "model", sourceName: "Model", kind: "model", retrievedAt: now, validAt: now - 8 * 3_600_000, validUntil: now + 24 * 3_600_000 };
  assert.equal(provenanceFreshness(p, now), "stale");
  assert.equal(provenanceFreshness({ ...p, validAt: now, validUntil: now }, now), "stale");
  assert.equal(provenanceFreshness({ ...p, validAt: now, validUntil: now + 3_600_000 }, now), "fresh");
  assert.equal(provenanceFreshness({ ...p, kind: "forecast", validAt: now + 3_600_000 }, now), "stale", "a future current point cannot be treated as today's current snapshot");
});
test("an official warning's issue age does not erase a newly checked active notice", () => {
  assert.equal(provenanceFreshness({ sourceId: "nws", sourceName: "NWS", kind: "official-notice", issuedAt: now - 2 * 86_400_000, retrievedAt: now }, now), "fresh");
});
test("invalid battery samples stay unknown instead of being clamped into a full battery", () => {
  for (const level of [-1, 2, NaN, Infinity]) assert.equal(normalizePowerSample({ ...sample(now, level) }, now).level, null);
  assert.equal(normalizePowerSample({ level: 0.92, source: "unavailable", supported: false }, now).level, null);
  assert.equal(normalizePowerSample(sample(now, 0), now).level, 0);
});
test("battery conservation uses genuine current readings and preserves unknown as unknown", () => {
  assert.equal(powerShouldConserve(sample(now, 0.15), now), true);
  assert.equal(powerShouldConserve(sample(now, 0.15, true), now), false);
  assert.equal(powerShouldConserve(sample(now - 20 * 60_000, 0.05), now), false);
  assert.equal(powerShouldConserve(unavailablePower(now), now), false);
});
test("discharge summary reports measured device percentage-points, never hours remaining", () => {
  const result = summarizePower([sample(now - 10 * 60_000, 0.9), sample(now - 5 * 60_000, 0.88), sample(now, 0.86)], now);
  assert.equal(result.state, "observed");
  assert.ok(Math.abs((result.percentagePointsUsed ?? 0) - 4) < 1e-8);
  assert.equal(result.elapsedMinutes, 10);
  assert.match(result.text, /whole device/);
  assert.ok(!("hoursRemaining" in result));
});
test("charging, long sample gaps and upward battery jumps invalidate a discharge estimate", () => {
  assert.equal(summarizePower([sample(now, 0.5, true)], now).state, "charging");
  assert.equal(summarizePower([sample(now - 30 * 60_000, 0.9), sample(now - 15 * 60_000, 0.85), sample(now, 0.8)], now).state, "insufficient");
  assert.equal(summarizePower([sample(now - 10 * 60_000, 0.5), sample(now - 5 * 60_000, 0.7), sample(now, 0.69)], now).state, "insufficient");
  assert.equal(summarizePower([sample(now - 30 * 60_000, 0.5)], now).state, "unavailable");
});
