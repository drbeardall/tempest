/**
 * Demo scenarios: invented conditions that exercise states a calm winter day
 * never shows (smoke, heat, a clear summer trail day, frost, thunder, a beach
 * advisory). Every value is made up and every World says so: provenance kind is
 * "demo", and the screens label it wherever a number appears.
 */
import type { AirSnapshot, AlertSet, DayPoint, HourPoint, OfficialAlert, PlaceRef, Provenance, WeatherSnapshot, World } from "../../core/src/model.ts";
import { sunTimes } from "../../core/src/solar.ts";
import { HOUR, startOfLocalDay } from "../../core/src/time.ts";
import { CANBY, NEWPORT } from "./places.ts";
import { demoAdvisory, waterNotConnected } from "./waterSources.ts";

export type ScenarioId = "smoke" | "heat" | "trail-clear" | "frost" | "thunder" | "beach-advisory";

export const SCENARIOS: { id: ScenarioId; label: string; blurb: string }[] = [
  { id: "trail-clear", label: "Clear summer trail day", blurb: "Sun, high UV, a long dry hike" },
  { id: "smoke", label: "Wildfire smoke", blurb: "Sunny, but the air is unhealthy" },
  { id: "heat", label: "Heat wave", blurb: "Afternoon near 104°F" },
  { id: "thunder", label: "Afternoon thunderstorms", blurb: "Rain with lightning" },
  { id: "frost", label: "Frosty morning", blurb: "Clear and below freezing at dawn" },
  { id: "beach-advisory", label: "Beach with a water advisory", blurb: "Mild air, cold water, bacteria advisory" },
];

interface Shape {
  place: PlaceRef;
  /** Local date of the scenario's "today", year-month-day. */
  date: [number, number, number];
  /** Hour of day the scenario opens at. */
  hour: number;
  tMin: number;
  tMax: number;
  humidity: [number, number];
  cloud: (h: number) => number;
  precipProb: (h: number) => number;
  precipMm: (h: number) => number;
  code: (h: number, isDay: boolean) => number;
  wind: (h: number) => number;
  gustFactor: number;
  uvPeak: number;
  aqi: (h: number) => number;
  pm: (h: number) => number;
  alerts?: (now: number) => OfficialAlert[];
}

const prov = (name: string, retrievedAt: number): Provenance => ({ sourceId: "demo", sourceName: name, kind: "demo", retrievedAt, note: "Invented for demonstration." });

function buildWeather(s: Shape, dayStart: number, now: number): { weather: WeatherSnapshot; air: AirSnapshot } {
  const hourly: HourPoint[] = [];
  const airH: AirSnapshot["hourly"] = [];
  const daily: DayPoint[] = [];
  for (let d = 0; d < 3; d++) {
    const ds = dayStart + d * 24 * HOUR;
    const st = sunTimes(ds, s.place.lat, s.place.lon);
    let tMax = -99;
    let tMin = 99;
    let uvMax = 0;
    let gMax = 0;
    let pMax = 0;
    let pSum = 0;
    for (let h = 0; h < 24; h++) {
      const t = ds + h * HOUR;
      const isDay = st.sunrise != null && st.sunset != null && t + HOUR / 2 > st.sunrise && t + HOUR / 2 < st.sunset;
      // Temperature: coolest near 5 AM, warmest near 4 PM.
      const phase = Math.cos(((h - 16) / 24) * 2 * Math.PI);
      const temp = s.tMin + ((s.tMax - s.tMin) * (phase + 1)) / 2 + (d === 1 ? -0.8 : d === 2 ? 0.6 : 0);
      const hum = s.humidity[1] - ((s.humidity[1] - s.humidity[0]) * (phase + 1)) / 2;
      const wind = s.wind(h);
      const cloud = Math.max(0, Math.min(100, s.cloud(h)));
      const dayFrac = st.sunrise != null && st.sunset != null ? (t + HOUR / 2 - st.sunrise) / (st.sunset - st.sunrise) : 0;
      const uv = isDay ? Math.max(0, s.uvPeak * Math.sin(Math.PI * dayFrac) ** 1.4 * (1 - cloud / 160)) : 0;
      const feels = temp >= 27 ? temp + (hum - 40) * 0.06 + 1.2 : temp <= 10 ? temp - wind * 0.09 : temp - wind * 0.03;
      const pp = Math.max(0, Math.min(100, s.precipProb(h)));
      const mm = Math.max(0, s.precipMm(h));
      const r1 = (x: number) => Math.round(x * 10) / 10;
      hourly.push({ t, tempC: r1(temp), apparentC: r1(feels), humidity: Math.round(hum), precipProb: Math.round(pp), precipMm: r1(mm), code: s.code(h, isDay), cloud: Math.round(cloud), windKmh: r1(wind), gustKmh: r1(wind * s.gustFactor), uv: Math.round(uv * 20) / 20 });
      airH.push({ t, usAqi: Math.round(s.aqi(h)), pm25: r1(s.pm(h)) });
      tMax = Math.max(tMax, temp);
      tMin = Math.min(tMin, temp);
      uvMax = Math.max(uvMax, uv);
      gMax = Math.max(gMax, wind * s.gustFactor);
      pMax = Math.max(pMax, pp);
      pSum += mm;
    }
    daily.push({ t: ds, code: s.code(14, true), tMaxC: Math.round(tMax * 10) / 10, tMinC: Math.round(tMin * 10) / 10, precipProbMax: Math.round(pMax), precipSumMm: Math.round(pSum * 10) / 10, sunrise: st.sunrise, sunset: st.sunset, uvMax: Math.round(uvMax * 10) / 10, gustMaxKmh: Math.round(gMax) });
  }
  const here = hourly.find((p) => p.t <= now && now < p.t + HOUR) as HourPoint;
  const st0 = sunTimes(dayStart, s.place.lat, s.place.lon);
  const weather: WeatherSnapshot = {
    current: { ...here, t: now, pressureHpa: 1015, windDir: 250, isDay: st0.sunrise != null && st0.sunset != null && now > st0.sunrise && now < st0.sunset },
    hourly,
    daily,
    prov: prov("Demo scenario", now),
  };
  const airNow = airH.find((a) => a.t <= now && now < a.t + HOUR) as AirSnapshot["hourly"][number];
  const air: AirSnapshot = { current: { ...airNow, t: now, pm10: airNow.pm25 != null ? Math.round(airNow.pm25 * 1.3) : null, ozone: 60 }, hourly: airH, prov: prov("Demo scenario", now) };
  return { weather, air };
}

function demoAlert(id: string, event: string, severity: OfficialAlert["severity"], onset: number, ends: number, area: string, description: string, instruction: string): OfficialAlert {
  return { id, event, headline: `${event} (demo)`, severity, urgency: "Expected", certainty: "Likely", areaDesc: area, sent: onset - 6 * HOUR, onset, ends, expires: ends, description, instruction, senderName: "Demo weather office (invented)", url: null };
}

const bell = (h: number, center: number, width: number, peak: number) => peak * Math.exp(-(((h - center) / width) ** 2));

const SHAPES: Record<ScenarioId, Shape> = {
  "trail-clear": {
    place: { ...CANBY, id: "demo-trail", name: "Ridge trailhead", region: "Demo", terrain: "ridge", elevationM: 1100 },
    date: [2027, 7, 14], hour: 7, tMin: 11, tMax: 24, humidity: [32, 70],
    cloud: (h) => 8 + bell(h, 15, 3, 22), precipProb: () => 2, precipMm: () => 0,
    code: (h) => (h >= 13 && h <= 17 ? 2 : 0), wind: (h) => 6 + bell(h, 15, 4, 10), gustFactor: 1.6, uvPeak: 8.6,
    aqi: () => 28, pm: () => 5,
  },
  smoke: {
    place: { ...CANBY, id: "demo-smoke", name: "Canby", region: "Demo", terrain: "valley" },
    date: [2027, 8, 20], hour: 14, tMin: 15, tMax: 31, humidity: [22, 60],
    cloud: () => 12, precipProb: () => 0, precipMm: () => 0, code: () => 1,
    wind: (h) => 5 + bell(h, 16, 4, 9), gustFactor: 1.5, uvPeak: 7.2,
    aqi: (h) => 118 + bell(h, 15, 5, 52), pm: (h) => 42 + bell(h, 15, 5, 46),
    alerts: (now) => [demoAlert("demo-aq", "Air Quality Alert", "Moderate", now - 8 * HOUR, now + 30 * HOUR, "Demo valley", "* WHAT...Wildfire smoke is producing unhealthy levels of fine particles.\n\n* WHEN...Until tomorrow evening.\n\n* IMPACTS...People with heart or lung disease, older adults and children are at greater risk.", "Limit time outdoors and avoid strenuous outdoor activity. Keep windows closed and use an air cleaner if you have one.")],
  },
  heat: {
    place: { ...CANBY, id: "demo-heat", name: "Canby", region: "Demo", terrain: "valley" },
    date: [2027, 7, 28], hour: 13, tMin: 21, tMax: 40, humidity: [18, 55],
    cloud: () => 4, precipProb: () => 0, precipMm: () => 0, code: () => 0,
    wind: (h) => 4 + bell(h, 17, 4, 8), gustFactor: 1.5, uvPeak: 9.4,
    aqi: (h) => 62 + bell(h, 16, 4, 30), pm: () => 14,
    alerts: (now) => [demoAlert("demo-heat", "Extreme Heat Warning", "Severe", now - 3 * HOUR, now + 32 * HOUR, "Demo valley", "* WHAT...Dangerously hot conditions with temperatures up to 104.\n\n* WHEN...Until tomorrow evening.\n\n* IMPACTS...Heat-related illnesses increase significantly during extreme heat.", "Drink plenty of fluids, stay in an air-conditioned room, stay out of the sun, and check on relatives and neighbors.")],
  },
  thunder: {
    place: { ...CANBY, id: "demo-thunder", name: "Ridge trailhead", region: "Demo", terrain: "ridge", elevationM: 1100 },
    date: [2027, 6, 9], hour: 11, tMin: 12, tMax: 23, humidity: [55, 88],
    cloud: (h) => 35 + bell(h, 15, 3, 65), precipProb: (h) => 10 + bell(h, 15.5, 2.2, 80), precipMm: (h) => bell(h, 15.5, 1.6, 6),
    code: (h) => (h >= 14 && h <= 17 ? 95 : h >= 12 && h <= 18 ? 3 : 2), wind: (h) => 8 + bell(h, 15, 2, 22), gustFactor: 1.9, uvPeak: 7.5,
    aqi: () => 34, pm: () => 6,
  },
  frost: {
    place: { ...CANBY, id: "demo-frost", name: "Canby", region: "Demo", terrain: "valley" },
    date: [2027, 1, 19], hour: 7, tMin: -4, tMax: 6, humidity: [55, 96],
    cloud: (h) => (h < 9 ? 5 : 20), precipProb: () => 3, precipMm: () => 0, code: (h) => (h < 8 ? 0 : 1),
    wind: () => 4, gustFactor: 1.4, uvPeak: 1.6, aqi: (h) => 58 + bell(h, 8, 3, 20), pm: (h) => 14 + bell(h, 8, 3, 10),
    alerts: (now) => [demoAlert("demo-freeze", "Freeze Warning", "Moderate", now - 7 * HOUR, now + 2 * HOUR, "Demo valley", "* WHAT...Sub-freezing temperatures as low as 25.\n\n* WHEN...Until 9 AM.\n\n* IMPACTS...Frost and freeze conditions could kill crops and sensitive vegetation and damage unprotected outdoor plumbing.", "Take steps now to protect tender plants from the cold.")],
  },
  "beach-advisory": {
    place: { ...NEWPORT, id: "demo-beach", name: "Example Beach", region: "Demo coast" },
    date: [2027, 8, 3], hour: 11, tMin: 12, tMax: 19, humidity: [62, 92],
    cloud: (h) => (h < 10 ? 85 : 30), precipProb: () => 4, precipMm: () => 0, code: (h) => (h < 10 ? 45 : 2),
    wind: (h) => 9 + bell(h, 15, 3, 14), gustFactor: 1.5, uvPeak: 7.8, aqi: () => 22, pm: () => 4,
    alerts: (now) => [demoAlert("demo-bhs", "Beach Hazards Statement", "Moderate", now - 2 * HOUR, now + 20 * HOUR, "Demo coast", "* WHAT...Sneaker waves possible.\n\n* WHERE...Demo coast beaches.\n\n* IMPACTS...Waves can run up significantly farther on a beach than normal, including over rocks and jetties.", "Keep children and pets away from the surf zone. Keep off jetties, rocks and logs near the surf zone.")],
  },
};

/** A demo World. `realNow` only decides nothing: the scenario carries its own invented clock. */
export function scenarioWorld(id: ScenarioId): World {
  const s = SHAPES[id];
  const noonUtc = Date.UTC(s.date[0], s.date[1] - 1, s.date[2], 20);
  const dayStart = startOfLocalDay(noonUtc, s.place.zone);
  const now = dayStart + s.hour * HOUR + 12 * 60_000;
  const { weather, air } = buildWeather(s, dayStart, now);
  const label = SCENARIOS.find((x) => x.id === id)?.label ?? id;
  const alerts: AlertSet = { coverage: "available", alerts: s.alerts ? s.alerts(now) : [], scope: "Demo alerts (invented)", prov: { ...prov("Demo scenario", now), kind: "demo" } };
  const world: World = {
    place: s.place,
    now,
    weather,
    weatherCoverage: "available",
    air,
    airCoverage: "available",
    alerts,
    tides: null,
    marine: null,
    water: waterNotConnected(s.place),
    pollenCoverage: "not-connected",
    demo: { label, note: `Demo scenario: "${label}". Every number here is invented to show how the app behaves. It is not a forecast.` },
    recorded: null,
  };
  if (id === "beach-advisory") {
    world.marine = { current: { t: now, waveHeightM: 1.4, wavePeriodS: 11, waveDir: 285, swellHeightM: 1.1, swellPeriodS: 12, swellDir: 290, seaTempC: 11.5 }, hourly: weather.hourly.slice(0, 48).map((p) => ({ t: p.t, waveHeightM: 1.4, swellPeriodS: 12 })), prov: prov("Demo scenario", now) };
    world.tides = { station: "demo", stationName: "Example Beach (demo)", datum: "MLLW", events: [{ t: now - 3 * HOUR, heightFt: 0.4, type: "L" }, { t: now + 3.2 * HOUR, heightFt: 6.8, type: "H" }, { t: now + 9.5 * HOUR, heightFt: 1.9, type: "L" }, { t: now + 15.6 * HOUR, heightFt: 7.4, type: "H" }], prov: prov("Demo scenario", now) };
    world.water = { coverage: "available", records: [demoAdvisory("beach-bacteria", now), demoAdvisory("bay-shellfish", now)], scope: "Demo health authority (invented)" };
  }
  if (id === "trail-clear") {
    world.water = { coverage: "available", records: [demoAdvisory("creek-bacteria", now)], scope: "Demo county health (invented)" };
  }
  return world;
}
