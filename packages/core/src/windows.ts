/**
 * SunOpportunityEngine and ActivityWindowEngine.
 *
 * Sun, comfort and hazards are kept apart. A window's comfort class never absorbs
 * an alert, smoke or UV: those ride along as constraints and decide the action.
 * Thresholds here are product heuristics (H-SUN-1, H-COMFORT-1), labeled as such.
 */
import { alertWindowOverlap } from "./alerts.ts";
import { condition } from "./conditions.ts";
import type { Action, HourPoint, OfficialAlert, PlaceRef, UserPrefs, World } from "./model.ts";
import { isDaylightAt } from "./wx.ts";
import { HOUR } from "./time.ts";
import { aqiCategory } from "./air.ts";

/* ───────────── sun ───────────── */

export type SunChance = "likely" | "some" | "unlikely" | "night" | "unknown";

export function sunChance(p: HourPoint, place: PlaceRef): SunChance {
  if (!isDaylightAt(p.t + HOUR / 2, place)) return "night";
  if (p.cloud == null) return "unknown";
  const wet = (p.precipProb ?? 0) >= 50 || condition(p.code).precip !== "none";
  if (wet) return "unlikely";
  if (p.cloud <= 35) return "likely";
  if (p.cloud <= 65) return "some";
  return "unlikely";
}

export interface SunWindow {
  start: number;
  end: number;
  chance: "likely" | "some";
  cloudRange: [number, number];
  uvMax: number | null;
}

export interface SunOutlook {
  windows: SunWindow[];
  /** Daylight hours examined. */
  daylightHours: number;
  /** Lowest cloud cover seen in daylight, when there is no window at all. */
  minCloud: number | null;
  missing: boolean;
}

/** Sun windows among the given hours (pass one local day, or the next 48 hours). */
export function sunOutlook(hours: HourPoint[], place: PlaceRef): SunOutlook {
  const windows: SunWindow[] = [];
  let cur: SunWindow | null = null;
  let daylightHours = 0;
  let minCloud: number | null = null;
  let unknown = 0;
  for (const p of hours) {
    const c = sunChance(p, place);
    if (c !== "night") {
      daylightHours++;
      if (p.cloud != null && (minCloud == null || p.cloud < minCloud)) minCloud = p.cloud;
    }
    if (c === "unknown") unknown++;
    if (c === "likely" || c === "some") {
      const cloud = p.cloud as number;
      if (cur && cur.end === p.t) {
        cur.end = p.t + HOUR;
        cur.cloudRange = [Math.min(cur.cloudRange[0], cloud), Math.max(cur.cloudRange[1], cloud)];
        if (c === "some") cur.chance = "some";
        if (p.uv != null) cur.uvMax = Math.max(cur.uvMax ?? 0, p.uv);
      } else {
        cur = { start: p.t, end: p.t + HOUR, chance: c, cloudRange: [cloud, cloud], uvMax: p.uv };
        windows.push(cur);
      }
    } else {
      cur = null;
    }
  }
  return { windows, daylightHours, minCloud, missing: daylightHours > 0 && unknown === daylightHours };
}

/* ───────────── comfort ───────────── */

export type ComfortClass = "good" | "fair" | "poor";

export interface HourComfort {
  cls: ComfortClass;
  /** 0–3, for ranking windows only. Never shown as a score. */
  rank: number;
  reasons: string[];
}

/** Walking comfort for one hour. `thermal` shifts the bands for people who run cold or warm. */
export function hourComfort(p: HourPoint, thermal: -1 | 0 | 1 = 0): HourComfort | null {
  if (p.apparentC == null && p.tempC == null) return null;
  const feels = (p.apparentC ?? p.tempC) as number;
  const shift = thermal * 3;
  const reasons: string[] = [];
  let rank = 3;
  if (feels < -5 - shift || feels > 32 - shift) {
    rank = Math.min(rank, 0);
    reasons.push(feels < 0 ? "very cold" : "very hot");
  } else if (feels < 2 - shift || feels > 28 - shift) {
    rank = Math.min(rank, 1);
    reasons.push(feels < 10 ? "cold" : "hot");
  } else if (feels < 8 - shift || feels > 24 - shift) {
    rank = Math.min(rank, 2);
    reasons.push(feels < 12 ? "cool" : "warm");
  }
  const prob = p.precipProb ?? 0;
  const mm = p.precipMm ?? 0;
  if (prob >= 70 || mm >= 1.5) {
    rank = Math.min(rank, 1);
    reasons.push("rain likely");
  } else if (prob >= 40 || mm >= 0.3) {
    rank = Math.min(rank, 2);
    reasons.push("showers possible");
  }
  const gust = p.gustKmh ?? p.windKmh ?? 0;
  if (gust >= 60) {
    rank = Math.min(rank, 0);
    reasons.push("strong gusts");
  } else if (gust >= 40) {
    rank = Math.min(rank, 1);
    reasons.push("gusty");
  }
  const cls: ComfortClass = rank >= 3 ? "good" : rank === 2 ? "fair" : "poor";
  return { cls, rank, reasons };
}

export interface WindowConstraint {
  kind: "alert" | "air" | "thunder" | "uv" | "dark";
  action: Action;
  text: string;
}

export interface ActivityWindow {
  start: number;
  end: number;
  comfort: ComfortClass;
  reasons: string[];
  constraints: WindowConstraint[];
  /** The governing action: the worst constraint, or the comfort-based default. */
  action: Action;
  daylight: boolean;
}

function alertAction(a: OfficialAlert): Action {
  if (a.severity === "Extreme" || a.severity === "Severe") return "avoid";
  if (a.severity === "Moderate") return "change-time-or-route";
  return "extra-caution";
}

function worse(a: Action, b: Action): Action {
  const order: Action[] = ["none", "prepare", "cannot-assess", "extra-caution", "change-time-or-route", "avoid", "stop-and-assess", "urgent-help", "emergency"];
  return order.indexOf(a) >= order.indexOf(b) ? a : b;
}

/** Evaluate one candidate window. Hazards are constraints, never folded into comfort. */
export function evaluateWindow(world: World, hours: HourPoint[], prefs: UserPrefs): ActivityWindow | null {
  if (hours.length === 0) return null;
  const start = (hours[0] as HourPoint).t;
  const end = (hours[hours.length - 1] as HourPoint).t + HOUR;
  const comforts = hours.map((h) => hourComfort(h, prefs.thermal)).filter((c): c is HourComfort => c != null);
  if (comforts.length === 0) return null;
  const worst = comforts.reduce((a, b) => (a.rank <= b.rank ? a : b));
  const reasons = [...new Set(comforts.flatMap((c) => c.reasons))];
  const constraints: WindowConstraint[] = [];

  for (const alert of world.alerts.alerts) {
    if (alertWindowOverlap(alert, start, end)) {
      constraints.push({ kind: "alert", action: alertAction(alert), text: `${alert.event} in effect` });
    }
  }
  if (hours.some((h) => condition(h.code).thunder)) {
    constraints.push({ kind: "thunder", action: "avoid", text: "Thunderstorms forecast: be indoors, not under an umbrella or a tree" });
  }
  if (world.air) {
    const aq = world.air.hourly.filter((a) => a.t + HOUR > start && a.t < end && a.usAqi != null);
    const peak = aq.length ? Math.max(...aq.map((a) => a.usAqi as number)) : null;
    if (peak != null) {
      const cat = aqiCategory(peak);
      const act = prefs.airSensitive ? cat.sensitiveAction : cat.generalAction;
      if (act !== "none") constraints.push({ kind: "air", action: act, text: `Air quality ${cat.label} (AQI ${peak})` });
    }
  }
  const uvMax = Math.max(0, ...hours.map((h) => h.uv ?? 0));
  if (uvMax >= 8) constraints.push({ kind: "uv", action: "prepare", text: `UV very high (${Math.round(uvMax)}): cover up and seek shade` });
  const daylight = hours.every((h) => isDaylightAt(h.t + HOUR / 2, world.place));
  if (!daylight) constraints.push({ kind: "dark", action: "prepare", text: "Part of this is after dark: light and reflective gear" });

  let action: Action = worst.cls === "poor" ? "change-time-or-route" : worst.cls === "fair" ? "prepare" : "none";
  for (const c of constraints) action = worse(action, c.action);
  return { start, end, comfort: worst.cls, reasons, constraints, action, daylight };
}

/**
 * Best windows of `durationH` hours within [from, to). Ranking prefers windows with
 * no restricting constraint, then comfort, then daylight, then the earliest start.
 */
export function bestWindows(world: World, prefs: UserPrefs, from: number, to: number, durationH: number, limit = 3): ActivityWindow[] {
  const w = world.weather;
  if (!w) return [];
  const span = Math.max(1, Math.ceil(durationH));
  const hours = w.hourly.filter((p) => p.t >= from - HOUR + 1 && p.t < to);
  const candidates: { win: ActivityWindow; score: number }[] = [];
  for (let i = 0; i + span <= hours.length; i++) {
    const slice = hours.slice(i, i + span);
    const win = evaluateWindow(world, slice, prefs);
    if (!win || win.start < from - HOUR) continue;
    const restricting = win.constraints.some((c) => c.action === "avoid" || c.action === "change-time-or-route");
    const comfortRank = slice.reduce((s, h) => s + (hourComfort(h, prefs.thermal)?.rank ?? 0), 0) / span;
    const score = (restricting ? 0 : 100) + comfortRank * 10 + (win.daylight ? 5 : 0) - i * 0.01;
    candidates.push({ win, score });
  }
  candidates.sort((a, b) => b.score - a.score);
  const picked: ActivityWindow[] = [];
  for (const c of candidates) {
    // Keep picks at least two hours apart so the alternatives are real alternatives.
    if (picked.every((p) => Math.abs(p.start - c.win.start) >= 2 * HOUR)) picked.push(c.win);
    if (picked.length >= limit) break;
  }
  return picked.sort((a, b) => a.start - b.start);
}
