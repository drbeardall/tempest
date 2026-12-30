import assert from "node:assert/strict";
import test from "node:test";
import { POLLEN_SPECIES } from "../../core/src/model.ts";
import { pollenAt, pollenRows } from "../../core/src/pollen.ts";
import { provenanceFreshness } from "../../core/src/freshness.ts";
import { ageWorld, latestOnly, loadWorld } from "../src/live.ts";
import type { FetchLike } from "../src/live.ts";
import { CANBY, NEWPORT } from "../src/places.ts";
import { inPollenCoverage, normalizePollen, pollenUrl } from "../src/pollen.ts";
import { RECORDED_AT } from "./fixtures/recorded.ts";
import * as REC from "./fixtures/recorded.data.ts";
import { PROVIDER_REGISTRY, worldSnapshotManifest } from "../src/registry.ts";
import { demoAdvisory } from "./fixtures/water.ts";

const now = Math.floor(RECORDED_AT / 3_600_000) * 3_600_000;
const pollenRaw = (): { hourly_units: Record<string, string>; hourly: Record<string, (number | null)[]> & { time: number[] } } => ({ hourly_units: Object.fromEntries(POLLEN_SPECIES.map((s) => [`${s}_pollen`, "grains/m³"])), hourly: { time: [now / 1000, now / 1000 + 3600, now / 1000 + 7200], ...Object.fromEntries(POLLEN_SPECIES.map((s) => [`${s}_pollen`, [0, 2, null]])) } });
const fixtures: FetchLike = async (url) => {
  const u = new URL(url);
  const raw = u.searchParams.get("hourly")?.includes("alder_pollen") ? pollenRaw() : u.host === "api.open-meteo.com" ? REC.CANBY_FORECAST : u.host === "air-quality-api.open-meteo.com" ? REC.CANBY_AIR : u.host === "api.weather.gov" ? REC.NEWPORT_ALERTS : u.host === "marine-api.open-meteo.com" ? REC.NEWPORT_MARINE : REC.SOUTH_BEACH_TIDES;
  return { ok: true, status: 200, json: async () => raw };
};

test("pollen requests use documented taxa, regional domain and no fabricated US substitution", () => {
  assert.equal(inPollenCoverage(CANBY.lat, CANBY.lon), false);
  assert.equal(inPollenCoverage(48.85, 2.35), true);
  assert.equal(inPollenCoverage(NaN, 2), false);
  assert.throws(() => pollenUrl(CANBY.lat, CANBY.lon), /outside/);
  const url = new URL(pollenUrl(48.8566123, 2.3522219));
  assert.equal(url.searchParams.get("domains"), "cams_europe");
  assert.equal(url.searchParams.get("latitude"), "48.8566");
  assert.equal(url.searchParams.get("forecast_days"), "4");
});
test("pollen zero is a returned model value while missing species/hour remains unknown", () => {
  const raw = pollenRaw();
  raw.hourly["birch_pollen"] = [null, null, null];
  const p = normalizePollen(raw, now + 15 * 60_000);
  assert.equal(p.current.concentrations.alder, 0);
  assert.equal(p.current.concentrations.birch, null);
  assert.equal(p.coverage, "available");
  assert.equal(p.prov.kind, "model");
  assert.equal(p.prov.validAt, now);
  assert.equal(pollenAt(p, now - 1), null);
  assert.equal(pollenAt(p, now + 3_600_000)?.concentrations.alder, 2);
  assert.equal(pollenRows(p, now)[0]?.unit, "grains/m³");
  assert.equal(pollenAt(p, now + 3 * 3_600_000), null);
});
test("missing, malformed, negative or unknown-unit pollen values do not become plausible counts", () => {
  const allMissing = pollenRaw();
  for (const s of POLLEN_SPECIES) allMissing.hourly[`${s}_pollen`] = [null, -5, null];
  assert.equal(normalizePollen(allMissing, now).coverage, "missing");
  assert.equal(normalizePollen(allMissing, now).current.concentrations.grass, null);
  const mismatch = pollenRaw(); mismatch.hourly["alder_pollen"] = [10];
  assert.throws(() => normalizePollen(mismatch, now), /length/);
  const unit = pollenRaw(); unit.hourly_units["alder_pollen"] = "index";
  assert.throws(() => normalizePollen(unit, now), /unit/);
  const duplicate = pollenRaw(); duplicate.hourly.time = [now / 1000, now / 1000, now / 1000 + 3600];
  assert.throws(() => normalizePollen(duplicate, now), /not increasing/);
});
test("unsupported US pollen is honest and does not issue a pointless regional request", async () => {
  let requests = 0;
  const result = await loadWorld(CANBY, { fetch: async (...args) => { requests++; return fixtures(...args); }, now: () => RECORDED_AT }, undefined, { sources: ["pollen"] });
  assert.equal(requests, 0);
  assert.equal(result.world.pollen, null);
  assert.equal(result.world.pollenCoverage, "out-of-coverage");
  assert.match(result.world.pollenReason ?? "", /not low/);
});
test("regional pollen loads real normalized fields independently of the weather request", async () => {
  const paris = { ...CANBY, id: "paris", name: "Paris", lat: 48.85, lon: 2.35 };
  const result = await loadWorld(paris, { fetch: fixtures, now: () => now }, undefined, { sources: ["pollen"] });
  assert.equal(result.world.pollenCoverage, "available");
  assert.equal(result.world.weather, null);
  assert.equal(result.world.pollen?.current.concentrations.grass, 0);
});
test("a selective refresh preserves independent values and their original timestamps", async () => {
  const initial = await loadWorld(CANBY, { fetch: fixtures, now: () => RECORDED_AT });
  const called: string[] = [];
  const newer = await loadWorld(CANBY, { fetch: async (url, init) => { called.push(new URL(url).host); return fixtures(url, init); }, now: () => RECORDED_AT + 20 * 60_000 }, undefined, { sources: ["weather"], previous: initial.world });
  assert.deepEqual(called, ["api.open-meteo.com"]);
  assert.equal(newer.world.air, initial.world.air);
  assert.equal(newer.world.air?.prov.retrievedAt, RECORDED_AT);
  assert.equal(newer.world.weather?.prov.retrievedAt, RECORDED_AT + 20 * 60_000);
  assert.equal(newer.world.weather?.prov.validAt, initial.world.weather?.prov.validAt);
});
test("failed refresh retains earlier official notices and successes without resetting their age", async () => {
  const initial = await loadWorld(NEWPORT, { fetch: fixtures, now: () => RECORDED_AT });
  const failed = await loadWorld(NEWPORT, { fetch: async () => ({ ok: false, status: 403, json: async () => ({}) }), now: () => RECORDED_AT + 6 * 60_000 }, undefined, { sources: ["alerts", "air"], previous: initial.world });
  assert.equal(failed.world.alerts.alerts.length, initial.world.alerts.alerts.length);
  assert.equal(failed.world.alerts.prov?.retrievedAt, RECORDED_AT);
  assert.equal(failed.world.alerts.coverage, "stale");
  assert.equal(failed.world.airCoverage, "stale");
  assert.equal(failed.world.air, initial.world.air);
  assert.equal(failed.world.sourceChecks?.alerts?.lastSuccessfulAt, RECORDED_AT);
  assert.equal(failed.errors.length, 2);
  const another = await loadWorld(NEWPORT, { fetch: fixtures, now: () => RECORDED_AT + 7 * 60_000 }, undefined, { sources: ["weather"], previous: failed.world });
  assert.equal(another.errors.length, 2, "an unrelated success does not conceal another feed's failure");
});
test("data for a different coordinate or a recording cannot seed a live refresh", async () => {
  const initial = await loadWorld(CANBY, { fetch: fixtures, now: () => RECORDED_AT });
  const changed = await loadWorld({ ...CANBY, lat: CANBY.lat + 1 }, { fetch: fixtures, now: () => RECORDED_AT }, undefined, { sources: [], previous: initial.world });
  assert.equal(changed.world.weather, null);
  const recorded = await loadWorld(CANBY, { fetch: fixtures, now: () => RECORDED_AT }, undefined, { sources: [], previous: { ...initial.world, recorded: { reason: "test recording" } } });
  assert.equal(recorded.world.weather, null);
});
test("source aging follows valid time despite a later retrieved timestamp", async () => {
  const initial = await loadWorld(CANBY, { fetch: fixtures, now: () => RECORDED_AT });
  assert.ok(initial.world.air);
  initial.world.air.prov = { ...initial.world.air.prov, validAt: RECORDED_AT - 10 * 3_600_000, retrievedAt: RECORDED_AT };
  assert.equal(provenanceFreshness(initial.world.air.prov, RECORDED_AT), "stale");
  assert.equal(ageWorld(initial.world, RECORDED_AT).airCoverage, "stale");
});
test("already cancelled requests do not hit providers; cancel also invalidates the latest ID", async () => {
  const ctl = new AbortController(); ctl.abort();
  let requests = 0;
  await loadWorld(CANBY, { fetch: async (...args) => { requests++; return fixtures(...args); }, now: () => RECORDED_AT }, ctl.signal);
  assert.equal(requests, 0);
  const gate = latestOnly(); const req = gate.begin(); gate.cancel();
  assert.equal(gate.isCurrent(req.id), false);
});
test("public snapshot export preserves provenance, omits coordinates unless requested and has no health fields", async () => {
  const { world } = await loadWorld(CANBY, { fetch: fixtures, now: () => RECORDED_AT });
  assert.ok(world.weather);
  world.weather.prov.url = `https://api.open-meteo.com/v1/forecast?latitude=${CANBY.lat}&longitude=${CANBY.lon}`;
  world.sourceChecks = { ...world.sourceChecks, weather: { attemptedAt: RECORDED_AT, lastSuccessfulAt: RECORDED_AT, status: "source-unavailable", error: `Provider echoed latitude=${CANBY.lat}` } };
  world.water.records.push({ ...demoAdvisory("beach-bacteria", RECORDED_AT), extractionMethod: "user-report", verificationState: "unverified-user-report", originalActionText: "PRIVATE_HEALTH_NOTE_NOT_FOR_PUBLIC_DATA" });
  const snapshot = worldSnapshotManifest(world);
  assert.equal(snapshot.schema, "veyentra.public-data-snapshot.v1");
  assert.ok(!("latitude" in snapshot.place));
  assert.ok(!("health" in snapshot.data));
  assert.equal(snapshot.sources.find((s) => s.channel === "pollen")?.coverage, "out-of-coverage");
  assert.equal(worldSnapshotManifest(world, { includeCoordinates: true }).place.latitude, CANBY.lat);
  assert.equal(snapshot.data.weather?.prov.url, "https://open-meteo.com/en/docs");
  assert.ok(!JSON.stringify(snapshot).includes(`latitude=${CANBY.lat}`), "request URLs must not bypass coordinate export control");
  assert.ok(!JSON.stringify(snapshot).includes("PRIVATE_HEALTH_NOTE_NOT_FOR_PUBLIC_DATA"), "personal water reports must not enter the public export");
  assert.match(world.weather.prov.url, /latitude=/, "sanitizing an export must not mutate the source world");
  assert.equal(PROVIDER_REGISTRY.find((p) => p.id === "odot-tripcheck")?.integration, "not-configured");
});
