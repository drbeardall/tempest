import type { PowerSample } from "./core";

/** Expo's -1 sentinel, missing values and invalid percentages are unknown. */
export function nativePowerSample(raw: { batteryLevel: number; batteryState: number; lowPowerMode: boolean }, at: number): PowerSample {
  const level = Number.isFinite(raw.batteryLevel) && raw.batteryLevel >= 0 && raw.batteryLevel <= 1 ? raw.batteryLevel : null;
  return {
    level,
    charging: raw.batteryState === 2 ? true : [1, 3, 4].includes(raw.batteryState) ? false : null,
    lowPowerMode: typeof raw.lowPowerMode === "boolean" ? raw.lowPowerMode : null,
    at,
    source: "native-battery",
    supported: true,
  };
}

export function nativePowerLabel(state: number): string {
  return ({ 0: "Charging state unavailable", 1: "On battery", 2: "Charging", 3: "Full", 4: "Connected; charging paused" } as Record<number, string>)[state] ?? "Charging state unavailable";
}
