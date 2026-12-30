import assert from "node:assert/strict";
import test from "node:test";
import type { TestContext } from "node:test";
import { BEARING_CAVEAT, HEADING_STALE_MS, LOST_IF_DANGEROUS, LOST_STEPS, NO_TRAIN_DETECTION, fmtCoord, headingFromOrientation, headingView, initialBearing, positionSummary } from "../src/nav.ts";
import type { HeadingSample } from "../src/nav.ts";
import { browserHeading, browserPower } from "../../../ui/host.ts";
import { coordinateDestination, navigationHandoff, osmEmbedUrl, searchNavigationPlaces } from "../../../ui/navigation/places.ts";
import type { PowerSample } from "../src/power.ts";

const now = Date.UTC(2026, 11, 30, 12);
const flat = { alpha: 90, beta: 0, gamma: 0, absolute: true };

test("compass never derives north from relative orientation or a missing absolute flag", () => {
  assert.equal(headingFromOrientation({ ...flat, absolute: false }, 0, now), null);
  assert.equal(headingFromOrientation({ alpha: 90, beta: 0, gamma: 0 }, 0, now), null);
  assert.equal(headingFromOrientation({ ...flat, alpha: NaN }, 0, now), null);
});

test("absolute compass uses correct north/west headings and screen rotation", () => {
  assert.equal(Math.round(headingFromOrientation(flat, 0, now)?.heading ?? -1), 270);
  assert.equal(Math.round(headingFromOrientation(flat, 90, now)?.heading ?? -1), 0);
  assert.equal(Math.round(headingFromOrientation({ ...flat, alpha: 0 }, 0, now)?.heading ?? -1), 0);
  assert.equal(Math.round(headingFromOrientation({ ...flat, alpha: 0 }, 180, now)?.heading ?? -1), 180);
});

test("upright/incomplete tilt readings cannot create a confident dial", () => {
  const upright = headingFromOrientation({ ...flat, beta: 90 }, 0, now);
  assert.equal(upright?.heading, null);
  assert.match(upright?.reason ?? "", /flat/);
  assert.equal(headingView(upright, now).showNeedle, false);
  assert.equal(headingFromOrientation({ alpha: 90, absolute: true }, 0, now)?.heading, null);
});

test("Safari compass readings retain magnetic reference and accuracy with screen rotation", () => {
  const reading = headingFromOrientation({ webkitCompassHeading: 350, webkitCompassAccuracy: 6, absolute: false }, 90, now);
  assert.equal(reading?.heading, 80);
  assert.equal(reading?.reference, "magnetic");
  assert.equal(reading?.accuracy, 6);
  const invalid = headingFromOrientation({ webkitCompassHeading: 45, webkitCompassAccuracy: -1 }, 0, now);
  assert.equal(headingView(invalid, now).showNeedle, false);
});

test("invalid, future and stale sensor readings hide the needle", () => {
  const base: HeadingSample = { heading: 359.9, accuracy: 5, reference: "magnetic", at: now };
  assert.match(headingView(base, now).text, /^0° N /);
  assert.equal(headingView({ ...base, heading: Infinity }, now).state, "invalid");
  assert.equal(headingView({ ...base, accuracy: NaN }, now).state, "invalid");
  assert.equal(headingView({ ...base, at: now + 60_000 }, now).showNeedle, false);
  assert.equal(headingView(base, now + HEADING_STALE_MS + 1).state, "stale");
  assert.match(headingView({ ...base, accuracy: null }, now).detail, /does not report compass accuracy/);
});

test("bearings are true directions and never claim a passable route", () => {
  assert.equal(initialBearing(0, 0, 10, 0), 0);
  assert.equal(initialBearing(0, 0, 0, 10), 90);
  assert.match(BEARING_CAVEAT, /Terrain not assessed/);
  assert.match(BEARING_CAVEAT, /cliffs, rivers, closures and private land/);
});

test("invalid and stale position fixes cannot become reliable", () => {
  assert.equal(positionSummary({ lat: 91, lon: 0, accuracyM: 5, at: now }, now).reliable, false);
  assert.equal(positionSummary({ lat: 45, lon: -122, accuracyM: -5, at: now }, now).reliable, false);
  assert.equal(positionSummary({ lat: 45, lon: -122, accuracyM: 5, at: now + 60_000 }, now).reliable, false);
  assert.equal(positionSummary({ lat: 45, lon: -122, accuracyM: 5, at: now - 180_000 }, now).reliable, false);
  assert.equal(positionSummary({ lat: 45, lon: -122, accuracyM: 5, at: now }, now).reliable, true);
});

test("lost guidance prioritizes immediate hazards and crossing guidance does not promise detection", () => {
  assert.match(LOST_STEPS[0]?.text ?? "", /immediate danger/);
  assert.match(LOST_IF_DANGEROUS, /move only as far/);
  assert.match(NO_TRAIN_DETECTION, /not automatic crossing monitoring/);
  assert.match(NO_TRAIN_DETECTION, /cannot detect a train/);
});

test("coordinate destination rejects missing, malformed and out-of-range coordinates", () => {
  assert.equal(coordinateDestination("", "0", "Equator"), null);
  assert.equal(coordinateDestination(" ", "0", "Equator"), null);
  assert.equal(coordinateDestination("91", "0", "Pole"), null);
  assert.equal(coordinateDestination("45", "Infinity", "Bad"), null);
  assert.equal(coordinateDestination("0x2d", "0", "Bad"), null);
  assert.equal(coordinateDestination("0", "0", "Chosen point")?.lat, 0);
  assert.equal(coordinateDestination("45", "−122.6", "Chosen point")?.lon, -122.6);
});

test("coordinates carry rounded seconds/minutes instead of displaying sixty", () => {
  assert.equal(fmtCoord(45.9999999, -122.9999999, "dmm"), "46° 0.000′ N, 123° 0.000′ W");
  assert.equal(fmtCoord(45.9999999, -122.9999999, "dms"), "46° 0′ 0.0″ N, 123° 0′ 0.0″ W");
});

test("map embed is official, bounded, attributed by its own surface and never a tile-prefetch API", () => {
  const url = osmEmbedUrl({ lat: 45.2, lon: -122.6 });
  assert.ok(url);
  const parsed = new URL(url);
  assert.equal(parsed.origin, "https://www.openstreetmap.org");
  assert.equal(parsed.pathname, "/export/embed.html");
  assert.equal(parsed.searchParams.get("marker"), "45.200000,-122.600000");
  assert.equal(osmEmbedUrl({ lat: 90, lon: 0 }), null);
  assert.equal(osmEmbedUrl({ lat: NaN, lon: 0 }), null);
});

test("directions handoff preserves chosen mode without fabricating route or ETA", () => {
  const target = { lat: 45.2, lon: -122.6 };
  for (const mode of ["walking", "driving", "bicycling"] as const) {
    const url = new URL(navigationHandoff("google", target, mode) as string);
    assert.equal(url.searchParams.get("travelmode"), mode);
    assert.equal(url.searchParams.get("destination"), "45.2,-122.6");
    assert.equal(url.searchParams.has("origin"), false, "the navigation provider asks for its own start location");
  }
  assert.equal(new URL(navigationHandoff("apple", target, "walking") as string).searchParams.get("dirflg"), "w");
  assert.equal(navigationHandoff("apple", target, "bicycling"), null, "do not silently substitute a driving route for cycling");
});

test("place search uses an encoded submitted query and validates each result", async () => {
  const abort = new AbortController();
  const found = await searchNavigationPlaces("Canby & Oregon", async (url, init) => {
    assert.equal(new URL(url).origin, "https://geocoding-api.open-meteo.com");
    assert.equal(new URL(url).searchParams.get("name"), "Canby & Oregon");
    assert.equal(init?.signal, abort.signal);
    return { ok: true, status: 200, json: async () => ({ results: [
      { id: 1, name: "Canby", latitude: 45.2, longitude: -122.6, admin1: "Oregon", country: "United States" },
      { id: 2, name: "Invalid", latitude: 100, longitude: 0 },
      { id: 3, name: "Missing longitude", latitude: 45.2 },
    ] }) };
  }, abort.signal);
  assert.equal(found.length, 1);
  assert.equal(found[0]?.label, "Canby");
  assert.equal(found[0]?.detail, "Oregon, United States");
});

test("failed place search stays failed and returns no invented destinations", async () => {
  await assert.rejects(searchNavigationPlaces("Portland", async () => ({ ok: false, status: 503, json: async () => ({}) }), new AbortController().signal), /unavailable/);
  assert.deepEqual(await searchNavigationPlaces("Unmatched", async () => ({ ok: true, status: 200, json: async () => ({}) }), new AbortController().signal), []);
});

/** A small event host verifies permissions, cancellation and resource cleanup. */
function mockBrowser(t: TestContext, extras: Record<string, unknown> = {}) {
  const win = Object.assign(new EventTarget(), { isSecureContext: true, DeviceOrientationEvent: {}, screen: { orientation: Object.assign(new EventTarget(), { angle: 0 }) }, setInterval, clearInterval }, extras);
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, "window");
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "window", { value: win, configurable: true });
  Object.defineProperty(globalThis, "document", { value: doc, configurable: true });
  Object.defineProperty(globalThis, "navigator", { value: {}, configurable: true });
  t.after(() => {
    for (const [key, previous] of [["window", oldWindow], ["document", oldDocument], ["navigator", oldNavigator]] as const) {
      if (previous) Object.defineProperty(globalThis, key, previous);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  return { win, doc };
}

test("web compass requests absolute permission and cleans both sensor listeners", async (t) => {
  let absoluteRequested: boolean | undefined;
  const { win, doc } = mockBrowser(t, { DeviceOrientationEvent: { requestPermission: async (absolute?: boolean) => { absoluteRequested = absolute; return "granted"; } } });
  const samples: HeadingSample[] = [];
  const watch = browserHeading();
  assert.ok(watch);
  const stop = await watch((sample) => samples.push(sample));
  assert.equal(absoluteRequested, true);
  win.dispatchEvent(Object.assign(new Event("deviceorientation"), { ...flat, absolute: false }));
  assert.equal(samples.length, 0);
  win.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), flat));
  assert.equal(Math.round(samples.at(-1)?.heading ?? -1), 270);
  doc.visibilityState = "hidden";
  doc.dispatchEvent(new Event("visibilitychange"));
  assert.equal(samples.at(-1)?.heading, null);
  const count = samples.length;
  win.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), flat));
  assert.equal(samples.length, count);
  stop();
  doc.visibilityState = "visible";
  win.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), flat));
  win.dispatchEvent(new Event("orientationchange"));
  assert.equal(samples.length, count);
});

test("declined motion permission never starts a compass stream", async (t) => {
  const { win } = mockBrowser(t, { DeviceOrientationEvent: { requestPermission: async () => "denied" } });
  let called = false;
  await assert.rejects(browserHeading()?.(() => { called = true; }) as Promise<unknown>, /declined/);
  win.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), flat));
  assert.equal(called, false);
});

test("insecure browser cannot expose compass as supported", (t) => {
  mockBrowser(t, { isSecureContext: false });
  assert.equal(browserHeading(), null);
});

test("browser battery delivers real values, unknown low-power state and cleanup", async (t) => {
  mockBrowser(t);
  const battery = Object.assign(new EventTarget(), { level: 0.62, charging: false });
  Object.defineProperty(globalThis, "navigator", { value: { getBattery: async () => battery }, configurable: true });
  const samples: PowerSample[] = [];
  const watch = browserPower();
  assert.ok(watch);
  const stop = await watch((sample) => samples.push(sample), () => {});
  assert.equal(samples[0]?.level, 0.62);
  assert.equal(samples[0]?.charging, false);
  assert.equal(samples[0]?.lowPowerMode, null);
  battery.level = 0.61;
  battery.dispatchEvent(new Event("levelchange"));
  assert.equal(samples.at(-1)?.level, 0.61);
  stop();
  const count = samples.length;
  battery.dispatchEvent(new Event("chargingchange"));
  assert.equal(samples.length, count);
});

test("unsupported battery produces unknown fields rather than synthetic charge", async (t) => {
  mockBrowser(t);
  const samples: PowerSample[] = [];
  let message = "";
  const watch = browserPower();
  assert.ok(watch);
  const stop = await watch((sample) => samples.push(sample), (error) => { message = error; });
  assert.equal(samples[0]?.supported, false);
  assert.equal(samples[0]?.level, null);
  assert.match(message, /does not expose/);
  stop();
});
