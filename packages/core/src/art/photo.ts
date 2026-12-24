/**
 * Which picture stands behind the forecast.
 *
 * The pictures in public/scenes are the owner's own concept art: the artwork cut out
 * of the design boards in design/reference and enlarged (scripts/build_reference_art.py).
 * They are art, not a camera. So the picture is treated the way the sky is: at night it
 * is darkened and cooled, under cloud it is greyed, in fog it is washed out, and rain or
 * snow falls across it. Smoke and the coast have pictures of their own. The words and
 * numbers on top always carry the actual conditions; the picture never stands in for them.
 */
import type { SceneParams } from "./sky.ts";

export const SCENE_KEYS = ["hiker-ridge", "hiker-hood", "hiker-tall", "sunset-hood", "trail-peak", "wave-curl", "wave-rocks", "smoke-forest", "smoke-ridge", "rock-valley", "range"] as const;
export type SceneKey = (typeof SCENE_KEYS)[number];

/** How the picture is toned to match the hour and the sky. */
export type SceneGrade = "none" | "night" | "cloud" | "fog";

export interface ScenePick {
  /** The picture for a tall or square frame, such as a phone. */
  key: SceneKey;
  /** The picture for a wide frame, such as a tablet or a desktop window. */
  wide: SceneKey;
  grade: SceneGrade;
  /** Live precipitation to draw over the still picture. */
  fall: "none" | "rain" | "snow";
  /** Lightning in the forecast for this hour. */
  flash: boolean;
  alt: string;
}

export const SCENE_ALT: Record<SceneKey, string> = {
  "hiker-ridge": "A walker in an orange jacket with a pack stands on a rock, looking over a river valley to the sun on the far ranges.",
  "hiker-hood": "A walker stands under a tall fir, looking across a valley of mist to a snow-capped peak at sunset.",
  "hiker-tall": "A walker with a pack, one boot up on a rock, watches the sun set over a river valley.",
  "sunset-hood": "The sun on the horizon beside a snow-capped peak.",
  "trail-peak": "A trail through firs toward a snow-capped peak, the sun low behind the trees.",
  "wave-curl": "A large wave curling over at sunset.",
  "wave-rocks": "Surf exploding against a rocky shore at dusk.",
  "smoke-forest": "Wildfire smoke and flame rising through a conifer forest.",
  "smoke-ridge": "Thick orange smoke over a forested ridge.",
  "rock-valley": "A rock outcrop above a forested valley at sunset.",
  range: "Mountain ranges in silhouette at sunset.",
};

const GRADE_WORDS: Record<SceneGrade, string> = { none: "", night: " Shown darkened: it is night.", cloud: " Shown greyed: the sky is overcast.", fog: " Shown washed out: there is fog." };

type SkyBits = Pick<SceneParams, "terrain" | "elevation" | "cloud" | "precip" | "fog" | "thunder" | "haze" | "waveM">;

/** Sun below this many degrees counts as night for the picture. */
const NIGHT_BELOW = -4;

export function scenePhoto(p: SkyBits): ScenePick {
  const wet = p.precip === "drizzle" || p.precip === "rain" || p.precip === "heavy";
  const fall: ScenePick["fall"] = p.precip === "snow" ? "snow" : wet ? "rain" : "none";
  const night = p.elevation < NIGHT_BELOW;
  const grey = p.cloud >= 75 || wet || p.precip === "snow";
  const grade: SceneGrade = night ? "night" : p.fog ? "fog" : grey ? "cloud" : "none";
  const pick = (key: SceneKey, wide: SceneKey): ScenePick => ({ key, wide, grade, fall, flash: p.thunder, alt: SCENE_ALT[key] + GRADE_WORDS[grade] });

  if (p.haze >= 0.5) return pick("smoke-forest", "smoke-ridge");
  if (p.terrain === "coast") {
    const rough = grey || p.fog || (p.waveM ?? 0) >= 2.5;
    return rough ? pick("wave-rocks", "wave-rocks") : pick("wave-curl", "wave-curl");
  }
  return pick("hiker-ridge", "hiker-hood");
}
