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

export function headingView(s: HeadingSample | null, now: number): HeadingView {
  if (!s || s.heading == null) {
    return { state: "unavailable", showNeedle: false, text: "No heading", detail: "This device or app is not providing a compass heading." };
  }
  if (s.accuracy != null && s.accuracy < 0) {
    return { state: "invalid", showNeedle: false, text: "Heading invalid", detail: "The sensor reports an invalid reading. Move away from metal, magnets and electronics, then wave the phone in a figure eight." };
  }
  if (now - s.at > HEADING_STALE_MS) {
    return { state: "stale", showNeedle: false, text: "Heading out of date", detail: `Last reading ${fmtAge(s.at, now)}. The needle is hidden until a fresh one arrives.` };
  }
  const deg = Math.round(((s.heading % 360) + 360) % 360);
  const label = `${deg}° ${compassPoint(deg)} (${s.reference})`;
  if (s.accuracy != null && s.accuracy > HEADING_POOR_DEG) {
    return { state: "poor", showNeedle: true, text: label, detail: `Low accuracy: within about ±${Math.round(s.accuracy)}°. Magnetic interference is likely. Don't rely on it for a fine bearing.` };
  }
  return { state: "good", showNeedle: true, text: label, detail: s.accuracy != null ? `Within about ±${Math.round(s.accuracy)}°. This is where the phone points, not the way you're traveling.` : "This is where the phone points, not the way you're traveling." };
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
    const a = Math.abs(v);
    const d = Math.floor(a);
    const mFull = (a - d) * 60;
    if (format === "dmm") return `${d}° ${mFull.toFixed(3)}′ ${hemi(v, pos, neg)}`;
    const m = Math.floor(mFull);
    const s = (mFull - m) * 60;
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

export function positionSummary(fix: PositionFix | null, now: number): { text: string; reliable: boolean } {
  if (!fix) return { text: "No position yet.", reliable: false };
  const age = now - fix.at;
  const acc = fix.accuracyM == null ? "accuracy unknown" : `within about ${Math.round(fix.accuracyM)} m`;
  const reliable = age < 120_000 && fix.accuracyM != null && fix.accuracyM <= 100;
  return { text: `${acc}, ${fmtAge(fix.at, now)}`, reliable };
}

/* ───────────── lost mode (USFS S23, NPS S51) ───────────── */

export const LOST_STEPS: { key: string; title: string; text: string; icon: string }[] = [
  { key: "S", title: "Stop", text: "Stop walking. Sit down, breathe, and stay put. Panic is the real danger.", icon: "hand" },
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
  "This is a reminder near a mapped crossing. The phone cannot detect a train, and a missing reminder does not mean a clear track.";
