/**
 * Air quality. Categories and "what to do" text follow the AirNow AQI basics [S47]
 * and the EPA particle pollution guide [S55]. A missing value is "cannot assess",
 * never "good". A model estimate is labeled as a model estimate.
 */
import type { Action, AirSnapshot, Coverage, Finding } from "./model.ts";

export interface AqiCategory {
  key: "good" | "moderate" | "usg" | "unhealthy" | "very-unhealthy" | "hazardous";
  label: string;
  min: number;
  max: number;
  /** Semantic tone for the UI (never the only cue: the label is always shown). */
  tone: "ok" | "notice" | "caution" | "warning" | "danger";
  description: string;
  general: string;
  sensitive: string;
  generalAction: Action;
  sensitiveAction: Action;
}

export const AQI_CATEGORIES: AqiCategory[] = [
  {
    key: "good", label: "Good", min: 0, max: 50, tone: "ok",
    description: "Air quality is satisfactory; air pollution poses little or no risk.",
    general: "No air-quality limit on outdoor activity.",
    sensitive: "No air-quality limit on outdoor activity.",
    generalAction: "none", sensitiveAction: "none",
  },
  {
    key: "moderate", label: "Moderate", min: 51, max: 100, tone: "notice",
    description: "Acceptable for most. There may be a risk for people who are unusually sensitive to air pollution.",
    general: "Outdoor activity is fine.",
    sensitive: "If you are unusually sensitive: make outdoor activity shorter and less intense, and watch for coughing or shortness of breath.",
    generalAction: "none", sensitiveAction: "prepare",
  },
  {
    key: "usg", label: "Unhealthy for sensitive groups", min: 101, max: 150, tone: "caution",
    description: "Members of sensitive groups may experience health effects. The general public is less likely to be affected.",
    general: "Most people are less likely to be affected. Ease off if you notice coughing or shortness of breath.",
    sensitive: "Make outdoor activity shorter and less intense, with more breaks. If you have asthma, follow your action plan and keep quick-relief medicine handy.",
    generalAction: "prepare", sensitiveAction: "extra-caution",
  },
  {
    key: "unhealthy", label: "Unhealthy", min: 151, max: 200, tone: "warning",
    description: "Some members of the general public may experience health effects; sensitive groups may experience more serious effects.",
    general: "Cut back on long or intense outdoor activity and take more breaks.",
    sensitive: "Avoid long or intense outdoor activity. Reschedule or move it indoors.",
    generalAction: "extra-caution", sensitiveAction: "change-time-or-route",
  },
  {
    key: "very-unhealthy", label: "Very unhealthy", min: 201, max: 300, tone: "danger",
    description: "Health alert: the risk of health effects is increased for everyone.",
    general: "Avoid long or intense outdoor activity. Reschedule or move it indoors.",
    sensitive: "Avoid all outdoor physical activity. Reschedule or move it indoors.",
    generalAction: "change-time-or-route", sensitiveAction: "avoid",
  },
  {
    key: "hazardous", label: "Hazardous", min: 301, max: 9999, tone: "danger",
    description: "Health warning of emergency conditions: everyone is more likely to be affected.",
    general: "Avoid all outdoor physical activity.",
    sensitive: "Stay indoors and keep activity low.",
    generalAction: "avoid", sensitiveAction: "avoid",
  },
];

export function aqiCategory(aqi: number): AqiCategory {
  const v = Math.max(0, Math.round(aqi));
  return AQI_CATEGORIES.find((c) => v >= c.min && v <= c.max) ?? (AQI_CATEGORIES[AQI_CATEGORIES.length - 1] as AqiCategory);
}

export const SENSITIVE_GROUPS =
  "People with heart or lung disease (including asthma), older adults, children and teenagers, pregnant people, and people who work outdoors.";

export const RESPIRATOR_LIMITS = [
  "A well-fitting NIOSH Approved N95 can reduce the smoke particles you breathe. Cloth masks do not.",
  "It does not filter gases such as carbon monoxide.",
  "Facial hair under the seal defeats it.",
  "Wearing one while hot or working hard raises the risk of heat illness. It is not permission for strenuous exercise in bad air.",
];

export const SMOKE_CONTEXT =
  "Smoke you can see overhead, or on a satellite image, is not the same as smoke at ground level. The number here is for air near the ground.";

export function airFinding(air: AirSnapshot | null, coverage: Coverage, sensitive: boolean): Finding {
  if (!air || air.current.usAqi == null) {
    return {
      id: "air",
      dimension: "air",
      action: "cannot-assess",
      headline: "Air quality unavailable",
      detail:
        coverage === "not-connected"
          ? "No air-quality source is connected. That is a gap, not a clean reading."
          : "The air-quality source did not return a value for this place. That is a gap, not a clean reading.",
      trigger: "No AQI value",
      scope: "Breathing outdoors",
      evidence: [],
      missing: ["Current AQI"],
      ruleId: "R-AQI-1",
    };
  }
  const aqi = air.current.usAqi;
  const cat = aqiCategory(aqi);
  const modeled = air.prov.kind === "model";
  const pm = air.current.pm25 != null ? ` PM2.5 ${air.current.pm25} µg/m³.` : "";
  return {
    id: "air",
    dimension: "air",
    action: sensitive ? cat.sensitiveAction : cat.generalAction,
    headline: `AQI ${Math.round(aqi)} · ${cat.label}${modeled ? " (modeled)" : ""}`,
    detail: `${sensitive ? cat.sensitive : cat.general}${pm}${modeled ? " This is a model estimate for the area, not a reading from a nearby monitor." : ""}`,
    trigger: `US AQI ${Math.round(aqi)}`,
    scope: sensitive ? "Outdoor activity, for sensitive groups" : "Outdoor activity",
    evidence: [
      { id: air.prov.sourceId, label: air.prov.sourceName, kind: air.prov.kind, at: air.current.t },
      { id: "S55", label: "AirNow particle pollution guide", kind: "guidance" },
    ],
    missing: modeled ? ["A monitor-based reading (AirNow not connected)"] : [],
    ruleId: "R-AQI-1",
  };
}
