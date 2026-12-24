import assert from "node:assert/strict";
import test from "node:test";
import { freshness } from "../src/freshness.ts";
import { moonPhase, sunPosition, sunTimes } from "../src/solar.ts";
import { fmtAge, fmtClock, fmtHour, fmtHourRange, fromLocal, localParts, offsetAt, relativeDay, sameLocalDay, startOfLocalDay } from "../src/time.ts";
import type { Zone } from "../src/time.ts";
import { ceilTo, cToF, compassPoint, fmtGlucose, fmtLiterRange, fmtTemp, kgToLb, kmhToMph, mgdlToMmol, mmolToMgdl, round } from "../src/units.ts";

const LA: Zone = { tz: "America/Los_Angeles", fallbackOffsetSec: -28800 };
const NY: Zone = { tz: "America/New_York", fallbackOffsetSec: -18000 };

test("unit conversions", () => {
  assert.equal(cToF(0), 32);
  assert.equal(Math.round(cToF(6.8)), 44);
  assert.equal(Math.round(kmhToMph(71.3)), 44);
  assert.equal(round(kgToLb(4), 1), 8.8);
  assert.equal(round(kgToLb(5), 1), 11);
  assert.equal(ceilTo(3.75), 4);
  assert.equal(ceilTo(4.95), 5);
  assert.equal(ceilTo(4.0000000001), 4);
  assert.equal(fmtLiterRange(4, 5, 0), "4–5 L");
  assert.equal(fmtLiterRange(3, 3, 0), "3 L");
  assert.equal(compassPoint(69), "ENE");
  assert.equal(compassPoint(359), "N");
});

test("a missing value is a dash, never zero", () => {
  assert.equal(fmtTemp(null, "us"), "—");
  assert.equal(fmtTemp(-0.2, "metric"), "0°");
});

test("glucose units convert with tested rounding", () => {
  assert.equal(round(mgdlToMmol(70), 1), 3.9);
  assert.equal(round(mgdlToMmol(54), 1), 3.0);
  assert.equal(round(mgdlToMmol(180), 1), 10.0);
  assert.equal(Math.round(mmolToMgdl(3.9)), 70);
  assert.equal(fmtGlucose(70, "mmol/L"), "3.9 mmol/L");
  assert.equal(fmtGlucose(70.4, "mg/dL"), "70 mg/dL");
});

test("local time uses the place's zone, not the device's", () => {
  const t = 1798077600 * 1000; // 2026-12-24T02:00Z
  assert.deepEqual(localParts(t, LA), { year: 2026, month: 12, day: 23, hour: 18, minute: 0, weekday: 3 });
  assert.equal(fmtHour(t, LA), "6 PM");
  assert.equal(fmtClock(t + 5 * 60_000, LA), "6:05 PM");
  assert.equal(fmtHour(t, NY), "9 PM");
  assert.equal(fmtHourRange(t, t + 3 * 3_600_000, LA), "6–9 PM");
  assert.equal(fmtHourRange(t - 7 * 3_600_000, t - 4 * 3_600_000, LA), "11 AM–2 PM");
});

test("day boundaries and relative day names", () => {
  const now = 1798077600 * 1000;
  assert.equal(startOfLocalDay(now, LA), 1798012800 * 1000);
  assert.equal(relativeDay(now + 10 * 3_600_000, now, LA), "Tomorrow");
  assert.equal(relativeDay(now + 5 * 3_600_000, now, LA), "Today");
  assert.equal(relativeDay(now + 48 * 3_600_000, now, LA), "Friday");
  assert.ok(sameLocalDay(now, now + 5 * 3_600_000, LA));
  assert.ok(!sameLocalDay(now, now + 7 * 3_600_000, LA));
});

test("daylight-saving transitions keep wall-clock times right", () => {
  // US spring forward: 2027-03-14 02:00 PST -> 03:00 PDT.
  const before = Date.UTC(2027, 2, 14, 9, 30); // 01:30 PST
  const after = Date.UTC(2027, 2, 14, 10, 30); // 03:30 PDT
  assert.equal(offsetAt(before, LA), -28800);
  assert.equal(offsetAt(after, LA), -25200);
  assert.equal(fmtClock(before, LA), "1:30 AM");
  assert.equal(fmtClock(after, LA), "3:30 AM");
  // The local day that contains the change is 23 hours long.
  const start = startOfLocalDay(after, LA);
  const next = startOfLocalDay(after + 24 * 3_600_000, LA);
  assert.equal((next - start) / 3_600_000, 23);
  // A wall-clock time after the change converts with the summer offset.
  assert.equal(fromLocal(2027, 3, 14, 12, 0, LA), Date.UTC(2027, 2, 14, 19, 0));
  assert.equal(fromLocal(2026, 12, 24, 11, 39, LA), Date.UTC(2026, 11, 24, 19, 39));
});

test("an unknown zone falls back to the provider's fixed offset", () => {
  const z: Zone = { tz: "Not/AZone", fallbackOffsetSec: 3600 };
  assert.equal(localParts(Date.UTC(2026, 0, 1, 12, 0), z).hour, 13);
});

test("age wording", () => {
  const now = 1_000_000_000_000;
  assert.equal(fmtAge(now - 12 * 60_000, now), "12 min ago");
  assert.equal(fmtAge(now - 3 * 3_600_000, now), "3 h ago");
  assert.equal(fmtAge(now - 3 * 86_400_000, now), "3 days ago");
  assert.equal(fmtAge(now - 10_000, now), "just now");
});

test("freshness depends on the kind of data", () => {
  const now = 1_000_000_000_000;
  assert.equal(freshness("official-notice", now - 10 * 60_000, now), "fresh");
  assert.equal(freshness("official-notice", now - 3 * 3_600_000, now), "stale");
  assert.equal(freshness("forecast", now - 2 * 3_600_000, now), "fresh");
  assert.equal(freshness("forecast", now - 2 * 86_400_000, now), "stale");
  assert.equal(freshness("device-reading", now - 20 * 60_000, now), "aging");
});

test("sun times match the provider's for Canby on Dec 23, 2026", () => {
  const dayStart = 1798012800 * 1000;
  const st = sunTimes(dayStart, 45.2629, -122.6926);
  assert.ok(st.sunrise && st.sunset);
  // Open-Meteo: sunrise 1798040875, sunset 1798072337. Allow three minutes.
  assert.ok(Math.abs((st.sunrise as number) - 1798040875000) < 180_000, `sunrise off by ${((st.sunrise as number) - 1798040875000) / 1000}s`);
  assert.ok(Math.abs((st.sunset as number) - 1798072337000) < 180_000, `sunset off by ${((st.sunset as number) - 1798072337000) / 1000}s`);
  const noon = sunPosition(st.solarNoon, 45.2629, -122.6926);
  assert.ok(Math.abs(noon.elevation - 21.3) < 0.5, `noon elevation ${noon.elevation}`);
  assert.ok(Math.abs(noon.azimuth - 180) < 1.5);
});

test("the sun is below the horizon at 6 PM in December and in the southeast after sunrise", () => {
  assert.ok(sunPosition(1798077600 * 1000, 45.2629, -122.6926).elevation < -10);
  const morning = sunPosition(1798044400 * 1000, 45.2629, -122.6926);
  assert.ok(morning.elevation > 0 && morning.azimuth > 110 && morning.azimuth < 150);
});

test("polar day and night are reported, not faked", () => {
  const midsummer = Date.UTC(2027, 5, 21, 0, 0);
  assert.equal(sunTimes(midsummer, 78.2, 15.6).polar, "day");
  const midwinter = Date.UTC(2026, 11, 21, 0, 0);
  assert.equal(sunTimes(midwinter, 78.2, 15.6).polar, "night");
});

test("moon phase is computed for the date", () => {
  const m = moonPhase(Date.UTC(2026, 11, 24, 2, 0));
  assert.ok(m.illumination >= 95, `illumination ${m.illumination}`); // full moon on 2026-12-24
  assert.match(m.name, /Full moon|gibbous/);
});
