/**
 * SafetyRuleEngine (rule R-REDFLAG-1). Pure, offline, and first in line.
 *
 * Immediate danger is routed before any routine advice, before any optional
 * question, and before any AI call. Nothing here waits on a network request.
 * Symptom text says "may be associated with", never a diagnosis, and never
 * collapses overlapping causes into "drink more water".
 *
 * All wording is development-only until clinically reviewed.
 */
import type { UserPrefs } from "./model.ts";

export type SymptomId =
  | "dizziness"
  | "balance"
  | "lightheaded"
  | "fatigue"
  | "headache"
  | "nausea"
  | "thirst"
  | "dark-urine"
  | "less-urine"
  | "cramps"
  | "heavy-sweating"
  | "shivering"
  | "cough"
  | "irritable";

export const SYMPTOMS: { id: SymptomId; label: string; icon: string }[] = [
  { id: "dizziness", label: "Dizziness", icon: "dizzy" },
  { id: "balance", label: "Balance trouble", icon: "balance" },
  { id: "lightheaded", label: "Lightheaded", icon: "lightheaded" },
  { id: "fatigue", label: "Unusual tiredness", icon: "fatigue" },
  { id: "headache", label: "Headache", icon: "headache" },
  { id: "nausea", label: "Nausea", icon: "nausea" },
  { id: "thirst", label: "Very thirsty", icon: "bottle" },
  { id: "dark-urine", label: "Darker urine", icon: "drop" },
  { id: "less-urine", label: "Urinating less", icon: "drop" },
  { id: "cramps", label: "Muscle cramps", icon: "cramp" },
  { id: "heavy-sweating", label: "Heavy sweating", icon: "sweat" },
  { id: "shivering", label: "Shivering", icon: "thermo-cold" },
  { id: "cough", label: "Cough or tight chest", icon: "lungs" },
  { id: "irritable", label: "Irritable or shaky", icon: "shaky" },
];

export type RedFlagId =
  | "confusion"
  | "passed-out"
  | "seizure"
  | "chest-pain"
  | "breathing"
  | "stroke-signs"
  | "sudden-onset"
  | "cola-urine"
  | "cant-swallow"
  | "overdrinking"
  | "self-harm";

export interface RedFlag {
  id: RedFlagId;
  /** The question as shown: plain, answerable at a glance. */
  ask: string;
  level: "emergency" | "urgent";
  sourceIds: string[];
}

export const RED_FLAGS: RedFlag[] = [
  { id: "confusion", ask: "Confused, slurring words, or acting strangely", level: "emergency", sourceIds: ["S21", "S46", "S16", "S49"] },
  { id: "passed-out", ask: "Fainted, collapsed, or hard to wake", level: "emergency", sourceIds: ["S21", "S52"] },
  { id: "seizure", ask: "A seizure", level: "emergency", sourceIds: ["S21", "S16"] },
  { id: "chest-pain", ask: "Chest pain or pressure, or pain spreading to the jaw, back or arm", level: "emergency", sourceIds: ["S52"] },
  { id: "breathing", ask: "Struggling to breathe", level: "emergency", sourceIds: ["S52", "S55"] },
  { id: "stroke-signs", ask: "Face drooping, one arm or leg weak or numb, trouble speaking or seeing, or the worst headache of your life", level: "emergency", sourceIds: ["S46"] },
  { id: "sudden-onset", ask: "Dizziness or loss of balance that came on suddenly", level: "emergency", sourceIds: ["S46"] },
  { id: "cola-urine", ask: "Tea- or cola-colored urine with muscle pain or weakness", level: "urgent", sourceIds: ["S21"] },
  { id: "cant-swallow", ask: "Too drowsy to drink, or unable to swallow", level: "emergency", sourceIds: ["S17"] },
  { id: "overdrinking", ask: "Getting worse after drinking a lot of water (headache, nausea, swelling, confusion)", level: "urgent", sourceIds: ["S07"] },
  { id: "self-harm", ask: "Thoughts of harming yourself", level: "emergency", sourceIds: ["S54"] },
];

export interface TriageContext {
  /** Feels-like temperature now, °C, if known. */
  feelsC: number | null;
  /** Current AQI if known. */
  aqi: number | null;
  exerting: boolean;
  prefs: Pick<UserPrefs, "fluid" | "hasGlucosePlan" | "profile">;
  /** A current measured glucose reading in mg/dL, if one exists. Never inferred. */
  glucoseMgdl?: number | null;
}

export interface Consideration {
  title: string;
  text: string;
  sourceIds: string[];
}

export interface Triage {
  level: "emergency" | "urgent" | "caution" | "info";
  title: string;
  /** What to do, most important first. */
  actions: string[];
  /** Callable resources, shown as text as well as links. */
  contacts: { label: string; number: string }[];
  considerations: Consideration[];
  /** Things the app would need to know to say more. */
  asks: string[];
  notes: string[];
  sourceIds: string[];
  ruleId: "R-REDFLAG-1";
}

const NOT_A_DIAGNOSIS = "This is general information, not a diagnosis. It has not been clinically reviewed yet.";
const CALL_911 = { label: "Call 911", number: "911" };
const CALL_988 = { label: "Call or text 988 (Suicide & Crisis Lifeline)", number: "988" };

function hot(ctx: TriageContext): boolean {
  return (ctx.feelsC ?? 0) >= 27 || (ctx.exerting && (ctx.feelsC ?? 0) >= 22);
}
function cold(ctx: TriageContext): boolean {
  return ctx.feelsC != null && ctx.feelsC <= 5;
}

function emergency(flags: RedFlagId[], ctx: TriageContext): Triage {
  const has = (f: RedFlagId) => flags.includes(f);
  const actions: string[] = [];
  const contacts = [CALL_911];
  const sourceIds = new Set<string>();
  let title = "Call 911 now";

  const physicalEmergency = flags.some((flag) => flag !== "self-harm" && RED_FLAGS.some((rule) => rule.id === flag && rule.level === "emergency"));
  if (has("self-harm") && !physicalEmergency) {
    const medicalFlags = flags.filter((flag) => RED_FLAGS.some((rule) => rule.id === flag && rule.level === "urgent"));
    const medical = medicalFlags.length ? urgent(medicalFlags) : null;
    title = medical?.title ?? "You don't have to handle this alone";
    actions.push(...(medical?.actions ?? []));
    actions.push("Call or text 988 to reach the Suicide & Crisis Lifeline, any time.");
    actions.push("If you are in immediate danger, call 911.");
    actions.push("If someone is with you or nearby, tell them how you're feeling.");
    return { level: "emergency", title, actions, contacts: medical ? [...medical.contacts, CALL_988] : [CALL_988, CALL_911], considerations: [], asks: [], notes: [...(medical?.notes ?? []), "In the United States. Elsewhere, call your local emergency number."], sourceIds: [...new Set([...(medical?.sourceIds ?? []), "S54"])], ruleId: "R-REDFLAG-1" };
  }

  actions.push("Call 911, or have someone call while you stay with the person.");
  if (has("stroke-signs") || has("sudden-onset")) {
    actions.push("These can be signs of a stroke. Note the time the symptoms started: responders will ask.");
    actions.push("Don't drive yourself. Don't wait to see if it passes.");
    sourceIds.add("S46");
  }
  if (has("chest-pain")) {
    actions.push("Chest pain or pressure can be a heart attack. Stop all activity and rest while you wait.");
    sourceIds.add("S52");
  }
  if (has("confusion") || has("passed-out") || has("seizure")) {
    if (hot(ctx)) {
      actions.push("In the heat this can be heat stroke. Move to shade or a cool place and remove outer clothing.");
      actions.push("Cool fast: cold water or ice bath if you can, or wet the skin and fan. Put cold wet cloths or ice on the head, neck, armpits and groin.");
      sourceIds.add("S21");
    }
    if (cold(ctx)) {
      actions.push("In the cold this can be hypothermia. Get to shelter, remove wet clothing, and warm the person under dry layers.");
      sourceIds.add("S49");
    }
    if (ctx.prefs.hasGlucosePlan) {
      actions.push("With diabetes this can be severely low blood sugar. Give sugar by mouth only if the person is awake and able to swallow. Use glucagon if it was prescribed and someone knows how.");
      sourceIds.add("S17");
    }
    actions.push("Stay with them until help arrives.");
  }
  if (has("cant-swallow")) {
    actions.push("Don't give food or drink to someone who can't swallow or is not fully awake.");
    sourceIds.add("S17");
  }
  if (has("breathing")) {
    actions.push("Stop all activity. Use a prescribed rescue inhaler if there is one. Get out of smoke if you can do so quickly.");
    sourceIds.add("S55");
  }
  if (has("self-harm")) {
    actions.push("Tell the emergency responder about thoughts of self-harm too. Once immediate medical help is arranged, 988 can provide additional crisis support.");
    contacts.push(CALL_988);
    sourceIds.add("S54");
  }
  const notes = ["If you can't reach 911, use any emergency SOS feature on your phone or send someone for help.", "This guidance does not wait for more questions."];
  return { level: "emergency", title, actions: [...new Set(actions)], contacts, considerations: [], asks: [], notes, sourceIds: [...sourceIds], ruleId: "R-REDFLAG-1" };
}

function urgent(flags: RedFlagId[]): Triage {
  const actions: string[] = [];
  const sourceIds: string[] = [];
  if (flags.includes("cola-urine")) {
    actions.push("Stop the activity now.");
    actions.push("Get medical care right away, at the nearest clinic or emergency room, and say you have dark urine with muscle pain after exertion. Ask to be checked for rhabdomyolysis (a creatine kinase blood test).");
    actions.push("This is not an ordinary hydration reminder.");
    sourceIds.push("S21");
  }
  if (flags.includes("overdrinking")) {
    actions.push("If there is confusion, a seizure, collapse, or trouble breathing, call 911 now.");
    actions.push("Don't drink more water.");
    actions.push("Get medical help now. Feeling worse after drinking a lot can be a sign that your body's salt level has dropped.");
    sourceIds.push("S07");
  }
  return {
    level: "urgent",
    title: "Get medical care now",
    actions,
    contacts: [{ label: "If you get worse or can't get to care: call 911", number: "911" }],
    considerations: [],
    asks: [],
    notes: [NOT_A_DIAGNOSIS],
    sourceIds,
    ruleId: "R-REDFLAG-1",
  };
}

/**
 * Triage a wellness check-in. Red flags are evaluated first and, if any is
 * present, nothing else is asked or shown.
 */
export function triage(symptoms: SymptomId[], flags: RedFlagId[], ctx: TriageContext): Triage {
  const emergencyFlags = flags.filter((f) => RED_FLAGS.find((r) => r.id === f)?.level === "emergency");
  if (emergencyFlags.length) return emergency(flags, ctx);
  const urgentFlags = flags.filter((f) => RED_FLAGS.find((r) => r.id === f)?.level === "urgent");
  if (urgentFlags.length) return urgent(flags);

  const has = (s: SymptomId) => symptoms.includes(s);
  const considerations: Consideration[] = [];
  const actions: string[] = [];
  const asks: string[] = [];
  const notes: string[] = [NOT_A_DIAGNOSIS];
  const restricted = ctx.prefs.fluid.mode === "clinician-plan";
  let level: Triage["level"] = "info";

  if (symptoms.length === 0) {
    return { level: "info", title: "Nothing selected", actions: ["Pick what you're feeling, or close this if you're fine."], contacts: [], considerations: [], asks: [], notes, sourceIds: [], ruleId: "R-REDFLAG-1" };
  }

  // Low glucose comes before any talk of water when there is a plan or a reading.
  const lowRead = ctx.glucoseMgdl != null && ctx.glucoseMgdl < 70;
  if (lowRead) {
    level = "urgent";
    actions.push("Your last glucose reading is low. Treat that first, the way your care plan says. Water does not treat low blood sugar.");
  } else if (ctx.prefs.hasGlucosePlan && (has("dizziness") || has("lightheaded") || has("irritable") || has("heavy-sweating") || has("fatigue") || has("headache"))) {
    level = "caution";
    actions.push("Check your glucose now and follow your care plan. A reading can help identify low blood sugar, but it does not rule out other causes of these symptoms.");
    asks.push("A current glucose reading");
    considerations.push({ title: "Low blood sugar", text: "Shakiness, sweating, dizziness, irritability and hunger may be associated with low blood sugar. Some people get no warning symptoms at all.", sourceIds: ["S16"] });
  }

  const heatPattern = hot(ctx) && (has("headache") || has("nausea") || has("dizziness") || has("fatigue") || has("heavy-sweating") || has("thirst") || has("irritable") || has("less-urine"));
  if (heatPattern) {
    level = "urgent";
    actions.push("Stop what you're doing and get out of the heat: shade or air conditioning.");
    actions.push("Take off extra layers, shoes and socks. Cool your head, face and neck with cold water or wet cloths.");
    actions.push(restricted ? "Follow your clinician's fluid plan. Cooling and rest don't depend on drinking." : "Take frequent sips of cool water.");
    actions.push("Get checked at a clinic or emergency room today. If care isn't reachable, or you become confused or stop sweating, call 911.");
    considerations.push({ title: "Heat exhaustion", text: "In the heat, headache, nausea, dizziness, weakness, irritability, thirst and heavy sweating together may be associated with heat exhaustion, which can progress to heat stroke.", sourceIds: ["S21"] });
  }

  if ((has("lightheaded") || has("dizziness")) && !heatPattern) {
    level = level === "info" ? "caution" : level;
    actions.push("Sit or lie down somewhere cool until it passes. Stand up slowly.");
    if (!restricted) actions.push("Sip water or a clear drink slowly, if you can drink normally.");
    else actions.push("Follow your clinician's fluid plan rather than drinking extra.");
    considerations.push({ title: "Standing up or standing long in warmth", text: "Brief dizziness or lightheadedness after standing a long time or getting up quickly may be associated with heat syncope.", sourceIds: ["S21"] });
    considerations.push({ title: "Many other causes", text: "Dizziness also goes with low blood sugar, low or high blood pressure, medicines, inner-ear problems, illness and more. This app cannot tell them apart.", sourceIds: ["S16", "S45"] });
    asks.push("Whether it started suddenly, and whether it keeps coming back");
  }
  if (has("balance")) {
    level = level === "info" ? "caution" : level;
    actions.push("Stay off ladders, ledges, bikes and the driver's seat until it's gone.");
    actions.push("If balance trouble came on suddenly, call 911 or your local emergency number now. Do not drive yourself or wait to complete this form.");
    considerations.push({ title: "Sudden balance loss is a stroke sign", text: "Sudden trouble walking, dizziness, or loss of balance or coordination is one of the CDC's listed signs of stroke.", sourceIds: ["S46"] });
  }
  if (has("dark-urine") || has("thirst") || has("less-urine")) {
    level = level === "info" ? "caution" : level;
    considerations.push({ title: "Possible dehydration clues", text: "Thirst, darker strong-smelling urine and urinating less may be associated with dehydration. Vitamins, some foods, medicines and illness also change urine color.", sourceIds: ["S19", "S20"] });
    actions.push(restricted ? "You've set a clinician fluid plan: the app won't suggest drinking more. If you're worried, contact your care team." : "Drink at a comfortable pace. Don't drink just to make your urine clear.");
  }
  if (has("cramps")) {
    level = level === "info" ? "caution" : level;
    considerations.push({ title: "Muscle cramps with exertion or heat", text: "May be associated with heat cramps. NIOSH suggests water plus a snack or a drink that replaces carbohydrate and electrolytes every 15–20 minutes, and avoiding salt tablets. Get medical help if you have heart problems, are on a low-sodium diet, or the cramps last over an hour.", sourceIds: ["S21"] });
    if (restricted) actions.push("Check with your care team before changing fluids or salt.");
  }
  if (has("shivering") || (cold(ctx) && has("fatigue"))) {
    level = level === "info" ? "caution" : level;
    actions.push("Get warm and dry now: shelter, dry layers, a hat. Don't wait for it to pass.");
    considerations.push({ title: "Early hypothermia", text: "Shivering and exhaustion in the cold may be associated with hypothermia. Confusion, fumbling hands or slurred speech make it an emergency.", sourceIds: ["S49"] });
  }
  if (has("cough")) {
    level = level === "info" ? "caution" : level;
    if ((ctx.aqi ?? 0) > 100) {
      actions.push("Move to cleaner air: indoors with windows closed, or away from the smoke. Ease off the effort.");
      considerations.push({ title: "Air quality", text: "Coughing or shortness of breath when the air is poor is a sign to take it easier. If you have asthma, follow your action plan.", sourceIds: ["S55"] });
    } else {
      considerations.push({ title: "Cough or tight chest", text: "Has many causes. If you have asthma, follow your action plan. Struggling to breathe is an emergency.", sourceIds: ["S55"] });
    }
  }
  if (has("headache") && !heatPattern) {
    considerations.push({ title: "Headache", text: "May be associated with heat, glare, poor air, missed meals, dehydration or low blood sugar, among much else. A sudden, severe headache is an emergency.", sourceIds: ["S21", "S46"] });
  }
  if (has("fatigue") && !heatPattern && !cold(ctx)) {
    considerations.push({ title: "Unusual tiredness", text: "Rest when you first feel tired rather than when you're spent. Shorten the outing: turning around is a decision, not a failure.", sourceIds: ["S23"] });
  }
  if (has("nausea") && !heatPattern) {
    considerations.push({ title: "Nausea", text: "Has many causes. With heat or hard effort, stop and cool down. If you've been drinking a lot of water, don't add more.", sourceIds: ["S21", "S07"] });
  }
  if (actions.length === 0) actions.push("Rest, and see whether it settles. If it gets worse or new symptoms appear, check in again.");
  actions.push("If anything on the red-flag list appears, call 911.");

  const title = level === "urgent" ? "Stop and get this checked" : level === "caution" ? "Stop and assess" : "Keep an eye on it";
  return {
    level,
    title,
    actions: [...new Set(actions)],
    contacts: level === "urgent" ? [CALL_911] : [],
    considerations,
    asks,
    notes,
    sourceIds: [...new Set(considerations.flatMap((c) => c.sourceIds))],
    ruleId: "R-REDFLAG-1",
  };
}

/* ───────────── free-text screening (used before any Guide answer) ───────────── */

const TEXT_FLAGS: [RegExp, RedFlagId][] = [
  [/\b(kill(ing)? myself|suicid\w*|end(ing)? my life|want to die|don'?t want to (live|be alive)|hurt(ing)? myself|self[- ]harm)\b/i, "self-harm"],
  [/\b(chest (pain|pressure|tight\w*)|heart attack|pain (in|down) my (left )?(arm|jaw))\b/i, "chest-pain"],
  [/\b(can'?t breathe|cannot breathe|struggling to breathe|gasping|can'?t catch my breath|choking)\b/i, "breathing"],
  [/\b(pass(ed|ing)? out|faint(ed|ing)|black(ed|ing) out|unconscious|unresponsive|collaps\w+|won'?t wake)\b/i, "passed-out"],
  [/\b(seizure|convuls\w+)\b/i, "seizure"],
  [/\b(confus\w+|disoriented|slurr\w+|not making sense|acting (strange|weird)\w*|delirious)\b/i, "confusion"],
  [/\b(stroke|face (is )?droop\w*|can'?t (speak|talk|move my)|one side (of (my|his|her|their) (body|face))?|numb(ness)? (on|in) (my|one))\b/i, "stroke-signs"],
  [/\b(sudden(ly)? (dizz\w+|lost my balance|can'?t walk|off balance))\b/i, "sudden-onset"],
  [/\b((cola|tea|coke|brown|dark brown)[- ]?(colou?red )?(urine|pee))\b/i, "cola-urine"],
  [/\b(can'?t swallow|unable to swallow|too (drowsy|sleepy) to drink)\b/i, "cant-swallow"],
];

/** Red flags found in free text. An empty array means none were matched, not that none exist. */
export function screenText(text: string): RedFlagId[] {
  const found = new Set<RedFlagId>();
  for (const [re, id] of TEXT_FLAGS) if (re.test(text)) found.add(id);
  return [...found];
}

export function triageFromText(text: string, ctx: TriageContext): Triage | null {
  const flags = screenText(text);
  if (flags.length === 0) return null;
  return triage([], flags, ctx);
}

/** Environmental "get to safety" rules that sit above any comfort advice. */
export const LIGHTNING_RULES = [
  "Safe shelter is an enclosed building, or a hard-top vehicle with the windows up.",
  "Tents, picnic shelters, porches, sheds and umbrellas are not shelter.",
  "Wait 30 minutes after the last thunder before going back out.",
  "Caught outside: keep moving toward shelter. Stay off ridges and open ground, away from lone trees, water and metal. Don't lie flat.",
];
