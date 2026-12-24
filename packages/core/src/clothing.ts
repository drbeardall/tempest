/**
 * ClothingRecommendationEngine: what to wear and carry for one outing.
 *
 * Works on the hours the outing actually covers, so departure, the worst stretch,
 * and the trip home are judged separately. Temperature bands are product
 * heuristics (H-CLOTH-1, H-UMB-1): labeled as such, tunable, and tested.
 * Sun, eye and skin wording follows FDA [S09], AAD [S11] and EPA [S48].
 */
import { condition } from "./conditions.ts";
import type { ActivityKind, GearItem, HourPoint, Intensity, ItemClass, PlaceRef, UserPrefs } from "./model.ts";
import { isDaylightAt, maxOf, minOf, sumOf } from "./wx.ts";
import { HOUR } from "./time.ts";
import { fmtSpeed, fmtTemp, fmtTempDelta } from "./units.ts";

export interface OutingContext {
  activity: ActivityKind;
  intensity: Intensity;
  /** Where it happens: decides footwear and how much backup to carry. */
  setting: "urban" | "trail" | "remote" | "coast" | "on-water";
  place: PlaceRef;
  prefs: UserPrefs;
}

export interface OutingConditions {
  hours: number;
  departFeelsC: number | null;
  returnFeelsC: number | null;
  minFeelsC: number | null;
  maxFeelsC: number | null;
  maxPrecipProb: number | null;
  totalPrecipMm: number | null;
  wetHours: number;
  maxGustKmh: number | null;
  uvMax: number | null;
  snow: boolean;
  freezing: boolean;
  thunder: boolean;
  anyDaylight: boolean;
  endsAfterDark: boolean;
  rainAtDeparture: boolean;
}

export function summarizeOuting(points: HourPoint[], place: PlaceRef): OutingConditions {
  const feels = (p: HourPoint) => p.apparentC ?? p.tempC;
  const first = points[0];
  const last = points[points.length - 1];
  const wet = (p: HourPoint) => (p.precipProb ?? 0) >= 50 || (p.precipMm ?? 0) >= 0.3;
  return {
    hours: points.length,
    departFeelsC: first ? feels(first) : null,
    returnFeelsC: last ? feels(last) : null,
    minFeelsC: minOf(points, feels),
    maxFeelsC: maxOf(points, feels),
    maxPrecipProb: maxOf(points, (p) => p.precipProb),
    totalPrecipMm: sumOf(points, (p) => p.precipMm),
    wetHours: points.filter(wet).length,
    maxGustKmh: maxOf(points, (p) => p.gustKmh ?? p.windKmh),
    uvMax: maxOf(points, (p) => p.uv),
    snow: points.some((p) => condition(p.code).precip === "snow"),
    freezing: points.some((p) => condition(p.code).precip === "freezing" || ((p.tempC ?? 5) <= 0 && (p.precipMm ?? 0) > 0)),
    thunder: points.some((p) => condition(p.code).thunder),
    anyDaylight: points.some((p) => isDaylightAt(p.t + HOUR / 2, place)),
    endsAfterDark: last ? !isDaylightAt(last.t + HOUR, place) : false,
    rainAtDeparture: first ? wet(first) : false,
  };
}

const INTENSITY_OFFSET_C: Record<Intensity, number> = { rest: 0, easy: 2, moderate: 5, hard: 8 };
const HANDS_BUSY: ActivityKind[] = ["hike", "run", "cycle", "outdoor-work", "paddle"];

/** Gust speed above which an umbrella is called unsuitable (25 mph). Heuristic, H-UMB-1. */
export const UMBRELLA_GUST_LIMIT_KMH = 40;

export interface UmbrellaVerdict {
  cls: ItemClass;
  headline: string;
  reason: string;
}

export function umbrellaVerdict(c: OutingConditions, ctx: OutingContext): UmbrellaVerdict {
  const prob = c.maxPrecipProb ?? 0;
  const rainLikely = prob >= 40 || (c.totalPrecipMm ?? 0) >= 0.5;
  const sys = ctx.prefs.units;
  if (c.maxPrecipProb == null && c.totalPrecipMm == null) {
    return { cls: "optional", headline: "Can't tell", reason: "No rain forecast is available for these hours." };
  }
  if (!rainLikely) {
    return { cls: "not-needed", headline: "Not needed", reason: `Rain chance peaks at ${Math.round(prob)}% during this outing.` };
  }
  const lightning = c.thunder ? " An umbrella is not lightning shelter: get inside a building or a hard-top vehicle." : "";
  if ((c.maxGustKmh ?? 0) >= UMBRELLA_GUST_LIMIT_KMH) {
    return {
      cls: "not-suitable",
      headline: "Skip it: too gusty",
      reason: `Rain is likely (${Math.round(prob)}%) but gusts reach ${fmtSpeed(c.maxGustKmh, sys)}. Wear a hooded rain shell instead.${lightning}`,
    };
  }
  if (HANDS_BUSY.includes(ctx.activity) || ctx.setting === "trail" || ctx.setting === "remote" || ctx.setting === "on-water") {
    return {
      cls: "not-suitable",
      headline: "Skip it: keep your hands free",
      reason: `Rain is likely (${Math.round(prob)}%). For this activity a hooded shell works better than an umbrella.${lightning}`,
    };
  }
  return {
    cls: "carry",
    headline: "Bring it",
    reason: `Rain chance reaches ${Math.round(prob)}% and gusts stay under ${fmtSpeed(UMBRELLA_GUST_LIMIT_KMH, sys)}.${lightning}`,
  };
}

function item(id: string, label: string, cls: ItemClass, icon: string, reason: string, sourceIds: string[] = [], group = "Clothing"): GearItem {
  return { id, label, cls, icon, reason, basis: sourceIds.length ? "guidance" : "heuristic", sourceIds, group };
}

export interface ClothingPlan {
  items: GearItem[];
  umbrella: UmbrellaVerdict;
  conditions: OutingConditions;
  /** One sentence on how the trip home differs, when it does. */
  returnNote: string | null;
  /** Temperature the layers were chosen for while moving. */
  movingFeelsC: number | null;
  notes: string[];
  ruleId: "H-CLOTH-1";
}

export function clothingPlan(points: HourPoint[], ctx: OutingContext): ClothingPlan {
  const c = summarizeOuting(points, ctx.place);
  const sys = ctx.prefs.units;
  const items: GearItem[] = [];
  const notes: string[] = [];
  const umbrella = umbrellaVerdict(c, ctx);

  if (c.minFeelsC == null) {
    return {
      items: [item("unknown", "Clothing advice unavailable", "optional", "help", "No temperature forecast covers these hours.")],
      umbrella,
      conditions: c,
      returnNote: null,
      movingFeelsC: null,
      notes: ["Without a forecast, dress for the coldest and wettest conditions you could plausibly meet."],
      ruleId: "H-CLOTH-1",
    };
  }

  // People who run cold dress as if it were colder; effort makes it feel warmer.
  const pref = ctx.prefs.thermal * 3;
  const moving = c.minFeelsC + INTENSITY_OFFSET_C[ctx.intensity] + pref;
  const stopped = c.minFeelsC + pref;
  const long = c.hours >= 2;
  const backcountry = ctx.setting === "trail" || ctx.setting === "remote";
  const prob = c.maxPrecipProb ?? 0;
  const rainLikely = prob >= 50 || (c.totalPrecipMm ?? 0) >= 0.5;
  const rainPossible = prob >= 25;
  const gust = c.maxGustKmh ?? 0;
  const feelsText = fmtTemp(c.minFeelsC, sys);

  // Base layer
  if (moving < 10) items.push(item("base", "Long-sleeve base layer", "wear", "base-layer", `Feels like ${feelsText} at the coldest point; a wicking layer keeps you dry from inside.`));
  else if (moving < 18) items.push(item("base", "Light breathable top", "wear", "base-layer", `Mild once you're moving (feels like ${feelsText} at the coldest).`));
  else items.push(item("base", "Light, breathable clothing", "wear", "base-layer", `Warm enough that staying cool matters more than staying warm.`));

  // Insulation
  if (moving < 0) {
    items.push(item("coat", "Insulated coat", "wear", "coat", `Feels like ${feelsText} even while moving.`));
  } else if (ctx.intensity === "rest" || ctx.intensity === "easy" ? stopped < 5 : false) {
    items.push(item("coat", "Warm coat", "wear", "coat", `At an easy pace you won't generate much heat, and it feels like ${feelsText}.`));
  } else if (moving < 7) {
    items.push(item("mid", "Fleece or light insulated layer", "wear", "mid-layer", `Cool even while moving (feels like ${feelsText}). Easy to take off if you warm up.`));
  }
  const wearingInsulation = items.some((i) => i.id === "coat" || i.id === "mid");
  if (!wearingInsulation && stopped < 10 && (long || backcountry)) {
    items.push(item("mid", "Warm layer for stops", "carry", "mid-layer", `You'll cool quickly when you stop: it feels like ${feelsText} standing still.`));
  } else if (wearingInsulation && items.every((i) => i.id !== "coat") && stopped < 3 && backcountry && long) {
    items.push(item("coat", "Packable insulated jacket", "carry", "coat", `For rests and delays: it feels like ${feelsText} when you're not moving.`, ["S13"]));
  }

  // Shells
  if (rainLikely) {
    const wearNow = c.rainAtDeparture;
    items.push(item("shell", "Hooded rain shell", wearNow ? "wear" : "carry", "shell", wearNow ? `Rain is likely from the start (${Math.round(prob)}%).` : `Rain becomes likely later (${Math.round(prob)}%). A coat is not a rain shell: bring both if it's cold.`));
    if (c.wetHours >= 2 && (backcountry || c.hours >= 3)) {
      items.push(item("rain-pants", "Rain pants", "carry", "pants", `About ${c.wetHours} wet hours. Wet legs chill you fast in ${feelsText} air.`));
    }
  } else if (rainPossible) {
    items.push(item("shell", "Light rain shell", backcountry || long ? "carry" : "optional", "shell", `A ${Math.round(prob)}% chance of showers.`));
  }
  if (!items.some((i) => i.id === "shell" && (i.cls === "wear" || i.cls === "carry")) && gust >= 30) {
    items.push(item("wind", "Wind shell", stopped < 12 ? "wear" : "carry", "shell", `Gusts to ${fmtSpeed(gust, sys)} cut through fleece and knits.`));
  }

  // Head and hands
  if (stopped < 5) items.push(item("warm-hat", "Warm hat", "wear", "beanie", `Feels like ${feelsText}.`));
  if (stopped < 3) items.push(item("gloves", "Gloves", "wear", "gloves", `Feels like ${feelsText}; hands go first.`));
  else if (stopped < 7) items.push(item("gloves", "Light gloves", "carry", "gloves", `Cool enough (${feelsText}) that hands may want them.`));

  // Sun, eyes, skin (shown separately from comfort; UV is not temperature)
  const uv = c.uvMax;
  if (c.anyDaylight && uv != null && uv >= 3) {
    items.push(item("sunglasses", "Sunglasses labeled UV400", "wear", "sunglasses", `UV index reaches ${Math.round(uv)}. Look for UV400 or 100% UV protection: dark lenses alone prove nothing.`, ["S09", "S48"], "Sun"));
    items.push(item("brim-hat", "Brimmed hat", "wear", "hat", `UV index ${Math.round(uv)}: shade your face, ears and neck.`, ["S48"], "Sun"));
    items.push(item("sunscreen", "Sunscreen SPF 30+", "wear", "sunscreen", "Broad-spectrum and water-resistant. Reapply every 2 hours and after sweating or swimming.", ["S11"], "Sun"));
  } else if (c.anyDaylight && uv != null) {
    const glare = ctx.setting === "coast" || ctx.setting === "on-water" || c.snow;
    items.push(item("sunglasses", "Sunglasses labeled UV400", glare ? "carry" : "optional", "sunglasses", glare ? "UV is low, but water and snow reflect it and the glare is tiring." : `UV index is low (${Math.round(uv)}). Useful for glare on wet roads or a low sun.`, ["S09"], "Sun"));
  } else if (c.anyDaylight && uv == null) {
    notes.push("UV forecast unavailable for these hours: that is a gap, not a low reading.");
  }

  // Footwear
  const wetGround = rainLikely || (c.totalPrecipMm ?? 0) >= 1;
  if (c.snow || c.freezing) {
    items.push(item("shoes", "Insulated boots with deep tread", "wear", "boot", "Snow or ice is forecast. Traction devices help only if you know how to use them.", [], "Feet"));
  } else if (ctx.setting === "on-water") {
    items.push(item("shoes", "Closed water footwear", "wear", "shoe", "Something that stays on in the water and protects your toes.", [], "Feet"));
  } else if (backcountry) {
    items.push(item("shoes", wetGround ? "Trail shoes or boots with deep tread" : "Trail shoes", "wear", wetGround ? "boot" : "shoe", wetGround ? "Wet ground: grip matters more than staying dry. Waterproof shoes still fill from the top." : "Dry trail: fit, toe room and tread come before brand.", [], "Feet"));
  } else if (ctx.setting === "coast") {
    items.push(item("shoes", "Closed shoes with grip", "wear", "shoe", "Wet rock and logs are slick. No sandals on jetties or tide pools.", [], "Feet"));
  } else {
    items.push(item("shoes", wetGround ? "Water-resistant shoes with tread" : "Comfortable walking shoes", "wear", "shoe", wetGround ? "Wet pavement and puddles." : "Dry underfoot.", [], "Feet"));
  }
  if ((backcountry && (wetGround || c.hours >= 3)) || (wetGround && c.hours >= 2 && stopped < 10)) {
    items.push(item("socks", "Spare dry socks", "carry", "socks", "Wet feet blister and chill. A dry pair is the cheapest fix.", [], "Feet"));
  }
  if (wetGround && stopped < 12 && c.hours >= 2 && backcountry) {
    items.push(item("dry-layer", "Dry spare top in a bag", "carry", "dry-bag", "If you get soaked, a dry layer is what warms you back up.", ["S13"]));
  }

  // Umbrella (always present so "not needed" is an explicit answer)
  items.push(item("umbrella", "Umbrella", umbrella.cls, "umbrella", umbrella.reason, c.thunder ? ["S37"] : [], "Rain"));

  // The trip home
  let returnNote: string | null = null;
  if (c.departFeelsC != null && c.returnFeelsC != null) {
    const delta = c.returnFeelsC - c.departFeelsC;
    if (delta <= -3) returnNote = `The trip home will feel about ${fmtTempDelta(delta, sys)} colder (${fmtTemp(c.returnFeelsC, sys)}). Keep the layer you take off.`;
    else if (delta >= 4) returnNote = `It will feel about ${fmtTempDelta(delta, sys)} warmer by the time you head back (${fmtTemp(c.returnFeelsC, sys)}). Dress in layers you can shed.`;
  }
  if (c.endsAfterDark) notes.push("You'll finish after dark: carry a light and wear something reflective.");
  if (c.thunder) notes.push("Thunderstorms are forecast. Clothing doesn't change that: plan to be indoors.");

  return { items, umbrella, conditions: c, returnNote, movingFeelsC: moving, notes, ruleId: "H-CLOTH-1" };
}

/** Group for display: Wear, Carry, Optional, Skip. */
export function groupByClass(items: GearItem[]): Record<"wear" | "carry" | "optional" | "skip", GearItem[]> {
  return {
    wear: items.filter((i) => i.cls === "wear"),
    carry: items.filter((i) => i.cls === "carry"),
    optional: items.filter((i) => i.cls === "optional"),
    skip: items.filter((i) => i.cls === "not-suitable" || i.cls === "not-needed"),
  };
}
