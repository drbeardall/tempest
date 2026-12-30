/** Explicit network verification against named public places; never application seed data. */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { LiveSource, PlaceRef } from "../../core/src/model.ts";
import { loadWorld } from "../src/live.ts";
import { CANBY, NEWPORT } from "../src/places.ts";
import { worldSourceManifest } from "../src/registry.ts";

const paris: PlaceRef = {
  id: "public-verification-paris", name: "Paris", region: "France", lat: 48.8566, lon: 2.3522,
  elevationM: null, zone: { tz: "Europe/Paris", fallbackOffsetSec: 3600 }, terrain: "valley", coastal: false,
};
const jobs: { place: PlaceRef; sources: LiveSource[] }[] = [
  { place: CANBY, sources: ["weather", "air", "pollen", "alerts"] },
  { place: paris, sources: ["pollen"] },
  { place: NEWPORT, sources: ["marine", "tides"] },
];
const startedAt = Date.now();
const results = await Promise.all(jobs.map(async ({ place, sources }) => {
  const requests: { host: string; path: string; status: number | null; startedAt: string; completedAt: string; error?: string }[] = [];
  const result = await loadWorld(place, {
    now: Date.now,
    timeoutMs: 20_000,
    fetch: async (url, init) => {
      const target = new URL(url);
      const t0 = Date.now();
      try {
        const response = await fetch(url, { ...init, headers: { ...init?.headers, "User-Agent": "Veyentra-provider-verification/0.1" } });
        requests.push({ host: target.hostname, path: target.pathname, status: response.status, startedAt: new Date(t0).toISOString(), completedAt: new Date().toISOString() });
        return response;
      } catch {
        requests.push({ host: target.hostname, path: target.pathname, status: null, startedAt: new Date(t0).toISOString(), completedAt: new Date().toISOString(), error: "network error or timeout" });
        throw new Error("network error or timeout");
      }
    },
  }, undefined, { sources });
  const world = result.world;
  const sourceManifest = worldSourceManifest(world).filter((s) => sources.includes(s.channel));
  return {
    publicPlace: { name: place.name, region: place.region, zone: place.zone.tz },
    checkedAt: new Date(world.now).toISOString(),
    requests,
    sourceManifest,
    normalized: {
      weather: world.weather ? { current: world.weather.current, hours: world.weather.hourly.length, days: world.weather.daily.length } : null,
      air: world.air ? { current: world.air.current, hours: world.air.hourly.length } : null,
      pollen: world.pollen ? { model: world.pollen.model, unit: world.pollen.unit, current: world.pollen.current, hours: world.pollen.hourly.length, reason: world.pollen.reason } : null,
      pollenCoverage: world.pollenCoverage,
      pollenReason: world.pollenReason,
      alerts: sources.includes("alerts") ? { coverage: world.alerts.coverage, count: world.alerts.alerts.length, events: world.alerts.alerts.map((a) => ({ event: a.event, sent: a.sent, onset: a.onset, expires: a.expires, ends: a.ends })) } : null,
      marine: world.marine ? { current: world.marine.current, hours: world.marine.hourly.length } : null,
      tides: world.tides ? { station: world.tides.station, datum: world.tides.datum, count: world.tides.events.length, first: world.tides.events[0], last: world.tides.events.at(-1) } : null,
    },
    checks: {
      noRuntimeFixtures: !world.demo && !world.recorded,
      finiteMetadata: sourceManifest.every((s) => [s.retrievedAt, s.validAt, s.issuedAt, s.validUntil, s.lastAttemptAt, s.lastSuccessfulAt].every((t) => t == null || Number.isFinite(t))),
      eligibleSourcesCurrent: sourceManifest.every((s) => s.coverage === "out-of-coverage" || (s.coverage === "available" && s.freshness !== "stale")),
    },
    errors: result.errors,
  };
}));
const report = {
  schema: "veyentra.live-provider-verification.v1",
  startedAt: new Date(startedAt).toISOString(),
  completedAt: new Date().toISOString(),
  scope: "Read-only real HTTP verification for named public places, not a user location. These responses are evidence only and are never loaded by the app.",
  limitations: [
    "An HTTP success at this time is not an availability guarantee or proof of conditions at an exact route.",
    "Weather, air, pollen and marine values are model products; timestamps represent valid time rather than sensor measurement time.",
    "Pollen is unavailable for Canby because the connected regional pollen product covers Europe. US historical records are not used as current pollen.",
    "This smoke check exercises Node requests; browser CORS, native permissions and provider quotas remain separate concerns.",
  ],
  results,
};
const output = resolve(process.argv[2] ?? `docs/evidence/live-providers-${new Date(startedAt).toISOString().slice(0, 10)}.json`);
await mkdir(resolve(output, ".."), { recursive: true });
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({ output, checkedAt: report.completedAt, results: results.map((r) => ({ place: r.publicPlace.name, requests: r.requests.map((q) => `${q.host} ${q.status ?? "network-error"}`), sources: r.sourceManifest.map((s) => ({ channel: s.channel, coverage: s.coverage, freshness: s.freshness })), checks: r.checks, errors: r.errors })) }, null, 2));
if (results.some((r) => r.errors.length > 0 || Object.values(r.checks).some((ok) => !ok))) process.exitCode = 1;
