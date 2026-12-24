import AsyncStorage from "@react-native-async-storage/async-storage";
import { isWeatherSnapshot, type WeatherSnapshot } from "../../core";

const PREFIX = "tempest:veyentra:v1:";
export type Preferences = { unit: "F" | "C"; theme: "night" | "day"; checked: string[]; cacheWeather: boolean };
export const DEFAULT_PREFERENCES: Preferences = { unit: "F", theme: "night", checked: [], cacheWeather: false };

export async function readPreferences(): Promise<Preferences> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + "preferences");
    if (!raw) return DEFAULT_PREFERENCES;
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object") return DEFAULT_PREFERENCES;
    const record = value as Record<string, unknown>;
    return {
      unit: record.unit === "C" ? "C" : "F",
      theme: record.theme === "day" ? "day" : "night",
      checked: Array.isArray(record.checked) ? record.checked.filter((v): v is string => typeof v === "string").slice(0, 100) : [],
      cacheWeather: record.cacheWeather === true,
    };
  } catch { return DEFAULT_PREFERENCES; }
}
export async function writePreferences(preferences: Preferences): Promise<void> {
  await AsyncStorage.setItem(PREFIX + "preferences", JSON.stringify(preferences));
}
export async function saveWeather(weather: WeatherSnapshot): Promise<void> {
  if (weather.kind !== "demo") await AsyncStorage.setItem(PREFIX + "weather", JSON.stringify(weather));
}
export async function readWeather(): Promise<WeatherSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + "weather");
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return isWeatherSnapshot(value) && value.kind === "forecast" ? value : null;
  } catch { return null; }
}
export async function clearWeather(): Promise<void> { await AsyncStorage.removeItem(PREFIX + "weather"); }
export async function deleteStoredData(): Promise<void> { await AsyncStorage.multiRemove([PREFIX + "preferences", PREFIX + "weather"]); }
