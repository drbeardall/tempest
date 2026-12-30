/** Genuine OS/browser readings only. No invented charge level or time-to-empty. */
export interface PowerSample {
  level: number | null;
  charging: boolean | null;
  lowPowerMode: boolean | null;
  at: number;
  source: "web-battery" | "native-battery" | "unavailable";
  supported: boolean;
}

export function unavailablePower(at: number): PowerSample {
  return { level: null, charging: null, lowPowerMode: null, at, source: "unavailable", supported: false };
}

export function normalizePowerSample(input: Partial<PowerSample>, at: number): PowerSample {
  const supported = input.supported === true && (input.source === "web-battery" || input.source === "native-battery");
  if (!supported) return unavailablePower(at);
  const level = typeof input.level === "number" && Number.isFinite(input.level) && input.level >= 0 && input.level <= 1 ? input.level : null;
  return {
    level,
    charging: typeof input.charging === "boolean" ? input.charging : null,
    lowPowerMode: typeof input.lowPowerMode === "boolean" ? input.lowPowerMode : null,
    at: Number.isFinite(input.at) ? input.at as number : at,
    source: input.source as "web-battery" | "native-battery",
    supported,
  };
}

export function powerIsCurrent(sample: PowerSample | null | undefined, now: number): boolean {
  return !!sample?.supported && Number.isFinite(sample.at) && Number.isFinite(now) && sample.at <= now + 60_000 && now - sample.at <= 5 * 60_000;
}

export function powerShouldConserve(sample: PowerSample | null | undefined, now: number): boolean {
  if (!powerIsCurrent(sample, now)) return false;
  return sample?.lowPowerMode === true || (sample?.charging !== true && sample?.level != null && sample.level <= 0.2);
}

export interface PowerTrend {
  state: "unavailable" | "insufficient" | "charging" | "observed";
  elapsedMinutes: number | null;
  percentagePointsUsed: number | null;
  percentagePointsPerHour: number | null;
  text: string;
}

/** Whole-device history, never app-attributed consumption or a reliable remaining-time estimate. */
export function summarizePower(samples: readonly PowerSample[], now: number): PowerTrend {
  const clean = samples.filter((s) => s.supported && s.level != null && s.level >= 0 && s.level <= 1 && Number.isFinite(s.at) && s.at <= now + 60_000 && now - s.at <= 2 * 3_600_000).sort((a, b) => a.at - b.at);
  const last = clean.at(-1);
  const blank = { elapsedMinutes: null, percentagePointsUsed: null, percentagePointsPerHour: null };
  if (!last || !powerIsCurrent(last, now)) return { ...blank, state: "unavailable", text: "A current device battery reading is unavailable." };
  if (last.charging === true) return { ...blank, state: "charging", text: "The device reports that it is charging. A discharge trend is not calculated." };
  // Start a new segment after any charging/unknown transition or upward charge jump.
  let start = clean.length - 1;
  while (start > 0) {
    const older = clean[start - 1];
    const newer = clean[start];
    if (!older || !newer || older.charging !== false || newer.charging !== false || older.source !== newer.source || (newer.level as number) > (older.level as number) + 0.005 || newer.at - older.at > 10 * 60_000) break;
    start--;
  }
  const first = clean[start];
  const duration = first ? (last.at - first.at) / 60_000 : 0;
  if (!first || clean.length - start < 3 || duration < 10) return { ...blank, state: "insufficient", text: "Keep the app open for at least 10 minutes for a measured device discharge trend. No remaining-time estimate is made." };
  const used = Math.max(0, ((first.level as number) - (last.level as number)) * 100);
  return {
    state: "observed", elapsedMinutes: duration, percentagePointsUsed: used, percentagePointsPerHour: used * 60 / duration,
    text: `${used.toFixed(1)} battery percentage points used over ${Math.round(duration)} minutes across the whole device. Usage changes with other apps, signal, temperature and screen brightness; this does not predict remaining runtime.`,
  };
}

export const POWER_GUIDANCE = "Dim the screen, reduce optional refreshes, and carry a charged power bank. Preserve connectivity required by medical devices, hearing devices and important alerts; follow their manufacturer instructions before changing low-power or airplane settings.";
