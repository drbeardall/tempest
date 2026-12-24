import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import { spawn } from "node:child_process";
const child = spawn(
  "node_modules/.bin/vinext",
  ["start", "--hostname", "127.0.0.1", "--port", "4174"],
  { stdio: "ignore" },
);
let browser;
try {
  let up = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch("http://127.0.0.1:4174/")).ok) {
        up = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 150));
  }
  if (!up)
    throw new Error("Built preview did not start. Run npm run build first.");
  browser = await chromium.launch(
    process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
      ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
      : {},
  );
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1050 },
    deviceScaleFactor: 1,
  });
  await page.route(
    /^https:\/\/(api\.open-meteo\.com|air-quality-api\.open-meteo\.com|api\.weather\.gov)\//,
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: "Visual showcase uses explicit demonstration mode." },
      }),
  );
  await page.goto("http://127.0.0.1:4174/");
  await page.getByRole("button", { name: "Explore a labeled demo" }).click();
  await page
    .locator(".v-source-row")
    .getByText("Demonstration", { exact: true })
    .waitFor();
  await mkdir("design/screenshots", { recursive: true });
  await page.screenshot({ path: "design/screenshots/desktop-today.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "design/screenshots/phone-today.png" });
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Plan", exact: true })
    .click();
  await page.screenshot({ path: "design/screenshots/phone-plan.png" });
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("button", { name: "Health", exact: true })
    .click();
  await page.screenshot({ path: "design/screenshots/phone-health.png" });
  console.log(
    "Captured four actual web UI screenshots in explicit demo mode, without personal health readings.",
  );
} finally {
  await browser?.close();
  child.kill("SIGTERM");
}
