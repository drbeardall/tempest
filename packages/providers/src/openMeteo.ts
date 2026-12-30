/**
 * Open-Meteo adapters: forecast, air quality (CAMS model) and marine (wave model).
 * Keyless hosted prototype/noncommercial access; production use follows provider terms.
 *
 * Responses are untrusted input: every field is validated and coerced. Anything
 * that is not a finite number becomes `null`, never 0.
 */
import type { AirSnapshot, CurrentPoint, DayPoint, HourPoint, MarineSnapshot, Provenance, WeatherSnapshot } from "../../core/src/model.ts";

export class ProviderError extends Error {
  source: string;
  constructor(source: string, message: string) {
    super(`${source}: ${message}`);
    this.name = "ProviderError";
    this.source = source;
  }
}

const HOURLY = "temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,precipitation,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,uv_index";
const CURRENT = "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m";
const DAILY = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_gusts_10m_max";

function coord(v: number): string {
  // Four decimals (~11 m) is ample for the grid. Coordinates still go to this provider.
  return v.toFixed(4);
}

export function forecastUrl(lat: number, lon: number, days = 7): string {
  const q = new URLSearchParams({
    latitude: coord(lat), longitude: coord(lon), timezone: "auto", temperature_unit: "celsius", wind_speed_unit: "kmh",
    precipitation_unit: "mm", timeformat: "unixtime", forecast_days: String(days), current: CURRENT, hourly: HOURLY, daily: DAILY,
  });
  return `https://api.open-meteo.com/v1/forecast?${q}`;
}

export function airUrl(lat: number, lon: number): string {
  const q = new URLSearchParams({ latitude: coord(lat), longitude: coord(lon), timezone: "auto", timeformat: "unixtime", forecast_days: "4", current: "us_aqi,pm2_5,pm10,ozone", hourly: "us_aqi,pm2_5" });
  return `https://air-quality-api.open-meteo.com/v1/air-quality?${q}`;
}

export function marineUrl(lat: number, lon: number): string {
  const q = new URLSearchParams({
    latitude: coord(lat), longitude: coord(lon), timezone: "auto", timeformat: "unixtime", forecast_days: "3",
    current: "wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_period,swell_wave_direction,sea_surface_temperature",
    hourly: "wave_height,swell_wave_period",
  });
  return `https://marine-api.open-meteo.com/v1/marine?${q}`;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

function series(obj: Rec, key: string, n: number): (number | null)[] {
  const arr = obj[key];
  if (!Array.isArray(arr)) return new Array<number | null>(n).fill(null);
  if (arr.length !== n) throw new ProviderError("open-meteo", `"${key}" has ${arr.length} values, expected ${n}`);
  return arr.map(num);
}

function times(obj: Rec, source: string): number[] {
  const t = obj.time;
  if (!Array.isArray(t) || t.length === 0) throw new ProviderError(source, "no time axis");
  const out = t.map((v) => {
    if (typeof v !== "number" || !Number.isFinite(v)) throw new ProviderError(source, "time values must be unix seconds");
    return v * 1000;
  });
  for (let i = 1; i < out.length; i++) if ((out[i] as number) <= (out[i - 1] as number)) throw new ProviderError(source, "time axis is not increasing");
  return out;
}

export interface ForecastMeta {
  timezone: string;
  utcOffsetSec: number;
  elevationM: number | null;
}

export function forecastMeta(raw: unknown): ForecastMeta {
  if (!isRec(raw)) throw new ProviderError("open-meteo", "response is not an object");
  return {
    timezone: typeof raw.timezone === "string" && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)*$/.test(raw.timezone) ? raw.timezone : "UTC",
    utcOffsetSec: num(raw.utc_offset_seconds) ?? 0,
    elevationM: num(raw.elevation),
  };
}

export function normalizeForecast(raw: unknown, retrievedAt: number, representativeness = "Forecast grid cell, a few kilometers across"): WeatherSnapshot {
  if (!isRec(raw)) throw new ProviderError("open-meteo", "response is not an object");
  if (raw.error === true) throw new ProviderError("open-meteo", typeof raw.reason === "string" ? raw.reason.slice(0, 120) : "provider error");
  const h = raw.hourly;
  const d = raw.daily;
  const c = raw.current;
  if (!isRec(h) || !isRec(d) || !isRec(c)) throw new ProviderError("open-meteo", "missing hourly, daily or current block");

  const ht = times(h, "open-meteo");
  const n = ht.length;
  const temp = series(h, "temperature_2m", n);
  const app = series(h, "apparent_temperature", n);
  const rh = series(h, "relative_humidity_2m", n);
  const pp = series(h, "precipitation_probability", n);
  const pr = series(h, "precipitation", n);
  const code = series(h, "weather_code", n);
  const cloud = series(h, "cloud_cover", n);
  const wind = series(h, "wind_speed_10m", n);
  const gust = series(h, "wind_gusts_10m", n);
  const uv = series(h, "uv_index", n);
  const hourly: HourPoint[] = ht.map((t, i) => ({
    t, tempC: temp[i] ?? null, apparentC: app[i] ?? null, humidity: rh[i] ?? null, precipProb: pp[i] ?? null, precipMm: pr[i] ?? null,
    code: code[i] ?? null, cloud: cloud[i] ?? null, windKmh: wind[i] ?? null, gustKmh: gust[i] ?? null, uv: uv[i] ?? null,
  }));

  const dt = times(d, "open-meteo");
  const m = dt.length;
  const dCode = series(d, "weather_code", m);
  const tMax = series(d, "temperature_2m_max", m);
  const tMin = series(d, "temperature_2m_min", m);
  const ppMax = series(d, "precipitation_probability_max", m);
  const pSum = series(d, "precipitation_sum", m);
  const rise = series(d, "sunrise", m);
  const set = series(d, "sunset", m);
  const uvMax = series(d, "uv_index_max", m);
  const gMax = series(d, "wind_gusts_10m_max", m);
  const sec = (v: number | null | undefined) => (v == null || v === 0 ? null : v * 1000);
  const daily: DayPoint[] = dt.map((t, i) => ({
    t, code: dCode[i] ?? null, tMaxC: tMax[i] ?? null, tMinC: tMin[i] ?? null, precipProbMax: ppMax[i] ?? null, precipSumMm: pSum[i] ?? null,
    sunrise: sec(rise[i]), sunset: sec(set[i]), uvMax: uvMax[i] ?? null, gustMaxKmh: gMax[i] ?? null,
  }));

  const ct = num(c.time);
  if (ct == null) throw new ProviderError("open-meteo", "current block has no time");
  const isDay = num(c.is_day);
  const current: CurrentPoint = {
    t: ct * 1000,
    tempC: num(c.temperature_2m), apparentC: num(c.apparent_temperature), humidity: num(c.relative_humidity_2m), precipProb: null,
    precipMm: num(c.precipitation), code: num(c.weather_code), cloud: num(c.cloud_cover), windKmh: num(c.wind_speed_10m),
    gustKmh: num(c.wind_gusts_10m), uv: null, pressureHpa: num(c.pressure_msl), windDir: num(c.wind_direction_10m), isDay: isDay == null ? null : isDay === 1,
  };
  // Current conditions are a model analysis, not a station observation. Carry the hour's forecast UV and rain chance.
  const nowHour = hourly.find((p) => p.t <= current.t && current.t < p.t + 3_600_000);
  if (nowHour) {
    current.uv = nowHour.uv;
    current.precipProb = nowHour.precipProb;
  }

  const prov: Provenance = {
    sourceId: "open-meteo", sourceName: "Open-Meteo", kind: "forecast", retrievedAt, validAt: current.t,
    validUntil: (hourly.at(-1)?.t ?? current.t) + 3_600_000,
    url: "https://open-meteo.com/", representativeness,
    note: "Current conditions are a model analysis for the grid cell, not a station observation.",
  };
  return { current, hourly, daily, prov };
}

export function normalizeAir(raw: unknown, retrievedAt: number): AirSnapshot {
  if (!isRec(raw)) throw new ProviderError("open-meteo-air", "response is not an object");
  const h = raw.hourly;
  const c = raw.current;
  if (!isRec(h) || !isRec(c)) throw new ProviderError("open-meteo-air", "missing hourly or current block");
  const ht = times(h, "open-meteo-air");
  const aqi = series(h, "us_aqi", ht.length);
  const pm = series(h, "pm2_5", ht.length);
  const ct = num(c.time);
  if (ct == null) throw new ProviderError("open-meteo-air", "current block has no time");
  return {
    current: { t: ct * 1000, usAqi: num(c.us_aqi), pm25: num(c.pm2_5), pm10: num(c.pm10), ozone: num(c.ozone) },
    hourly: ht.map((t, i) => ({ t, usAqi: aqi[i] ?? null, pm25: pm[i] ?? null })),
    prov: {
      sourceId: "open-meteo-air", sourceName: "Open-Meteo air quality (CAMS model)", kind: "model", retrievedAt, validAt: ct * 1000,
      validUntil: (ht.at(-1) ?? ct * 1000) + 3_600_000,
      url: "https://open-meteo.com/en/docs/air-quality-api", representativeness: "Regional model grid, tens of kilometers across. Not a nearby monitor.",
    },
  };
}

export function normalizeMarine(raw: unknown, retrievedAt: number): MarineSnapshot {
  if (!isRec(raw)) throw new ProviderError("open-meteo-marine", "response is not an object");
  const h = raw.hourly;
  const c = raw.current;
  if (!isRec(h) || !isRec(c)) throw new ProviderError("open-meteo-marine", "missing hourly or current block");
  const ht = times(h, "open-meteo-marine");
  const wh = series(h, "wave_height", ht.length);
  const sp = series(h, "swell_wave_period", ht.length);
  const ct = num(c.time);
  if (ct == null) throw new ProviderError("open-meteo-marine", "current block has no time");
  return {
    current: {
      t: ct * 1000, waveHeightM: num(c.wave_height), wavePeriodS: num(c.wave_period), waveDir: num(c.wave_direction),
      swellHeightM: num(c.swell_wave_height), swellPeriodS: num(c.swell_wave_period), swellDir: num(c.swell_wave_direction), seaTempC: num(c.sea_surface_temperature),
    },
    hourly: ht.map((t, i) => ({ t, waveHeightM: wh[i] ?? null, swellPeriodS: sp[i] ?? null })),
    prov: {
      sourceId: "open-meteo-marine", sourceName: "Open-Meteo marine (wave model)", kind: "model", retrievedAt, validAt: ct * 1000,
      validUntil: (ht.at(-1) ?? ct * 1000) + 3_600_000,
      url: "https://open-meteo.com/en/docs/marine-weather-api", representativeness: "Open-water model grid offshore. Not surf at the beach.",
    },
  };
}
