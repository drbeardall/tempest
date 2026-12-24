/** WMO weather interpretation codes (as used by Open-Meteo) → plain words and scene hints. */

export type SkyKind = "clear" | "partly" | "cloudy" | "fog" | "drizzle" | "rain" | "heavy-rain" | "freezing" | "snow" | "storm";

export interface Condition {
  label: string;
  kind: SkyKind;
  precip: "none" | "rain" | "snow" | "freezing";
  thunder: boolean;
  icon: string;
}

const TABLE: Record<number, Condition> = {
  0: { label: "Clear", kind: "clear", precip: "none", thunder: false, icon: "sun" },
  1: { label: "Mostly clear", kind: "clear", precip: "none", thunder: false, icon: "sun" },
  2: { label: "Partly cloudy", kind: "partly", precip: "none", thunder: false, icon: "partly" },
  3: { label: "Overcast", kind: "cloudy", precip: "none", thunder: false, icon: "cloud" },
  45: { label: "Fog", kind: "fog", precip: "none", thunder: false, icon: "fog" },
  48: { label: "Freezing fog", kind: "fog", precip: "none", thunder: false, icon: "fog" },
  51: { label: "Light drizzle", kind: "drizzle", precip: "rain", thunder: false, icon: "drizzle" },
  53: { label: "Drizzle", kind: "drizzle", precip: "rain", thunder: false, icon: "drizzle" },
  55: { label: "Heavy drizzle", kind: "rain", precip: "rain", thunder: false, icon: "rain" },
  56: { label: "Freezing drizzle", kind: "freezing", precip: "freezing", thunder: false, icon: "sleet" },
  57: { label: "Heavy freezing drizzle", kind: "freezing", precip: "freezing", thunder: false, icon: "sleet" },
  61: { label: "Light rain", kind: "drizzle", precip: "rain", thunder: false, icon: "drizzle" },
  63: { label: "Rain", kind: "rain", precip: "rain", thunder: false, icon: "rain" },
  65: { label: "Heavy rain", kind: "heavy-rain", precip: "rain", thunder: false, icon: "rain" },
  66: { label: "Freezing rain", kind: "freezing", precip: "freezing", thunder: false, icon: "sleet" },
  67: { label: "Heavy freezing rain", kind: "freezing", precip: "freezing", thunder: false, icon: "sleet" },
  71: { label: "Light snow", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  73: { label: "Snow", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  75: { label: "Heavy snow", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  77: { label: "Snow grains", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  80: { label: "Light showers", kind: "drizzle", precip: "rain", thunder: false, icon: "drizzle" },
  81: { label: "Showers", kind: "rain", precip: "rain", thunder: false, icon: "rain" },
  82: { label: "Violent showers", kind: "heavy-rain", precip: "rain", thunder: false, icon: "rain" },
  85: { label: "Snow showers", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  86: { label: "Heavy snow showers", kind: "snow", precip: "snow", thunder: false, icon: "snow" },
  95: { label: "Thunderstorms", kind: "storm", precip: "rain", thunder: true, icon: "storm" },
  96: { label: "Thunderstorms with hail", kind: "storm", precip: "rain", thunder: true, icon: "storm" },
  99: { label: "Severe thunderstorms with hail", kind: "storm", precip: "rain", thunder: true, icon: "storm" },
};

const UNKNOWN: Condition = { label: "Conditions not reported", kind: "cloudy", precip: "none", thunder: false, icon: "cloud" };

export function condition(code: number | null | undefined): Condition {
  if (code == null) return UNKNOWN;
  return TABLE[code] ?? UNKNOWN;
}

/** Night versions of the clear-sky icons. */
export function conditionIcon(code: number | null | undefined, isDay: boolean): string {
  const c = condition(code);
  if (!isDay && c.icon === "sun") return "moon";
  if (!isDay && c.icon === "partly") return "partly-night";
  return c.icon;
}
