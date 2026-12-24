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
  "rock-valley": require("../assets/scenes/rock-valley.jpg"),
  "range": require("../assets/scenes/range.jpg"),
};
export const ICON: ImageSourcePropType = require("../assets/scenes/icon.png");
/* eslint-enable @typescript-eslint/no-require-imports */
