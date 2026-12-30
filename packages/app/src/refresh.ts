/** Per-source foreground request policy. These are app choices, not an update SLA. */
import type { LiveSource } from "../../core/src/model.ts";
import { powerShouldConserve } from "../../core/src/power.ts";
import type { PowerSample } from "../../core/src/power.ts";

export const LIVE_SOURCES: readonly LiveSource[] = ["weather", "air", "pollen", "alerts", "marine", "tides"];
export const LIVE_SOURCE_LABELS: Record<LiveSource, string> = { weather: "Weather", air: "Air quality", pollen: "Pollen", alerts: "Official alerts", marine: "Offshore waves", tides: "Tides" };
export const REFRESH_FLOORS: Record<LiveSource, number> = { weather: 5, air: 10, pollen: 30, alerts: 1, marine: 15, tides: 60 };
export type RefreshPreset = "balanced" | "active" | "saver" | "manual";
export interface RefreshSettings {
  preset: RefreshPreset;
  intervalMinutes: Record<LiveSource, number>;
  adaptiveBattery: boolean;
}

export const REFRESH_PRESETS: Record<RefreshPreset, RefreshSettings> = {
  balanced: { preset: "balanced", intervalMinutes: { weather: 15, air: 30, pollen: 60, alerts: 5, marine: 30, tides: 360 }, adaptiveBattery: true },
  active: { preset: "active", intervalMinutes: { weather: 5, air: 10, pollen: 30, alerts: 1, marine: 15, tides: 60 }, adaptiveBattery: true },
  saver: { preset: "saver", intervalMinutes: { weather: 60, air: 120, pollen: 240, alerts: 5, marine: 120, tides: 720 }, adaptiveBattery: true },
  manual: { preset: "manual", intervalMinutes: { weather: 15, air: 30, pollen: 60, alerts: 5, marine: 30, tides: 360 }, adaptiveBattery: true },
};
export const DEFAULT_REFRESH: RefreshSettings = REFRESH_PRESETS.balanced;

export function normalizeRefreshSettings(input: unknown): RefreshSettings {
  const r = input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : {};
  const preset: RefreshPreset = r.preset === "active" || r.preset === "saver" || r.preset === "manual" ? r.preset : "balanced";
  const base = REFRESH_PRESETS[preset];
  const supplied = r.intervalMinutes && typeof r.intervalMinutes === "object" ? r.intervalMinutes as Record<string, unknown> : {};
  const intervalMinutes = { ...base.intervalMinutes };
  for (const source of LIVE_SOURCES) {
    const v = supplied[source];
    if (typeof v === "number" && Number.isFinite(v)) intervalMinutes[source] = Math.max(REFRESH_FLOORS[source], Math.min(1440, Math.round(v)));
  }
  return { preset, intervalMinutes, adaptiveBattery: typeof r.adaptiveBattery === "boolean" ? r.adaptiveBattery : base.adaptiveBattery };
}

export interface RefreshContext {
  now: number;
  lastAttemptAt: Partial<Record<LiveSource, number>>;
  online: boolean;
  visibility: "foreground" | "background";
  power?: PowerSample | null;
  manual?: boolean;
}
export interface RefreshPlan {
  due: LiveSource[];
  effectiveMinutes: Record<LiveSource, number>;
  nextDueAt: Partial<Record<LiveSource, number>>;
  pausedReason: string | null;
  conserving: boolean;
}

export function planRefresh(input: RefreshSettings, context: RefreshContext): RefreshPlan {
  const settings = normalizeRefreshSettings(input);
  const conserving = settings.adaptiveBattery && powerShouldConserve(context.power, context.now);
  const effectiveMinutes = { ...settings.intervalMinutes };
  // Do not slow the user's selected alert polling interval for battery conservation.
  if (conserving) for (const source of LIVE_SOURCES) if (source !== "alerts") effectiveMinutes[source] = Math.min(1440, effectiveMinutes[source] * 3);
  const pausedReason = !Number.isFinite(context.now) ? "Clock unavailable" : !context.online ? "Offline: updates resume when connectivity returns" : context.visibility !== "foreground" ? "Automatic updates pause while this app is in the background" : settings.preset === "manual" && !context.manual ? "Manual refresh selected" : null;
  const result: RefreshPlan = { due: [], effectiveMinutes, nextDueAt: {}, pausedReason, conserving };
  if (pausedReason) return result;
  for (const source of LIVE_SOURCES) {
    const last = context.lastAttemptAt[source];
    // Manual refresh can request fresh data, but repeated taps are still bounded.
    const interval = context.manual ? REFRESH_FLOORS[source] : effectiveMinutes[source];
    const next = typeof last === "number" && Number.isFinite(last) && last <= context.now + 60_000 ? last + interval * 60_000 : context.now;
    result.nextDueAt[source] = next;
    if (context.now >= next) result.due.push(source);
  }
  return result;
}
