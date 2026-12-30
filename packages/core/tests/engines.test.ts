import assert from "node:assert/strict";
import test from "node:test";
import { aqiCategory } from "../src/air.ts";
import { alertParts, alertState, alertTray, alertWindowOverlap, eventMeta } from "../src/alerts.ts";
import { clothingPlan, umbrellaVerdict, summarizeOuting } from "../src/clothing.ts";
import type { OutingContext } from "../src/clothing.ts";
import { calibrateSweatRate, FIXTURE_RATE, FIXTURE_RESERVE_L, hydrationPlan } from "../src/hydration.ts";
import type { HydrationInput } from "../src/hydration.ts";
import { DEFAULT_PREFS } from "../src/model.ts";
import type { HourPoint } from "../src/model.ts";
import { estimateDuration, FIXTURE_10_7, latestStart } from "../src/route.ts";
import { HOUR } from "../src/time.ts";
import { kmToMi, round } from "../src/units.ts";
import { bestWindows, hourComfort, sunOutlook } from "../src/windows.ts";
import { hoursFrom } from "../src/wx.ts";
import { CANBY } from "../../providers/src/index.ts";
import { recordedWorld, RECORDED_AT, scenarioWorld } from "../../providers/tests/fixtures/index.ts";

const hp = (over: Partial<HourPoint>): HourPoint => ({ t: Date.UTC(2027, 6, 14, 19), tempC: 18, apparentC: 18, humidity: 50, precipProb: 0, precipMm: 0, code: 1, cloud: 10, windKmh: 8, gustKmh: 12, uv: 5, ...over });
const ctx = (over: Partial<OutingContext> = {}): OutingContext => ({ activity: "walk", intensity: "easy", setting: "urban", place: CANBY, prefs: DEFAULT_PREFS, ...over });

/* ───────────── route time ───────────── */

test("10.7-mile fixture: 5.35 h moving + 0.65 h breaks = 6.00 h", () => {
  const e = estimateDuration(FIXTURE_10_7.route, FIXTURE_10_7.pace, FIXTURE_10_7.breaksH);
  assert.equal(round(kmToMi(e.distanceKm), 1), 10.7);
  assert.equal(round(e.movingH, 2), 5.35);
  assert.equal(round(e.totalH, 2), 6.0);
  assert.equal(e.terrainApplied, false, "a known pace already contains the terrain: no second correction");
});

test("a flat pace gets a climb allowance exactly once", () => {
  const flat = estimateDuration(FIXTURE_10_7.route, { kind: "flat-pace", kmh: 4.8 }, 0);
  const ascentH = FIXTURE_10_7.route.segments.reduce((s, x) => s + x.ascentM, 0) / 600;
  const distH = FIXTURE_10_7.route.segments.reduce((s, x) => s + x.km, 0) / 4.8;
  assert.equal(round(flat.movingH, 3), round(distH + ascentH, 3));
  assert.ok(flat.terrainApplied);
});

test("an optimistic finish never removes the buffer before dark", () => {
  const e = estimateDuration(FIXTURE_10_7.route, FIXTURE_10_7.pace, FIXTURE_10_7.breaksH);
  const sunset = Date.UTC(2027, 6, 15, 4, 0);
  assert.ok(latestStart(e, sunset) < sunset - e.totalH * HOUR, "uses the slow end of the range plus a buffer");
});

/* ───────────── hydration ───────────── */

const fixtureInput = (over: Partial<HydrationInput> = {}): HydrationInput => ({ totalH: 6, rate: FIXTURE_RATE, reserveL: FIXTURE_RESERVE_L, refills: [], capacityL: null, fluid: DEFAULT_PREFS.fluid, ...over });

test("10.7-mile fixture: 3.00–4.20 L + 0.75 L reserve = 3.75–4.95 L, packed as 4–5 L (4–5 kg, 8.8–11 lb)", () => {
  const p = hydrationPlan(fixtureInput());
  assert.deepEqual(p.availabilityL, [3, 4.2]);
  assert.deepEqual(p.carryL, [3.75, 4.95]);
  assert.deepEqual(p.packL, [4, 5]);
  assert.deepEqual(p.massKg, [4, 5]);
  assert.deepEqual(p.massLb, [8.8, 11]);
  assert.equal(p.status, "ok");
  assert.ok(p.assumptions.some((a) => /Hypothetical hiker/.test(a)));
});

test("an accepted midpoint refill halves the carry; the reserve is carried once", () => {
  const p = hydrationPlan(fixtureInput({ refills: [{ id: "mid", name: "Midpoint creek", at: 0.5, status: "accepted" }] }));
  assert.equal(p.legs.length, 2);
  assert.deepEqual(p.legs[0]?.needL, [1.5, 2.1]);
  assert.deepEqual(p.carryL, [2.25, 2.85]);
  assert.deepEqual(p.packL, [3, 3]);
});

test("a refill under advisory is removed and the plan recomputed", () => {
  const p = hydrationPlan(fixtureInput({ refills: [{ id: "mid", name: "Midpoint creek", at: 0.5, status: "advisory", note: "Elevated E. coli." }] }));
  assert.deepEqual(p.packL, [4, 5]);
  assert.equal(p.removed.length, 1);
  assert.match(p.flags.join(" "), /Refill removed: Midpoint creek/);
  assert.match(p.removed[0]?.why ?? "", /filter does not make every source acceptable/);
});

test("every non-accepted refill status invalidates the refill", () => {
  for (const status of ["unverified", "closed", "seasonal-off", "inaccessible", "advisory"] as const) {
    const p = hydrationPlan(fixtureInput({ refills: [{ id: "r", name: "Spring", at: 0.5, status }] }));
    assert.deepEqual(p.packL, [4, 5], status);
  }
});

test("distance alone cannot produce a personal amount", () => {
  const p = hydrationPlan(fixtureInput({ rate: null }));
  assert.equal(p.status, "needs-rate");
  assert.equal(p.packL, null);
  assert.match(p.flags[0] ?? "", /No planning rate/);
  assert.match(p.assumptions.join(" "), /Height, weight and distance are not enough/);
});

test("the output changes when the inputs change", () => {
  const slow = hydrationPlan(fixtureInput({ totalH: 8 }));
  const hot = hydrationPlan(fixtureInput({ rate: { lo: 0.75, hi: 1.0, basis: "user-entered", note: "user" } }));
  assert.deepEqual(slow.packL, [5, 7]);
  assert.deepEqual(hot.packL, [6, 7]);
});

test("a small pack triggers alternatives; it never shrinks the need", () => {
  const p = hydrationPlan(fixtureInput({ capacityL: 3 }));
  assert.equal(p.status, "review");
  assert.deepEqual(p.packL, [4, 5]);
  assert.equal(p.capacity?.shortL, 2);
  assert.match(p.alternatives.join(" "), /does not shrink the need/);
});

test("an unreasonable load suggests changing the outing, not drinking more", () => {
  const p = hydrationPlan(fixtureInput({ totalH: 9, rate: { lo: 0.75, hi: 1.0, basis: "user-entered", note: "user" } }));
  assert.equal(p.status, "review");
  assert.match(p.alternatives.join(" "), /shorter route, a cooler start/);
});

test("a clinician fluid plan is never overridden", () => {
  const p = hydrationPlan(fixtureInput({ fluid: { mode: "clinician-plan", goalL: null, maxL: 1.5 } }));
  assert.match(p.drinking.join(" "), /will not suggest drinking more/);
  assert.ok(!p.drinking.join(" ").match(/drink (more|up)|finish/i));
  assert.equal(p.status, "review");
  assert.match(p.flags.join(" "), /Packing water is not a target to drink it/);
});

test("packing is never described as an amount to drink", () => {
  const p = hydrationPlan(fixtureInput());
  assert.match(p.drinking[0] ?? "", /not an amount you must drink/);
});

test("sweat-rate calibration flags impossible and risky values", () => {
  const ok = calibrateSweatRate({ preMassKg: 72.0, postMassKg: 71.4, fluidsL: 1.0, urineL: 0.2, durationH: 2 });
  assert.equal(ok.sweatLossL, 1.4);
  assert.equal(ok.rateLPerH, 0.7);
  assert.ok(ok.usable);
  const neg = calibrateSweatRate({ preMassKg: 72, postMassKg: 73, fluidsL: 0.2, urineL: 0, durationH: 2 });
  assert.equal(neg.usable, false);
  const wild = calibrateSweatRate({ preMassKg: 80, postMassKg: 72, fluidsL: 1, urineL: 0, durationH: 2 });
  assert.equal(wild.usable, false);
  assert.match(wild.flags.join(" "), /not plausible/);
  assert.match(wild.flags.join(" "), /Never dehydrate on purpose/);
  assert.equal(calibrateSweatRate({ preMassKg: 72, postMassKg: 71.9, fluidsL: 0.1, urineL: 0, durationH: 0.2 }).usable, false);
});

/* ───────────── clothing and umbrella ───────────── */

test("umbrella: not needed when rain is unlikely", () => {
  const c = summarizeOuting([hp({ precipProb: 10 })], CANBY);
  assert.equal(umbrellaVerdict(c, ctx()).cls, "not-needed");
});

test("umbrella: carried for a calm, wet walk in town", () => {
  const c = summarizeOuting([hp({ precipProb: 70, precipMm: 1.2, gustKmh: 18, code: 61 })], CANBY);
  assert.equal(umbrellaVerdict(c, ctx()).cls, "carry");
});

test("umbrella: unsuitable in gusts, and unsuitable when hands are busy", () => {
  const gusty = summarizeOuting([hp({ precipProb: 90, precipMm: 2, gustKmh: 68, code: 63 })], CANBY);
  assert.equal(umbrellaVerdict(gusty, ctx()).cls, "not-suitable");
  assert.match(umbrellaVerdict(gusty, ctx()).reason, /hooded rain shell/);
  const calm = summarizeOuting([hp({ precipProb: 90, precipMm: 2, gustKmh: 12, code: 63 })], CANBY);
  assert.equal(umbrellaVerdict(calm, ctx({ activity: "hike", setting: "trail" })).cls, "not-suitable");
});

test("umbrella: never offered as lightning shelter", () => {
  const storm = summarizeOuting([hp({ precipProb: 90, precipMm: 4, gustKmh: 20, code: 95 })], CANBY);
  assert.match(umbrellaVerdict(storm, ctx()).reason, /not lightning shelter/);
});

test("a coat and a rain shell are separate items on a cold wet day", () => {
  const hours = [hp({ tempC: 3, apparentC: -1, precipProb: 85, precipMm: 1.5, code: 63, uv: 0, gustKmh: 25 }), hp({ tempC: 3, apparentC: -1, precipProb: 85, precipMm: 1.5, code: 63, uv: 0, gustKmh: 25 })];
  const plan = clothingPlan(hours, ctx({ intensity: "rest", activity: "event" }));
  const ids = plan.items.filter((i) => i.cls === "wear" || i.cls === "carry").map((i) => i.id);
  assert.ok(ids.includes("coat"), "warm coat");
  assert.ok(ids.includes("shell"), "rain shell");
  assert.ok(ids.includes("warm-hat") && ids.includes("gloves"));
});

test("hard effort does not get maximum insulation just because the air is cold", () => {
  const hours = [hp({ tempC: 4, apparentC: 2, uv: 1 })];
  const run = clothingPlan(hours, ctx({ activity: "run", intensity: "hard" }));
  assert.ok(!run.items.some((i) => i.id === "coat" && i.cls === "wear"));
  const stand = clothingPlan(hours, ctx({ activity: "event", intensity: "rest" }));
  assert.ok(stand.items.some((i) => i.id === "coat" && i.cls === "wear"));
});

test("sunglasses are recommended by UV label, never by darkness, and never at night", () => {
  const day = clothingPlan([hp({ uv: 7 })], ctx());
  const sg = day.items.find((i) => i.id === "sunglasses");
  assert.equal(sg?.cls, "wear");
  assert.match(sg?.label ?? "", /UV400/);
  assert.match(sg?.reason ?? "", /dark lenses alone prove nothing/);
  const night = clothingPlan([hp({ t: Date.UTC(2027, 6, 15, 8), uv: 0 })], ctx());
  assert.ok(!night.items.some((i) => i.id === "sunglasses"));
});

test("sunscreen guidance is a reminder, not a burn timer", () => {
  const plan = clothingPlan([hp({ uv: 9 })], ctx());
  const s = plan.items.find((i) => i.id === "sunscreen");
  assert.match(s?.reason ?? "", /Reapply every 2 hours/);
  assert.ok(!/minutes? (to|until) burn|burn[- ]free/i.test(JSON.stringify(plan)));
});

test("the trip home is judged separately from departure", () => {
  const out = [hp({ apparentC: 14, tempC: 15 }), hp({ apparentC: 12, tempC: 13 }), hp({ apparentC: 7, tempC: 9 })];
  const plan = clothingPlan(out, ctx());
  assert.match(plan.returnNote ?? "", /colder/);
});

test("thermal preference shifts the layers", () => {
  const hours = [hp({ tempC: 8, apparentC: 7, uv: 0 })];
  const cold = clothingPlan(hours, ctx({ prefs: { ...DEFAULT_PREFS, thermal: -1 } }));
  const warm = clothingPlan(hours, ctx({ prefs: { ...DEFAULT_PREFS, thermal: 1 } }));
  assert.ok(cold.items.filter((i) => i.cls === "wear").length > warm.items.filter((i) => i.cls === "wear").length);
});

test("no forecast means no confident clothing advice", () => {
  const plan = clothingPlan([hp({ tempC: null, apparentC: null })], ctx());
  assert.equal(plan.items[0]?.id, "unknown");
});

/* ───────────── windows ───────────── */

test("comfort bands", () => {
  assert.equal(hourComfort(hp({ apparentC: 18 }))?.cls, "good");
  assert.equal(hourComfort(hp({ apparentC: 18, precipProb: 80 }))?.cls, "poor");
  assert.equal(hourComfort(hp({ apparentC: 18, gustKmh: 70 }))?.cls, "poor");
  assert.equal(hourComfort(hp({ apparentC: null, tempC: null })), null);
});

test("sun windows come from daylight hours only, and a wet hour is not a sun hour", () => {
  const base = Date.UTC(2027, 6, 14, 15); // 8 AM PDT
  const hours = Array.from({ length: 6 }, (_, i) => hp({ t: base + i * HOUR, cloud: i < 2 ? 20 : 90, precipProb: 0 }));
  const o = sunOutlook(hours, CANBY);
  assert.equal(o.windows.length, 1);
  assert.equal(o.windows[0]?.end, base + 2 * HOUR);
  const wet = sunOutlook([hp({ t: base, cloud: 20, precipProb: 80 })], CANBY);
  assert.equal(wet.windows.length, 0);
  const night = sunOutlook([hp({ t: Date.UTC(2027, 6, 14, 9), cloud: 0 })], CANBY);
  assert.equal(night.daylightHours, 0);
});

test("missing cloud cover is reported as missing, not as no sun", () => {
  const o = sunOutlook([hp({ t: Date.UTC(2027, 6, 14, 19), cloud: null })], CANBY);
  assert.ok(o.missing);
});

test("a window under a severe alert is restricted however comfortable it is", () => {
  const world = scenarioWorld("heat");
  const wins = bestWindows(world, DEFAULT_PREFS, world.now, world.now + 12 * HOUR, 1, 3);
  assert.ok(wins.length > 0);
  assert.ok(wins.every((w) => w.constraints.some((c) => c.kind === "alert")));
  assert.ok(wins.every((w) => w.action === "avoid"));
});

/* ───────────── alerts ───────────── */

test("real NWS alerts: state, overlap, parts and scope", () => {
  const world = recordedWorld("newport", RECORDED_AT);
  const [wind, flood] = world.alerts.alerts;
  assert.equal(wind?.event, "High Wind Warning");
  assert.equal(flood?.event, "Coastal Flood Advisory");
  assert.ok(wind && flood);
  // Recorded at 6:09 PM; the warning starts at 7 PM.
  assert.equal(alertState(wind, RECORDED_AT), "upcoming");
  assert.equal(alertState(wind, RECORDED_AT + 2 * HOUR), "active");
  assert.equal(alertState(wind, Date.UTC(2026, 11, 24, 18, 0, 1)), "ended");
  assert.ok(alertWindowOverlap(wind, RECORDED_AT + 5 * HOUR, RECORDED_AT + 6 * HOUR));
  assert.ok(!alertWindowOverlap(flood, RECORDED_AT, RECORDED_AT + HOUR));
  const parts = alertParts(wind.description);
  assert.deepEqual(parts.map((p) => p.label), ["What", "Where", "When", "Impacts"]);
  assert.match(parts[0]?.text ?? "", /gusts 50 to 65 mph/);
  assert.equal(eventMeta(wind.event).domain, "wind");
  assert.equal(eventMeta(flood.event).domain, "coast");
});

test("alert tray: severe when active, 'none found' is not 'none exist', and stale is said out loud", () => {
  const newport = recordedWorld("newport", RECORDED_AT);
  const tray = alertTray(newport.alerts, RECORDED_AT + 2 * HOUR);
  assert.equal(tray.level, "severe");
  assert.match(tray.detail, /newer alerts may exist/, "two hours on, the check is stale");
  const canby = recordedWorld("canby", RECORDED_AT);
  const fresh = alertTray(canby.alerts, RECORDED_AT + 5 * 60_000);
  assert.equal(fresh.level, "none-found");
  assert.match(fresh.detail, /No alert does not mean no hazard/);
  const old = alertTray(canby.alerts, RECORDED_AT + 30 * HOUR);
  assert.equal(old.level, "unknown");
  assert.match(old.headline, /not confirmed/);
});

test("AQI categories and actions", () => {
  assert.equal(aqiCategory(33).key, "good");
  assert.equal(aqiCategory(50).key, "good");
  assert.equal(aqiCategory(51).key, "moderate");
  assert.equal(aqiCategory(101).key, "usg");
  assert.equal(aqiCategory(151).key, "unhealthy");
  assert.equal(aqiCategory(201).key, "very-unhealthy");
  assert.equal(aqiCategory(301).key, "hazardous");
  assert.equal(aqiCategory(160).sensitiveAction, "change-time-or-route");
  assert.equal(aqiCategory(320).generalAction, "avoid");
});

test("real Canby forecast: tomorrow morning's commute skips the umbrella because of gusts", () => {
  const world = recordedWorld("canby", RECORDED_AT);
  const w = world.weather;
  assert.ok(w);
  const eightAm = Date.UTC(2026, 11, 24, 16, 0);
  const hours = hoursFrom(w, eightAm, 1);
  assert.equal(hours[0]?.gustKmh, 71.3);
  const plan = clothingPlan(hours, ctx({ activity: "commute" }));
  assert.equal(plan.umbrella.cls, "not-suitable");
  assert.match(plan.umbrella.reason, /44 mph/);
  assert.ok(plan.items.some((i) => i.id === "shell"));
});
