/**
 * The Today model: everything the Today screen shows, computed once from the
 * World, the user's preferences and the moment being looked at. Web and mobile
 * render the same model, so they cannot disagree.
 */
import { alertTray } from "./alerts.ts";
import type { AlertTray } from "./alerts.ts";
import { assess, leadFinding, sourceStatuses } from "./assess.ts";
import type { SourceStatus } from "./assess.ts";
import { clothingPlan, groupByClass } from "./clothing.ts";
import type { ClothingPlan, OutingContext } from "./clothing.ts";
import { condition } from "./conditions.ts";
import type { Condition } from "./conditions.ts";
import { sourceLine } from "./freshness.ts";
import type { SourceLine } from "./freshness.ts";
import { ACTION_RANK } from "./model.ts";
import type { ActivityKind, CurrentPoint, Finding, HourPoint, Intensity, UserPrefs, World } from "./model.ts";
import { sunPosition } from "./solar.ts";
import { DAY, fmtHour, HOUR, relativeDay } from "./time.ts";
import { fmtSpeed, fmtTemp } from "./units.ts";
import { bestWindows, sunOutlook } from "./windows.ts";
import type { ActivityWindow, SunOutlook } from "./windows.ts";
import { dayAt, dayLight, hoursBetween, hourIndexAt, hoursFrom } from "./wx.ts";

export interface OutingChoice {
  activity: ActivityKind;
  durationH: number;
}

export const ACTIVITY_PRESETS: Record<ActivityKind, { label: string; intensity: Intensity; setting: OutingContext["setting"]; icon: string }> = {
  errand: { label: "Errand", intensity: "easy", setting: "urban", icon: "bag" },
  commute: { label: "Commute", intensity: "easy", setting: "urban", icon: "commute" },
  walk: { label: "Walk", intensity: "easy", setting: "urban", icon: "walk" },
  hike: { label: "Hike", intensity: "moderate", setting: "trail", icon: "hike" },
  run: { label: "Run", intensity: "hard", setting: "urban", icon: "run" },
  cycle: { label: "Ride", intensity: "moderate", setting: "urban", icon: "bike" },
  "outdoor-work": { label: "Outdoor work", intensity: "moderate", setting: "urban", icon: "tool" },
  beach: { label: "Beach visit", intensity: "easy", setting: "coast", icon: "wave" },
  paddle: { label: "Paddle", intensity: "moderate", setting: "on-water", icon: "paddle" },
  event: { label: "Outdoor event", intensity: "rest", setting: "urban", icon: "event" },
};

export interface SkyState {
  /** Sun position at the moment shown. */
  elevation: number;
  azimuth: number;
  cloud: number;
  precip: "none" | "drizzle" | "rain" | "heavy" | "snow";
  fog: boolean;
  thunder: boolean;
  /** 0–1 smoke or haze, from PM2.5 when known. */
  haze: number;
  windKmh: number;
  waveM: number | null;
}

export interface TodayModel {
  at: number;
  isNow: boolean;
  hero: {
    place: string;
    tempC: number | null;
    feelsC: number | null;
    condition: Condition;
    highC: number | null;
    lowC: number | null;
    windKmh: number | null;
    gustKmh: number | null;
    humidity: number | null;
    pressureHpa: number | null;
    isDay: boolean;
    whenLabel: string;
  };
  sky: SkyState;
  source: SourceLine | null;
  tray: AlertTray;
  findings: Finding[];
  lead: Finding | null;
  brief: { headline: string; sentences: string[]; spoken: string };
  outing: OutingChoice;
  outingHours: HourPoint[];
  clothing: ClothingPlan | null;
  clothingGroups: ReturnType<typeof groupByClass> | null;
  windows: ActivityWindow[];
  sunToday: SunOutlook | null;
  sunTomorrow: SunOutlook | null;
  ribbon: HourPoint[];
  sources: SourceStatus[];
  /** Why the time shown is not "now", if it is not. */
  clockNote: string | null;
}

function precipKind(p: HourPoint | CurrentPoint): SkyState["precip"] {
  const c = condition(p.code);
  if (c.precip === "snow") return "snow";
  if (c.kind === "heavy-rain" || c.kind === "storm") return "heavy";
  if (c.kind === "rain" || c.kind === "freezing") return "rain";
  if (c.kind === "drizzle") return "drizzle";
  return "none";
}

/** PM2.5 → a 0–1 haze amount for the scene. Purely visual; the number is shown elsewhere. */
function hazeFrom(pm25: number | null): number {
  if (pm25 == null) return 0;
  return Math.max(0, Math.min(1, (pm25 - 12) / 120));
}

/** "a warm coat", "an insulated coat", "gloves", "sunglasses labeled UV400". */
function withArticle(label: string): string {
  const first = label.split(" ")[0] ?? "";
  if (first.endsWith("s") || first === "sunscreen") return label;
  return `${/^[aeiou]/.test(label) ? "an" : "a"} ${label}`;
}

function rainStart(hours: HourPoint[]): HourPoint | null {
  return hours.find((h) => (h.precipProb ?? 0) >= 50 || (h.precipMm ?? 0) >= 0.3) ?? null;
}
function rainEnd(hours: HourPoint[]): HourPoint | null {
  for (let i = 0; i + 2 < hours.length; i++) {
    const dry = [hours[i], hours[i + 1], hours[i + 2]].every((h) => h && (h.precipProb ?? 0) < 35 && (h.precipMm ?? 0) < 0.2);
    if (dry) return hours[i] as HourPoint;
  }
  return null;
}

function composeBrief(world: World, prefs: UserPrefs, at: number, here: HourPoint | CurrentPoint | null, clothing: ClothingPlan | null, lead: Finding | null): TodayModel["brief"] {
  const sys = prefs.units;
  const zone = world.place.zone;
  const w = world.weather;
  if (!w || !here) {
    const s = ["There is no forecast for this place right now, so there is no clothing or timing advice.", "Official alerts and saved checklists still work."];
    return { headline: "Forecast unavailable", sentences: s, spoken: s.join(" ") };
  }
  const c = condition(here.code);
  const sentences: string[] = [];
  const day = relativeDay(at, world.now, zone);
  const when = at === world.now || Math.abs(at - world.now) < HOUR ? "now" : `${day.toLowerCase()} at ${fmtHour(at, zone)}`;
  sentences.push(`${c.label} and ${fmtTemp(here.tempC, sys)} ${when === "now" ? "now" : when}${here.apparentC != null && Math.abs((here.apparentC ?? 0) - (here.tempC ?? 0)) >= 2 ? `; it feels like ${fmtTemp(here.apparentC, sys)}` : ""}.`);

  const ahead = hoursBetween(w, at, at + 18 * HOUR);
  const wetNow = (here.precipProb ?? 0) >= 50 || (here.precipMm ?? 0) >= 0.3;
  if (wetNow) {
    const end = rainEnd(ahead.slice(1));
    sentences.push(end ? `Rain eases around ${relativeDay(end.t, world.now, zone).toLowerCase()} ${fmtHour(end.t, zone)}.` : "Rain continues through the next 18 hours.");
  } else {
    const start = rainStart(ahead.slice(1));
    if (start) sentences.push(`Rain becomes likely around ${fmtHour(start.t, zone)}${relativeDay(start.t, world.now, zone) !== day ? ` ${relativeDay(start.t, world.now, zone).toLowerCase()}` : ""}.`);
    else sentences.push("No rain is expected in the next 18 hours.");
  }
  // Same 12-hour look-ahead the wind finding uses, so the two never quote different peaks.
  const gusty = hoursBetween(w, at, at + 12 * HOUR).filter((h) => (h.gustKmh ?? 0) >= 40);
  if (gusty.length) {
    const peak = gusty.reduce((a, b) => ((b.gustKmh ?? 0) > (a.gustKmh ?? 0) ? b : a));
    sentences.push(`Gusts build to ${fmtSpeed(peak.gustKmh, sys)} around ${fmtHour(peak.t, zone)} ${relativeDay(peak.t, world.now, zone).toLowerCase()}.`);
  }

  if (clothing) {
    const groups = groupByClass(clothing.items);
    const wear = groups.wear
      .filter((i) => i.group !== "Feet" && i.id !== "base" && i.id !== "sunscreen")
      .slice(0, 3)
      .map((i) => withArticle(i.label.charAt(0).toLowerCase() + i.label.slice(1)));
    const umb = clothing.umbrella;
    const parts: string[] = [];
    if (wear.length) parts.push(`Wear ${wear.length === 1 ? wear[0] : `${wear.slice(0, -1).join(", ")} and ${wear[wear.length - 1]}`}`);
    if (umb.cls === "carry") parts.push("bring the umbrella");
    else if (umb.cls === "not-suitable") parts.push("skip the umbrella");
    if (parts.length) sentences.push(`${parts.join("; ")}.`.replace(/^./, (ch) => ch.toUpperCase()));
    if (clothing.returnNote) sentences.push(clothing.returnNote);
  }
  // The lead finding gets the last word, unless the brief has already said it (wind).
  if (lead && lead.dimension !== "comfort" && !(lead.dimension === "wind" && gusty.length)) sentences.push(`Heads-up: ${lead.headline}.`);

  const headline =
    lead && ACTION_RANK[lead.action] >= ACTION_RANK["change-time-or-route"]
      ? lead.headline
      : wetNow
        ? "A wet one"
        : gusty.length
          ? "Wind on the way"
          : c.kind === "clear" || c.kind === "partly"
            ? "A good day to be out"
            : "Quiet for now";
  return { headline, sentences, spoken: sentences.join(" ") };
}

/**
 * The next 48 hours. The first cell is "now": when the provider's current
 * conditions are recent they replace the hourly forecast for that cell, so the
 * ribbon and the hero never disagree about the present.
 */
function ribbonFrom(w: NonNullable<World["weather"]>, now: number): HourPoint[] {
  const hours = hoursFrom(w, now, 48);
  const first = hours[0];
  if (!first || Math.abs(w.current.t - now) >= 90 * 60_000) return hours;
  const c = w.current;
  return [
    {
      ...first,
      tempC: c.tempC ?? first.tempC,
      apparentC: c.apparentC ?? first.apparentC,
      humidity: c.humidity ?? first.humidity,
      code: c.code ?? first.code,
      cloud: c.cloud ?? first.cloud,
      windKmh: c.windKmh ?? first.windKmh,
      gustKmh: c.gustKmh ?? first.gustKmh,
    },
    ...hours.slice(1),
  ];
}

export interface TodayOptions {
  /** The hour being looked at. Defaults to now. */
  at?: number;
  outing?: OutingChoice;
}

export function todayModel(world: World, prefs: UserPrefs, opts: TodayOptions = {}): TodayModel {
  const { place } = world;
  const zone = place.zone;
  const w = world.weather;
  const outing = opts.outing ?? { activity: "walk" as const, durationH: 1 };
  const at = opts.at ?? world.now;
  const isNow = Math.abs(at - world.now) < 30 * 60_000;

  const idx = w ? hourIndexAt(w, at) : -1;
  const hour = w && idx >= 0 ? (w.hourly[idx] as HourPoint) : null;
  // "Now" uses the provider's current conditions when the snapshot is recent; otherwise the hourly point.
  const currentIsUsable = w != null && isNow && Math.abs(w.current.t - world.now) < 90 * 60_000;
  const here: HourPoint | CurrentPoint | null = currentIsUsable ? (w as NonNullable<typeof w>).current : hour;
  const day = w ? dayAt(w, at, place) : null;

  const sunPos = sunPosition(at, place.lat, place.lon);
  const airNow = world.air?.hourly.find((a) => a.t <= at && at < a.t + HOUR) ?? world.air?.current ?? null;
  const cond = condition(here?.code);
  const sky: SkyState = {
    elevation: sunPos.elevation,
    azimuth: sunPos.azimuth,
    cloud: here?.cloud ?? (cond.kind === "clear" ? 10 : cond.kind === "partly" ? 45 : 90),
    precip: here ? precipKind(here) : "none",
    fog: cond.kind === "fog",
    thunder: cond.thunder,
    haze: hazeFrom(airNow?.pm25 ?? null),
    windKmh: here?.windKmh ?? 0,
    waveM: world.marine?.current.waveHeightM ?? null,
  };

  const preset = ACTIVITY_PRESETS[outing.activity];
  const outingHours = w ? hoursFrom(w, at, Math.max(1, Math.ceil(outing.durationH))) : [];
  const ctx: OutingContext = { activity: outing.activity, intensity: preset.intensity, setting: place.coastal && outing.activity === "beach" ? "coast" : preset.setting, place, prefs };
  const clothing = outingHours.length ? clothingPlan(outingHours, ctx) : null;

  const findings = assess(world, prefs, { at });
  const lead = leadFinding(findings);
  const tray = alertTray(world.alerts, world.now);

  const dayStart = w ? (dayAt(w, at, place)?.t ?? null) : null;
  const todayHours = w && dayStart != null ? hoursBetween(w, Math.max(dayStart, world.now), dayStart + DAY) : [];
  const tomorrowHours = w && dayStart != null ? hoursBetween(w, dayStart + DAY, dayStart + 2 * DAY) : [];

  const dl = dayLight(w, at, place);
  const isDay = dl.sunrise != null && dl.sunset != null ? at >= dl.sunrise && at < dl.sunset : sunPos.elevation > -0.833;

  let clockNote: string | null = null;
  if (world.demo) clockNote = world.demo.note;
  else if (world.recorded) clockNote = world.recorded.reason;

  return {
    at,
    isNow,
    hero: {
      place: place.name,
      tempC: here?.tempC ?? null,
      feelsC: here?.apparentC ?? null,
      condition: cond,
      highC: day?.tMaxC ?? null,
      lowC: day?.tMinC ?? null,
      windKmh: here?.windKmh ?? null,
      gustKmh: here?.gustKmh ?? null,
      humidity: here?.humidity ?? null,
      pressureHpa: currentIsUsable ? (w as NonNullable<typeof w>).current.pressureHpa : null,
      isDay,
      whenLabel: isNow ? "Now" : `${relativeDay(at, world.now, zone)} ${fmtHour(at, zone)}`,
    },
    sky,
    source: w ? sourceLine(w.prov, world.now, zone) : null,
    tray,
    findings,
    lead,
    brief: composeBrief(world, prefs, at, here, clothing, lead),
    outing,
    outingHours,
    clothing,
    clothingGroups: clothing ? groupByClass(clothing.items) : null,
    windows: w ? bestWindows(world, prefs, world.now, world.now + 36 * HOUR, outing.durationH, 3) : [],
    sunToday: todayHours.length ? sunOutlook(todayHours, place) : null,
    sunTomorrow: tomorrowHours.length ? sunOutlook(tomorrowHours, place) : null,
    ribbon: w ? ribbonFrom(w, world.now) : [],
    sources: sourceStatuses(world),
    clockNote,
  };
}
