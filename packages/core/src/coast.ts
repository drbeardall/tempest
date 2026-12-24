/**
 * CoastalRiskInterpreter (rule R-COAST-1).
 *
 * Separate panels for separate things: official statements, offshore waves, tides,
 * cold water, rip currents, sneaker waves. Offshore model waves are not surf at
 * the beach; a tide prediction is not a passability certificate; a low rip risk
 * is not no risk; and no probability is ever invented for sneaker waves.
 */
import { alertState, eventMeta } from "./alerts.ts";
import type { Action, Finding, OfficialAlert, UserPrefs, World } from "./model.ts";
import { fmtClock, fmtHourRange, HOUR, relativeDay } from "./time.ts";
import { cToF, compassPoint, mToFt, round } from "./units.ts";

export interface CoastPanel {
  id: "statements" | "waves" | "tides" | "cold-water" | "rip" | "sneaker" | "water-quality";
  title: string;
  /** What kind of information this is, said plainly. */
  basis: string;
  headline: string;
  lines: string[];
  action: Action;
  sourceIds: string[];
  missing: string[];
}

/** Water at or below this is treated as cold-shock water [S28: as severe at 50–60°F as at 35°F]. */
export const COLD_WATER_C = 15.5; // 60°F

export const SNEAKER_WAVE_FACTS = [
  "Sneaker waves arrive without warning, often after 10 to 20 minutes of small, quiet surf.",
  "They can run more than 150 feet up the beach.",
  "Never turn your back on the ocean.",
  "Stay off logs: a few inches of water can roll one onto you.",
  "Keep well back from the waterline and know your way off the beach.",
];

export const RIP_CATEGORY_MEANING: Record<"low" | "moderate" | "high", string> = {
  low: "Rip currents are less likely, but life-threatening ones still occur near jetties, piers, groins and reefs. Low is not none.",
  moderate: "Life-threatening rip currents are possible in the surf zone.",
  high: "Life-threatening rip currents are likely in the surf zone.",
};

export const RIP_ESCAPE_STEPS = [
  "Stay calm. A rip current pulls you away from shore, not under.",
  "Don't swim against it.",
  "Swim along the shoreline until you are out of the pull, then angle back to the beach.",
  "If you can't get out, float and wave and yell for help.",
];

const COASTAL_DOMAINS = new Set(["coast", "wind", "flood", "tsunami", "thunder"]);

export function coastalAlerts(alerts: OfficialAlert[]): OfficialAlert[] {
  return alerts.filter((a) => COASTAL_DOMAINS.has(eventMeta(a.event).domain));
}

function worst(actions: Action[]): Action {
  const order: Action[] = ["none", "prepare", "cannot-assess", "extra-caution", "change-time-or-route", "avoid", "stop-and-assess", "urgent-help", "emergency"];
  return actions.reduce((a, b) => (order.indexOf(b) > order.indexOf(a) ? b : a), "none" as Action);
}

export function coastPanels(world: World, prefs: UserPrefs): CoastPanel[] {
  const zone = world.place.zone;
  const us = prefs.units === "us";
  const panels: CoastPanel[] = [];

  // 1. Official statements
  const relevant = coastalAlerts(world.alerts.alerts).filter((a) => alertState(a, world.now) !== "ended");
  if (world.alerts.coverage !== "available" && world.alerts.coverage !== "stale") {
    panels.push({
      id: "statements", title: "Official statements", basis: "National Weather Service alerts",
      headline: "Could not be checked",
      lines: ["No alert source answered. Check weather.gov before going near the surf."],
      action: "cannot-assess", sourceIds: ["S40"], missing: ["Active marine and beach hazard statements"],
    });
  } else if (relevant.length) {
    panels.push({
      id: "statements", title: "Official statements", basis: "National Weather Service alerts, as issued",
      headline: relevant.map((a) => a.event).join(" · "),
      lines: relevant.map((a) => {
        const state = alertState(a, world.now);
        const span = a.onset != null && a.ends != null ? `${relativeDay(a.onset, world.now, zone)} ${fmtClock(a.onset, zone)} to ${relativeDay(a.ends, world.now, zone).toLowerCase()} ${fmtClock(a.ends, zone)}` : "times not stated";
        return `${a.event} (${state === "active" ? "in effect" : "starts later"}): ${span}.`;
      }),
      action: relevant.some((a) => a.severity === "Severe" || a.severity === "Extreme") ? "avoid" : "change-time-or-route",
      sourceIds: ["S40"], missing: [],
    });
  } else {
    panels.push({
      id: "statements", title: "Official statements", basis: "National Weather Service alerts",
      headline: "None found for this point",
      lines: ["No beach, surf or coastal statement is in effect in the last check. An absent statement is not a clearance."],
      action: "none", sourceIds: ["S40"], missing: [],
    });
  }

  // 2. Offshore waves (model)
  const m = world.marine;
  if (m && m.current.waveHeightM != null) {
    const h = m.current.waveHeightM;
    const next = m.hourly.filter((p) => p.t >= world.now && p.t < world.now + 24 * HOUR && p.waveHeightM != null);
    const peak = next.length ? next.reduce((a, b) => ((b.waveHeightM as number) > (a.waveHeightM as number) ? b : a)) : null;
    const fmtH = (x: number) => (us ? `${Math.round(mToFt(x))} ft` : `${round(x, 1)} m`);
    const big = Math.max(h, peak?.waveHeightM ?? 0) >= 3;
    const lines = [
      `Offshore waves ${fmtH(h)} at ${round(m.current.wavePeriodS ?? 0, 0)} s${m.current.waveDir != null ? ` from the ${compassPoint(m.current.waveDir)}` : ""}.`,
    ];
    if (m.current.swellHeightM != null) lines.push(`Swell ${fmtH(m.current.swellHeightM)} at ${round(m.current.swellPeriodS ?? 0, 0)} s${m.current.swellDir != null ? ` from the ${compassPoint(m.current.swellDir)}` : ""}.`);
    if (peak && (peak.waveHeightM as number) > h + 0.3) lines.push(`Building to about ${fmtH(peak.waveHeightM as number)} around ${relativeDay(peak.t, world.now, zone).toLowerCase()} ${fmtClock(peak.t, zone)}.`);
    lines.push("A model of open-water waves. Surf at the beach, and how far water runs up the sand, are different quantities.");
    panels.push({
      id: "waves", title: "Offshore waves", basis: "Wave model, not an observation and not surf height",
      headline: big ? `Large seas: ${fmtH(Math.max(h, peak?.waveHeightM ?? 0))}` : `${fmtH(h)} offshore`,
      lines, action: big ? "avoid" : "prepare", sourceIds: [m.prov.sourceId], missing: ["Surf height at the beach (NWS surf zone forecast not connected)"],
    });
  } else {
    panels.push({ id: "waves", title: "Offshore waves", basis: "Wave model", headline: "Unavailable", lines: ["No wave data for this place."], action: "cannot-assess", sourceIds: [], missing: ["Wave height and period"] });
  }

  // 3. Tides
  const t = world.tides;
  if (t) {
    const upcoming = t.events.filter((e) => e.t >= world.now - HOUR).slice(0, 4);
    panels.push({
      id: "tides", title: "Tides", basis: `Astronomical prediction · ${t.stationName} · ${t.datum} datum, feet`,
      headline: upcoming[0] ? `${upcoming[0].type === "H" ? "High" : "Low"} ${round(upcoming[0].heightFt, 1)} ft at ${fmtClock(upcoming[0].t, zone)}` : "No upcoming events in range",
      lines: [
        ...upcoming.map((e) => `${relativeDay(e.t, world.now, zone)} ${fmtClock(e.t, zone)}: ${e.type === "H" ? "high" : "low"}, ${round(e.heightFt, 1)} ft`),
        "Predictions exclude wind, surge and swell: the water can stand well above them. A low tide does not make a headland or beach passable.",
      ],
      action: "prepare", sourceIds: ["S42"], missing: ["Observed water level"],
    });
  } else {
    panels.push({ id: "tides", title: "Tides", basis: "Astronomical prediction", headline: "Unavailable", lines: ["No tide station is connected for this place."], action: "cannot-assess", sourceIds: [], missing: ["Tide predictions"] });
  }

  // 4. Cold water (never inferred from air temperature)
  const sst = m?.current.seaTempC ?? null;
  if (sst != null) {
    const cold = sst <= COLD_WATER_C;
    const shown = us ? `${Math.round(cToF(sst))}°F` : `${round(sst, 1)}°C`;
    const air = world.weather?.current.tempC;
    panels.push({
      id: "cold-water", title: "Water temperature", basis: "Sea-surface model estimate, separate from air temperature",
      headline: cold ? `${shown}: cold-shock water` : `${shown}`,
      lines: cold
        ? [
            "Water this cold can cause gasping and loss of breath control in the first minutes, in any air temperature.",
            air != null && air > sst + 5 ? "A mild day does not warm the water." : "Warm air doesn't mean warm water.",
            "On the water: wear a life jacket and dress for the water temperature.",
          ]
        : ["Still far below body temperature. Wear a life jacket on the water."],
      action: cold ? "extra-caution" : "prepare", sourceIds: ["S28", m?.prov.sourceId ?? "S28"], missing: ["A measured water temperature at the beach"],
    });
  } else {
    panels.push({ id: "cold-water", title: "Water temperature", basis: "Not available", headline: "Unknown", lines: ["No water temperature for this place. Don't infer it from the air temperature."], action: "cannot-assess", sourceIds: ["S28"], missing: ["Water temperature"] });
  }

  // 5. Rip currents: category from an official forecast only. None is connected.
  panels.push({
    id: "rip", title: "Rip currents", basis: "NWS surf zone forecast (not connected)",
    headline: "No rip current forecast available",
    lines: ["This app shows a rip current risk only when the National Weather Service issues one for the beach. It will not estimate one.", RIP_CATEGORY_MEANING.low],
    action: "cannot-assess", sourceIds: ["S30", "S53"], missing: ["Official rip current risk category"],
  });

  // 6. Sneaker waves: education and official statements only. No probability, ever.
  const hazardStatement = relevant.some((a) => /beach hazard|sneaker|high surf/i.test(a.event));
  panels.push({
    id: "sneaker", title: "Sneaker waves", basis: "NWS safety guidance; no forecast of individual waves exists",
    headline: hazardStatement ? "A beach hazard statement is in effect" : "Always possible on this coast",
    lines: SNEAKER_WAVE_FACTS,
    action: hazardStatement ? "avoid" : "extra-caution", sourceIds: ["S29"], missing: ["No one can give a probability or a time for a sneaker wave"],
  });

  return panels;
}

export function coastFinding(world: World, prefs: UserPrefs): Finding | null {
  if (!world.place.coastal) return null;
  const panels = coastPanels(world, prefs);
  const restricting = panels.filter((p) => p.action === "avoid" || p.action === "change-time-or-route");
  const action = worst(panels.filter((p) => p.id === "statements" || p.id === "waves" || p.id === "sneaker").map((p) => p.action));
  const lead = restricting[0] ?? panels[0];
  if (!lead) return null;
  return {
    id: "coast",
    dimension: "coast",
    action,
    headline: restricting.length ? restricting.map((p) => p.headline).slice(0, 2).join(" · ") : "No coastal statement found",
    detail: restricting.length
      ? "Stay off jetties, rocks, logs and the wet sand. Watch from well back, with a way off the beach."
      : "Nothing restricting was found in the sources checked. Sneaker waves and rip currents remain possible: keep your distance from the waterline.",
    trigger: lead.headline,
    scope: "Beaches, jetties, tide pools and the surf zone. Walking in town is not affected.",
    evidence: [{ id: "S29", label: "NWS sneaker wave guidance", kind: "guidance" }, { id: "S40", label: "NWS alerts", kind: "official-notice", at: world.alerts.prov?.retrievedAt ?? null }],
    missing: panels.flatMap((p) => p.missing).slice(0, 3),
    ruleId: "R-COAST-1",
    from: null,
    to: null,
  };
}

export function fmtAlertSpan(a: OfficialAlert, world: World): string {
  const zone = world.place.zone;
  if (a.onset == null || a.ends == null) return "Times not stated";
  const d1 = relativeDay(a.onset, world.now, zone);
  const d2 = relativeDay(a.ends, world.now, zone);
  if (d1 === d2) return `${d1}, ${fmtHourRange(a.onset, a.ends, zone)}`;
  return `${d1} ${fmtClock(a.onset, zone)} to ${d2.toLowerCase()} ${fmtClock(a.ends, zone)}`;
}

/** On-water checklist item states: "packed" is not "worn". */
export function lifeJacketState(worn: boolean, packed: boolean): { complete: boolean; text: string } {
  if (worn) return { complete: true, text: "Life jacket on and fastened." };
  if (packed) return { complete: false, text: "Packed is not worn. A stowed life jacket does nothing if you go in." };
  return { complete: false, text: "No life jacket: don't launch." };
}
