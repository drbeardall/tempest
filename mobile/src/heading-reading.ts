import type { HeadingSample } from "./core";

/** Expo reports a calibration class, not a measured angular error. */
export function nativeHeadingSample(raw: { magHeading: number; trueHeading: number; accuracy: number }, at: number): HeadingSample {
  const valid = (value: number) => Number.isFinite(value) && value >= 0 && value <= 360;
  const trueNorth = valid(raw.trueHeading);
  const heading = trueNorth ? raw.trueHeading : valid(raw.magHeading) ? raw.magHeading : null;
  const calibrated = Number.isInteger(raw.accuracy) && raw.accuracy >= 1 && raw.accuracy <= 3;
  return {
    heading: heading == null ? null : heading % 360,
    accuracy: calibrated ? null : -1,
    reference: trueNorth ? "true" : "magnetic",
    at,
    reason: calibrated ? undefined : "The device reports no usable compass calibration. Move away from magnetic interference before taking a bearing.",
  };
}

export function nativeCalibrationLabel(level: number): string {
  return ({ 0: "No calibration", 1: "Low calibration", 2: "Medium calibration", 3: "High calibration" } as Record<number, string>)[level] ?? "Calibration unavailable";
}
