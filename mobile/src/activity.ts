import * as Location from "expo-location";
import { Pedometer } from "expo-sensors";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { appendDistanceFix, breakDistanceTrack, createDistanceTrack } from "./core";
import type { DistanceTrack } from "./core";
import { appendStepSample, beginStepSegment, emptyStepSession } from "./step-session";
import type { StepSession } from "./step-session";

export type ActivityStatus = "idle" | "starting" | "active" | "paused" | "unavailable" | "denied" | "error";
export interface NativeActivitySnapshot {
  startedAt: number | null;
  steps: StepSession;
  stepsStatus: ActivityStatus;
  stepsNote: string;
  distance: DistanceTrack;
  gpsStatus: ActivityStatus;
  gpsNote: string;
}

function emptyActivity(): NativeActivitySnapshot {
  return {
    startedAt: null, steps: emptyStepSession(),
    stepsStatus: Platform.OS === "web" ? "unavailable" : "idle",
    stepsNote: Platform.OS === "web" ? "The native step sensor is unavailable in this browser. No count is substituted." : "Start to request motion permission and count this foreground session.",
    distance: createDistanceTrack(0), gpsStatus: "idle",
    gpsNote: "GPS distance starts only when you choose it and grant location permission.",
  };
}

interface Runtime {
  alive: boolean;
  snapshot: NativeActivitySnapshot;
  stepGeneration: number;
  gpsGeneration: number;
  stepSubscription: { remove: () => void } | null;
  gpsSubscription: Location.LocationSubscription | null;
}

function removeSteps(r: Runtime) {
  r.stepGeneration++;
  r.stepSubscription?.remove();
  r.stepSubscription = null;
}
function removeGps(r: Runtime) {
  r.gpsGeneration++;
  r.gpsSubscription?.remove();
  r.gpsSubscription = null;
}
const running = (status: ActivityStatus) => status === "active" || status === "starting";
const inBackground = () => AppState.currentState === "background";

/** Opt-in foreground sessions. No daily-health-store query, background task or retained route history. */
export function useNativeActivity() {
  const [snapshot, setSnapshot] = useState(emptyActivity);
  const runtime = useRef<Runtime>({ alive: true, snapshot, stepGeneration: 0, gpsGeneration: 0, stepSubscription: null, gpsSubscription: null });
  const publish = useCallback((next: NativeActivitySnapshot) => {
    runtime.current.snapshot = next;
    if (runtime.current.alive) setSnapshot(next);
  }, []);

  const pause = useCallback((reason: "paused" | "background" = "paused") => {
    const r = runtime.current;
    removeSteps(r);
    removeGps(r);
    const note = reason === "background" ? "Paused when the app left the foreground. Resume explicitly; the gap is not counted." : "Paused. Resume starts a new sensor segment; the gap is not counted.";
    publish({
      ...r.snapshot,
      stepsStatus: running(r.snapshot.stepsStatus) ? "paused" : r.snapshot.stepsStatus,
      stepsNote: running(r.snapshot.stepsStatus) ? note : r.snapshot.stepsNote,
      distance: breakDistanceTrack(r.snapshot.distance, Date.now(), reason),
      gpsStatus: running(r.snapshot.gpsStatus) ? "paused" : r.snapshot.gpsStatus,
      gpsNote: running(r.snapshot.gpsStatus) ? note : r.snapshot.gpsNote,
    });
  }, [publish]);

  useEffect(() => {
    const r = runtime.current;
    r.alive = true;
    const listener = AppState.addEventListener("change", (state) => { if (state === "background") pause("background"); });
    return () => { r.alive = false; removeSteps(r); removeGps(r); listener.remove(); };
  }, [pause]);

  const reset = useCallback(() => {
    const r = runtime.current;
    removeSteps(r);
    removeGps(r);
    publish(emptyActivity());
  }, [publish]);

  const startSteps = useCallback(async () => {
    const r = runtime.current;
    if (running(r.snapshot.stepsStatus) || inBackground()) return;
    if (Platform.OS === "web") {
      publish({ ...r.snapshot, stepsStatus: "unavailable", stepsNote: "The native step sensor is unavailable in this browser. No count is substituted." });
      return;
    }
    const generation = ++r.stepGeneration;
    const current = () => r.alive && generation === r.stepGeneration;
    publish({ ...r.snapshot, stepsStatus: "starting", stepsNote: "Checking this device and motion permission…" });
    try {
      const available = await Pedometer.isAvailableAsync();
      if (!current()) return;
      if (!available) {
        publish({ ...r.snapshot, stepsStatus: "unavailable", stepsNote: "This device does not provide a pedometer. Android requires a development or standalone build; Expo Go cannot supply this permission." });
        return;
      }
      const permission = await Pedometer.requestPermissionsAsync();
      if (!current()) return;
      if (!permission.granted) {
        publish({ ...r.snapshot, stepsStatus: "denied", stepsNote: permission.canAskAgain ? "Motion permission was not granted. You can try again when ready." : "Motion permission is off. Enable it in the phone's settings if you want to count steps." });
        return;
      }
      if (inBackground()) { pause("background"); return; }
      publish({ ...r.snapshot, startedAt: r.snapshot.startedAt ?? Date.now(), steps: beginStepSegment(r.snapshot.steps), stepsStatus: "active", stepsNote: "Waiting for the first actual step-sensor update. This is a session count, not today's total." });
      const subscription = Pedometer.watchStepCount((reading) => {
        if (!current()) return;
        const update = appendStepSample(r.snapshot.steps, reading.steps, Date.now());
        if (update.problem === "counter-reset") {
          removeSteps(r);
          publish({ ...r.snapshot, stepsStatus: "error", stepsNote: "The sensor counter restarted. The last measured total is retained; resume to start a new segment." });
          return;
        }
        if (update.problem) {
          publish({ ...r.snapshot, stepsNote: "An invalid sensor update was ignored. The last measured count is unchanged." });
          return;
        }
        publish({ ...r.snapshot, steps: update.session, stepsNote: "Sensor-reported steps in the foreground segments of this session." });
      });
      if (!current()) subscription.remove();
      else r.stepSubscription = subscription;
    } catch {
      if (!current()) return;
      removeSteps(r);
      publish({ ...r.snapshot, stepsStatus: "error", stepsNote: "The pedometer could not start. Check motion permission and device support. Android needs a development or standalone build, not Expo Go." });
    }
  }, [pause, publish]);

  const startGps = useCallback(async () => {
    const r = runtime.current;
    if (running(r.snapshot.gpsStatus) || inBackground()) return;
    const generation = ++r.gpsGeneration;
    const current = () => r.alive && generation === r.gpsGeneration;
    publish({ ...r.snapshot, gpsStatus: "starting", gpsNote: "Requesting foreground location for this distance session…" });
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!current()) return;
      if (!permission.granted) {
        publish({ ...r.snapshot, gpsStatus: "denied", gpsNote: permission.canAskAgain ? "Location permission was not granted. No distance is recorded." : "Location permission is off. Enable it in the phone's settings if you want GPS distance." });
        return;
      }
      if (inBackground()) { pause("background"); return; }
      const now = Date.now();
      const distance = r.snapshot.distance.startedAt === 0 ? createDistanceTrack(now) : breakDistanceTrack(r.snapshot.distance, now, "paused");
      publish({ ...r.snapshot, startedAt: r.snapshot.startedAt ?? now, distance, gpsStatus: "active", gpsNote: "Waiting for two usable location fixes. The distance is an approximate GPS measurement." });
      const subscription = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 3, timeInterval: 5000, mayShowUserSettingsDialog: true }, (location) => {
        if (!current()) return;
        const at = Date.now();
        if (location.mocked === true) {
          publish({ ...r.snapshot, distance: breakDistanceTrack(r.snapshot.distance, at, "unavailable"), gpsNote: "The operating system identified a simulated location. It was not counted." });
          return;
        }
        const track = appendDistanceFix(r.snapshot.distance, { lat: location.coords.latitude, lon: location.coords.longitude, accuracyM: location.coords.accuracy, at: location.timestamp }, at);
        publish({ ...r.snapshot, distance: track, gpsNote: track.lastReason });
      }, () => {
        if (!current()) return;
        removeGps(r);
        publish({ ...r.snapshot, distance: breakDistanceTrack(r.snapshot.distance, Date.now(), "unavailable"), gpsStatus: "error", gpsNote: "Location updates stopped. The last measured distance is retained and the gap will not be joined." });
      });
      if (!current()) subscription.remove();
      else r.gpsSubscription = subscription;
    } catch {
      if (!current()) return;
      removeGps(r);
      publish({ ...r.snapshot, distance: breakDistanceTrack(r.snapshot.distance, Date.now(), "unavailable"), gpsStatus: "error", gpsNote: "GPS distance could not start. Check location permission and location services." });
    }
  }, [pause, publish]);

  return { snapshot, startSteps, startGps, pause, reset };
}
