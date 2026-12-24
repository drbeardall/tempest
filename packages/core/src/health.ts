/**
 * Health observations: blood pressure, glucose, fluids. Review-gated modules.
 *
 * Rules that hold everywhere in this file:
 *  - Only values the user entered or an authorized device supplied. Nothing is
 *    estimated from weather, motion, a camera, or symptoms.
 *  - Categories are read off a published chart and attributed to it. One reading
 *    is not a diagnosis and nothing here clears anyone for activity.
 *  - No medication, insulin, supplement or fluid dosing. Ever.
 *  - Wording is development-only until clinically reviewed (see evidence.ts).
 */
import type { UserPrefs } from "./model.ts";
import { fmtAge, sameLocalDay } from "./time.ts";
import type { Zone } from "./time.ts";
import { fmtGlucose, MGDL_PER_MMOL, round } from "./units.ts";

/* ───────────── blood pressure (AHA categories, S45) ───────────── */

export type BpCategory = "normal" | "elevated" | "stage-1" | "stage-2" | "above-180-120";

export interface BpReading {
  id: string;
  systolic: number;
  diastolic: number;
  takenAt: number;
  source: "manual" | "device";
  note?: string;
}

export interface BpView {
  category: BpCategory;
  label: string;
  tone: "neutral" | "notice" | "caution" | "warning" | "danger";
  /** What the AHA chart says for this category, paraphrased. */
  meaning: string;
  /** Present for readings above 180 and/or 120. */
  urgent: { withSymptoms: string; withoutSymptoms: string; symptoms: string[] } | null;
  caveats: string[];
}

export const BP_EMERGENCY_SYMPTOMS = [
  "Chest pain",
  "Shortness of breath",
  "Back pain",
  "Numbness or weakness",
  "A change in vision",
  "Difficulty speaking",
];

export function validateBp(systolic: number, diastolic: number): string | null {
  if (!Number.isFinite(systolic) || !Number.isFinite(diastolic)) return "Enter both numbers.";
  if (systolic < 50 || systolic > 300) return "The top number should be between 50 and 300.";
  if (diastolic < 30 || diastolic > 200) return "The bottom number should be between 30 and 200.";
  if (diastolic >= systolic) return "The top number should be higher than the bottom number. Check the reading.";
  return null;
}

export function classifyBp(systolic: number, diastolic: number): BpCategory {
  if (systolic > 180 || diastolic > 120) return "above-180-120";
  if (systolic >= 140 || diastolic >= 90) return "stage-2";
  if (systolic >= 130 || diastolic >= 80) return "stage-1";
  if (systolic >= 120) return "elevated";
  return "normal";
}

const BP_CAVEATS = [
  "One reading is not a diagnosis. Technique, a full bladder, caffeine and recent activity all move the number.",
  "Categories are the American Heart Association's for adults. Your clinician may set a different target for you.",
  "The chart has no category for low readings. If a low number comes with dizziness, fainting or confusion, go by the symptoms.",
];

export function bpView(r: Pick<BpReading, "systolic" | "diastolic">): BpView {
  const category = classifyBp(r.systolic, r.diastolic);
  switch (category) {
    case "normal":
      return { category, label: "Normal category", tone: "neutral", meaning: "Below 120 and below 80: the AHA chart's normal category for this reading.", urgent: null, caveats: BP_CAVEATS };
    case "elevated":
      return { category, label: "Elevated category", tone: "notice", meaning: "Top number 120–129 with the bottom number below 80.", urgent: null, caveats: BP_CAVEATS };
    case "stage-1":
      return { category, label: "Stage 1 category", tone: "caution", meaning: "Top number 130–139 or bottom number 80–89. Worth raising with your clinician if readings stay here.", urgent: null, caveats: BP_CAVEATS };
    case "stage-2":
      return { category, label: "Stage 2 category", tone: "warning", meaning: "Top number 140 or higher, or bottom number 90 or higher. Talk with your clinician about readings in this range.", urgent: null, caveats: BP_CAVEATS };
    default:
      return {
        category,
        label: "Above 180 and/or 120",
        tone: "danger",
        meaning: "The AHA chart treats readings above 180 and/or above 120 as severe.",
        urgent: {
          withSymptoms: "If you have any of these symptoms, call 911.",
          withoutSymptoms: "If you have none of them, call your health care professional now.",
          symptoms: BP_EMERGENCY_SYMPTOMS,
        },
        caveats: BP_CAVEATS.slice(0, 2),
      };
  }
}

/* ───────────── glucose (S16, S17, S18) ───────────── */

export const LOW_GLUCOSE_MGDL = 70;
export const SEVERE_LOW_GLUCOSE_MGDL = 55;
/** A reading older than this is shown as "not current". */
export const GLUCOSE_CURRENT_MIN = 15;

export interface GlucoseReading {
  id: string;
  /** Stored in mg/dL whatever unit it was entered in. */
  mgdl: number;
  sampleAt: number;
  receivedAt: number;
  source: "fingerstick" | "cgm" | "manual";
  deviceStatus?: "ok" | "signal-loss" | "sensor-error" | "warming-up";
}

export function glucoseFromInput(value: number, unit: UserPrefs["glucoseUnit"]): number {
  return unit === "mg/dL" ? Math.round(value) : round(value * MGDL_PER_MMOL, 1);
}

export function validateGlucose(value: number, unit: UserPrefs["glucoseUnit"]): string | null {
  if (!Number.isFinite(value) || value <= 0) return "Enter a number.";
  if (unit === "mg/dL" && (value < 20 || value > 600)) {
    return value < 34 ? "That looks like mmol/L. Switch the unit, or check the number." : "Meters read roughly 20–600 mg/dL. Check the number.";
  }
  if (unit === "mmol/L" && (value < 1.1 || value > 33.3)) {
    return value > 34 ? "That looks like mg/dL. Switch the unit, or check the number." : "Meters read roughly 1.1–33.3 mmol/L. Check the number.";
  }
  return null;
}

export interface GlucoseView {
  valueText: string;
  band: "severe-low" | "low" | "not-low";
  current: boolean;
  ageText: string;
  sourceText: string;
  notes: string[];
}

export function glucoseView(r: GlucoseReading, now: number, unit: UserPrefs["glucoseUnit"]): GlucoseView {
  const ageMin = (now - r.sampleAt) / 60_000;
  const current = ageMin <= GLUCOSE_CURRENT_MIN && ageMin >= -1;
  const notes: string[] = [];
  if (!current) notes.push(`Sampled ${fmtAge(r.sampleAt, now)}: not a current reading. Check again before acting on it.`);
  if (r.receivedAt - r.sampleAt > 5 * 60_000) notes.push("This reading arrived late. The delay is shown so it isn't mistaken for live data.");
  if (r.source === "cgm") notes.push("A sensor reading, not a fingerstick. If it doesn't match how you feel, follow your device maker's instructions and your care plan.");
  if (r.deviceStatus && r.deviceStatus !== "ok") {
    const why = { "signal-loss": "Signal lost", "sensor-error": "Sensor error", "warming-up": "Sensor warming up" }[r.deviceStatus];
    notes.push(`${why}: no reading can be trusted until the device recovers. Use your backup meter.`);
  }
  const band = r.mgdl < SEVERE_LOW_GLUCOSE_MGDL ? "severe-low" : r.mgdl < LOW_GLUCOSE_MGDL ? "low" : "not-low";
  if (band === "not-low") notes.push("This app marks low readings only. For high readings, follow your own care plan: it gives no thresholds or doses.");
  return {
    valueText: fmtGlucose(r.mgdl, unit),
    band,
    current,
    ageText: fmtAge(r.sampleAt, now),
    sourceText: r.source === "cgm" ? "Continuous glucose sensor" : r.source === "fingerstick" ? "Fingerstick meter" : "Entered by hand",
    notes,
  };
}

export interface LowGlucoseGuide {
  level: "emergency" | "treat" | "none";
  title: string;
  steps: string[];
  footnotes: string[];
  sourceIds: string[];
}

/**
 * Educational low-glucose content from CDC [S16, S17]. Adults; a personal care
 * plan always comes first. Never a dose of insulin or any medicine.
 */
export function lowGlucoseGuide(
  r: GlucoseReading,
  now: number,
  state: { awake: boolean; canSwallow: boolean },
  prefs: Pick<UserPrefs, "profile" | "glucoseUnit">,
): LowGlucoseGuide {
  const view = glucoseView(r, now, prefs.glucoseUnit);
  const low = fmtGlucose(LOW_GLUCOSE_MGDL, prefs.glucoseUnit);
  if (!state.awake || !state.canSwallow) {
    return {
      level: "emergency",
      title: "Call 911 now",
      steps: [
        "Someone who is not awake, or can't swallow, needs emergency help.",
        "Give sugar by mouth only to a person who is awake and able to swallow.",
        "If a glucagon kit was prescribed and someone trained is there, they can use it as its instructions say.",
        "Stay with them.",
      ],
      footnotes: ["This holds whatever the reading says."],
      sourceIds: ["S16", "S17"],
    };
  }
  if (view.band === "not-low") {
    return {
      level: "none",
      title: `Not below ${low}`,
      steps: view.current ? ["If you still feel low, recheck and follow your care plan. Symptoms matter even when a number looks fine."] : ["This reading is not current. Check again."],
      footnotes: [],
      sourceIds: ["S16"],
    };
  }
  const child = prefs.profile === "child";
  return {
    level: "treat",
    title: view.band === "severe-low" ? `Severely low: ${view.valueText}` : `Low: ${view.valueText}`,
    steps: [
      "Your own care plan comes first. If you don't have one handy, this is the CDC's 15-15 approach for adults:",
      child ? "Children often need less than 15 grams. Follow the child's plan or their doctor's amount." : "Have 15 grams of fast-acting carbohydrate: 4 oz of juice or regular soda, 3–4 glucose tablets, or a tablespoon of sugar or honey.",
      "Wait 15 minutes, then check again.",
      `Still below ${low}? Repeat.`,
      "Once you're back in your target range, eat a snack or meal with protein and carbohydrate.",
      "Stop the activity while you treat it. Don't drive.",
    ],
    footnotes: [
      view.band === "severe-low" ? "Below 55 mg/dL is severely low. If you get worse, become confused or drowsy, or can't keep anything down: call 911." : "If it doesn't come up, or you become confused or drowsy: call 911.",
      ...(view.current ? [] : ["This reading is not current: recheck before and after treating."]),
      "Water alone does not treat low blood sugar.",
    ],
    sourceIds: ["S16", "S17"],
  };
}

export const GLUCOSE_SUPPLY_NOTES = [
  "Keep meters, strips, sensors, pumps and insulin within the temperatures on their labels. The forecast is not the temperature in your pack or car.",
  "Don't put insulin directly on ice or a gel pack.",
  "If you use a glucose app for alerts, leave Low Power Mode off and Bluetooth on, as its maker says.",
];

/* ───────────── fluids ───────────── */

export interface FluidEntry {
  id: string;
  t: number;
  liters: number;
  kind: "water" | "other";
  label?: string;
}

export interface FluidSummary {
  mode: UserPrefs["fluid"]["mode"];
  waterL: number;
  otherL: number;
  totalL: number;
  entries: number;
  headline: string;
  detail: string;
  /** Only in clinician-plan mode with a limit entered. */
  remainingL: number | null;
  over: boolean;
}

/** Today's log. It reports what was entered: never a hydration percentage or an inferred deficit. */
export function fluidSummary(entries: FluidEntry[], now: number, zone: Zone, fluid: UserPrefs["fluid"]): FluidSummary {
  const today = entries.filter((e) => sameLocalDay(e.t, now, zone));
  const waterL = round(today.filter((e) => e.kind === "water").reduce((s, e) => s + e.liters, 0), 2);
  const otherL = round(today.filter((e) => e.kind === "other").reduce((s, e) => s + e.liters, 0), 2);
  const totalL = round(waterL + otherL, 2);
  const base = { mode: fluid.mode, waterL, otherL, totalL, entries: today.length };
  const logNote = "An incomplete log is not a measured shortfall.";
  if (fluid.mode === "clinician-plan") {
    if (fluid.maxL == null) {
      return { ...base, headline: `${totalL} L logged today`, detail: `Clinician plan mode. Enter the daily limit your care team gave you to see what remains. ${logNote}`, remainingL: null, over: false };
    }
    const remainingL = round(fluid.maxL - totalL, 2);
    const over = remainingL < 0;
    return {
      ...base,
      headline: over ? `${Math.abs(remainingL)} L over your limit` : `${remainingL} L left of your ${fluid.maxL} L limit`,
      detail: over ? "You've logged more than the limit you entered. Follow what your care team told you to do when this happens." : "This is the limit you entered from your care team: a ceiling, not a goal. The app will never suggest going above it.",
      remainingL,
      over,
    };
  }
  if (fluid.mode === "user-goal" && fluid.goalL != null) {
    return { ...base, headline: `${totalL} L logged · your goal ${fluid.goalL} L`, detail: `A goal you set for yourself. No need to hit it exactly, and no need to catch up late in the day. ${logNote}`, remainingL: null, over: false };
  }
  return { ...base, headline: `${totalL} L logged today`, detail: `Tracking only: no target is set. ${logNote}`, remainingL: null, over: false };
}
