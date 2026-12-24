/**
 * GearPlanner: a checklist sized to the outing. A short errand is not handed the
 * whole backcountry list. Categories follow the NPS Ten Essentials [S13].
 * Items marked `critical` trigger a plan review when left unchecked, not a
 * quiet reminder.
 */
import type { ClothingPlan } from "./clothing.ts";
import type { GearItem, ItemClass, UserPrefs } from "./model.ts";

export interface GearContext {
  setting: "urban" | "trail" | "remote" | "coast" | "on-water";
  hours: number;
  endsAfterDark: boolean;
  /** Pack liters from the hydration plan, when there is one. */
  waterPackL: [number, number] | null;
  hasAcceptedRefill: boolean;
  prefs: UserPrefs;
  coldWater: boolean;
  smoky: boolean;
}

function g(id: string, label: string, cls: ItemClass, icon: string, reason: string, group: string, sourceIds: string[] = ["S13"], critical = false): GearItem {
  return { id, label, cls, icon, reason, basis: "guidance", sourceIds, group, critical };
}

export function gearPlan(ctx: GearContext, clothing: ClothingPlan | null): GearItem[] {
  const out: GearItem[] = [];
  const back = ctx.setting === "trail" || ctx.setting === "remote";
  const long = ctx.hours >= 2;
  const far = ctx.setting === "remote" || (back && ctx.hours >= 4);

  // Communication and power: for every outing.
  out.push(g("phone", "Phone, fully charged", "carry", "phone", "Your map, your light of last resort and your call for help. Charge it before you leave.", "Communication", ["S13", "S51"], back));
  if (long || back) {
    out.push(g("power", "Power bank and its cable", "carry", "battery", "A charged bank is useless without the right cable. Check both.", "Communication"));
    out.push(g("trip-plan", "Tell someone your plan", "carry", "share", "Route, return time, where you parked and who is with you.", "Communication", ["S23", "S51"], far));
  }
  if (ctx.prefs.usesCgm) {
    out.push(g("cgm-power", "Keep Low Power Mode off for your glucose app", "carry", "glucose", "Low Power Mode can stop a glucose app running in the background and delay its alerts. Save battery another way.", "Communication", ["S24"], true));
  }

  // Navigation
  if (back) {
    out.push(g("offline-map", "Route and map downloaded", "carry", "map", "Signal drops on trails. Confirm the download opens with the phone in airplane mode.", "Navigation", ["S13"], true));
    out.push(g("paper-map", far ? "Paper map and compass" : "Paper map or printed route", far ? "carry" : "optional", "compass", "Works with a dead battery. Carry it only if you can read it.", "Navigation"));
  }

  // Light and visibility
  if (ctx.endsAfterDark) {
    out.push(g("headlamp", "Headlamp with fresh batteries", "carry", "headlamp", "You'll be out after dark. A phone flashlight is not a plan for a dark trail.", "Light", ["S13"], true));
    out.push(g("reflective", "Reflective vest or bands", ctx.setting === "urban" ? "wear" : "carry", "reflective", "So drivers and cyclists can see you. It does not guarantee they do.", "Light", ["S44"]));
  } else if (back && long) {
    out.push(g("headlamp", "Headlamp", "carry", "headlamp", "Delays turn day hikes into night hikes. It weighs almost nothing.", "Light", ["S13"]));
  }

  // Water and food
  if (ctx.waterPackL) {
    const [lo, hi] = ctx.waterPackL;
    out.push(g("water", lo === hi ? `Water: about ${hi} L` : `Water: ${lo}–${hi} L`, "carry", "bottle", ctx.hasAcceptedRefill ? "Enough to reach your accepted refill, plus the reserve." : "No accepted refill on the route, so you carry all of it.", "Water", ["S13"], true));
    if (back && ctx.hasAcceptedRefill) out.push(g("treatment", "Water treatment", "carry", "filter", "For the planned refill only. Treatment does not fix chemical or algal-toxin contamination.", "Water", ["S13", "S34", "S39"]));
  } else if (long || back) {
    out.push(g("water", "Water", "carry", "bottle", "Set up the route in Plan to get an amount with its assumptions.", "Water", ["S13"]));
  }
  if (long || back) {
    out.push(g("food", far ? "Food, plus extra for a delay" : "Snacks", "carry", "snack", far ? "Enough to be out longer than planned." : "Something easy to eat on the move.", "Food"));
  }
  if (ctx.prefs.hasGlucosePlan) {
    out.push(g("glucose", "Fast-acting sugar and your supplies", "carry", "glucose", "As your own care plan says. Keep it where you can reach it without unpacking.", "Food", ["S17"], true));
    out.push(g("glucose-heat", "Protect meter, strips and insulin from heat and cold", "carry", "thermo-hot", "Follow each product's label. Don't put insulin directly on ice or a gel pack.", "Food", ["S18"]));
  }

  // First aid, shelter, signaling, repair
  if (back) {
    out.push(g("first-aid", "First-aid kit with blister care", "carry", "first-aid", "Include your own prescribed rescue medicines and their instructions.", "First aid"));
    out.push(g("whistle", "Whistle", "carry", "whistle", "Three blasts, pause, three again. Louder than shouting and costs no battery.", "Signaling", ["S51"]));
    if (far) {
      out.push(g("shelter", "Emergency bivy or space blanket", "carry", "shelter", "For an unplanned night or an injury. It is not lightning shelter.", "Shelter", ["S13", "S37"]));
      out.push(g("repair", "Knife or multi-tool, tape", "carry", "tool", "Small repairs keep a problem small.", "Repairs"));
    }
  }

  // Water activities
  if (ctx.setting === "on-water") {
    out.push(g("life-jacket", "Life jacket: worn, not packed", "wear", "life-jacket", "It only helps if you're wearing it. Check the label for your weight and chest size; it should not ride up past your chin or ears.", "On the water", ["S27", "S28"], true));
    out.push(g("float-plan", "Float plan left with someone", "carry", "share", "Where you launch, your route, and when you'll be back.", "On the water", ["S28"]));
    out.push(g("waterproof-comms", "Phone in a waterproof case, on you", "carry", "phone", "Not in a hatch. You need it if you're separated from the boat.", "On the water"));
    if (ctx.coldWater) out.push(g("immersion", "Dress for the water, not the air", "wear", "wetsuit", "The water is cold enough for cold shock. A wetsuit or drysuit, whatever the air feels like.", "On the water", ["S28"], true));
  }
  if (ctx.setting === "coast") {
    out.push(g("tide", "Know today's tide times", "carry", "wave", "A falling tide can still strand you: check where your way out is.", "Coast", ["S29"]));
  }
  if (ctx.smoky) {
    out.push(g("n95", "NIOSH Approved N95", "optional", "respirator", "Reduces smoke particles if it seals to your face. It does not filter gases and is not a reason to exercise hard in smoke.", "Air", ["S14", "S15"]));
  }

  // Clothing from the clothing engine (the umbrella verdict comes along).
  if (clothing) for (const item of clothing.items) out.push(item);

  return out;
}

export interface PlanReview {
  needed: boolean;
  missing: GearItem[];
  message: string;
}

/** Rule: a critical item left unchecked is a reason to revise the plan, not a nag. */
export function reviewPacking(items: GearItem[], checked: ReadonlySet<string>): PlanReview {
  const missing = items.filter((i) => i.critical && (i.cls === "wear" || i.cls === "carry") && !checked.has(i.id));
  if (missing.length === 0) return { needed: false, missing, message: "Every critical item is checked." };
  const names = missing.map((m) => m.label.replace(/:.*$/, "")).join(", ");
  return {
    needed: true,
    missing,
    message: `Not yet checked: ${names}. Without ${missing.length === 1 ? "it" : "them"}, change the plan rather than go as is.`,
  };
}
