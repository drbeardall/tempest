import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_REFRESH, LIVE_SOURCES, normalizeRefreshSettings, planRefresh, REFRESH_PRESETS } from "../src/refresh.ts";
import type { RefreshContext } from "../src/refresh.ts";
const now = Date.UTC(2026, 11, 30, 18);
const context: RefreshContext = { now, lastAttemptAt: {}, online: true, visibility: "foreground" };

test("default schedules are independent for weather, air, pollen and alerts", () => {
  assert.deepEqual(DEFAULT_REFRESH.intervalMinutes, { weather: 15, air: 30, pollen: 60, alerts: 5, marine: 30, tides: 360 });
  assert.deepEqual(planRefresh(DEFAULT_REFRESH, context).due, LIVE_SOURCES);
  const lastAttemptAt = Object.fromEntries(LIVE_SOURCES.map((s) => [s, now - 6 * 60_000]));
  assert.deepEqual(planRefresh(DEFAULT_REFRESH, { ...context, lastAttemptAt }).due, ["alerts"]);
});
test("custom values are bounded, unknown values repaired and source defaults preserved", () => {
  const settings = normalizeRefreshSettings({ preset: "balanced", intervalMinutes: { weather: 1, pollen: -20, alerts: 3000, air: "5", tides: NaN }, adaptiveBattery: false });
  assert.equal(settings.intervalMinutes.weather, 5);
  assert.equal(settings.intervalMinutes.pollen, 30);
  assert.equal(settings.intervalMinutes.alerts, 1440);
  assert.equal(settings.intervalMinutes.air, 30);
  assert.equal(settings.intervalMinutes.tides, 360);
  assert.equal(settings.adaptiveBattery, false);
  assert.deepEqual(normalizeRefreshSettings(null), DEFAULT_REFRESH);
});
test("offline and background have no automatic requests or simulated background promises", () => {
  for (const c of [{ ...context, online: false }, { ...context, visibility: "background" as const }]) {
    const result = planRefresh(DEFAULT_REFRESH, c);
    assert.equal(result.due.length, 0);
    assert.ok(result.pausedReason);
  }
});
test("manual mode waits for the user and repeated manual taps obey request floors", () => {
  assert.deepEqual(planRefresh(REFRESH_PRESETS.manual, context).due, []);
  assert.deepEqual(planRefresh(REFRESH_PRESETS.manual, { ...context, manual: true }).due, LIVE_SOURCES);
  const lastAttemptAt = Object.fromEntries(LIVE_SOURCES.map((s) => [s, now - 30_000]));
  assert.deepEqual(planRefresh(REFRESH_PRESETS.manual, { ...context, manual: true, lastAttemptAt }).due, []);
});
test("low battery slows optional feeds while maintaining the selected official-alert interval", () => {
  const p = planRefresh(DEFAULT_REFRESH, { ...context, power: { level: 0.1, charging: false, lowPowerMode: true, at: now, source: "native-battery", supported: true } });
  assert.equal(p.conserving, true);
  assert.equal(p.effectiveMinutes.weather, 45);
  assert.equal(p.effectiveMinutes.alerts, 5);
  assert.equal(DEFAULT_REFRESH.intervalMinutes.weather, 15, "the stored preference was not mutated");
});
test("reopening schedules one due batch without repeatedly replaying missed intervals", () => {
  const lastAttemptAt = Object.fromEntries(LIVE_SOURCES.map((s) => [s, now - 86_400_000]));
  assert.deepEqual(planRefresh(DEFAULT_REFRESH, { ...context, lastAttemptAt }).due, LIVE_SOURCES);
  const updated = Object.fromEntries(LIVE_SOURCES.map((s) => [s, now]));
  assert.deepEqual(planRefresh(DEFAULT_REFRESH, { ...context, lastAttemptAt: updated }).due, []);
});
