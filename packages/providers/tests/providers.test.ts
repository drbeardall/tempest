import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { assess, sourceStatuses } from "../../core/src/assess.ts";
import { DEFAULT_PREFS } from "../../core/src/model.ts";
import { fmtClock } from "../../core/src/time.ts";
import { todayModel } from "../../core/src/today.ts";
import { nearestStation, normalizeTides, TIDE_STATIONS, tidesUrl } from "../src/coops.ts";
import { isBlackout, latestOnly, loadWorld } from "../src/live.ts";
import type { FetchLike } from "../src/live.ts";
import { alertsUrl, normalizeAlerts } from "../src/nws.ts";
import { airUrl, forecastUrl, normalizeAir, normalizeForecast, normalizeMarine, ProviderError } from "../src/openMeteo.ts";
import { CANBY, inNwsCoverage, NEWPORT } from "../src/places.ts";
import { RECORDED_AT, recordedWorld } from "./fixtures/recorded.ts";
import * as REC from "./fixtures/recorded.data.ts";
import { SCENARIOS, scenarioWorld } from "./fixtures/scenarios.ts";
import { ohaInSeason, oregonBeachStatus } from "../src/waterSources.ts";

const fixture = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/recorded/${name}`, import.meta.url), "utf8"));

test("the TypeScript data module matches the recorded JSON fixtures", () => {
  assert.deepEqual(REC.CANBY_FORECAST, fixture("open-meteo.forecast.canby.json"));
  assert.deepEqual(REC.CANBY_AIR, fixture("open-meteo.air.canby.json"));
  assert.deepEqual(REC.CANBY_ALERTS, fixture("nws.alerts.canby.json"));
  assert.deepEqual(REC.NEWPORT_ALERTS, fixture("nws.alerts.newport.json"));
  assert.deepEqual(REC.NEWPORT_FORECAST, fixture("open-meteo.forecast.newport.json"));
  assert.deepEqual(REC.NEWPORT_MARINE, fixture("open-meteo.marine.newport.json"));
  assert.deepEqual(REC.SOUTH_BEACH_TIDES, fixture("noaa-coops.tides.9435380.json"));
});

test("Open-Meteo forecast normalizes: real Canby response", () => {
  const w = normalizeForecast(REC.CANBY_FORECAST, RECORDED_AT);
  assert.equal(w.hourly.length, 168);
  assert.equal(w.daily.length, 10);
  assert.equal(w.current.tempC, 6.8);
  assert.equal(w.current.apparentC, 3.9);
  assert.equal(w.current.isDay, false);
  assert.equal(w.current.pressureHpa, 1018.1);
  assert.equal(w.hourly[0]?.t, 1798012800000);
  assert.equal(w.hourly[32]?.gustKmh, 71.3);
  assert.equal(w.daily[1]?.precipProbMax, 92);
  assert.equal(w.daily[0]?.sunrise, 1798040875000);
  assert.equal(w.prov.kind, "forecast");
  assert.match(w.prov.note ?? "", /not a station observation/);
});

test("a malformed forecast is rejected, never half-used", () => {
  assert.throws(() => normalizeForecast(null, 0), ProviderError);
  assert.throws(() => normalizeForecast({ hourly: {}, daily: {}, current: {} }, 0), /no time axis/);
  assert.throws(() => normalizeForecast({ error: true, reason: "Latitude must be in range" }, 0), /Latitude must be in range/);
  const bad = JSON.parse(JSON.stringify(REC.CANBY_FORECAST)) as { hourly: { temperature_2m: number[] } };
  bad.hourly.temperature_2m.pop();
  assert.throws(() => normalizeForecast(bad, 0), /has 167 values, expected 168/);
});

test("non-numeric values become null, never zero", () => {
  const raw = JSON.parse(JSON.stringify(REC.CANBY_FORECAST)) as { hourly: { uv_index: unknown[]; cloud_cover: unknown[] } };
  raw.hourly.uv_index[5] = "n/a";
  raw.hourly.cloud_cover[5] = null;
  const w = normalizeForecast(raw, 0);
  assert.equal(w.hourly[5]?.uv, null);
  assert.equal(w.hourly[5]?.cloud, null);
});

test("air quality is labeled a model estimate", () => {
  const a = normalizeAir(REC.CANBY_AIR, RECORDED_AT);
  assert.equal(a.current.usAqi, 33);
  assert.equal(a.current.pm25, 6.8);
  assert.equal(a.prov.kind, "model");
  assert.match(a.prov.representativeness ?? "", /Not a nearby monitor/);
});

test("marine data is labeled offshore model waves", () => {
  const m = normalizeMarine(REC.NEWPORT_MARINE, RECORDED_AT);
  assert.equal(m.current.waveHeightM, 4.04);
  assert.equal(m.current.seaTempC, 13.1);
  assert.match(m.prov.representativeness ?? "", /Not surf at the beach/);
});

test("NWS alerts normalize; an empty list is 'none found', not 'none exist'", () => {
  const none = normalizeAlerts(REC.CANBY_ALERTS, RECORDED_AT);
  assert.equal(none.coverage, "available");
  assert.equal(none.alerts.length, 0);
  const two = normalizeAlerts(REC.NEWPORT_ALERTS, RECORDED_AT);
  assert.equal(two.alerts.length, 2);
  assert.equal(two.alerts[0]?.severity, "Severe");
  assert.equal(two.alerts[0]?.senderName, "NWS Portland OR");
  assert.equal(fmtClock(two.alerts[0]?.onset as number, NEWPORT.zone), "7:00 PM");
  assert.equal(fmtClock(two.alerts[0]?.ends as number, NEWPORT.zone), "10:00 AM");
  assert.throws(() => normalizeAlerts({}, 0), ProviderError);
});

test("test messages and cancellations are dropped; control characters are stripped", () => {
  const raw = { features: [
    { properties: { id: "a", event: "Tornado Warning", status: "Test", severity: "Extreme" } },
    { properties: { id: "b", event: "Flood Watch", status: "Actual", messageType: "Cancel" } },
    { properties: { id: "c", event: "Dense Fog\u0007 Advisory", status: "Actual", severity: "Bogus", description: "x" } },
  ] };
  const set = normalizeAlerts(raw, 0);
  assert.equal(set.alerts.length, 1);
  assert.equal(set.alerts[0]?.event, "Dense Fog Advisory");
  assert.equal(set.alerts[0]?.severity, "Unknown");
});

test("tide times are read in the station's local time", () => {
  const station = TIDE_STATIONS[0] as (typeof TIDE_STATIONS)[number];
  const t = normalizeTides(REC.SOUTH_BEACH_TIDES, station, NEWPORT.zone, RECORDED_AT);
  assert.equal(t.events.length, 27);
  const high = t.events.find((e) => e.heightFt === 10.575);
  assert.equal(high?.t, Date.UTC(2026, 11, 24, 19, 39)); // 11:39 AM PST
  assert.equal(t.datum, "MLLW");
  assert.equal(nearestStation(NEWPORT.lat, NEWPORT.lon)?.id, "9435380");
  assert.equal(nearestStation(CANBY.lat, CANBY.lon, 60), null);
});

test("request URLs carry four-decimal coordinates and no other personal data", () => {
  for (const url of [forecastUrl(45.262912345, -122.692698765), airUrl(45.262912345, -122.692698765), alertsUrl(45.262912345, -122.692698765), tidesUrl("9435380", "20261223")]) {
    assert.ok(url.startsWith("https://"));
    assert.ok(!url.includes("45.26291"), url);
  }
  assert.ok(inNwsCoverage(CANBY.lat, CANBY.lon));
  assert.ok(!inNwsCoverage(48.85, 2.35));
});

test("Oregon beach monitoring is seasonal, and out of season the status is 'unavailable'", () => {
  assert.equal(ohaInSeason(Date.UTC(2026, 6, 4, 19), NEWPORT), true);
  assert.equal(ohaInSeason(RECORDED_AT, NEWPORT), false);
  const set = oregonBeachStatus(NEWPORT, RECORDED_AT);
  assert.equal(set.records[0]?.status, "monitoring-unavailable");
  assert.equal(set.records[0]?.coverageState, "seasonal-gap");
  assert.match(set.reason ?? "", /have not been checked/);
  const later = oregonBeachStatus(NEWPORT, RECORDED_AT + 24 * 3_600_000);
  assert.equal(later.records[0]?.fetchedAt, set.records[0]?.fetchedAt, "opening the app must not refresh a manually read reference");
});

/* ───────────── recorded and demo worlds ───────────── */

test("the recorded world says it is a recording and ages honestly", () => {
  const w = recordedWorld("canby", RECORDED_AT + 20 * 60_000);
  assert.match(w.recorded?.reason ?? "", /recording from Dec 23, 2026, 6:09 PM/);
  const model = todayModel(w, DEFAULT_PREFS);
  assert.match(model.source?.text ?? "", /Open-Meteo · retrieved 6:09 PM \(20 min ago\)/);
  assert.equal(model.source?.state, "fresh");
  const later = todayModel(recordedWorld("canby", RECORDED_AT + 30 * 3_600_000), DEFAULT_PREFS);
  assert.equal(later.source?.state, "stale");
  assert.match(later.source?.text ?? "", /Dec 23, 6:09 PM/);
});

test("past the end of the recorded forecast the clock is pinned and the note says so", () => {
  const w = recordedWorld("canby", Date.UTC(2027, 1, 1));
  assert.equal(w.now, RECORDED_AT);
  assert.match(w.recorded?.reason ?? "", /as it stood then/);
});

test("real coast, three hours on: the High Wind Warning leads and nothing softens it", () => {
  const w = recordedWorld("newport", RECORDED_AT + 3 * 3_600_000);
  const findings = assess(w, DEFAULT_PREFS, { at: w.now });
  assert.equal(findings[0]?.dimension, "official-alerts");
  assert.equal(findings[0]?.action, "avoid");
  assert.match(findings[0]?.headline ?? "", /High Wind Warning/);
  const coast = findings.find((f) => f.id === "coast");
  assert.equal(coast?.action, "avoid");
  const wq = findings.find((f) => f.id === "water-water-contact");
  assert.equal(wq?.action, "cannot-assess");
  const gaps = sourceStatuses(w).filter((s) => s.coverage !== "available").map((s) => s.label);
  assert.ok(gaps.includes("Air quality") && gaps.includes("Pollen") && gaps.includes("Rip current forecast"));
});

test("every demo scenario is labeled demo wherever its provenance appears", () => {
  for (const s of SCENARIOS) {
    const w = scenarioWorld(s.id);
    assert.equal(w.weather?.prov.kind, "demo", s.id);
    assert.match(w.demo?.note ?? "", /invented/);
    const model = todayModel(w, DEFAULT_PREFS);
    assert.match(model.source?.text ?? "", /Demo data/);
    assert.ok(model.findings.length > 4);
    assert.equal(w.weather?.hourly.length, 72);
  }
});

test("scenarios produce the states they are named for", () => {
  assert.ok((scenarioWorld("smoke").air?.current.usAqi ?? 0) > 150);
  assert.ok((scenarioWorld("heat").weather?.daily[0]?.tMaxC ?? 0) >= 39);
  assert.ok((scenarioWorld("frost").weather?.current.tempC ?? 9) < 0);
  assert.ok(scenarioWorld("thunder").weather?.hourly.some((h) => h.code === 95));
  assert.ok((scenarioWorld("trail-clear").weather?.daily[0]?.uvMax ?? 0) >= 7);
});

/* ───────────── live loading ───────────── */

const routes = (over: Record<string, unknown | Error> = {}): FetchLike => async (url) => {
  const table: Record<string, unknown | Error> = {
    "api.open-meteo.com": REC.CANBY_FORECAST,
    "air-quality-api.open-meteo.com": REC.CANBY_AIR,
    "api.weather.gov": REC.CANBY_ALERTS,
    "marine-api.open-meteo.com": REC.NEWPORT_MARINE,
    "api.tidesandcurrents.noaa.gov": REC.SOUTH_BEACH_TIDES,
    ...over,
  };
  const host = new URL(url).host;
  const body = table[host];
  if (body instanceof Error) throw body;
  if (body === undefined) return { ok: false, status: 404, json: async () => ({}) };
  return { ok: true, status: 200, json: async () => body };
};

test("live load assembles a World and marks it neither demo nor recorded", async () => {
  const { world, errors } = await loadWorld(CANBY, { fetch: routes(), now: () => RECORDED_AT });
  assert.deepEqual(errors, []);
  assert.equal(world.weatherCoverage, "available");
  assert.equal(world.demo, null);
  assert.equal(world.recorded, null);
  assert.equal(world.tides, null, "inland: no tide request");
});

test("a coastal place also loads tides and waves", async () => {
  const { world } = await loadWorld(NEWPORT, { fetch: routes({ "api.weather.gov": REC.NEWPORT_ALERTS, "api.open-meteo.com": REC.NEWPORT_FORECAST }), now: () => RECORDED_AT });
  assert.equal(world.tides?.events.length, 27);
  assert.equal(world.marine?.current.waveHeightM, 4.04);
  assert.equal(world.alerts.alerts.length, 2);
});

test("one dead source never blanks the others, and is reported as unavailable", async () => {
  const { world, errors } = await loadWorld(CANBY, { fetch: routes({ "air-quality-api.open-meteo.com": new Error("boom"), "api.weather.gov": new Error("boom") }), now: () => RECORDED_AT, timeoutMs: 200 });
  assert.equal(world.weatherCoverage, "available");
  assert.equal(world.airCoverage, "source-unavailable");
  assert.equal(world.alerts.coverage, "source-unavailable");
  assert.match(world.alerts.reason ?? "", /not the same as no alerts/);
  assert.equal(errors.length, 2);
  assert.ok(!JSON.stringify(errors).includes("45.26"), "no coordinates in error records");
  const findings = assess(world, DEFAULT_PREFS, { at: world.now });
  assert.equal(findings.find((f) => f.id === "alerts")?.action, "cannot-assess");
  assert.equal(findings.find((f) => f.id === "air")?.action, "cannot-assess");
  assert.equal(isBlackout({ world, errors }), false);
});

test("outside the United States, alerts are out of coverage rather than empty", async () => {
  const paris = { ...CANBY, id: "paris", name: "Paris", lat: 48.85, lon: 2.35, zone: { tz: "Europe/Paris", fallbackOffsetSec: 3600 } };
  const { world } = await loadWorld(paris, { fetch: routes(), now: () => RECORDED_AT });
  assert.equal(world.alerts.coverage, "out-of-coverage");
  assert.match(world.alerts.reason ?? "", /not the same as no alerts/);
});

test("a total blackout is detected so the caller can fall back to the recording", async () => {
  const dead: FetchLike = async () => {
    throw new Error("offline");
  };
  const result = await loadWorld(CANBY, { fetch: dead, now: () => RECORDED_AT, timeoutMs: 100 });
  assert.equal(isBlackout(result), true);
});

test("only the newest request may update the screen", () => {
  const gate = latestOnly();
  const first = gate.begin();
  const second = gate.begin();
  assert.equal(first.signal.aborted, true, "the older request is cancelled");
  assert.equal(gate.isCurrent(first.id), false);
  assert.equal(gate.isCurrent(second.id), true);
});
