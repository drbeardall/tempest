import type { Page, Route } from "@playwright/test";
import { DEMO_WEATHER } from "../../core/index";
export const NOW = new Date("2026-12-23T16:00:00Z");
export const epoch = (iso: string) => Date.parse(iso) / 1000;
const fields = {
  time: "time",
  temperature_2m: "tempC",
  apparent_temperature: "feelsLikeC",
  relative_humidity_2m: "humidity",
  wind_speed_10m: "windKph",
  wind_gusts_10m: "gustKph",
  precipitation: "precipMm",
  weather_code: "code",
  uv_index: "uv",
  cloud_cover: "cloudPct",
  is_day: "isDay",
  pressure_msl: "pressureHpa",
  precipitation_probability: "rainChance",
} as const;
export function providerWeather() {
  const row = (item: Record<string, unknown>) =>
    Object.fromEntries(
      Object.entries(fields).map(([key, value]) => [
        key,
        key === "time"
          ? epoch(String(item[value]))
          : key === "is_day"
            ? item[value]
              ? 1
              : 0
            : item[value],
      ]),
    );
  const hours = DEMO_WEATHER.hours.map((h) => row(h));
  const hourly = Object.fromEntries(
    Object.keys(fields).map((key) => [key, hours.map((h) => h[key])]),
  );
  return {
    timezone: DEMO_WEATHER.timezone,
    current: row(DEMO_WEATHER.current),
    hourly,
    daily: {
      time: DEMO_WEATHER.days.map((d) => epoch(`${d.date}T08:00:00Z`)),
      temperature_2m_max: DEMO_WEATHER.days.map((d) => d.highC),
      temperature_2m_min: DEMO_WEATHER.days.map((d) => d.lowC),
      weather_code: DEMO_WEATHER.days.map((d) => d.code),
      precipitation_probability_max: DEMO_WEATHER.days.map((d) => d.rainChance),
      sunrise: DEMO_WEATHER.days.map((d) => epoch(d.sunrise)),
      sunset: DEMO_WEATHER.days.map((d) => epoch(d.sunset)),
      uv_index_max: DEMO_WEATHER.days.map((d) => d.uvMax),
    },
  };
}
export const respond = (route: Route, json: unknown, status = 200) =>
  route.fulfill({
    status,
    json,
    headers: { "Access-Control-Allow-Origin": "*" },
  });
export async function mockFeeds(page: Page) {
  await page.clock.install({ time: NOW });
  await page.route("https://api.open-meteo.com/**", (route) =>
    respond(route, providerWeather()),
  );
  await page.route("https://air-quality-api.open-meteo.com/**", (route) =>
    respond(route, {
      current: {
        time: NOW.getTime() / 1000,
        us_aqi: 42,
        pm2_5: 7.3,
        ozone: 58,
      },
    }),
  );
  await page.route("https://api.weather.gov/points/**", (route) =>
    respond(route, {
      properties: { forecastOffice: "https://api.weather.gov/offices/PQR" },
    }),
  );
  await page.route("https://api.weather.gov/alerts/**", (route) =>
    respond(route, { updated: NOW.toISOString(), features: [] }),
  );
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    respond(route, {
      results: [
        {
          latitude: 47.6062,
          longitude: -122.3321,
          name: "Seattle",
          admin1: "Washington",
          country: "United States",
        },
      ],
    }),
  );
  await page.route("https://archive-api.open-meteo.com/**", (route) =>
    respond(route, {
      timezone: "America/Los_Angeles",
      daily: {
        time: ["2025-01-01", "2025-01-02"],
        temperature_2m_max: [10, null],
        temperature_2m_min: [3, null],
        precipitation_sum: [5, null],
        wind_speed_10m_max: [22, null],
      },
    }),
  );
}
export async function navigate(page: Page, section: string) {
  const desktop = page.getByRole("navigation", { name: "Main navigation" });
  if (await desktop.isVisible())
    await desktop
      .getByRole("button", { name: new RegExp(`^${section}(?: [0-9]+)?$`) })
      .click();
  else if (["Today", "Plan", "Guard", "Health"].includes(section))
    await page
      .getByRole("navigation", { name: "Mobile navigation" })
      .getByRole("button", { name: new RegExp(`^${section}(?: [0-9]+)?$`) })
      .click();
  else {
    await page.getByRole("button", { name: "More sections" }).click();
    await page
      .locator(".v-more-sheet")
      .getByRole("button", { name: new RegExp(`^${section}`) })
      .click();
  }
}
