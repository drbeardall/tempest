import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mockFeeds, navigate, respond, NOW } from "./fixtures";
import { DEMO_WEATHER } from "../../core/index";

test.beforeEach(async ({ page }) => {
  await mockFeeds(page);
});

test("forecast renders with provenance; location search works without silent GPS", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(page.locator(".v-source-row")).toContainText("Open-Meteo");
  await expect(page.locator(".v-source-row")).toContainText("Model valid");
  await expect(page.locator(".v-hero")).toBeVisible();
  await page.locator(".v-place-button").click();
  await page.getByLabel("City or town").fill("Seattle");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("button", { name: /Seattle, Washington/ }).click();
  await expect(page.locator(".v-place-button")).toContainText("Seattle");
  expect(errors).toEqual([]);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("veyentra.weather.")),
    ),
  ).toBe(false);
});

test("water example preserves restrictions and contaminated refill restores required carry", async ({
  page,
}) => {
  await page.goto("/");
  await navigate(page, "Plan");
  await page.getByLabel("Fluid-plan status").selectOption("yes");
  await page.getByRole("button", { name: "Load 10.7-mile example" }).click();
  await expect(page.getByLabel("Fluid-plan status")).toHaveValue("yes");
  await expect(page.locator(".v-water-amount")).toHaveCount(0);
  await page.getByLabel("Fluid-plan status").selectOption("no");
  await expect(page.locator(".v-water-amount")).toContainText("3.75–4.95");
  await page.getByLabel("Refill status").selectOption("verified");
  await expect(page.locator(".v-water-amount")).not.toContainText("3.75–4.95");
  await page.getByLabel("Refill status").selectOption("contaminated");
  await expect(page.locator(".v-water-amount")).toContainText("3.75–4.95");
  await page.getByLabel("Planned pace (mph)").fill("0");
  await expect(page.locator(".v-water-amount")).toHaveCount(0);
});

test("acute balance symptoms override normal BP, scroll urgent advice into view, and never persist", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await navigate(page, "Health");
  await page
    .getByText("Optional current device readings", { exact: true })
    .click();
  await page.getByLabel("Systolic BP (mmHg)").fill("113");
  await page.getByLabel("Diastolic BP (mmHg)").fill("76");
  await page
    .getByRole("button", { name: "New balance or walking difficulty" })
    .click();
  await page
    .getByLabel("Symptoms started suddenly or are new and severe")
    .check();
  await expect(page.locator("#v-urgent")).toBeInViewport();
  await expect(page.locator("#v-urgent")).toContainText(
    "Call your local emergency number",
  );
  await expect(page.locator("#v-urgent a")).toHaveAttribute("href", "tel:911");
  await navigate(page, "Today");
  await expect(page.locator("#v-urgent")).toBeVisible();
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "113",
  );
  await page.reload();
  await navigate(page, "Health");
  await expect(page.locator("#v-urgent")).toHaveCount(0);
});

test("history displays actual sample coverage and never turns archive into current advice", async ({
  page,
}) => {
  await page.goto("/");
  await navigate(page, "History");
  await page.getByLabel("From", { exact: true }).fill("2025-01-01");
  await page.getByLabel("Through", { exact: true }).fill("2025-01-02");
  await page.getByRole("button", { name: "Load historical context" }).click();
  await expect(page.locator(".v-history-stats")).toContainText("50%");
  await expect(page.locator(".v-table-wrap")).toContainText("2025-01-02");
  await expect(page.locator("main")).toContainText("not a forecast");
  await expect(page.locator("main")).toContainText("ERA5");
});

test("feed failures show unknown status; demo requires deliberate choice", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (r) =>
    respond(r, { error: "unavailable" }, 503),
  );
  await page.route("https://api.weather.gov/points/**", (r) =>
    respond(r, {}, 503),
  );
  await page.goto("/");
  await expect(
    page.getByText("Forecast unavailable.", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".v-source-row")).toHaveCount(0);
  await navigate(page, "Guard");
  await expect(
    page.getByRole("heading", { name: "Alert coverage unavailable" }),
  ).toBeVisible();
  await navigate(page, "Today");
  await page.getByRole("button", { name: "Explore a labeled demo" }).click();
  await expect(page.locator(".v-source-row")).toContainText("Demonstration");
  await expect(page.locator("main")).toContainText("Illustrative");
});

test("expired alert is removed and stale air/alert checks are prominent", async ({
  page,
}) => {
  await page.route("https://api.weather.gov/alerts/**", (r) =>
    respond(r, {
      updated: NOW.toISOString(),
      features: [
        {
          id: "fixture",
          properties: {
            headline: "Test flood warning",
            severity: "Severe",
            urgency: "Immediate",
            instruction: "Do not cross flooded roads.",
            description: "Testing notice only.",
            effective: new Date(NOW.getTime() - 60000).toISOString(),
            expires: new Date(NOW.getTime() + 60000).toISOString(),
          },
        },
      ],
    }),
  );
  await page.goto("/");
  await navigate(page, "Guard");
  await expect(page.locator(".v-alert-card")).toContainText(
    "Test flood warning",
  );
  await page.clock.fastForward(16 * 60000);
  await expect(page.locator(".v-alert-card")).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Alert check is out of date" }),
  ).toBeVisible();
  await page.clock.fastForward(120 * 60000);
  await navigate(page, "Today");
  await expect(page.locator(".v-quick-grid")).toContainText("Last known:");
});

test("malformed and disconnected GPX cannot create an invented route", async ({
  page,
}) => {
  await page.goto("/");
  await navigate(page, "Plan");
  const upload = page.getByLabel("Import GPX route");
  await upload.setInputFiles({
    name: "missing.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from(
      '<gpx><trk><trkseg><trkpt lat="" lon="-122"/><trkpt lat="45" lon="-122"/></trkseg></trk></gpx>',
    ),
  });
  await expect(page.locator(".v-import")).toContainText(
    "explicit latitude and longitude",
  );
  await upload.setInputFiles({
    name: "gap.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from(
      '<gpx><trk><trkseg><trkpt lat="45" lon="-122"/></trkseg><trkseg><trkpt lat="46" lon="-122"/></trkseg></trk></gpx>',
    ),
  });
  await expect(page.locator(".v-import")).toContainText(
    "Disconnected segments",
  );
  await upload.setInputFiles({
    name: "walk.gpx",
    mimeType: "application/gpx+xml",
    buffer: Buffer.from(
      '<gpx><trk><trkseg><trkpt lat="45.25" lon="-122.69"/><trkpt lat="45.26" lon="-122.69"/></trkseg></trk></gpx>',
    ),
  });
  await expect(page.locator(".v-import")).toContainText("2 points imported");
  await expect(page.getByLabel("Distance (miles)")).toHaveValue("0.69");
});

test("stale validated cache is labeled; recent fetch time cannot hide an old model", async ({
  page,
}) => {
  const cached = {
    ...DEMO_WEATHER,
    kind: "forecast",
    fetchedAt: NOW.toISOString(),
    validAt: new Date(NOW.getTime() - 3 * 3600000).toISOString(),
  };
  await page.addInitScript(
    ({ cached }) => {
      localStorage.setItem(
        "veyentra.preferences.v1",
        JSON.stringify({ cacheWeather: true }),
      );
      localStorage.setItem(
        "veyentra.weather.45.263.-122.693",
        JSON.stringify(cached),
      );
    },
    { cached },
  );
  await page.route("https://api.open-meteo.com/**", (r) => respond(r, {}, 503));
  await page.goto("/");
  await expect(page.locator(".v-source-row")).toContainText("STALE");
  await expect(page.locator(".v-quick-grid")).toContainText(
    "Check conditions first",
  );
  await expect(page.locator(".v-hourly")).not.toContainText("Now");
});

test("optional Claude service fails closed without credentials and leaves local guide functional", async ({
  page,
}) => {
  await page.goto("/");
  await navigate(page, "Guide");
  await page.getByRole("button", { name: "Ask guide", exact: true }).click();
  await expect(page.locator(".v-guide-answer").first()).toContainText(
    "Local, rule-based guidance",
  );
  await page
    .getByLabel(
      "I agree to send this question to the configured Claude service.",
    )
    .check();
  await page.getByLabel("Owner access token").fill("nonsecret-test-only");
  await page
    .getByRole("button", { name: "Ask the configured Claude service" })
    .click();
  await expect(page.locator("main")).toContainText(
    "Your local guide remains available.",
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
    "nonsecret-test-only",
  );
});

test("accessibility: core screens, dialog and daylight theme have no serious/critical axe findings", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".v-source-row")).toBeVisible();
  for (const section of ["Today", "Plan", "Health", "Settings"]) {
    await navigate(page, section);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      results.violations.filter((v) =>
        ["serious", "critical"].includes(v.impact || ""),
      ),
      `${section}: ${JSON.stringify(results.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => n.target) })))}`,
    ).toEqual([]);
  }
  await page.getByLabel("Appearance").selectOption("light");
  await navigate(page, "Today");
  await page.locator(".v-place-button").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    results.violations.filter((v) =>
      ["serious", "critical"].includes(v.impact || ""),
    ),
  ).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("responsive layouts remain navigable without horizontal overflow", async ({
  page,
}) => {
  await page.goto("/");
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const section of [
      "Today",
      "Plan",
      "Guard",
      "Health",
      "History",
      "Navigate",
      "Guide",
      "Settings",
    ]) {
      await navigate(page, section);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= window.innerWidth + 1,
        ),
        `${section} at ${width}px`,
      ).toBe(true);
    }
  }
});

test("prepared app reopens offline; health and planning work; APIs are never shell-cached", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await navigate(page, "Settings");
  await page.getByLabel(/Save weather and its selected coordinates/).check();
  await expect
    .poll(async () =>
      page.evaluate(() =>
        Object.keys(localStorage).some((k) =>
          k.startsWith("veyentra.weather."),
        ),
      ),
    )
    .toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Make room for a better day." }),
  ).toBeVisible();
  await navigate(page, "Plan");
  await page.getByLabel("Fluid-plan status").selectOption("no");
  await expect(page.locator(".v-water-amount")).toContainText("3.75–4.95");
  await navigate(page, "Health");
  await page
    .getByRole("button", { name: "One-sided weakness or numbness" })
    .click();
  await expect(page.locator("#v-urgent")).toBeVisible();
  const urls = await page.evaluate(async () => {
    const arrays = await Promise.all(
      (await caches.keys()).map(async (key) =>
        (await (await caches.open(key)).keys()).map((r) => r.url),
      ),
    );
    return arrays.flat();
  });
  expect(urls.some((url) => new URL(url).pathname.startsWith("/api/"))).toBe(
    false,
  );
});

test("late GPS cannot overwrite a city explicitly selected in the meantime", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const target = window as unknown as { pendingGeo?: PositionCallback };
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (success: PositionCallback) => {
          target.pendingGeo = success;
        },
      },
    });
  });
  await page.goto("/");
  await page.locator(".v-place-button").click();
  await page.getByLabel("City or town").fill("Seattle");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Seattle, Washington/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Use my location" }).click();
  await page.getByRole("button", { name: /Seattle, Washington/ }).click();
  await page.evaluate(() => {
    const w = window as unknown as { pendingGeo?: PositionCallback };
    w.pendingGeo?.({
      coords: {
        latitude: 45.5,
        longitude: -122.5,
        accuracy: 20,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null,
        toJSON: () => ({}),
      },
      timestamp: Date.now(),
      toJSON: () => ({}),
    });
  });
  await expect(page.locator(".v-place-button")).toContainText("Seattle");
});

test("turning off weather storage during a pending request cannot rewrite the cache", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".v-source-row")).toBeVisible();
  await navigate(page, "Settings");
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const pending: Promise<void>[] = [];
  await page.route("https://api.open-meteo.com/**", (route) => {
    const completion = gate.then(async () => {
      try {
        await route.fulfill({ status: 503, json: {} });
      } catch {
        /* Request was correctly aborted. */
      }
    });
    pending.push(completion);
    return completion;
  });
  const toggle = page.getByLabel(/Save weather and its selected coordinates/);
  await toggle.check();
  await toggle.uncheck();
  release?.();
  await Promise.all(pending);
  await expect(toggle).not.toBeChecked();
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) => k.startsWith("veyentra.weather.")),
    ),
  ).toBe(false);
});
