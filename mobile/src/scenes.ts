/**
 * The app's pictures, bundled with it. They are the owner's concept art, cut from the design boards
 * and enlarged by scripts/build_reference_art.py; public/scenes holds the web copies.
 */
import type { ImageSourcePropType } from "react-native";
import type { SceneKey } from "./core";

/* eslint-disable @typescript-eslint/no-require-imports -- Metro bundles images through require() */
export const SCENES: Record<SceneKey, ImageSourcePropType> = {
  "hiker-ridge": require("../assets/scenes/hiker-ridge.jpg"),
  "hiker-hood": require("../assets/scenes/hiker-hood.jpg"),
  "hiker-tall": require("../assets/scenes/hiker-tall.jpg"),
  "sunset-hood": require("../assets/scenes/sunset-hood.jpg"),
  "trail-peak": require("../assets/scenes/trail-peak.jpg"),
  "wave-curl": require("../assets/scenes/wave-curl.jpg"),
  "wave-rocks": require("../assets/scenes/wave-rocks.jpg"),
  "smoke-forest": require("../assets/scenes/smoke-forest.jpg"),
  "smoke-ridge": require("../assets/scenes/smoke-ridge.jpg"),
  "vista-river": require("../assets/scenes/vista-river.jpg"),
  "hood-mist": require("../assets/scenes/hood-mist.jpg"),
};

/** The boards' small illustrated pieces, lifted onto a clear ground: glossy badges, painted items and gold line icons. */
export const PIECES = {
  "badge-plan": require("../assets/scenes/badge-plan.png"),
  "badge-health": require("../assets/scenes/badge-health.png"),
  "badge-guard": require("../assets/scenes/badge-guard.png"),
  "badge-navigate": require("../assets/scenes/badge-navigate.png"),
  "badge-guide": require("../assets/scenes/badge-guide.png"),
  "badge-help": require("../assets/scenes/badge-help.png"),
  "item-wear": require("../assets/scenes/item-wear.png"),
  "item-umbrella": require("../assets/scenes/item-umbrella.png"),
  "item-shoes": require("../assets/scenes/item-shoes.png"),
  "item-carry": require("../assets/scenes/item-carry.png"),
  "glyph-coat": require("../assets/scenes/glyph-coat.png"),
  "glyph-umbrella": require("../assets/scenes/glyph-umbrella.png"),
  "glyph-sunglasses": require("../assets/scenes/glyph-sunglasses.png"),
  "glyph-bottle": require("../assets/scenes/glyph-bottle.png"),
  "glyph-compass": require("../assets/scenes/glyph-compass.png"),
  "glyph-lifejacket": require("../assets/scenes/glyph-lifejacket.png"),
} satisfies Record<string, ImageSourcePropType>;
export type PieceKey = keyof typeof PIECES;
export const ICON: ImageSourcePropType = require("../assets/scenes/icon.png");
/** The logo mark lifted off the boards, on a clear ground. */
export const MARK: ImageSourcePropType = require("../assets/scenes/mark.png");
/* eslint-enable @typescript-eslint/no-require-imports */
