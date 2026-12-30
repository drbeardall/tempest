import { test, expect } from "./fixtures.ts";
import type { Locator, Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/** Provider failures exercise the honest empty layout; no fixture is shipped. */
async function unavailableProviders(page: Page) {
  await page.route(/^https:\/\/(?:api|air-quality-api|marine-api)\.open-meteo\.com\//, route => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.weather\.gov\//, route => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
  await page.route(/^https:\/\/api\.tidesandcurrents\.noaa\.gov\//, route => route.fulfill({ status: 503, contentType: "application/json", body: "{}" }));
}

async function inFirstView(locator: Locator, height: number) {
  await expect(locator).toBeVisible();
  const box = await locator.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(height);
}

test("reference phone composition prioritizes the five primary tasks without horizontal overflow", async ({ page }) => {
  const viewport = { width: 390, height: 844 };
  await page.setViewportSize(viewport);
  await unavailableProviders(page);
  for (const route of ["today", "plan", "guard", "navigate", "health"]) {
    await page.goto(`/?welcome=0&motion=reduce#${route}`);
    await expect(page.locator('[data-design="reference-rebuild"]')).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Sections" }).getByRole("button")).toHaveCount(5);
    const chrome = await page.locator(".vr-chrome").boundingBox();
    expect(chrome!.height, "The brand and tabs leave room for the actual task").toBeLessThan(viewport.height / 5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(viewport.width);
    if (route === "today") {
      await expect(page.locator(".vr-gear-rows strong")).toHaveText(["Wear", "Umbrella", "Shoes", "Carry"]);
      await inFirstView(page.locator(".vr-plan-card"), viewport.height);
      expect(await page.locator(".vr-weather").locator("img, svg image").count()).toBeGreaterThan(0);
    } else if (route === "plan") {
      await inFirstView(page.getByRole("heading", { name: "Trail Planner", exact: true }), viewport.height);
      await inFirstView(page.locator(".vr-water-amount"), viewport.height);
      await expect(page.locator(".vr-route-stats dd")).toHaveText(["—", "—", "—"]);
      await expect(page.locator("#vr-route-details")).not.toHaveAttribute("open", "");
    } else if (route === "guard") {
      await inFirstView(page.locator(".vr-aqi-dial"), viewport.height);
      await inFirstView(page.getByRole("button", { name: /^Water Quality/ }), viewport.height);
      await expect(page.locator(".vr-aqi-dial strong")).toHaveText("—");
    } else if (route === "navigate") {
      await inFirstView(page.getByRole("img", { name: "Compass: no valid heading", exact: true }), viewport.height);
      await inFirstView(page.getByRole("button", { name: "Start the compass", exact: true }), viewport.height);
      await inFirstView(page.getByRole("heading", { name: "Readiness Checklist", exact: true }), viewport.height);
      await expect(page.locator(".vr-ready-items input:checked")).toHaveCount(0);
    } else {
      await expect(page.locator(".rh-symptom-grid > button")).toHaveCount(6);
      await inFirstView(page.locator(".rh-symptom-grid"), viewport.height);
      await inFirstView(page.getByRole("button", { name: "Open blood pressure log", exact: true }), viewport.height);
      await expect(page.locator("#rh-bp-value strong")).toHaveText("— / —");
      await expect(page.getByText(/wellness score/i)).toHaveCount(0);
    }
  }
});

test("compact planning cards still open the real route, water and packing controls", async ({ page }) => {
  await unavailableProviders(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?welcome=0&motion=reduce#plan");
  await page.getByRole("button", { name: /Plan your route/ }).click();
  await page.getByLabel("Distance", { exact: true }).fill("10.7");
  await page.getByLabel("Total climb", { exact: true }).fill("1200");
  await page.getByLabel("Pace", { exact: true }).fill("2");
  await page.getByLabel("Breaks", { exact: true }).fill("30");
  await expect(page.locator(".vr-route-stats dd").first()).toContainText("10.7");
  await expect(page.locator(".vr-water-amount")).toHaveText("— L");
  await page.getByRole("button", { name: "Set up water plan", exact: true }).click();
  await expect(page.locator("#vr-water-details")).toHaveAttribute("open", "");
  await page.getByLabel("Low", { exact: true }).fill("0.5");
  await page.getByLabel("High", { exact: true }).fill("0.7");
  await expect(page.locator(".vr-water-amount")).not.toHaveText("— L");
  await expect(page.locator(".vr-water-context")).toContainText("not a drinking target");
  await page.getByRole("button", { name: /^Full Packing List/ }).click();
  await expect(page.locator("#vr-pack-details")).toHaveAttribute("open", "");
  await page.getByRole("button", { name: "Map & Navigation", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Compass", exact: true })).toBeVisible();
});

for (const width of [320, 390]) {
  test(`light theme and largest text remain usable at ${width}px`, async ({ page }) => {
    test.setTimeout(90_000);
    await unavailableProviders(page);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/?welcome=0&motion=reduce#more");
    await page.getByRole("radio", { name: "Light", exact: true }).click();
    await page.getByRole("radio", { name: "Largest", exact: true }).click();
    for (const route of ["today", "plan", "guard", "navigate", "health"]) {
      await page.goto(`/?welcome=0&motion=reduce#${route}`);
      await expect(page.locator(".vy-reference")).toHaveAttribute("data-theme", "light");
      expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize))).toBeCloseTo(20.8, 1);
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${route} at ${width}`).toBeLessThanOrEqual(width);
      const navLabels = await page.locator(".vr-primary-tabs button").evaluateAll(buttons => buttons.map(button => {
        const bounds = button.getBoundingClientRect();
        const labels = Array.from(button.querySelectorAll("span")).map(span => ({ text: span.textContent, box: span.getBoundingClientRect() })).filter(label => label.box.width > 0 && label.box.height > 0);
        return { text: labels.map(label => label.text).join(" "), fits: labels.length > 0 && labels.every(label => label.box.left >= bounds.left - 1 && label.box.right <= bounds.right + 1) };
      }));
      expect.soft(navLabels.filter(label => !label.fits), `${route}: tab labels must remain within their own hit targets`).toEqual([]);
      const essential = route === "today" ? page.locator(".vr-gear-rows > button").first() : route === "plan" ? page.getByRole("button", { name: /Plan your route/ }) : route === "guard" ? page.getByRole("button", { name: /^Water Quality/ }) : route === "navigate" ? page.getByRole("button", { name: "Start the compass", exact: true }) : page.getByRole("button", { name: "Open blood pressure log", exact: true });
      await essential.scrollIntoViewIfNeeded();
      await expect(essential).toBeVisible();
      const box = await essential.boundingBox();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect.soft(axe.violations.filter(v => v.impact === "critical" || v.impact === "serious").map(v => `${v.id}: ${v.nodes.map(n => n.target.join(" ")).join(", ")}`), route).toEqual([]);
      if (route === "plan") {
        await essential.click();
        await expect(page.getByLabel("Distance", { exact: true })).toBeVisible();
        await page.getByLabel("Distance", { exact: true }).fill("10.7");
        await page.getByLabel("Total climb", { exact: true }).fill("2430");
        const overflowingStats = await page.locator(".vr-route-stats dd").evaluateAll(cells => cells.filter(cell => cell.scrollWidth > cell.clientWidth + 1).map(cell => cell.textContent));
        expect.soft(overflowingStats, "Route values must fit their statistic cells at large text").toEqual([]);
      } else if (route === "health") {
        await essential.click();
        await expect(page.locator("#health-log-bp")).toHaveAttribute("open", "");
      }
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), `${route} after opening controls`).toBeLessThanOrEqual(width);
    }
  });
}
