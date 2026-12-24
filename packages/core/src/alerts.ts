/**
 * Official alerts. The issuer's event name, area, times and instructions are kept
 * exactly as issued. Rule R-ALERT-1: an alert outranks comfort and is never
 * downgraded, summarized away, or hidden behind a pleasant scene.
 */
import type { AlertSet, AlertSeverity, OfficialAlert } from "./model.ts";
import { fmtAge } from "./time.ts";
import { freshness } from "./freshness.ts";

export function alertWindowOverlap(a: OfficialAlert, start: number, end: number): boolean {
  const from = a.onset ?? a.sent ?? -Infinity;
  const to = a.ends ?? a.expires ?? Infinity;
  return from < end && to > start;
}

export type AlertState = "upcoming" | "active" | "ended";

export function alertState(a: OfficialAlert, now: number): AlertState {
  const from = a.onset ?? a.sent ?? -Infinity;
  const to = a.ends ?? a.expires ?? Infinity;
  if (now < from) return "upcoming";
  if (now >= to) return "ended";
  return "active";
}

const SEVERITY_RANK: Record<AlertSeverity, number> = { Extreme: 4, Severe: 3, Moderate: 2, Minor: 1, Unknown: 0 };
export const severityRank = (s: AlertSeverity): number => SEVERITY_RANK[s];

export function sortAlerts(alerts: OfficialAlert[], now: number): OfficialAlert[] {
  const stateRank = { active: 2, upcoming: 1, ended: 0 } as const;
  return [...alerts].sort((a, b) => {
    const s = stateRank[alertState(b, now)] - stateRank[alertState(a, now)];
    if (s !== 0) return s;
    const v = severityRank(b.severity) - severityRank(a.severity);
    if (v !== 0) return v;
    return (a.onset ?? 0) - (b.onset ?? 0);
  });
}

export type HazardDomain = "wind" | "flood" | "coast" | "winter" | "heat" | "cold" | "air" | "fire" | "fog" | "thunder" | "tsunami" | "other";

export interface EventMeta {
  domain: HazardDomain;
  icon: string;
  /** What this event bears on. The scope shown beside the alert. */
  scope: string;
}

const EVENT_RULES: [RegExp, EventMeta][] = [
  [/tsunami/i, { domain: "tsunami", icon: "wave", scope: "Everyone near the shore: follow official evacuation directions" }],
  [/tornado|severe thunderstorm|special marine/i, { domain: "thunder", icon: "storm", scope: "Everyone outdoors in the area" }],
  [/high surf|beach hazard|sneaker|rip current/i, { domain: "coast", icon: "wave", scope: "Beaches, jetties, rocks and the surf zone" }],
  [/coastal flood|storm surge|lakeshore flood/i, { domain: "coast", icon: "flood", scope: "Low-lying areas near bays, sloughs and the shore" }],
  [/flash flood|flood/i, { domain: "flood", icon: "flood", scope: "Low crossings, streams and flood-prone roads" }],
  [/small craft|gale|storm warning|hazardous seas|marine/i, { domain: "coast", icon: "wave", scope: "Boating and paddling" }],
  [/wind/i, { domain: "wind", icon: "wind", scope: "Open and wooded areas, bridges, and driving high-profile vehicles" }],
  [/blizzard|winter|snow|ice storm|freezing rain|sleet/i, { domain: "winter", icon: "snow", scope: "Travel and time outdoors" }],
  [/freeze|frost|cold|wind chill/i, { domain: "cold", icon: "thermo-cold", scope: "Time outdoors, pipes, plants and pets" }],
  [/heat/i, { domain: "heat", icon: "thermo-hot", scope: "Exertion and time in the sun" }],
  [/air quality|smoke|dust|ashfall/i, { domain: "air", icon: "smoke", scope: "Breathing outdoors, especially during exertion" }],
  [/red flag|fire weather|evacuation|fire warning/i, { domain: "fire", icon: "fire", scope: "Outdoor burning, and travel near fire areas" }],
  [/fog/i, { domain: "fog", icon: "fog", scope: "Driving and being seen on the road" }],
];

export function eventMeta(event: string): EventMeta {
  for (const [re, meta] of EVENT_RULES) if (re.test(event)) return meta;
  return { domain: "other", icon: "alert", scope: "See the issuer's text for who is affected" };
}

export interface AlertPart {
  label: string;
  text: string;
}

/**
 * NWS descriptions use "* WHAT...text" bullets. Split them into labeled parts for
 * readability. The text itself is untouched and is always rendered as plain text.
 */
export function alertParts(description: string): AlertPart[] {
  const cleaned = description.replace(/\r/g, "");
  const chunks = cleaned.split(/\n?\*\s+/).map((s) => s.trim()).filter(Boolean);
  const parts: AlertPart[] = [];
  for (const chunk of chunks) {
    const m = /^([A-Z][A-Z ]{2,30})\.\.\.([\s\S]*)$/.exec(chunk);
    if (m) {
      const label = (m[1] as string).trim();
      parts.push({ label: label.charAt(0) + label.slice(1).toLowerCase(), text: (m[2] as string).replace(/\n(?!\n)/g, " ").trim() });
    } else {
      parts.push({ label: "", text: chunk.replace(/\n(?!\n)/g, " ").trim() });
    }
  }
  return parts;
}

export interface AlertTray {
  /** What the tray shows at the top of Today. */
  level: "severe" | "warning" | "notice" | "none-found" | "unknown";
  headline: string;
  detail: string;
  active: OfficialAlert[];
  upcoming: OfficialAlert[];
  /** True when the last check is old enough that new alerts may exist. */
  stale: boolean;
}

export function alertTray(set: AlertSet, now: number): AlertTray {
  if (set.coverage !== "available" && set.coverage !== "stale") {
    return {
      level: "unknown",
      headline: "Official alerts could not be checked",
      detail: set.reason ?? "No alert source answered. This is not the same as no alerts.",
      active: [],
      upcoming: [],
      stale: true,
    };
  }
  const checkedAt = set.prov?.retrievedAt ?? null;
  const stale = checkedAt == null || freshness("official-notice", checkedAt, now) === "stale";
  const sorted = sortAlerts(set.alerts, now);
  const active = sorted.filter((a) => alertState(a, now) === "active");
  const upcoming = sorted.filter((a) => alertState(a, now) === "upcoming");
  const ago = checkedAt != null ? fmtAge(checkedAt, now) : "at an unknown time";
  const staleNote = stale ? ` Last checked ${ago}; newer alerts may exist.` : "";
  const top = active[0] ?? upcoming[0];
  if (!top) {
    return {
      level: stale ? "unknown" : "none-found",
      headline: stale ? "Alert status not confirmed" : "No official alerts found",
      detail: stale
        ? `The last check (${ago}) found none in effect now. It has not been refreshed since, so this is not confirmed.`
        : `Checked ${ago}: ${set.scope}. No alert does not mean no hazard.`,
      active,
      upcoming,
      stale,
    };
  }
  const rank = severityRank(top.severity);
  const level = rank >= 3 ? "severe" : rank === 2 ? "warning" : "notice";
  const count = active.length + upcoming.length;
  return {
    level,
    headline: active.length ? top.event : `${top.event} starts later`,
    detail: `${count === 1 ? "1 official alert" : `${count} official alerts`} for ${top.areaDesc.split(";")[0]?.trim() ?? "this area"}.${staleNote}`,
    active,
    upcoming,
    stale,
  };
}
