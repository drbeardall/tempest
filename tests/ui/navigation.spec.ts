import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Test transports only. No fixtures or simulated sensors are shipped as app modes. */
async function isolateProviders(page: Page) {
  await page.route(/^https:\/\/(?:api|air-quality-api|marine-api)\.open-meteo\.com\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":true}' }));
  await page.route(/^https:\/\/api\.weather\.gov\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{}' }));
  await page.route(/^https:\/\/api\.tidesandcurrents\.noaa\.gov\//, (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{}' }));
}

test("map consent, real-coordinate destination and travel-mode handoff work", async ({ page }) => {
  await isolateProviders(page);
  let mapRequests = 0;
  await page.route(/^https:\/\/www\.openstreetmap\.org\/export\/embed\.html/, (route) => {
    mapRequests++;
    return route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>Isolated map transport fixture</title><p>Transport fixture for the navigation acceptance test.</p>" });
  });
  await page.goto("/?live=1&welcome=0#navigate");
  await expect(page.getByRole("heading", { name: "Map & destination", exact: true })).toBeVisible();
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(mapRequests).toBe(0);
  await page.getByText("Use exact destination coordinates", { exact: true }).click();
  await page.getByLabel("Place label", { exact: true }).fill("Chosen trailhead");
  await page.getByLabel("Latitude", { exact: true }).fill("45.2629");
  await page.getByLabel("Longitude", { exact: true }).fill("-122.6926");
  await page.getByRole("button", { name: "Set destination", exact: true }).click();
  const google = page.getByRole("link", { name: "Directions in Google Maps" });
  await expect(google).toHaveAttribute("href", /travelmode=walking/);
  await page.getByRole("radio", { name: "Cycle", exact: true }).click();
  await expect(google).toHaveAttribute("href", /travelmode=bicycling/);
  await expect(page.getByRole("link", { name: "Directions in Apple Maps" })).toHaveCount(0);
  await page.getByRole("button", { name: "Load online map", exact: true }).click();
  await expect(page.locator("iframe")).toHaveAttribute("src", /openstreetmap\.org\/export\/embed\.html/);
  await expect.poll(() => mapRequests).toBe(1);
  await expect(page.locator("iframe")).toHaveAttribute("src", /marker=45\.262900%2C-122\.692600/);
  await page.getByRole("button", { name: "Close online map", exact: true }).click();
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.getByText("Show a demo heading", { exact: true })).toHaveCount(0);
});

test("city search uses provider results and has no inferred street-address route", async ({ page }) => {
  await isolateProviders(page);
  await page.route(/^https:\/\/geocoding-api\.open-meteo\.com\/v1\/search/, (route) => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ results: [{ id: 1, name: "Canby", latitude: 45.2629, longitude: -122.6926, admin1: "Oregon", country: "United States" }] }),
  }));
  await page.goto("/?live=1&welcome=0#navigate");
  await page.getByRole("searchbox", { name: "Where are you going?" }).fill("Canby");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: /Canby Oregon, United States/ }).click();
  await expect(page.getByRole("link", { name: "Directions in Google Maps" })).toHaveAttribute("href", /destination=45\.2629%2C-122\.6926/);
  await expect(page.getByText("That app chooses your start, calculates the route and shows its ETA.", { exact: false })).toBeVisible();
});

test("relative orientation never becomes compass north; absolute readings and stop work", async ({ page }) => {
  await isolateProviders(page);
  await page.addInitScript(() => {
    class OrientationAccess extends Event { static async requestPermission() { return "granted"; } }
    Object.defineProperty(window, "DeviceOrientationEvent", { value: OrientationAccess, configurable: true });
  });
  await page.goto("/?live=1&welcome=0#navigate");
  await page.getByRole("button", { name: "Start the compass", exact: true }).click();
  await expect(page.getByRole("button", { name: "Stop the compass", exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event("deviceorientation"), { alpha: 90, beta: 0, gamma: 0, absolute: false })));
  await expect(page.getByRole("img", { name: "Compass: no valid heading", exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(Object.assign(new Event("deviceorientationabsolute"), { alpha: 90, beta: 0, gamma: 0, absolute: true })));
  await expect(page.getByRole("img", { name: "Compass: facing 270 degrees, W", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Stop the compass", exact: true }).click();
  await expect(page.getByRole("img", { name: "Compass: no valid heading", exact: true })).toBeVisible();
});

test("declined compass permission is visible and never fabricates a dial", async ({ page }) => {
  await isolateProviders(page);
  await page.addInitScript(() => {
    class OrientationAccess extends Event { static async requestPermission() { return "denied"; } }
    Object.defineProperty(window, "DeviceOrientationEvent", { value: OrientationAccess, configurable: true });
  });
  await page.goto("/?live=1&welcome=0#navigate");
  await page.getByRole("button", { name: "Start the compass", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Motion permission was declined." })).toBeVisible();
  await expect(page.getByRole("img", { name: "Compass: no valid heading", exact: true })).toBeVisible();
});
