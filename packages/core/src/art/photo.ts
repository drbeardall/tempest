/**
 * Which painted scene stands behind the forecast.
 *
 * The pictures in public/scenes are painted by scripts/paint_scenes.py: the same
 * valley and the same headland under different skies. This picks the one that
 * matches the sky at the hour shown, so the first thing on screen is a picture of
 * the conditions and not a mood board. It is decoration with a job: night looks
 * like night, smoke looks like smoke. It never stands in for the numbers.
 */
import type { SceneParams } from "./sky.ts";

export const SCENE_KEYS = [
  "valley-golden",
  "valley-day",
  "valley-cloudy",
  "valley-rain",
  "valley-night",
  "valley-night-cloud",
  "valley-snow",
  "valley-fog",
  "valley-smoke",
  "coast-golden",
  "coast-day",
  "coast-cloudy",
  "coast-night",
  "coast-night-cloud",
  "trail",
  "wave",
  "wave-storm",
  "brand",
  "fore",
] as const;
export type SceneKey = (typeof SCENE_KEYS)[number];

export interface ScenePick {
  key: SceneKey;
  /** Live precipitation to draw over the still picture. */
  fall: "none" | "rain" | "snow";
  /** Lightning in the forecast for this hour. */
  flash: boolean;
  /** Extra darkening, 0–0.6, for twilight under cloud and for snow or smoke after dark. */
  dim: number;
  alt: string;
}

export const SCENE_ALT: Record<SceneKey, string> = {
  "valley-golden": "Painting: a low sun on the far range, a snow-capped peak, mist between forested ridges and a river in the valley.",
  "valley-day": "Painting: a snow-capped peak under a blue sky with fair-weather cloud, forested ridges and a river below.",
  "valley-cloudy": "Painting: grey cloud over the peak and the valley, mist lying between the ridges.",
  "valley-rain": "Painting: dark rain cloud over the valley, with curtains of rain across the ridges.",
  "valley-night": "Painting: a clear night with stars and a crescent moon over the peak, town lights in the valley.",
  "valley-night-cloud": "Painting: a cloudy night over the peak, the moon behind cloud and town lights glowing in the valley.",
  "valley-snow": "Painting: snow falling on a white valley, dark firs and a pale peak.",
  "valley-fog": "Painting: fog filling the valley, the ridges fading into it under a pale sun.",
  "valley-smoke": "Painting: wildfire smoke turning the sky orange, a dim red sun over hazy ridges.",
  "coast-golden": "Painting: the sun setting into the sea, sea stacks, a lighthouse on the headland and a wave breaking onto wet sand.",
  "coast-day": "Painting: a bright day at the coast, a lighthouse on the headland and a green wave breaking.",
  "coast-cloudy": "Painting: a grey sea under heavy cloud, surf breaking below the headland and its lighthouse.",
  "coast-night": "Painting: the coast at night, a lighthouse beam over the surf under stars and a crescent moon.",
  "coast-night-cloud": "Painting: a dark, cloudy night at the coast, surf below the headland and the lighthouse lit.",
  trail: "Painting: a path through a flowering meadow toward a snow-capped peak, firs on either side.",
  wave: "Painting: a large wave breaking toward the beach at sunset.",
  "wave-storm": "Painting: heavy grey surf breaking toward the beach.",
  brand: "Painting: a walker with a pack on a rock ledge, looking across a valley to a snow-capped peak at sunset.",
  fore: "",
};

type SkyBits = Pick<SceneParams, "terrain" | "elevation" | "cloud" | "precip" | "fog" | "thunder" | "haze">;

/** Sun below this many degrees counts as night for the picture. */
const NIGHT_BELOW = -4;
/** Sun below this many degrees, in clear air, is the golden hour. */
const GOLDEN_BELOW = 9;

export function scenePhoto(p: SkyBits): ScenePick {
  const wet = p.precip === "drizzle" || p.precip === "rain" || p.precip === "heavy";
  const fall: ScenePick["fall"] = p.precip === "snow" ? "snow" : wet ? "rain" : "none";
  const night = p.elevation < NIGHT_BELOW;
  const twilight = !night && p.elevation < 2;
  const grey = p.cloud >= 75 || wet || p.fog;
  const pick = (key: SceneKey, dim = 0): ScenePick => ({ key, fall, flash: p.thunder, dim, alt: SCENE_ALT[key] });

  if (p.terrain === "coast") {
    if (night) return pick(p.cloud >= 60 || wet || p.fog || p.precip === "snow" ? "coast-night-cloud" : "coast-night");
    if (grey || p.precip === "snow" || p.haze >= 0.5) return pick("coast-cloudy", twilight ? 0.35 : 0);
    return pick(p.elevation < GOLDEN_BELOW ? "coast-golden" : "coast-day");
  }
  if (night) {
    if (p.haze >= 0.5) return pick("valley-smoke", 0.55);
    return pick(p.cloud >= 60 || wet || p.fog || p.precip === "snow" ? "valley-night-cloud" : "valley-night");
  }
  if (p.haze >= 0.5) return pick("valley-smoke", twilight ? 0.3 : 0);
  if (p.precip === "snow") return pick("valley-snow", twilight ? 0.35 : 0);
  if (p.fog) return pick("valley-fog", twilight ? 0.35 : 0);
  if (wet) return pick("valley-rain", twilight ? 0.3 : 0);
  if (p.cloud >= 75) return pick("valley-cloudy", twilight ? 0.35 : 0);
  return pick(p.elevation < GOLDEN_BELOW ? "valley-golden" : "valley-day");
}
