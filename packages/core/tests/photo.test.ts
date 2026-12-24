import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SCENE_ALT, SCENE_KEYS, scenePhoto } from "../src/art/photo.ts";

const clear = { terrain: "valley" as const, elevation: 40, cloud: 10, precip: "none" as const, fog: false, thunder: false, haze: 0 };

test("the picture matches the sky: night is never shown as day", () => {
  assert.equal(scenePhoto(clear).key, "valley-day");
  assert.equal(scenePhoto({ ...clear, elevation: 4 }).key, "valley-golden");
  assert.equal(scenePhoto({ ...clear, elevation: -20 }).key, "valley-night");
  assert.equal(scenePhoto({ ...clear, elevation: -20, cloud: 100 }).key, "valley-night-cloud");
  assert.equal(scenePhoto({ ...clear, elevation: -20, precip: "rain" }).key, "valley-night-cloud");
  assert.equal(scenePhoto({ ...clear, cloud: 90 }).key, "valley-cloudy");
});

test("weather that changes what you do outranks a pretty sky", () => {
  assert.equal(scenePhoto({ ...clear, elevation: 4, precip: "rain" }).key, "valley-rain");
  assert.equal(scenePhoto({ ...clear, precip: "snow" }).key, "valley-snow");
  assert.equal(scenePhoto({ ...clear, fog: true }).key, "valley-fog");
  assert.equal(scenePhoto({ ...clear, elevation: 4, haze: 0.8 }).key, "valley-smoke");
  assert.equal(scenePhoto({ ...clear, elevation: -30, haze: 0.8 }).key, "valley-smoke");
  assert.ok(scenePhoto({ ...clear, elevation: -30, haze: 0.8 }).dim > 0.3, "smoke after dark is darkened");
});

test("the coast has its own pictures", () => {
  const coast = { ...clear, terrain: "coast" as const };
  assert.equal(scenePhoto(coast).key, "coast-day");
  assert.equal(scenePhoto({ ...coast, elevation: 3 }).key, "coast-golden");
  assert.equal(scenePhoto({ ...coast, cloud: 95, precip: "heavy" }).key, "coast-cloudy");
  assert.equal(scenePhoto({ ...coast, elevation: -15 }).key, "coast-night");
  assert.equal(scenePhoto({ ...coast, elevation: -15, cloud: 100, precip: "heavy" }).key, "coast-night-cloud");
});

test("falling rain and snow, lightning and twilight are passed on for the live overlay", () => {
  assert.equal(scenePhoto({ ...clear, precip: "drizzle" }).fall, "rain");
  assert.equal(scenePhoto({ ...clear, precip: "snow" }).fall, "snow");
  assert.equal(scenePhoto(clear).fall, "none");
  assert.equal(scenePhoto({ ...clear, thunder: true }).flash, true);
  assert.ok(scenePhoto({ ...clear, elevation: -1, cloud: 100 }).dim > 0, "cloudy twilight is darkened");
  assert.equal(scenePhoto({ ...clear, elevation: 30, cloud: 100 }).dim, 0);
});

test("every scene has a painted file and words for people who cannot see it", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  for (const key of SCENE_KEYS) {
    assert.ok(existsSync(join(root, "public", "scenes", `${key}.webp`)), `public/scenes/${key}.webp is missing: run python3 scripts/paint_scenes.py`);
    if (key !== "fore") assert.ok(SCENE_ALT[key].length > 20, `${key} needs alt text`);
  }
});
