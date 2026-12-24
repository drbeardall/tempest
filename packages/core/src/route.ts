/**
 * RouteDurationEstimator. Time comes before liters: every water, light and layer
 * decision hangs off how long you are out.
 *
 * Two pace bases are kept visibly distinct:
 *  - "known-pace": the user's pace on comparable terrain. Grade is already in it,
 *    so NO elevation correction is applied (never correct twice).
 *  - "flat-pace": a flat-ground pace plus an ascent allowance (heuristic H-PACE-1,
 *    Naismith-style: one hour per 600 m climbed) and a surface factor.
 */
import { round } from "./units.ts";

export interface RouteSegment {
  km: number;
  ascentM: number;
  descentM: number;
  surface: "paved" | "trail" | "rough" | "snow";
  label?: string;
}

export interface RouteInput {
  name: string;
  segments: RouteSegment[];
  /** True when the user confirmed the route and its direction. */
  confirmed: boolean;
}

export type PaceBasis = { kind: "known-pace"; kmh: number; note: string } | { kind: "flat-pace"; kmh: number };

export interface DurationEstimate {
  distanceKm: number;
  ascentM: number;
  descentM: number;
  movingH: number;
  breaksH: number;
  totalH: number;
  /** A planning range. A heuristic allowance, not a statistical interval. */
  rangeH: [number, number];
  basis: PaceBasis["kind"];
  terrainApplied: boolean;
  assumptions: string[];
  ruleId: "H-PACE-1";
}

const SURFACE_FACTOR: Record<RouteSegment["surface"], number> = { paved: 1, trail: 1, rough: 1.2, snow: 1.5 };
const ASCENT_M_PER_HOUR = 600;

export function estimateDuration(route: RouteInput, pace: PaceBasis, breaksH: number): DurationEstimate {
  const distanceKm = route.segments.reduce((s, x) => s + x.km, 0);
  const ascentM = route.segments.reduce((s, x) => s + x.ascentM, 0);
  const descentM = route.segments.reduce((s, x) => s + x.descentM, 0);
  const assumptions: string[] = [];
  let movingH: number;
  let terrainApplied = false;

  if (pace.kind === "known-pace") {
    movingH = distanceKm / pace.kmh;
    assumptions.push(`Pace from ${pace.note}. Grade and surface are assumed to be reflected in that pace, so no climb allowance is added.`);
  } else {
    movingH = 0;
    for (const seg of route.segments) {
      movingH += (seg.km / pace.kmh) * SURFACE_FACTOR[seg.surface] + seg.ascentM / ASCENT_M_PER_HOUR;
    }
    terrainApplied = ascentM > 0 || route.segments.some((s) => SURFACE_FACTOR[s.surface] !== 1);
    assumptions.push(`Flat-ground pace plus one hour per ${ASCENT_M_PER_HOUR} m climbed, a rule of thumb. Descent is not credited.`);
  }
  assumptions.push("The return leg is not assumed to match the outbound leg in time or weather.");
  if (!route.confirmed) assumptions.push("Route and direction are not confirmed.");

  const totalH = movingH + breaksH;
  // Planning allowance: a little faster is possible, slower is more likely.
  const rangeH: [number, number] = [round(movingH * 0.95 + breaksH, 2), round(movingH * 1.2 + breaksH, 2)];
  return {
    distanceKm: round(distanceKm, 3),
    ascentM,
    descentM,
    movingH: round(movingH, 4),
    breaksH,
    totalH: round(totalH, 4),
    rangeH,
    basis: pace.kind,
    terrainApplied,
    assumptions,
    ruleId: "H-PACE-1",
  };
}

/** Latest start that still finishes by `deadline` (e.g. sunset) using the slow end of the range. */
export function latestStart(estimate: DurationEstimate, deadline: number, bufferH = 0.5): number {
  return deadline - (estimate.rangeH[1] + bufferH) * 3_600_000;
}

/** Turn-around time for an out-and-back: half the slow-end time after starting. */
export function turnaroundTime(estimate: DurationEstimate, start: number, deadline: number, bufferH = 0.5): number {
  const halfway = start + (estimate.totalH / 2) * 3_600_000;
  const mustTurn = deadline - (estimate.rangeH[1] / 2 + bufferH) * 3_600_000;
  return Math.min(halfway, mustTurn);
}

/**
 * The 10.7-mile demonstration fixture from the specification. A hypothetical
 * outing, not a personal prescription: body size and trail weather are not inputs.
 */
export const FIXTURE_10_7: { route: RouteInput; pace: PaceBasis; breaksH: number } = {
  route: {
    name: "Demonstration loop (hypothetical 10.7 mi)",
    confirmed: true,
    segments: [
      { km: 4.3 * 1.609344, ascentM: 520, descentM: 60, surface: "trail", label: "Climb to the ridge" },
      { km: 2.1 * 1.609344, ascentM: 190, descentM: 120, surface: "trail", label: "Ridge traverse" },
      { km: 4.3 * 1.609344, ascentM: 30, descentM: 560, surface: "trail", label: "Descent" },
    ],
  },
  pace: { kind: "known-pace", kmh: 2.0 * 1.609344, note: "a hypothetical hiker's comparable outings (2.0 mph)" },
  breaksH: 0.65,
};
