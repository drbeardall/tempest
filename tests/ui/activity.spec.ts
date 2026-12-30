import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

interface ActivityGeoHarness {
  emit: (latitude: number, longitude: number, advanceMs?: number, accuracy?: number, sampleAgeMs?: number, watchId?: number) => void;
  deny: () => void;
  visible: (value: boolean) => void;
  stats: () => { watches: number; active: number[]; cleared: number[] };
}

declare global {
  interface Window { __activityGeo: ActivityGeoHarness }
}

/** Transport, clock and sensor doubles are confined to this test file. */
async function setup(page: Page) {
  await page.route(/^https:\/\/(?:api|air-quality-api|marine-api)\.open-meteo\.com\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.weather\.gov\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.tidesandcurrents\.noaa\.gov\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.addInitScript(() => {
    let clock = Date.now();
    Date.now = () => clock;
    let visible = true;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visible ? "visible" : "hidden" });
    let watches = 0;
    const active = new Set<number>();
    const cleared: number[] = [];
    const callbacks = new Map<number, { success: PositionCallback; error: PositionErrorCallback | null }>();
    Object.defineProperty(navigator, "geolocation", { configurable: true, value: {
      watchPosition(success: PositionCallback, error: PositionErrorCallback | null) {
        const id = ++watches;
        active.add(id);
        callbacks.set(id, { success, error });
        return id;
      },
      clearWatch(id: number) { active.delete(id); cleared.push(id); },
      getCurrentPosition() { throw new Error("This acceptance test exercises the watch interface only."); },
    } });
    window.__activityGeo = {
      emit(latitude, longitude, advanceMs = 0, accuracy = 3, sampleAgeMs = 0, watchId = watches) {
        clock += advanceMs;
        callbacks.get(watchId)?.success({
          coords: { latitude, longitude, accuracy, altitude: null, altitudeAccuracy: null, heading: null, speed: null, toJSON: () => ({}) },
          timestamp: clock - sampleAgeMs,
          toJSON: () => ({}),
        });
      },
      deny() {
        callbacks.get(watches)?.error?.({ code: 1, message: "Permission declined in test", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 });
      },
      visible(value) { visible = value; document.dispatchEvent(new Event("visibilitychange")); },
      stats() { return { watches, active: [...active], cleared: [...cleared] }; },
    };
  });
  await page.goto("/?welcome=0#health");
  await expect(page.getByRole("heading", { name: "Steps & distance", exact: true })).toBeVisible();
}

const distance = (page: Page) => page.locator('[aria-label^="Session distance "]');

test("location needs an explicit start and denial cannot invent distance or browser steps", async ({ page }) => {
  await setup(page);
  expect(await page.evaluate(() => window.__activityGeo.stats().watches)).toBe(0);
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await expect(page.getByText("Not available in this browser", { exact: true })).toBeVisible();
  await expect(page.locator(".vy-activity-stats > div").first().locator("strong")).toHaveText("—");
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  await page.evaluate(() => window.__activityGeo.deny());
  await expect(page.getByRole("status").filter({ hasText: "Location permission was declined" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Start distance tracking", exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__activityGeo.stats().active)).toEqual([]);
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
});

test("accepted segments become miles, paused movement is excluded, and reset rejects late callbacks", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  await page.evaluate(() => window.__activityGeo.emit(45, -122));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await page.evaluate(() => window.__activityGeo.emit(45.0009, -122, 20_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.getByRole("button", { name: "Pause distance", exact: true }).click();
  expect(await page.evaluate(() => window.__activityGeo.stats().active)).toEqual([]);
  await page.evaluate(() => window.__activityGeo.emit(46, -121, 120_000, 3, 0, 1));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  await page.evaluate(() => window.__activityGeo.emit(46, -121));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.evaluate(() => window.__activityGeo.emit(46.0009, -121, 20_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.12 mi");
  await expect(page.locator(".vy-activity-stats > div").first().locator("strong")).toHaveText("—");
  await page.getByRole("button", { name: "Reset activity session", exact: true }).click();
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await page.evaluate(() => window.__activityGeo.emit(47, -120, 20_000, 3, 0, 2));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  expect(await page.evaluate(() => window.__activityGeo.stats().active)).toEqual([]);
  const stored = await page.evaluate(() => localStorage.getItem("veyentra.v1"));
  expect(stored ?? "").not.toContain("46.0009");
});

test("hiding the app stops the location watch and returning does not resume it", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  await page.evaluate(() => window.__activityGeo.emit(45, -122));
  await page.evaluate(() => window.__activityGeo.emit(45.0009, -122, 20_000));
  await page.evaluate(() => window.__activityGeo.visible(false));
  await expect(page.getByRole("status").filter({ hasText: "Tracking paused because the app was hidden" })).toBeVisible();
  expect(await page.evaluate(() => window.__activityGeo.stats().active)).toEqual([]);
  await page.evaluate(() => window.__activityGeo.emit(46, -121, 60_000, 3, 0, 1));
  await page.evaluate(() => window.__activityGeo.visible(true));
  await expect(page.getByRole("button", { name: "Start distance tracking", exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.__activityGeo.stats().watches)).toBe(1);
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  expect(await page.evaluate(() => window.__activityGeo.stats().watches)).toBe(2);
  await page.evaluate(() => window.__activityGeo.emit(46, -121));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
});

test("poor fixes, stale samples, jumps and long gaps do not become traveled distance", async ({ page }) => {
  await setup(page);
  await page.getByRole("button", { name: "Start distance tracking", exact: true }).click();
  await page.evaluate(() => window.__activityGeo.emit(45, -122, 0, 1000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await page.evaluate(() => window.__activityGeo.emit(45, -122, 0, 3, 300_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await page.evaluate(() => window.__activityGeo.emit(45, -122));
  await page.evaluate(() => window.__activityGeo.emit(46, -122, 5_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance — mi");
  await page.evaluate(() => window.__activityGeo.emit(46, -122, 5_000));
  await page.evaluate(() => window.__activityGeo.emit(46.0009, -122, 20_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.evaluate(() => window.__activityGeo.emit(47, -122, 61_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.06 mi");
  await page.evaluate(() => window.__activityGeo.emit(47.0009, -122, 20_000));
  await expect(distance(page)).toHaveAttribute("aria-label", "Session distance 0.12 mi");
});
