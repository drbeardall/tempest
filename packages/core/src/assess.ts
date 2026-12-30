/**
 * Findings: one per dimension, reported side by side.
 *
 * There is no overall score. A comfortable afternoon never cancels a warning,
 * and a missing source is reported as "cannot assess", never as reassurance.
 * Findings are ordered by how much they should change what you do.
 */
import { airFinding } from "./air.ts";
import { alertState, alertTray, eventMeta } from "./alerts.ts";
import { coastFinding } from "./coast.ts";
import { condition } from "./conditions.ts";
import { provenanceFreshness } from "./freshness.ts";
import { ACTION_RANK } from "./model.ts";
import type { Action, Coverage, Finding, HourPoint, Provenance, UserPrefs, World } from "./model.ts";
import { fmtClock, fmtHour, fmtHourRange, HOUR, relativeDay } from "./time.ts";
import { fmtSpeed, fmtTemp } from "./units.ts";
import { waterFinding } from "./water.ts";
import { hourComfort, sunOutlook } from "./windows.ts";
import { dayLight, hoursBetween, hourIndexAt, isDaylightAt, maxOf } from "./wx.ts";
import { startOfLocalDay, DAY } from "./time.ts";

export const UV_BANDS: { max: number; label: string; advice: string; action: Action }[] = [
  { max: 2, label: "Low", advice: "Little protection needed. Sunglasses help on bright days; water, sand and snow reflect UV.", action: "none" },
  { max: 5, label: "Moderate", advice: "Seek shade near midday. Hat, UV-blocking sunglasses and SPF 30+ sunscreen.", action: "prepare" },
  { max: 7, label: "High", advice: "Protection needed: shade, long sleeves, a wide-brimmed hat, UV-blocking sunglasses, SPF 30+ sunscreen.", action: "prepare" },
  { max: 10, label: "Very high", advice: "Take extra care: limit midday sun, cover up, and reapply sunscreen every 2 hours.", action: "extra-caution" },
  { max: 99, label: "Extreme", advice: "Avoid midday sun. Shade, full coverage and sunscreen are all needed.", action: "extra-caution" },
];

export function uvBand(uv: number) {
  const v = Math.max(0, Math.round(uv));
  return UV_BANDS.find((b) => v <= b.max) ?? (UV_BANDS[UV_BANDS.length - 1] as (typeof UV_BANDS)[number]);
}

function alertAction(level: ReturnType<typeof alertTray>["level"]): Action {
  return level === "severe" ? "avoid" : level === "warning" ? "change-time-or-route" : level === "notice" ? "extra-caution" : level === "unknown" ? "cannot-assess" : "none";
}

export interface AssessOptions {
  /** The moment being looked at (now, or the hour the user scrubbed to). */
  at: number;
  /** Hours ahead to consider for wind, heat and cold. */
  horizonH?: number;
}

export function assess(world: World, prefs: UserPrefs, opts: AssessOptions): Finding[] {
  const out: Finding[] = [];
  const { place } = world;
  const zone = place.zone;
  const sys = prefs.units;
  const weatherState = currentCoverage(world.weatherCoverage, world.weather?.prov, world.now);
  const w = weatherState === "available" ? world.weather : null;
  const horizon = (opts.horizonH ?? 12) * HOUR;

  /* official alerts: always first in rank, never softened */
  const tray = alertTray(world.alerts, world.now);
  const lead = tray.active[0] ?? tray.upcoming[0];
  out.push({
    id: "alerts",
    dimension: "official-alerts",
    action: alertAction(tray.level),
    headline: tray.headline,
    detail: tray.detail,
    trigger: lead ? `${lead.senderName}: ${lead.event}` : world.alerts.scope,
    scope: lead ? eventMeta(lead.event).scope : "This location",
    evidence: world.alerts.prov ? [{ id: world.alerts.prov.sourceId, label: world.alerts.prov.sourceName, kind: "official-notice", at: world.alerts.prov.retrievedAt }] : [],
    missing: tray.level === "unknown" ? ["A current alert check"] : [],
    ruleId: "R-ALERT-1",
    from: lead?.onset ?? null,
    to: lead?.ends ?? null,
  });

  if (!w) {
    out.push({
      id: "weather",
      dimension: "data",
      action: "cannot-assess",
      headline: world.weather ? "Weather needs an update" : "No current forecast for this place",
      detail: world.weather ? "The forecast is stale or its latest refresh failed. Its original timestamps remain visible, but current conditions and activity guidance cannot be confirmed." : "Current weather information is unavailable, so comfort, sun, wind and weather-based clothing advice cannot be confirmed.",
      trigger: "Weather data missing",
      scope: "Comfort, sun, wind, clothing",
      evidence: [],
      missing: ["Hourly forecast"],
      ruleId: "R-ALERT-1",
    });
  } else {
    const idx = hourIndexAt(w, opts.at);
    const here: HourPoint | undefined = idx >= 0 ? w.hourly[idx] : undefined;
    const ahead = hoursBetween(w, opts.at, opts.at + horizon);
    const wxEvidence = [{ id: w.prov.sourceId, label: w.prov.sourceName, kind: w.prov.kind, at: w.prov.retrievedAt }];

    /* comfort */
    const comfort = here ? hourComfort(here, prefs.thermal) : null;
    if (here && comfort) {
      out.push({
        id: "comfort",
        dimension: "comfort",
        action: comfort.cls === "poor" ? "change-time-or-route" : comfort.cls === "fair" ? "prepare" : "none",
        headline: comfort.cls === "good" ? "Comfortable for a walk" : comfort.cls === "fair" ? `Manageable: ${comfort.reasons.join(", ")}` : `Uncomfortable: ${comfort.reasons.join(", ")}`,
        detail: `Feels like ${fmtTemp(here.apparentC ?? here.tempC, sys)}${here.gustKmh != null ? `, gusts ${fmtSpeed(here.gustKmh, sys)}` : ""}${here.precipProb != null ? `, ${Math.round(here.precipProb)}% chance of rain` : ""}. Comfort is about how it feels, not whether it is hazardous.`,
        trigger: `Forecast for ${fmtHour(here.t, zone)}`,
        scope: "Walking at an easy pace",
        evidence: [...wxEvidence, { id: "H-COMFORT-1", label: "Comfort bands (heuristic)", kind: "heuristic" }],
        missing: [],
        ruleId: "H-COMFORT-1",
      });
    } else {
      out.push({ id: "comfort", dimension: "comfort", action: "cannot-assess", headline: "No forecast for this hour", detail: "The forecast does not cover the selected time.", trigger: "Outside forecast range", scope: "Comfort", evidence: wxEvidence, missing: ["Hourly forecast for this time"], ruleId: "H-COMFORT-1" });
    }

    /* wind */
    const gustMax = maxOf(ahead, (p) => p.gustKmh);
    if (gustMax != null && gustMax >= 40) {
      const peak = ahead.find((p) => p.gustKmh === gustMax) as HourPoint;
      const strong = gustMax >= 60;
      out.push({
        id: "wind",
        dimension: "wind",
        action: strong ? "extra-caution" : "prepare",
        headline: `Gusts to ${fmtSpeed(gustMax, sys)}`,
        detail: strong
          ? "Strong enough to bring down limbs and push you around on exposed ground. Stay out of the woods and off ridges while it blows, and secure loose things at home."
          : "Enough to make an umbrella useless and a ridge unpleasant. A wind shell helps.",
        trigger: `Peak around ${relativeDay(peak.t, world.now, zone).toLowerCase()} ${fmtHour(peak.t, zone)}`,
        scope: "Wooded and exposed areas",
        evidence: wxEvidence,
        missing: [],
        ruleId: "H-COMFORT-1",
        from: peak.t,
        to: peak.t + HOUR,
      });
    }

    /* heat and cold (apparent temperature; this is not WBGT) */
    const feelsMax = maxOf(ahead, (p) => p.apparentC);
    const feelsMin = ahead.length ? Math.min(...ahead.map((p) => p.apparentC ?? 99)) : null;
    if (feelsMax != null && feelsMax >= 32) {
      out.push({
        id: "heat",
        dimension: "heat-cold",
        action: feelsMax >= 39 ? "change-time-or-route" : "extra-caution",
        headline: `Feels like ${fmtTemp(feelsMax, sys)} at the hottest`,
        detail: "Plan effort for the cooler hours, rest in shade, and know the signs of heat illness. This is an apparent temperature from the forecast, not a wet-bulb globe temperature measured on site.",
        trigger: "Forecast apparent temperature",
        scope: "Exertion outdoors",
        evidence: [...wxEvidence, { id: "S21", label: "NIOSH heat illness", kind: "guidance" }],
        missing: ["WBGT (not available from this provider)", "Your heat acclimatization"],
        ruleId: "H-COMFORT-1",
      });
    } else if (feelsMin != null && feelsMin <= -7) {
      out.push({
        id: "cold",
        dimension: "heat-cold",
        action: feelsMin <= -18 ? "change-time-or-route" : "extra-caution",
        headline: `Feels like ${fmtTemp(feelsMin, sys)} at the coldest`,
        detail: "Cover skin, keep dry, and watch for numbness or waxy-looking skin. Shivering, fumbling hands and slurred speech are warning signs of hypothermia.",
        trigger: "Forecast apparent temperature",
        scope: "Time outdoors",
        evidence: [...wxEvidence, { id: "S49", label: "CDC hypothermia", kind: "guidance" }, { id: "S50", label: "CDC frostbite", kind: "guidance" }],
        missing: [],
        ruleId: "H-COMFORT-1",
      });
    }

    /* thunder */
    const thunder = ahead.find((p) => condition(p.code).thunder);
    if (thunder) {
      out.push({
        id: "thunder",
        dimension: "official-alerts",
        action: "avoid",
        headline: "Thunderstorms in the forecast",
        detail: "Be inside an enclosed building or a hard-top vehicle. An umbrella, tent or picnic shelter is not shelter. Wait 30 minutes after the last thunder.",
        trigger: `Around ${relativeDay(thunder.t, world.now, zone).toLowerCase()} ${fmtHour(thunder.t, zone)}`,
        scope: "Being outdoors, especially on open or high ground and water",
        evidence: [...wxEvidence, { id: "S37", label: "NPS lightning safety", kind: "guidance" }],
        missing: [],
        ruleId: "R-LIGHTNING-1",
        from: thunder.t,
        to: thunder.t + HOUR,
      });
    }

    /* sun: availability only. UV is its own row. */
    const dayStart = startOfLocalDay(opts.at, zone);
    const dayHours = hoursBetween(w, Math.max(dayStart, opts.at), dayStart + DAY);
    const sun = sunOutlook(dayHours, place);
    const today = relativeDay(opts.at, world.now, zone).toLowerCase();
    if (sun.daylightHours === 0) {
      const next = dayLight(w, opts.at + DAY, place);
      out.push({ id: "sun", dimension: "sun", action: "none", headline: "No daylight left today", detail: next.sunrise ? `Sunrise ${fmtClock(next.sunrise, zone)} tomorrow.` : "", trigger: "After sunset", scope: "Sunshine", evidence: wxEvidence, missing: [], ruleId: "H-SUN-1" });
    } else if (sun.missing) {
      out.push({ id: "sun", dimension: "sun", action: "cannot-assess", headline: "Sun outlook unavailable", detail: "No cloud-cover forecast for the daylight hours.", trigger: "Cloud cover missing", scope: "Sunshine", evidence: wxEvidence, missing: ["Cloud cover"], ruleId: "H-SUN-1" });
    } else if (sun.windows.length === 0) {
      out.push({ id: "sun", dimension: "sun", action: "none", headline: `No sun window ${today}`, detail: `Cloud cover stays at ${sun.minCloud ?? "—"}% or more through the daylight hours.`, trigger: "Forecast cloud cover", scope: "Sunshine", evidence: [...wxEvidence, { id: "H-SUN-1", label: "Sun likelihood (heuristic)", kind: "heuristic" }], missing: [], ruleId: "H-SUN-1" });
    } else {
      const best = sun.windows.reduce((a, b) => (b.end - b.start > a.end - a.start ? b : a));
      out.push({
        id: "sun",
        dimension: "sun",
        action: "none",
        headline: `Sun ${best.chance === "likely" ? "likely" : "possible"} ${fmtHourRange(best.start, best.end, zone)}`,
        detail: `Cloud cover ${best.cloudRange[0]}–${best.cloudRange[1]}% in that window. This says how much sun to expect, not how much is good for you.`,
        trigger: "Forecast cloud cover and rain chance",
        scope: `Sunshine ${today}`,
        evidence: [...wxEvidence, { id: "H-SUN-1", label: "Sun likelihood (heuristic)", kind: "heuristic" }],
        missing: [],
        ruleId: "H-SUN-1",
        from: best.start,
        to: best.end,
      });
    }

    /* UV: independent of temperature and of comfort */
    const uvNow = here?.uv ?? null;
    const uvMax = maxOf(dayHours, (p) => p.uv);
    if (uvMax == null) {
      out.push({ id: "uv", dimension: "uv", action: "cannot-assess", headline: "UV forecast unavailable", detail: "A gap, not a low reading.", trigger: "UV missing", scope: "Skin and eyes", evidence: wxEvidence, missing: ["UV index"], ruleId: "H-SUN-1" });
    } else {
      const band = uvBand(uvMax);
      out.push({
        id: "uv",
        dimension: "uv",
        action: band.action,
        headline: `UV ${Math.round(uvMax)} · ${band.label}${uvNow != null && Math.round(uvNow) !== Math.round(uvMax) ? ` (now ${Math.round(uvNow)})` : ""}`,
        detail: band.advice,
        trigger: `Peak UV index for the rest of ${today}`,
        scope: "Skin and eyes",
        evidence: [...wxEvidence, { id: "S48", label: "EPA UV index scale", kind: "guidance" }, { id: "S11", label: "AAD sunscreen", kind: "guidance" }],
        missing: [],
        ruleId: "H-SUN-1",
      });
    }

    /* daylight */
    const dl = dayLight(w, opts.at, place);
    if (dl.sunset != null && dl.sunrise != null) {
      const up = isDaylightAt(opts.at, place);
      const left = (dl.sunset - opts.at) / HOUR;
      out.push({
        id: "daylight",
        dimension: "daylight",
        action: !up || left < 1.5 ? "prepare" : "none",
        headline: up ? `Sunset ${fmtClock(dl.sunset, zone)}` : opts.at < dl.sunrise ? `Dark until ${fmtClock(dl.sunrise, zone)}` : "Dark now",
        detail: up
          ? left < 1.5
            ? "Less than an hour and a half of daylight left. Carry a light if you'll be out past sunset."
            : `About ${Math.floor(left)} h ${Math.round((left % 1) * 60)} min of daylight left.`
          : "Carry a light and wear something reflective. Being lit does not guarantee a driver sees you.",
        trigger: dl.basis === "provider" ? "Provider sunrise and sunset" : "Computed from the sun's position",
        scope: "Being seen, and finding your way",
        evidence: [{ id: dl.basis === "provider" ? w.prov.sourceId : "calc", label: dl.basis === "provider" ? w.prov.sourceName : "Local astronomy", kind: dl.basis === "provider" ? "forecast" : "calculation" }],
        missing: [],
        ruleId: "H-SUN-1",
      });
    }
  }

  /* air */
  out.push(airFinding(world.air, currentCoverage(world.airCoverage, world.air?.prov, world.now), prefs.airSensitive));

  /* coast and water contact, only where they apply */
  const coast = coastFinding(world, prefs);
  if (coast) {
    out.push(coast);
    out.push(waterFinding(world.water, "water-contact"));
  }

  /* data completeness */
  out.push(dataFinding(world));

  return out.sort((a, b) => ACTION_RANK[b.action] - ACTION_RANK[a.action] || DIM_ORDER.indexOf(a.dimension) - DIM_ORDER.indexOf(b.dimension));
}

const DIM_ORDER: Finding["dimension"][] = ["official-alerts", "coast", "water", "air", "heat-cold", "wind", "comfort", "uv", "sun", "daylight", "data"];

export interface SourceStatus {
  label: string;
  coverage: Coverage;
  note: string;
}

function currentCoverage(coverage: Coverage, prov: Provenance | null | undefined, now: number): Coverage {
  return coverage === "available" && prov && provenanceFreshness(prov, now) === "stale" ? "stale" : coverage;
}

export function sourceStatuses(world: World): SourceStatus[] {
  const wx = world.weather;
  const list: SourceStatus[] = [
    { label: "Weather forecast", coverage: currentCoverage(world.weatherCoverage, wx?.prov, world.now), note: wx ? `${wx.prov.sourceName}` : "No data" },
    { label: "Official alerts", coverage: currentCoverage(world.alerts.coverage, world.alerts.prov, world.now), note: world.alerts.reason ?? world.alerts.prov?.sourceName ?? "No data" },
    { label: "Air quality", coverage: currentCoverage(world.airCoverage, world.air?.prov, world.now), note: world.air ? `${world.air.prov.sourceName}${world.air.prov.kind === "model" ? " (model, not a monitor)" : ""}` : "No data" },
    { label: "Pollen", coverage: currentCoverage(world.pollenCoverage, world.pollen?.prov, world.now), note: world.pollenReason ?? world.pollen?.reason ?? "Current pollen information is unavailable. Unknown is not low." },
    { label: "Water quality", coverage: world.water.coverage, note: world.water.reason ?? world.water.scope },
  ];
  if (world.place.coastal) {
    list.push({ label: "Tides", coverage: currentCoverage(world.tidesCoverage ?? (world.tides ? "available" : "not-connected"), world.tides?.prov, world.now), note: world.tides ? `${world.tides.stationName} (${world.tides.datum})` : "No station connected" });
    list.push({ label: "Offshore waves", coverage: currentCoverage(world.marineCoverage ?? (world.marine ? "available" : "not-connected"), world.marine?.prov, world.now), note: world.marine ? `${world.marine.prov.sourceName} (model)` : "No data" });
    list.push({ label: "Rip current forecast", coverage: "not-connected", note: "NWS surf zone forecast is not connected" });
  }
  list.push({ label: "Heat stress (WBGT)", coverage: "not-connected", note: "Not provided by any connected source" });
  return list;
}

function dataFinding(world: World): Finding {
  const st = sourceStatuses(world);
  const have = st.filter((s) => s.coverage === "available").length;
  const gaps = st.filter((s) => s.coverage !== "available");
  const key = gaps.filter((g) => g.label === "Weather forecast" || g.label === "Official alerts");
  return {
    id: "data",
    dimension: "data",
    action: key.length ? "cannot-assess" : "none",
    headline: `${have} of ${st.length} sources answered`,
    detail: gaps.length ? `Not available: ${gaps.map((g) => g.label.toLowerCase()).join(", ")}. Each gap is shown as a gap, never as a good reading.` : "Every connected source answered.",
    trigger: world.demo ? "Demo scenario" : world.recorded ? "Recorded snapshot" : "Live sources",
    scope: "How complete this picture is",
    evidence: [],
    missing: gaps.map((g) => g.label),
    ruleId: "R-ALERT-1",
  };
}

/** The finding that should lead the screen: the most restricting one. */
export function leadFinding(findings: Finding[]): Finding | null {
  const f = findings.find((x) => ACTION_RANK[x.action] >= ACTION_RANK["extra-caution"]);
  return f ?? null;
}

export function activeAlertCount(world: World): number {
  return world.alerts.alerts.filter((a) => alertState(a, world.now) !== "ended").length;
}
