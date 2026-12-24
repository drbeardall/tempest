/**
 * HydrationPlanningEngine (rules R-HYDRATE-1, R-REFILL-1).
 *
 * Output is water to HAVE AVAILABLE, leg by leg. It is not an amount to drink.
 * The engine never invents a sweat rate: with no planning rate it says so and
 * still reports time, capacity and refills. A fluid restriction is never raised.
 * A refill that is closed, under advisory, seasonal, unverified or unreachable is
 * removed and the plan is recomputed.
 */
import type { UserPrefs } from "./model.ts";
import { ceilTo, kgToLb, round } from "./units.ts";

export type RefillStatus = "accepted" | "unverified" | "advisory" | "closed" | "seasonal-off" | "inaccessible";

export interface RefillPoint {
  id: string;
  name: string;
  /** Position along the outing as a fraction of total time (0–1). */
  at: number;
  status: RefillStatus;
  /** Why it has that status, in the source's terms. */
  note?: string;
}

export type RateBasis = "calibrated" | "user-entered" | "demo-fixture" | "general-reference";

export interface PlanningRate {
  lo: number; // L per hour
  hi: number;
  basis: RateBasis;
  note: string;
}

export interface HydrationInput {
  totalH: number;
  rate: PlanningRate | null;
  reserveL: number;
  refills: RefillPoint[];
  /** Total container capacity the user can carry, if known. */
  capacityL: number | null;
  fluid: UserPrefs["fluid"];
  bodyMassKg?: number | null;
}

export interface HydrationLeg {
  from: string;
  to: string;
  hours: number;
  needL: [number, number];
}

export interface HydrationPlan {
  status: "ok" | "needs-rate" | "review";
  legs: HydrationLeg[];
  /** Whole-outing availability at the planning rate, before reserve. */
  availabilityL: [number, number] | null;
  reserveL: number;
  /** Most water carried at any one time: the longest leg plus the reserve. */
  carryL: [number, number] | null;
  /** carryL rounded up to whole liters: what to pack at the start. */
  packL: [number, number] | null;
  massKg: [number, number] | null;
  massLb: [number, number] | null;
  accepted: RefillPoint[];
  removed: { refill: RefillPoint; why: string }[];
  capacity: { ok: boolean; shortL: number } | null;
  /** What the app says about drinking. Never a quota. */
  drinking: string[];
  flags: string[];
  alternatives: string[];
  assumptions: string[];
  sourceIds: string[];
  ruleId: "R-HYDRATE-1";
}

const REMOVED_WHY: Record<Exclude<RefillStatus, "accepted">, string> = {
  unverified: "Not verified. An unconfirmed source can't be planned on.",
  advisory: "Under an active water advisory. A filter does not make every source acceptable.",
  closed: "Closed by the managing authority.",
  "seasonal-off": "Seasonal: shut off at this time of year.",
  inaccessible: "Not reachable on this route today.",
};

export function hydrationPlan(input: HydrationInput): HydrationPlan {
  const accepted = input.refills.filter((r) => r.status === "accepted" && r.at > 0 && r.at < 1).sort((a, b) => a.at - b.at);
  const removed = input.refills
    .filter((r) => r.status !== "accepted")
    .map((refill) => ({ refill, why: refill.note ? `${REMOVED_WHY[refill.status as Exclude<RefillStatus, "accepted">]} ${refill.note}` : REMOVED_WHY[refill.status as Exclude<RefillStatus, "accepted">] }));

  const drinking: string[] = [];
  const flags: string[] = [];
  const alternatives: string[] = [];
  const assumptions: string[] = [];
  const sourceIds = ["S03", "S07"];

  // Drinking guidance: restriction first, and it is never overridden.
  if (input.fluid.mode === "clinician-plan") {
    drinking.push("Your clinician's fluid plan decides what you drink. This app will not suggest drinking more.");
    drinking.push("If the outing and the plan don't fit, change the outing: a cooler start, a shorter route, more rest in shade.");
    sourceIds.push("S08");
  } else {
    drinking.push("This is water to have with you, not an amount you must drink.");
    drinking.push("Don't force yourself to finish it, and don't catch up by drinking a lot at once.");
  }
  if (input.fluid.mode === "track-only") drinking.push("Track-only mode: the app logs what you enter and sets no target.");

  const cuts = [0, ...accepted.map((r) => r.at), 1];
  const names = ["Start", ...accepted.map((r) => r.name), "Finish"];

  if (!input.rate) {
    const legs: HydrationLeg[] = [];
    for (let i = 0; i < cuts.length - 1; i++) {
      legs.push({ from: names[i] as string, to: names[i + 1] as string, hours: round(((cuts[i + 1] as number) - (cuts[i] as number)) * input.totalH, 2), needL: [0, 0] });
    }
    return {
      status: "needs-rate",
      legs,
      availabilityL: null,
      reserveL: input.reserveL,
      carryL: null,
      packL: null,
      massKg: null,
      massLb: null,
      accepted,
      removed,
      capacity: null,
      drinking,
      flags: ["No planning rate chosen. Distance alone can't give a personal amount, so no liters are shown."],
      alternatives: ["Enter a range you trust from comparable outings, or measure your own with the calibration tool."],
      assumptions: ["Height, weight and distance are not enough to determine a sweat rate."],
      sourceIds,
      ruleId: "R-HYDRATE-1",
    };
  }

  const { lo, hi } = input.rate;
  const legs: HydrationLeg[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const hours = ((cuts[i + 1] as number) - (cuts[i] as number)) * input.totalH;
    legs.push({ from: names[i] as string, to: names[i + 1] as string, hours: round(hours, 2), needL: [round(lo * hours, 2), round(hi * hours, 2)] });
  }
  const availabilityL: [number, number] = [round(lo * input.totalH, 2), round(hi * input.totalH, 2)];
  // The reserve is carried once and topped up at refills: never summed per leg.
  const longest = legs.reduce((a, b) => (b.needL[1] > a.needL[1] ? b : a));
  const carryL: [number, number] = [round(longest.needL[0] + input.reserveL, 2), round(longest.needL[1] + input.reserveL, 2)];
  const packL: [number, number] = [ceilTo(carryL[0], 1), ceilTo(carryL[1], 1)];
  const massKg: [number, number] = [packL[0], packL[1]]; // 1 L of water ≈ 1 kg
  const massLb: [number, number] = [round(kgToLb(packL[0]), 1), round(kgToLb(packL[1]), 1)];

  assumptions.push(`Planning rate ${lo}–${hi} L per hour: ${input.rate.note}.`);
  assumptions.push(`Total time ${round(input.totalH, 2)} h, including breaks.`);
  assumptions.push(`A ${input.reserveL} L reserve for delays, carried once.`);
  assumptions.push(accepted.length ? `Refill accepted at: ${accepted.map((r) => r.name).join(", ")}.` : "No accepted refill on the route.");
  assumptions.push("The range is a planning allowance, not a statistical confidence interval.");
  if (input.rate.basis === "demo-fixture") assumptions.push("Hypothetical hiker. Your own rate will differ: body size and trail weather are not inputs here.");
  if (input.rate.basis === "general-reference") assumptions.push("A general rule of thumb, not personalized and not clinically reviewed.");

  let status: HydrationPlan["status"] = "ok";
  let capacity: HydrationPlan["capacity"] = null;
  if (input.capacityL != null) {
    const shortL = round(Math.max(0, packL[1] - input.capacityL), 2);
    capacity = { ok: shortL <= 0, shortL };
    if (shortL > 0) {
      status = "review";
      flags.push(`Your containers hold ${input.capacityL} L. The plan calls for up to ${packL[1]} L, ${shortL} L more than you can carry.`);
      alternatives.push("A smaller pack does not shrink the need. Choose a shorter route, add a verified refill, or start at a cooler time.");
    }
  }
  for (const r of removed) flags.push(`Refill removed: ${r.refill.name}. ${r.why}`);
  if (removed.length) alternatives.push("Carry the full amount, or pick a route with a water source that is verified today.");

  const heavy = packL[1] >= 6 || (input.bodyMassKg != null && packL[1] / input.bodyMassKg > 0.1);
  if (heavy) {
    status = "review";
    flags.push(`Up to ${packL[1]} L is ${massKg[1]} kg (${massLb[1]} lb) of water alone. That load changes the outing.`);
    alternatives.push("Consider a shorter route, a cooler start, or arranged water support, rather than carrying or drinking more.");
  }
  if (input.fluid.mode === "clinician-plan" && input.fluid.maxL != null && availabilityL[0] > input.fluid.maxL) {
    status = "review";
    flags.push(`The planning range starts above the daily limit you entered (${input.fluid.maxL} L). Packing water is not a target to drink it.`);
    alternatives.push("Talk with your care team about this outing, or change it: shorter, cooler, more rest.");
  }

  return { status, legs, availabilityL, reserveL: input.reserveL, carryL, packL, massKg, massLb, accepted, removed, capacity, drinking, flags, alternatives, assumptions, sourceIds, ruleId: "R-HYDRATE-1" };
}

/** Fixture rate from the specification: a hypothetical calibrated hiker. */
export const FIXTURE_RATE: PlanningRate = { lo: 0.5, hi: 0.7, basis: "demo-fixture", note: "a hypothetical hiker's calibrated history on comparable outings" };
export const FIXTURE_RESERVE_L = 0.75;

/** Labeled reference ranges a user can pick when they have no calibration. Heuristics, not prescriptions. */
export const REFERENCE_RATES: { id: string; label: string; rate: PlanningRate }[] = [
  { id: "cool-easy", label: "Cool day, easy effort", rate: { lo: 0.25, hi: 0.5, basis: "general-reference", note: "a common rule of thumb for cool, easy outings" } },
  { id: "mild-moderate", label: "Mild day, steady effort", rate: { lo: 0.5, hi: 0.75, basis: "general-reference", note: "a common rule of thumb for mild days at a steady effort" } },
  { id: "hot-hard", label: "Hot day or hard effort", rate: { lo: 0.75, hi: 1.0, basis: "general-reference", note: "a common rule of thumb for heat or hard effort; consider changing the outing instead" } },
];

/* ───────────── personal calibration ───────────── */

export interface CalibrationInput {
  preMassKg: number;
  postMassKg: number;
  fluidsL: number;
  urineL: number;
  durationH: number;
}

export interface CalibrationResult {
  sweatLossL: number;
  rateLPerH: number | null;
  massChangePct: number;
  usable: boolean;
  flags: string[];
  formula: string;
}

/** Field approximation from the NATA position statement [S03]. Not a diagnostic test. */
export function calibrateSweatRate(c: CalibrationInput): CalibrationResult {
  const flags: string[] = [];
  const sweatLossL = round(c.preMassKg - c.postMassKg + c.fluidsL - c.urineL, 2);
  const massChangePct = round(((c.postMassKg - c.preMassKg) / c.preMassKg) * 100, 1);
  let usable = true;
  if (!(c.durationH > 0)) {
    usable = false;
    flags.push("Duration must be more than zero.");
  } else if (c.durationH < 0.5) {
    usable = false;
    flags.push("Under 30 minutes is too short to measure usefully.");
  }
  if (sweatLossL < 0) {
    usable = false;
    flags.push("The numbers give a negative sweat loss. Check the weights and what you drank.");
  }
  const rate = c.durationH > 0 ? round(sweatLossL / c.durationH, 2) : null;
  if (rate != null && rate > 3) {
    usable = false;
    flags.push("Over 3 L an hour is not plausible. Wet clothes or a scale error are the usual cause.");
  }
  if (massChangePct <= -2) flags.push(`You finished ${Math.abs(massChangePct)}% lighter. Never dehydrate on purpose to calibrate.`);
  if (massChangePct > 0.5) flags.push("You finished heavier than you started: you drank more than you lost.");
  flags.push("An approximation. Wet clothing, food, and scale differences distort it. Repeat on comparable outings and note the conditions.");
  return {
    sweatLossL,
    rateLPerH: usable ? rate : null,
    massChangePct,
    usable,
    flags,
    formula: "sweat loss (L) = weight before − weight after + fluids drunk − urine; rate = loss ÷ hours",
  };
}
