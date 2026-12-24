/**
 * The outfit picture: the clothing plan drawn on a figure. It may only show what
 * the plan says, and its alt text has to carry the same advice in words.
 */
import assert from "node:assert/strict";
import test from "node:test";
import { clothingPlan } from "../src/clothing.ts";
import type { OutingContext } from "../src/clothing.ts";
import { OUTFIT_DARK, OUTFIT_LIGHT, outfitFigure, outfitFromPlan } from "../src/art/outfit.ts";
import type { VNode } from "../src/art/vnode.ts";
import { DEFAULT_PREFS } from "../src/model.ts";
import type { HourPoint } from "../src/model.ts";
import { CANBY } from "../../providers/src/index.ts";

const hp = (over: Partial<HourPoint>): HourPoint => ({ t: Date.UTC(2027, 6, 14, 19), tempC: 18, apparentC: 18, humidity: 50, precipProb: 0, precipMm: 0, code: 1, cloud: 10, windKmh: 8, gustKmh: 12, uv: 5, ...over });
const ctx = (over: Partial<OutingContext> = {}): OutingContext => ({ activity: "walk", intensity: "easy", setting: "urban", place: CANBY, prefs: DEFAULT_PREFS, ...over });
const flat = (nodes: VNode[]): VNode[] => nodes.flatMap((n) => [n, ...flat(n.c ?? [])]);

const wetCold = () => clothingPlan([hp({ tempC: 3, apparentC: -1, precipProb: 85, precipMm: 1.5, code: 63, uv: 0, gustKmh: 18 }), hp({ tempC: 3, apparentC: -1, precipProb: 85, precipMm: 1.5, code: 63, uv: 0, gustKmh: 18 })], ctx());

test("the figure wears what the plan says and nothing else", () => {
  const spec = outfitFromPlan(wetCold());
  assert.equal(spec.top, "shell");
  assert.equal(spec.under, "coat", "the warm coat shows at the collar under the shell");
  assert.equal(spec.hoodUp, true);
  assert.equal(spec.head, "beanie");
  assert.equal(spec.gloves, true);
  assert.equal(spec.umbrella, "carry");
  assert.equal(spec.sunglasses, false);
  const dry = outfitFromPlan(clothingPlan([hp({ tempC: 24, apparentC: 25, uv: 8 })], ctx()));
  assert.equal(dry.top, "tee");
  assert.equal(dry.legs, "shorts");
  assert.equal(dry.umbrella, "none");
  assert.equal(dry.rain, false);
});

test("the alt text repeats the advice in words", () => {
  const spec = outfitFromPlan(wetCold());
  assert.match(spec.alt, /warm coat/);
  assert.match(spec.alt, /rain shell/);
  assert.match(outfitFigure(spec, OUTFIT_DARK).alt, /warm coat/);
});

test("the figure is line art: every garment is outlined in the palette's line colour", () => {
  for (const palette of [OUTFIT_DARK, OUTFIT_LIGHT]) {
    const all = flat(outfitFigure(outfitFromPlan(wetCold()), palette).nodes);
    const strokes = new Set(all.map((n) => n.a?.stroke).filter(Boolean));
    assert.ok(strokes.has(palette.line), "garments carry the line colour");
    assert.ok(strokes.has(palette.bodyLine), "the neutral figure has its own, quieter line");
    const filledWithoutEdge = all.filter((n) => n.t !== "g" && n.a?.fill && n.a.fill !== "none" && !n.a.stroke && n.a.opacity === undefined);
    assert.deepEqual(filledWithoutEdge.map((n) => n.t), [], "no flat, unoutlined shapes");
  }
});

test("without a temperature there is nothing to draw, and the alt text says so", () => {
  const plan = clothingPlan([], ctx());
  assert.match(outfitFromPlan(plan).alt, /No outfit can be drawn/);
});
