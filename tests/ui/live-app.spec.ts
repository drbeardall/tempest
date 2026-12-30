import { test, expect } from "./fixtures.ts";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Transport and device doubles exist only in tests. Production has no simulation mode.
async function isolate(page: Page) {
  await page.route(/^https:\/\/(?:api|air-quality-api|marine-api)\.open-meteo\.com\//, r => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.weather\.gov\//, r => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.tidesandcurrents\.noaa\.gov\//, r => r.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
}

async function deviceBattery(page: Page, level = .37, charging = false) {
  await page.addInitScript(({ level, charging }) => {
    const battery = Object.assign(new EventTarget(), { level, charging });
    Object.defineProperty(navigator, "getBattery", { configurable: true, value: async () => battery });
  }, { level, charging });
}

test("old demo preferences and URL cannot activate invented conditions", async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => localStorage.setItem("veyentra.v1", JSON.stringify({ v: 1, welcomed: true, scenario: "smoke", aiConsent: true, plan: { preset: "fixture", rateId: "fixture" } })));
  await page.goto("/?welcome=0&demo=smoke#plan");
  await page.getByRole("button", { name: /Plan your route/ }).click();
  await expect(page.locator(".vr-route-stats dd")).toHaveText(["—", "—", "—"]);
  await expect(page.locator(".vr-water-amount")).toHaveText("— L");
  await expect(page.getByText("Example: 10.7 mi loop", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /Example hiker/ })).toHaveCount(0);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("veyentra.v1")!));
  expect(saved.scenario).toBeNull(); expect(saved.plan.preset).toBe("custom"); expect(saved.aiConsent).toBe(false);
  await page.goto("/?welcome=0&sheet=place");
  await expect(page.getByRole("heading", { name: "Places", exact: true })).toBeVisible();
  await expect(page.getByText("Demo scenarios", { exact: true })).toHaveCount(0);
});

test("actual battery values and refresh selections persist without slowing alerts", async ({ page }) => {
  await isolate(page); await deviceBattery(page);
  await page.goto("/?welcome=0#more");
  await expect(page.locator(".vy-power-ring strong")).toHaveText("37%");
  await page.getByLabel("Official alerts refresh interval").selectOption("1");
  await page.getByRole("button", { name: "Conserve within Veyentra", exact: true }).click();
  await expect(page.getByLabel("Official alerts refresh interval")).toHaveValue("1");
  await page.getByRole("radio", { name: "Manual", exact: true }).click();
  await expect(page.getByLabel("Weather refresh interval")).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("radio", { name: "Manual", exact: true })).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("button", { name: "Refresh now", exact: true })).toBeEnabled();
});

test("manual mode does not fetch on launch and repeated refresh respects provider floors", async ({ page }) => {
  await isolate(page);
  await page.addInitScript(() => localStorage.setItem("veyentra.v1", JSON.stringify({ v: 1, welcomed: true, refresh: { preset: "manual" } })));
  let weatherRequests = 0;
  await page.route(/^https:\/\/api\.open-meteo\.com\//, r => { weatherRequests++; return r.fulfill({ status: 503, contentType: "application/json", body: "{}" }); });
  await page.goto("/?welcome=0#more");
  await expect(page.getByRole("heading", { name: "Data refresh", exact: true })).toBeVisible();
  expect(weatherRequests).toBe(0);
  await page.getByRole("button", { name: "Refresh now", exact: true }).click();
  await expect.poll(() => weatherRequests).toBe(1);
  await expect(page.getByRole("button", { name: "Refresh now", exact: true })).toBeEnabled();
  const completedBatchRequests = weatherRequests; // the adapter can retry a 503 within one batch
  await page.getByRole("button", { name: "Refresh now", exact: true }).click();
  await expect(page.getByRole("button", { name: "Refresh now", exact: true })).toBeEnabled();
  expect(weatherRequests).toBe(completedBatchRequests);
});

test("pulse readings keep source and age, with no fabricated camera measurement", async ({ page }) => {
  await isolate(page);
  await page.goto("/?welcome=0#health");
  await page.getByRole("button", { name: "Open pulse log", exact: true }).click();
  await page.getByLabel("Pulse reading", { exact: true }).fill("72");
  await page.getByLabel("Taken how many minutes ago?", { exact: true }).fill("60");
  await page.getByLabel("Measurement method", { exact: true }).selectOption("camera-estimate");
  await page.getByLabel("Device or app name", { exact: true }).fill("User's external pulse app");
  await page.getByRole("button", { name: "Save pulse reading", exact: true }).click();
  await expect(page.getByText("Reading saved locally with its measurement method and sample time.")).toBeVisible();
  await expect(page.getByText("Past reading", { exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("veyentra.v1")!));
  expect(saved.health.pulse[0].method).toBe("camera-estimate");
  expect(saved.health.pulse[0].t - saved.health.pulse[0].sampleAt).toBe(3_600_000);
  await page.reload();
  await page.getByRole("button", { name: "Open pulse log", exact: true }).click();
  await expect(page.getByText(/Latest recorded pulse/)).toBeVisible();
  await expect(page.getByRole("button", { name: /measure.*camera/i })).toHaveCount(0);
});

test("US pollen is unavailable; European species use actual provider units", async ({ page }) => {
  await isolate(page);
  await page.goto("/?welcome=0#guard");
  await expect(page.getByText("No supported pollen value for this place and time", { exact: true })).toBeVisible();
  await page.route(/^https:\/\/geocoding-api\.open-meteo\.com\//, r => r.fulfill({ contentType: "application/json", body: JSON.stringify({ results: [{ id: 2988507, name: "Paris", latitude: 48.8566, longitude: 2.3522, timezone: "Europe/Paris", country: "France" }] }) }));
  await page.route(/^https:\/\/air-quality-api\.open-meteo\.com\//, r => {
    if (!r.request().url().includes("alder_pollen")) return r.fulfill({ status: 503, contentType: "application/json", body: "{}" });
    const t = Math.floor(Date.now() / 3_600_000) * 3600;
    const species = ["alder", "birch", "grass", "mugwort", "olive", "ragweed"];
    return r.fulfill({ contentType: "application/json", body: JSON.stringify({ hourly_units: Object.fromEntries(species.map(s => [`${s}_pollen`, "grains/m³"])), hourly: { time: [t, t + 3600, t + 7200], ...Object.fromEntries(species.map((s, i) => [`${s}_pollen`, [i, i + 1, i + 2]])) } }) });
  });
  await page.goto("/?welcome=0&sheet=place#guard");
  await page.getByRole("searchbox", { name: "City or postcode" }).fill("Paris");
  await page.getByRole("button", { name: "Find forecast place", exact: true }).click();
  await page.getByRole("button", { name: /Paris France/ }).click();
  await expect(page.getByText("Species forecast", { exact: true })).toBeVisible();
  await expect(page.locator(".vy-pollen-grid > div")).toHaveCount(6);
  await expect(page.locator(".vy-pollen-grid")).toContainText("grains/m³");
  await expect(page.locator(".vy-pollen-grid")).toContainText("Ragweed");
});

test("responsive reference artwork and essential accessibility remain intact", async ({ page }) => {
  test.setTimeout(120_000);
  await isolate(page);
  const failures: string[] = [];
  page.on("pageerror", e => failures.push(e.message));
  for (const route of ["today", "plan", "more", "guard", "health", "navigate"]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/?welcome=0&motion=reduce#${route}`);
    await expect(page.locator("main")).toBeVisible();
    const sizes = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }));
    expect(sizes.scroll, route).toBeLessThanOrEqual(sizes.width);
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
    expect(axe.violations.filter(v => v.impact === "critical" || v.impact === "serious").map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`), route).toEqual([]);
  }
  await page.goto("/?welcome=0&motion=reduce#today");
  const scenes = await page.locator('img[src*="scenes/"]').evaluateAll(imgs => imgs.map(img => ({ src: (img as HTMLImageElement).src, loaded: (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0 })));
  expect(scenes.length).toBeGreaterThan(0);
  expect(scenes.every(i => i.loaded)).toBe(true);
  expect(failures).toEqual([]);
});
