/** Decorative scene windows into the UNMODIFIED owner-supplied boards.
 * The renderer clips original pixels; it never crops the mock screen controls or readings.
 * Coordinates are in each original 1536 × 1024 board, documented in design/reference.
 */
import type { SceneKey } from "./photo.ts";
export interface ReferenceScene { board: "a" | "b"; x: number; y: number; width: number; height: number }
export const REFERENCE_BOARD_SIZE = { width: 1536, height: 1024 } as const;
export const REFERENCE_SCENES: Partial<Record<SceneKey, ReferenceScene>> = {
  "sunset-hood": { board: "b", x: 397, y: 104, width: 236, height: 76 },
  "trail-peak": { board: "a", x: 751, y: 615, width: 242, height: 119 },
  "wave-curl": { board: "a", x: 1012, y: 615, width: 240, height: 119 },
  "wave-rocks": { board: "b", x: 827, y: 542, width: 280, height: 130 },
  "smoke-forest": { board: "a", x: 1269, y: 615, width: 242, height: 119 },
  "smoke-ridge": { board: "b", x: 756, y: 680, width: 292, height: 129 },
  "vista-river": { board: "a", x: 222, y: 344, width: 132, height: 208 },
  "hood-mist": { board: "b", x: 190, y: 542, width: 158, height: 210 },
  "hiker-ridge": { board: "a", x: 0, y: 301, width: 355, height: 296 },
  "hiker-hood": { board: "b", x: 0, y: 542, width: 350, height: 270 },
};
