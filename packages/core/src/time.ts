/**
 * Time helpers. Instants are epoch milliseconds (UTC). Display always uses the
 * PLACE's time zone, never the device's, so a forecast for Canby reads the same
 * from a phone in another zone. IANA zones go through Intl (correct across DST);
 * a fixed UTC offset is the fallback when Intl lacks the zone.
 */

export interface Zone {
  /** IANA name, e.g. "America/Los_Angeles". */
  tz: string;
  /** Offset reported by the provider at fetch time, seconds east of UTC. */
  fallbackOffsetSec: number;
}

export interface LocalParts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  weekday: number; // 0 = Sunday
}

const MS_HOUR = 3_600_000;
export const HOUR = MS_HOUR;
export const DAY = 24 * MS_HOUR;

const fmtCache = new Map<string, Intl.DateTimeFormat | null>();

function partsFormatter(tz: string): Intl.DateTimeFormat | null {
  if (fmtCache.has(tz)) return fmtCache.get(tz) ?? null;
  let f: Intl.DateTimeFormat | null = null;
  try {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      weekday: "short",
    });
  } catch {
    f = null;
  }
  fmtCache.set(tz, f);
  return f;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fixedParts(t: number, offsetSec: number): LocalParts {
  const d = new Date(t + offsetSec * 1000);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    weekday: d.getUTCDay(),
  };
}

export function localParts(t: number, zone: Zone): LocalParts {
  const f = partsFormatter(zone.tz);
  if (!f) return fixedParts(t, zone.fallbackOffsetSec);
  try {
    const out: Record<string, string> = {};
    for (const p of f.formatToParts(new Date(t))) out[p.type] = p.value;
    const weekday = WEEKDAYS.indexOf(out.weekday ?? "");
    const hour = Number(out.hour);
    if (weekday < 0 || Number.isNaN(hour)) return fixedParts(t, zone.fallbackOffsetSec);
    return {
      year: Number(out.year),
      month: Number(out.month),
      day: Number(out.day),
      hour: hour === 24 ? 0 : hour,
      minute: Number(out.minute),
      weekday,
    };
  } catch {
    return fixedParts(t, zone.fallbackOffsetSec);
  }
}

/** Offset (seconds east of UTC) in effect at instant t for the zone. */
export function offsetAt(t: number, zone: Zone): number {
  const p = localParts(t, zone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
  const truncated = Math.floor(t / 60_000) * 60_000;
  return Math.round((asUtc - truncated) / 1000);
}

/** Epoch ms of local midnight that starts the local day containing t. */
export function startOfLocalDay(t: number, zone: Zone): number {
  const p = localParts(t, zone);
  const guess = Date.UTC(p.year, p.month - 1, p.day) - offsetAt(t, zone) * 1000;
  // Across a DST change the offset at midnight can differ from the offset at t.
  const p2 = localParts(guess, zone);
  if (p2.hour === 0 && p2.day === p.day) return guess;
  const corrected = Date.UTC(p.year, p.month - 1, p.day) - offsetAt(guess, zone) * 1000;
  return corrected;
}

export function sameLocalDay(a: number, b: number, zone: Zone): boolean {
  const pa = localParts(a, zone);
  const pb = localParts(b, zone);
  return pa.year === pb.year && pa.month === pb.month && pa.day === pb.day;
}

/** "6 PM" */
export function fmtHour(t: number, zone: Zone): string {
  const { hour } = localParts(t, zone);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${hour < 12 ? "AM" : "PM"}`;
}

/** "6:05 PM" */
export function fmtClock(t: number, zone: Zone): string {
  const { hour, minute } = localParts(t, zone);
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
}

/** "Thu" */
export function fmtWeekday(t: number, zone: Zone, long = false): string {
  const { weekday } = localParts(t, zone);
  return (long ? WEEKDAYS_LONG : WEEKDAYS)[weekday] as string;
}

/** "Dec 24" */
export function fmtMonthDay(t: number, zone: Zone): string {
  const p = localParts(t, zone);
  return `${MONTHS[p.month - 1]} ${p.day}`;
}

/** "Thu, Dec 24, 6:05 PM" */
export function fmtDateTime(t: number, zone: Zone): string {
  return `${fmtWeekday(t, zone)}, ${fmtMonthDay(t, zone)}, ${fmtClock(t, zone)}`;
}

/** "Today", "Tomorrow", or the weekday, relative to `now` in the place's zone. */
export function relativeDay(t: number, now: number, zone: Zone): string {
  const d0 = startOfLocalDay(now, zone);
  const d = startOfLocalDay(t, zone);
  const diff = Math.round((d - d0) / DAY);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  return fmtWeekday(t, zone, true);
}

/** "6–9 PM", "11 AM–2 PM" */
export function fmtHourRange(start: number, end: number, zone: Zone): string {
  const a = localParts(start, zone);
  const b = localParts(end, zone);
  const h = (x: number) => (x % 12 === 0 ? 12 : x % 12);
  const am = (x: number) => (x < 12 ? "AM" : "PM");
  if (am(a.hour) === am(b.hour)) return `${h(a.hour)}–${h(b.hour)} ${am(b.hour)}`;
  return `${h(a.hour)} ${am(a.hour)}–${h(b.hour)} ${am(b.hour)}`;
}

/** "12 min ago", "3 h ago", "2 days ago". Future instants read "in …". */
export function fmtAge(then: number, now: number): string {
  const diff = now - then;
  const abs = Math.abs(diff);
  const text =
    abs < 90_000
      ? "1 min"
      : abs < MS_HOUR
        ? `${Math.round(abs / 60_000)} min`
        : abs < 36 * MS_HOUR
          ? `${Math.round(abs / MS_HOUR)} h`
          : `${Math.round(abs / DAY)} days`;
  if (abs < 45_000) return "just now";
  return diff >= 0 ? `${text} ago` : `in ${text}`;
}

/** Epoch ms for a wall-clock time in the zone (e.g. a tide table's "2026-12-24 11:39"). */
export function fromLocal(year: number, month: number, day: number, hour: number, minute: number, zone: Zone): number {
  const asUtc = Date.UTC(year, month - 1, day, hour, minute);
  let t = asUtc - zone.fallbackOffsetSec * 1000;
  // Two passes settle the offset on either side of a DST change.
  for (let i = 0; i < 2; i++) t = asUtc - offsetAt(t, zone) * 1000;
  return t;
}

export function parseIso(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
}
