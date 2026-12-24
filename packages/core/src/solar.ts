/**
 * Sun position and day boundaries, computed locally (no network).
 * Low-precision astronomical formulas: accurate to a few hundredths of a degree
 * for this century, which is ample for daylight planning and for drawing the sky.
 */

const RAD = Math.PI / 180;
const DEG = 180 / Math.PI;
const J2000_MS = 946_728_000_000; // 2000-01-01T12:00:00Z

function norm360(x: number): number {
  return ((x % 360) + 360) % 360;
}

export interface SunPosition {
  /** Degrees above the horizon (geometric; negative below). */
  elevation: number;
  /** Degrees clockwise from true north. */
  azimuth: number;
}

export function sunPosition(t: number, lat: number, lon: number): SunPosition {
  const d = (t - J2000_MS) / 86_400_000;
  const L = norm360(280.46 + 0.9856474 * d);
  const g = norm360(357.528 + 0.9856003 * d) * RAD;
  const lambda = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const eps = (23.439 - 0.0000004 * d) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lambda), Math.cos(lambda));
  const dec = Math.asin(Math.sin(eps) * Math.sin(lambda));
  const gmstHours = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  const ha = (gmstHours * 15 + lon) * RAD - ra;
  const phi = lat * RAD;
  const elevation = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(ha));
  const azimuth = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(ha));
  return { elevation: elevation * DEG, azimuth: norm360(azimuth * DEG) };
}

/** Standard sunrise/sunset altitude: refraction plus the sun's radius. */
export const SUN_HORIZON_DEG = -0.833;
export const CIVIL_TWILIGHT_DEG = -6;

function crossing(lo: number, hi: number, lat: number, lon: number, alt: number): number {
  // Bisection on a bracket whose ends straddle the altitude.
  let a = lo;
  let b = hi;
  const fa = sunPosition(a, lat, lon).elevation - alt;
  for (let i = 0; i < 40; i++) {
    const m = (a + b) / 2;
    const fm = sunPosition(m, lat, lon).elevation - alt;
    if (fa < 0 === fm < 0) a = m;
    else b = m;
    if (Math.abs(b - a) < 1000) break;
  }
  return (a + b) / 2;
}

export interface SunTimes {
  sunrise: number | null;
  sunset: number | null;
  solarNoon: number;
  /** End of civil twilight in the evening: usable light is gone after this. */
  civilDusk: number | null;
  civilDawn: number | null;
  /** True when the sun never sets (or never rises) during this local day. */
  polar: "day" | "night" | null;
}

/** Sun times for the local day that starts at `dayStart` (epoch ms of local midnight). */
export function sunTimes(dayStart: number, lat: number, lon: number): SunTimes {
  // Solar noon: the highest sample, refined by golden-section search.
  let best = dayStart;
  let bestEl = -90;
  for (let i = 0; i <= 96; i++) {
    const t = dayStart + i * 900_000;
    const el = sunPosition(t, lat, lon).elevation;
    if (el > bestEl) {
      bestEl = el;
      best = t;
    }
  }
  let lo = best - 900_000;
  let hi = best + 900_000;
  for (let i = 0; i < 30; i++) {
    const m1 = lo + (hi - lo) / 3;
    const m2 = hi - (hi - lo) / 3;
    if (sunPosition(m1, lat, lon).elevation < sunPosition(m2, lat, lon).elevation) lo = m1;
    else hi = m2;
  }
  const solarNoon = (lo + hi) / 2;
  const noonEl = sunPosition(solarNoon, lat, lon).elevation;
  const midnightEl = Math.min(
    sunPosition(solarNoon - 12 * 3_600_000, lat, lon).elevation,
    sunPosition(solarNoon + 12 * 3_600_000, lat, lon).elevation,
  );

  const find = (alt: number): [number | null, number | null] => {
    if (noonEl <= alt) return [null, null];
    if (midnightEl >= alt) return [null, null];
    return [
      crossing(solarNoon - 12 * 3_600_000, solarNoon, lat, lon, alt),
      crossing(solarNoon + 12 * 3_600_000, solarNoon, lat, lon, alt),
    ];
  };
  const [sunrise, sunset] = find(SUN_HORIZON_DEG);
  const [civilDawn, civilDusk] = find(CIVIL_TWILIGHT_DEG);
  const polar = sunrise == null ? (noonEl > SUN_HORIZON_DEG ? "day" : "night") : null;
  return { sunrise, sunset, solarNoon, civilDawn, civilDusk, polar };
}

/** Moon phase from a known new moon. Fraction 0 = new, 0.5 = full. */
export function moonPhase(t: number): { fraction: number; illumination: number; name: string; ageDays: number } {
  const cycle = 29.530588853;
  const knownNew = Date.UTC(2000, 0, 6, 18, 14);
  const age = ((((t - knownNew) / 86_400_000) % cycle) + cycle) % cycle;
  const fraction = age / cycle;
  const illumination = Math.round(((1 - Math.cos(fraction * 2 * Math.PI)) / 2) * 100);
  const name =
    fraction < 0.03 || fraction >= 0.97
      ? "New moon"
      : fraction < 0.22
        ? "Waxing crescent"
        : fraction < 0.28
          ? "First quarter"
          : fraction < 0.47
            ? "Waxing gibbous"
            : fraction < 0.53
              ? "Full moon"
              : fraction < 0.72
                ? "Waning gibbous"
                : fraction < 0.78
                  ? "Last quarter"
                  : "Waning crescent";
  return { fraction, illumination, name, ageDays: age };
}
