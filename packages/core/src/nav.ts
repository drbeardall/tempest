/**
 * Navigation resilience: compass state, bearings, coordinates for responders,
 * lost-mode content, message status, battery and crossing awareness.
 *
 * A bearing is a direction, not a route. A queued message is not a rescue.
 * A phone cannot detect a train. These are stated wherever they could be assumed.
 */
import { fmtAge } from "./time.ts";
import { compassPoint, round } from "./units.ts";

/* ───────────── compass ───────────── */

export interface HeadingSample {
  /** Degrees clockwise from north, or null when the sensor gave nothing. */
  heading: number | null;
  /** Estimated error in degrees. Negative means invalid (CLHeading convention, S22). */
  accuracy: number | null;
  reference: "magnetic" | "true";
  at: number;
  /** Why a live sensor sample cannot be used, when supplied by the host. */
  reason?: string;
}

export type HeadingState = "good" | "poor" | "invalid" | "stale" | "unavailable";

export interface HeadingView {
  state: HeadingState;
  /** Whether a needle may be drawn at all. No confident arrow without a valid heading. */
  showNeedle: boolean;
  text: string;
  detail: string;
}

export const HEADING_STALE_MS = 5_000;
export const HEADING_POOR_DEG = 25;

export interface OrientationReading {
  alpha?: number | null;
  beta?: number | null;
  gamma?: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

export const normalizeBearing = (degrees: number): number => ((degrees % 360) + 360) % 360;

/**
 * Only an actual compass/absolute sensor may provide north. A relative alpha
 * has an arbitrary origin. The screen-top vector is projected through the
 * W3C Z-X-Y rotations; screen rotation does not rotate the sensor frame.
 * https://www.w3.org/TR/orientation-event/
 */
export function headingFromOrientation(reading: OrientationReading, screenAngle: number, at: number): HeadingSample | null {
  if (!Number.isFinite(at) || !Number.isFinite(screenAngle)) return null;
  const base = { accuracy: null, reference: "magnetic" as const, at };
  const compass = reading.webkitCompassHeading;
  if (typeof compass === "number" && (!Number.isFinite(compass) || compass < 0 || compass >= 360)) return { ...base, heading: null, reason: "The device compass reading is invalid." };
  if (typeof compass === "number" && Number.isFinite(compass) && compass >= 0 && compass < 360) {
    const accuracy = reading.webkitCompassAccuracy;
    return {
      ...base,
      heading: normalizeBearing(compass + screenAngle),
      accuracy: typeof accuracy === "number" && Number.isFinite(accuracy) ? accuracy : null,
    };
  }
  if (reading.absolute !== true) return null;
  const { alpha, beta, gamma } = reading;
  if (typeof alpha !== "number" || !Number.isFinite(alpha) || alpha < 0 || alpha >= 360) return null;
  if (typeof beta !== "number" || !Number.isFinite(beta) || beta < -180 || beta > 180 || typeof gamma !== "number" || !Number.isFinite(gamma) || gamma < -90 || gamma > 90) {
    return { ...base, heading: null, reason: "The browser has not supplied the tilt readings needed for this compass." };
  }
  const a = alpha * Math.PI / 180;
  const b = beta * Math.PI / 180;
  const g = gamma * Math.PI / 180;
  const s = screenAngle * Math.PI / 180;
  // Do not show a confident screen-top bearing when it points into the sky.
  if (Math.cos(b) * Math.cos(g) < 0.5) return { ...base, heading: null, reason: "Hold the phone approximately flat, screen facing up, to read its heading." };
  const east = (Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g)) * Math.sin(s) - Math.sin(a) * Math.cos(b) * Math.cos(s);
  const north = (Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g)) * Math.sin(s) + Math.cos(a) * Math.cos(b) * Math.cos(s);
  if (Math.hypot(east, north) < 0.3) return { ...base, heading: null, reason: "Hold the phone flat so its heading can be resolved." };
  return { ...base, heading: normalizeBearing(Math.atan2(east, north) * 180 / Math.PI) };
}

export function headingView(s: HeadingSample | null, now: number): HeadingView {
  if (!s || s.heading == null) {
    return { state: "unavailable", showNeedle: false, text: "No heading", detail: s?.reason ?? "This device or app is not providing a compass heading." };
  }
  if (!Number.isFinite(s.heading) || !Number.isFinite(s.at) || !Number.isFinite(now) || s.at > now + 2_000 || (s.accuracy != null && (!Number.isFinite(s.accuracy) || s.accuracy < 0 || s.accuracy > 180))) {
    return { state: "invalid", showNeedle: false, text: "Heading invalid", detail: "The sensor reports an invalid reading. Move away from metal or magnets and follow your device's calibration instructions." };
  }
  if (now - s.at > HEADING_STALE_MS) {
    return { state: "stale", showNeedle: false, text: "Heading out of date", detail: `Last reading ${fmtAge(s.at, now)}. The needle is hidden until a fresh one arrives.` };
  }
  const deg = Math.round(normalizeBearing(s.heading)) % 360;
  const label = `${deg}° ${compassPoint(deg)} (${s.reference})`;
  if (s.accuracy != null && s.accuracy > HEADING_POOR_DEG) {
    return { state: "poor", showNeedle: true, text: label, detail: `Low accuracy: within about ±${Math.round(s.accuracy)}°. Magnetic interference is likely. Don't rely on it for a fine bearing.` };
  }
  return { state: "good", showNeedle: true, text: label, detail: s.accuracy != null ? `Sensor-reported uncertainty: ±${Math.round(s.accuracy)}°. This is where the top of the screen points, not the way you're traveling.` : "The browser does not report compass accuracy. This is where the top of the screen points, not the way you're traveling." };
}

/* ───────────── geometry ───────────── */

const R_KM = 6371.0088;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Initial great-circle bearing, degrees clockwise from true north. */
export function initialBearing(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const y = Math.sin(rad(lon2 - lon1)) * Math.cos(rad(lat2));
  const x = Math.cos(rad(lat1)) * Math.sin(rad(lat2)) - Math.sin(rad(lat1)) * Math.cos(rad(lat2)) * Math.cos(rad(lon2 - lon1));
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

export const BEARING_CAVEAT = "Straight-line bearing. Terrain not assessed: cliffs, rivers, closures and private land are not accounted for.";

/* ───────────── coordinates for responders ───────────── */

export type CoordFormat = "dd" | "dmm" | "dms";

export function fmtCoord(lat: number, lon: number, format: CoordFormat): string {
  const hemi = (v: number, pos: string, neg: string) => (v >= 0 ? pos : neg);
  if (format === "dd") return `${round(Math.abs(lat), 5).toFixed(5)}° ${hemi(lat, "N", "S")}, ${round(Math.abs(lon), 5).toFixed(5)}° ${hemi(lon, "E", "W")}`;
  const part = (v: number, pos: string, neg: string) => {
    // Round the total first so seconds/minutes carry into the next unit.
    if (format === "dmm") {
      const total = Math.round(Math.abs(v) * 60_000);
      const d = Math.floor(total / 60_000);
      const m = (total % 60_000) / 1000;
      return `${d}° ${m.toFixed(3)}′ ${hemi(v, pos, neg)}`;
    }
    const total = Math.round(Math.abs(v) * 36_000);
    const d = Math.floor(total / 36_000);
    const m = Math.floor((total % 36_000) / 600);
    const s = (total % 600) / 10;
    return `${d}° ${m}′ ${s.toFixed(1)}″ ${hemi(v, pos, neg)}`;
  };
  return `${part(lat, "N", "S")}, ${part(lon, "E", "W")}`;
}

/** Spoken form for a screen reader or a phone call: digits read one at a time. */
export function speakCoord(lat: number, lon: number): string {
  const one = (v: number, pos: string, neg: string) => `${round(Math.abs(v), 4).toFixed(4).split("").map((c) => (c === "." ? "point" : c)).join(" ")} degrees ${v >= 0 ? pos : neg}`;
  return `${one(lat, "north", "south")}, ${one(lon, "east", "west")}`;
}

export interface PositionFix {
  lat: number;
  lon: number;
  accuracyM: number | null;
  at: number;
}

export function validCoordinates(lat: number, lon: number): boolean {
  return Number.isFinite(lat) && lat >= -90 && lat <= 90 && Number.isFinite(lon) && lon >= -180 && lon <= 180;
}

export function positionSummary(fix: PositionFix | null, now: number): { text: string; reliable: boolean } {
  if (!fix) return { text: "No position yet.", reliable: false };
  if (!validCoordinates(fix.lat, fix.lon) || !Number.isFinite(fix.at) || !Number.isFinite(now) || fix.at > now + 5_000 || (fix.accuracyM != null && (!Number.isFinite(fix.accuracyM) || fix.accuracyM < 0))) return { text: "Position reading is invalid.", reliable: false };
  const age = now - fix.at;
  const acc = fix.accuracyM == null ? "accuracy unknown" : `within about ${Math.round(fix.accuracyM)} m`;
  const reliable = age < 120_000 && fix.accuracyM != null && fix.accuracyM <= 100;
  return { text: `${acc}, ${fmtAge(fix.at, now)}`, reliable };
}

/* ───────────── lost mode (USFS S23, NPS S51) ───────────── */

export const LOST_STEPS: { key: string; title: string; text: string; icon: string }[] = [
  { key: "S", title: "Stop", text: "Stop moving and take a breath. If there is immediate danger such as rising water, fire or rockfall, move only far enough to reach a safer nearby spot.", icon: "hand" },
  { key: "T", title: "Think", text: "How did you get here? What landmarks should you be able to see? Don't move until you have a specific reason to.", icon: "think" },
  { key: "O", title: "Observe", text: "Check your map and compass. Look for trail markers. Note the time, the light left, and the weather.", icon: "eye" },
  { key: "P", title: "Plan", text: "Think your options through, then pick one. If you're not confident, stay put. Stay put at nightfall, if you're injured, or near exhaustion.", icon: "map" },
];

export const LOST_SIGNALS = [
  "Blow a whistle three times, pause, and repeat. Three of anything is a distress signal.",
  "A whistle carries farther than your voice and costs no battery.",
  "Make yourself big and bright: open ground, a bright layer, a light at night.",
];

export const LOST_TELL_RESPONDERS = [
  "Your coordinates, their format, and how old they are",
  "The trail or area where you started",
  "Your last known location",
  "What you can see around you",
  "What you're wearing",
  "Any injuries or medical conditions",
];

export const LOST_IF_DANGEROUS = "If where you are is dangerous (rising water, rockfall, fire), move only as far as you must to reach a safer spot nearby.";

/* ───────────── message status ───────────── */

export type MessageStatus = "queued" | "sending" | "sent" | "delivered" | "acknowledged" | "failed";

export const MESSAGE_STATUS_TEXT: Record<MessageStatus, string> = {
  queued: "Waiting for a connection. Not sent yet.",
  sending: "Sending…",
  sent: "Left this phone. Not confirmed as received.",
  delivered: "Delivered to their device. Not confirmed as read.",
  acknowledged: "They replied.",
  failed: "Not sent. Try again, or move to find signal.",
};

/** True only when a human on the other end has answered. Nothing else counts as help on the way. */
export function helpConfirmed(status: MessageStatus): boolean {
  return status === "acknowledged";
}

/* ───────────── battery ───────────── */

export interface BatteryAdvice {
  steps: string[];
  /** Present when a power-saving step would endanger a medical or accessibility function. */
  conflict: string | null;
}

export function batteryAdvice(opts: { usesCgm: boolean; usesHearingDevice: boolean; levelPct: number | null }): BatteryAdvice {
  const steps = [
    "Dim the screen and keep it off between checks.",
    "Close apps you don't need and pause music and video.",
    "Download maps before you leave so the phone isn't searching for data.",
    "Keep the phone warm in the cold: batteries drain fast when chilled.",
  ];
  let conflict: string | null = null;
  if (opts.usesCgm) {
    conflict = "You use a glucose sensor app. Leave Low Power Mode off and Bluetooth on: Low Power Mode can stop the app running in the background and delay its alerts.";
  } else if (opts.usesHearingDevice) {
    conflict = "You use a hearing device. Keep Bluetooth on and don't mute alerts to save power.";
  } else {
    steps.unshift("Low Power Mode is reasonable here. It can slow location updates in this app.");
  }
  steps.push("This app never switches on airplane mode, turns off location, or mutes alerts for you.");
  if (opts.levelPct != null && opts.levelPct < 30) steps.unshift(`Battery is at ${Math.round(opts.levelPct)}%. Decide now whether you can finish and still make a call.`);
  return { steps, conflict };
}

/* ───────────── crossings (Operation Lifesaver S26) ───────────── */

export const CROSSING_PROMPT = [
  "Pause your audio and put the screen away.",
  "Look both ways and listen. Trains are quieter and faster than you expect, on any track, from either direction.",
  "Cross only at a marked crossing, and obey its signals.",
];

export const NO_TRAIN_DETECTION =
  "This is general crossing guidance, not automatic crossing monitoring. The phone cannot detect a train, and a missing reminder does not mean a clear track.";
