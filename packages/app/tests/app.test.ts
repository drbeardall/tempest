import assert from "node:assert/strict";
import { test } from "node:test";
import { CANBY, RECORDED_AT, recordedWorld } from "../../providers/src/index.ts";
import { DEFAULT_PLAN, DEFAULT_SAVED, displayWorld, isSaved, planModel, resolvePlace, reviveSaved, unavailableWorld } from "../src/index.ts";

test("reviveSaved falls back to defaults for anything that is not a v1 save", () => {
  for (const bad of [null, undefined, 3, "x", [], {}, { v: 2 }]) assert.deepEqual(reviveSaved(bad), DEFAULT_SAVED);
  assert.equal(isSaved({ v: 1 }), true);
  assert.equal(isSaved({}), false);
});

test("reviveSaved keeps what is valid and repairs what is missing", () => {
  const s = reviveSaved({ v: 1, prefs: { units: "metric" }, health: { bp: "nope" }, plan: { distanceKm: 5, packed: "x" }, placeId: "atlantis" });
  assert.equal(s.prefs.units, "metric");
  assert.equal(s.prefs.fluid.mode, "none");
  assert.deepEqual(s.health.bp, []);
  assert.equal(s.plan.distanceKm, 5);
  assert.deepEqual(s.plan.packed, []);
  assert.equal(s.plan.reserveL, DEFAULT_PLAN.reserveL);
  assert.equal(s.placeId, "canby");
  assert.equal(resolvePlace(s).name, "Canby");
});

test("a saved 'here' place is used only when it is really there", () => {
  assert.equal(reviveSaved({ v: 1, placeId: "here" }).placeId, "canby");
  const here = { ...CANBY, id: "here-1", name: "Current location" };
  const s = reviveSaved({ v: 1, placeId: "here", here });
  assert.equal(resolvePlace(s).id, "here-1");
});

test("displayWorld labels a recording, a demo and a blackout for what they are", () => {
  const now = RECORDED_AT + 30 * 60_000;
  const base = { scenario: null, place: CANBY, live: null, failedKey: null, canFetch: true, noFetchReason: "No network here.", now };
  const loading = displayWorld(base);
  assert.equal(loading.status, "loading");
  assert.ok(loading.world.recorded, "the placeholder while loading is a labeled recording");
  const offline = displayWorld({ ...base, canFetch: false });
  assert.equal(offline.status, "recorded");
  assert.match(offline.world.recorded?.reason ?? "", /No network here/);
  const failed = displayWorld({ ...base, failedKey: "place:canby" });
  assert.equal(failed.status, "recorded");
  const demo = displayWorld({ ...base, scenario: "smoke" });
  assert.equal(demo.status, "demo");
  assert.ok(demo.world.demo);
  const live = displayWorld({ ...base, live: { key: "place:canby", world: { ...recordedWorld("canby", now), recorded: null }, errors: [] } });
  assert.equal(live.status, "live");
  assert.equal(live.world.now, now);
});

test("a place with no recording and no answer shows every source as unavailable", () => {
  const here = { ...CANBY, id: "here-45.00--122.00", name: "Current location" };
  const d = displayWorld({ scenario: null, place: here, live: null, failedKey: "place:here-45.00--122.00", canFetch: true, noFetchReason: "", now: RECORDED_AT });
  assert.equal(d.world.weather, null);
  assert.equal(d.world.alerts.coverage, "source-unavailable");
  assert.equal(d.world.weatherCoverage, "source-unavailable");
  assert.equal(unavailableWorld(here, RECORDED_AT, "x").airCoverage, "source-unavailable");
});

test("planModel reproduces the 10.7-mile fixture from the default plan", () => {
  const world = recordedWorld("canby", RECORDED_AT + 60_000);
  const m = planModel(DEFAULT_PLAN, DEFAULT_SAVED.prefs, world);
  assert.equal(Math.round(m.est.totalH * 100) / 100, 6);
  assert.deepEqual(m.hyd.packL, [4, 5]);
  assert.deepEqual(m.hyd.availabilityL, [3, 4.2]);
  assert.equal(m.review.needed, true, "nothing is packed yet, so the plan asks for a review");
  assert.ok(m.gear.some((g) => g.id === "water" && g.critical));
  // Tomorrow 8 AM in the recorded forecast is inside a wind and rain event.
  assert.ok(m.win, "the recorded forecast covers the outing");
  assert.notEqual(m.win?.action, "none");
});

test("an advisory on a refill removes it and the plan goes back to carrying everything", () => {
  const world = recordedWorld("canby", RECORDED_AT + 60_000);
  const accepted = planModel({ ...DEFAULT_PLAN, refillOn: true, refillStatus: "accepted" }, DEFAULT_SAVED.prefs, world);
  assert.deepEqual(accepted.hyd.packL, [3, 3]);
  const advisory = planModel({ ...DEFAULT_PLAN, refillOn: true, refillStatus: "advisory" }, DEFAULT_SAVED.prefs, world);
  assert.deepEqual(advisory.hyd.packL, [4, 5]);
  assert.equal(advisory.hyd.removed.length, 1);
});

test("the welcome is shown until it has been seen: a fresh save has not seen it, and only a literal true counts", () => {
  assert.equal(DEFAULT_SAVED.welcomed, undefined);
  assert.equal(reviveSaved({ v: 1 }).welcomed, undefined);
  assert.equal(reviveSaved({ v: 1, welcomed: "yes" }).welcomed, undefined);
  assert.equal(reviveSaved({ v: 1, welcomed: true }).welcomed, true);
});
