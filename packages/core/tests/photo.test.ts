import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { SCENE_ALT, SCENE_KEYS, scenePhoto } from "../src/art/photo.ts";

const clear = { terrain: "valley" as const, elevation: 40, cloud: 10, precip: "none" as const, fog: false, thunder: false, haze: 0, waveM: null };

test("the picture is toned to the hour and the sky: night is never shown as a bright day", () => {
  assert.equal(scenePhoto(clear).grade, "none");
  assert.equal(scenePhoto({ ...clear, elevation: -20 }).grade, "night");
  assert.equal(scenePhoto({ ...clear, elevation: -20, cloud: 100, precip: "rain" }).grade, "night");
  assert.equal(scenePhoto({ ...clear, cloud: 90 }).grade, "cloud");
  assert.equal(scenePhoto({ ...clear, precip: "drizzle" }).grade, "cloud");
  assert.equal(scenePhoto({ ...clear, fog: true }).grade, "fog");
  assert.match(scenePhoto({ ...clear, elevation: -20 }).alt, /night/);
});

test("smoke and the coast have their own pictures", () => {
  assert.equal(scenePhoto(clear).key, "hiker-ridge");
  assert.equal(scenePhoto(clear).wide, "hiker-hood");
  assert.equal(scenePhoto({ ...clear, haze: 0.8 }).key, "smoke-forest");
  assert.equal(scenePhoto({ ...clear, terrain: "coast", haze: 0.8 }).key, "smoke-forest");
  const coast = { ...clear, terrain: "coast" as const };
  assert.equal(scenePhoto(coast).key, "wave-curl");
  assert.equal(scenePhoto({ ...coast, cloud: 95, precip: "heavy" }).key, "wave-rocks");
  assert.equal(scenePhoto({ ...coast, waveM: 4 }).key, "wave-rocks");
});

test("falling rain and snow and lightning are passed on for the live overlay", () => {
  assert.equal(scenePhoto({ ...clear, precip: "drizzle" }).fall, "rain");
  assert.equal(scenePhoto({ ...clear, precip: "snow" }).fall, "snow");
  assert.equal(scenePhoto(clear).fall, "none");
  assert.equal(scenePhoto({ ...clear, thunder: true }).flash, true);
});

test("every picture exists for the web and the phone, with words for people who cannot see it", () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
  for (const key of SCENE_KEYS) {
    assert.ok(existsSync(join(root, "public", "scenes", `${key}.webp`)), `public/scenes/${key}.webp is missing: run python3 scripts/build_reference_art.py`);
    assert.ok(existsSync(join(root, "mobile", "assets", "scenes", `${key}.jpg`)), `mobile/assets/scenes/${key}.jpg is missing`);
    assert.ok(SCENE_ALT[key].length > 20, `${key} needs alt text`);
  }
});
