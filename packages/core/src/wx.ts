/** Small helpers over a WeatherSnapshot. */
import type { DayPoint, HourPoint, PlaceRef, WeatherSnapshot } from "./model.ts";
import { SUN_HORIZON_DEG, sunPosition, sunTimes } from "./solar.ts";
import { HOUR, sameLocalDay, startOfLocalDay } from "./time.ts";

/** Index of the hourly point whose hour contains t, or -1 when t is outside the forecast. */
export function hourIndexAt(weather: WeatherSnapshot, t: number): number {
  const h = weather.hourly;
  if (h.length === 0) return -1;
  const first = h[0] as HourPoint;
  const last = h[h.length - 1] as HourPoint;
  if (t < first.t || t >= last.t + HOUR) return -1;
  // Hourly points are regular; fall back to a scan if they are not.
  const guess = Math.floor((t - first.t) / HOUR);
  const g = h[guess];
  if (g && g.t <= t && t < g.t + HOUR) return guess;
  for (let i = h.length - 1; i >= 0; i--) if ((h[i] as HourPoint).t <= t) return i;
  return -1;
}

export function hoursFrom(weather: WeatherSnapshot, from: number, count: number): HourPoint[] {
  const i = hourIndexAt(weather, from);
  if (i < 0) return [];
  return weather.hourly.slice(i, i + count);
}

export function hoursBetween(weather: WeatherSnapshot, from: number, to: number): HourPoint[] {
  return weather.hourly.filter((p) => p.t + HOUR > from && p.t < to);
}

export function dayAt(weather: WeatherSnapshot, t: number, place: PlaceRef): DayPoint | null {
  return weather.daily.find((d) => sameLocalDay(d.t, t, place.zone)) ?? null;
}

export interface DayLight {
  sunrise: number | null;
  sunset: number | null;
  /** Where the times came from. */
  basis: "provider" | "computed";
}

/** Sunrise and sunset for the local day containing t: provider values first, local astronomy otherwise. */
export function dayLight(weather: WeatherSnapshot | null, t: number, place: PlaceRef): DayLight {
  const d = weather ? dayAt(weather, t, place) : null;
  if (d && d.sunrise != null && d.sunset != null) return { sunrise: d.sunrise, sunset: d.sunset, basis: "provider" };
  const st = sunTimes(startOfLocalDay(t, place.zone), place.lat, place.lon);
  return { sunrise: st.sunrise, sunset: st.sunset, basis: "computed" };
}

export function isDaylightAt(t: number, place: PlaceRef): boolean {
  return sunPosition(t, place.lat, place.lon).elevation > SUN_HORIZON_DEG;
}

export function maxOf(points: HourPoint[], pick: (p: HourPoint) => number | null): number | null {
  let m: number | null = null;
  for (const p of points) {
    const v = pick(p);
    if (v != null && (m == null || v > m)) m = v;
  }
  return m;
}

export function minOf(points: HourPoint[], pick: (p: HourPoint) => number | null): number | null {
  let m: number | null = null;
  for (const p of points) {
    const v = pick(p);
    if (v != null && (m == null || v < m)) m = v;
  }
  return m;
}

export function sumOf(points: HourPoint[], pick: (p: HourPoint) => number | null): number | null {
  let s = 0;
  let any = false;
  for (const p of points) {
    const v = pick(p);
    if (v != null) {
      s += v;
      any = true;
    }
  }
  return any ? s : null;
}
