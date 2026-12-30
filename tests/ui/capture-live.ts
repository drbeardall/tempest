/** Capture the compiled UI with real provider attempts and empty personal data. */
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { installStaticAppTransport } from "./fixtures.ts";
import { installLiveProviderRelay } from "./live-provider-relay.ts";

const artifact = resolve(process.env.VEYENTRA_TEST_STATIC_DIR ?? "preview/dist");
const baseURL = process.env.VEYENTRA_TEST_BASE_URL ?? "http://127.0.0.1:4173";
const output = resolve("design/rebuilt");
const responsiveOnly = process.argv.includes("--responsive-only");
type CaptureRoute = "health" | "today" | "plan" | "guard" | "navigate";
const screens: { route: CaptureRoute; name: string; viewport: { width: number; height: number } }[] = responsiveOnly
  ? [{ route: "today", name: "today-desktop", viewport: { width: 1440, height: 1000 } }, { route: "today", name: "today-tablet", viewport: { width: 768, height: 1024 } }]
  : (["health", "today", "plan", "guard", "navigate"] as const).map(route => ({ route, name: `${route === "plan" ? "explore" : route}-phone`, viewport: { width: 390, height: 844 } }));
const configuredProxy = process.env.HTTPS_PROXY || process.env.HTTP_PROXY;
const proxyURL = configuredProxy ? new URL(configuredProxy) : null;
const proxy = proxyURL ? { server: `${proxyURL.protocol}//${proxyURL.host}`, ...(proxyURL.username ? { username: decodeURIComponent(proxyURL.username) } : {}), ...(proxyURL.password ? { password: decodeURIComponent(proxyURL.password) } : {}) } : undefined;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE ?? "/tmp/chromium", args: ["--no-sandbox", "--disable-dev-shm-usage"], ...(proxy ? { proxy } : {}) });
const providers = /^https:\/\/(?:api\.open-meteo\.com|air-quality-api\.open-meteo\.com|marine-api\.open-meteo\.com|api\.weather\.gov|api\.tidesandcurrents\.noaa\.gov)\//;
const report: Record<string, unknown> = {
  capturedAt: new Date().toISOString(),
  artifact,
  viewports: screens.map(screen => ({ screen: screen.name, ...screen.viewport })),
  transport: "Compiled app HTML/assets are fulfilled from disk. Allowlisted public environmental APIs are relayed as exact current response bytes/status using curl and the executor-supplied CA. No listening server, stored/seeded readings, or device fixtures.",
  storage: "New anonymous context per screen. No route inputs, health records or sensor permissions supplied.",
  limits: "Headless Chromium is not a physical phone. Unavailable provider/sensor states are preserved. Managed preview is reviewed separately.",
  networking: "Uses the executor-configured proxy and supplied CA with TLS validation. Live-response relay captures are distinct from the separately reviewed direct managed-browser preview.",
  screens: [],
};
await mkdir(output, { recursive: true });
try {
  for (const { route, name, viewport } of screens) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1, storageState: { cookies: [], origins: [] }, permissions: [], colorScheme: "dark", reducedMotion: "reduce" });
    const page = await context.newPage();
    const responses: { source: string; status?: number; error?: string }[] = [];
    const relays: unknown[] = [];
    const errors: string[] = [];
    page.on("response", response => { if (providers.test(response.url())) { const u = new URL(response.url()); responses.push({ source: u.origin + u.pathname, status: response.status() }); } });
    page.on("requestfailed", request => { if (providers.test(request.url())) { const u = new URL(request.url()); responses.push({ source: u.origin + u.pathname, error: request.failure()?.errorText ?? "Request failed" }); } });
    page.on("pageerror", error => errors.push(error.message));
    await installStaticAppTransport(page, artifact, baseURL);
    await installLiveProviderRelay(page, result => relays.push(result));
    await page.goto(`${baseURL}/?welcome=0&motion=reduce#today`, { waitUntil: "load" });
    await page.locator('[data-design="reference-rebuild"]').waitFor();
    await page.waitForFunction(() => !document.querySelector(".vr-weather-aside")?.textContent?.includes("Checking weather"), undefined, { timeout: 30_000 }).catch(() => undefined);
    if (route !== "today") {
      const label = { health: "Health", plan: "Explore", guard: "Guard", navigate: "Navigate" }[route];
      await page.getByRole("navigation", { name: "Sections" }).getByRole("button", { name: label, exact: true }).click();
    }
    await page.waitForLoadState("networkidle", { timeout: 25_000 }).catch(() => undefined);
    const imageAssets = await page.evaluate(async () => {
      await document.fonts.ready;
      const sources = [...new Set([...Array.from(document.images, img => img.currentSrc || img.src), ...Array.from(document.querySelectorAll("svg image"), image => (image as SVGImageElement).href.baseVal)])].filter(Boolean);
      const assets = await Promise.all(sources.map(src => new Promise<{ src: string; loaded: boolean }>(resolveImage => {
        const image = new Image();
        image.onload = () => resolveImage({ src, loaded: image.naturalWidth > 0 });
        image.onerror = () => resolveImage({ src, loaded: false });
        image.src = src;
      })));
      await new Promise<void>(paint => requestAnimationFrame(() => requestAnimationFrame(() => paint())));
      return assets;
    });
    await page.evaluate(() => window.scrollTo(0, 0));
    const path = resolve(output, `${name}.png`);
    await page.screenshot({ path, fullPage: false, animations: "disabled" });
    const details = await page.evaluate(() => {
      const raw = localStorage.getItem("veyentra.v1");
      const saved = raw ? JSON.parse(raw) : null;
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth, visibleText: document.body.innerText, personalRecords: saved ? { bp: saved.health.bp.length, pulse: saved.health.pulse.length, glucose: saved.health.glucose.length, fluids: saved.health.fluids.length, routeDistanceKm: saved.plan.distanceKm } : null };
    });
    (report.screens as unknown[]).push({ route, viewport, path, responses, liveRelayResults: relays, imageAssets, pageErrors: errors, ...details });
    await writeFile(resolve(output, responsiveOnly ? "web-responsive-capture-report.json" : "web-phone-capture-report.json"), JSON.stringify(report, null, 2) + "\n");
    console.log(`${route}: ${path}; ${responses.length} actual provider results; ${errors.length} page errors`);
    await context.close();
  }
} finally {
  await browser.close();
}
