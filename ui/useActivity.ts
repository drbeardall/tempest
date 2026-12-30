"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { appendDistanceFix, breakDistanceTrack, createDistanceTrack } from "./core.ts";
import type { Host } from "./host.ts";

/** A foreground, explicitly started location session. No coordinates are persisted. */
export function useActivityTracker(host: Host) {
  const [track, setTrack] = useState(() => createDistanceTrack(Date.now()));
  const [status, setStatus] = useState<"idle" | "starting" | "active" | "paused" | "unavailable">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const generation = useRef(0);
  const running = useRef(false);
  const unsubscribe = useRef<(() => void) | null>(null);
  const stopSubscriptions = useCallback(() => {
    generation.current++;
    running.current = false;
    unsubscribe.current?.(); unsubscribe.current = null;
  }, []);
  const pause = useCallback((reason: "paused" | "background" | "unavailable" = "paused") => {
    stopSubscriptions();
    setTrack((old) => breakDistanceTrack(old, Date.now(), reason));
    setStatus(reason === "unavailable" ? "unavailable" : "paused");
    setMessage(reason === "background" ? "Tracking paused because the app was hidden. Resume when you return; the gap will not be counted." : reason === "paused" ? "Paused. Movement while paused is not added." : "Location tracking is unavailable.");
  }, [stopSubscriptions]);
  const start = useCallback(async () => {
    if (running.current) return;
    if (!host.watchPosition) { setStatus("unavailable"); setMessage("This browser cannot provide a location stream. Use HTTPS and a supported device."); return; }
    if (document.visibilityState === "hidden") { setMessage("Open this app in the foreground to start tracking."); return; }
    const id = ++generation.current;
    running.current = true;
    setTrack((old) => breakDistanceTrack(old, Date.now(), "paused"));
    setStatus("starting"); setMessage("Waiting for location permission and usable positions…");
    try {
      const stop = await host.watchPosition((fix) => {
        if (generation.current !== id || !running.current || document.visibilityState === "hidden") return;
        setTrack((old) => appendDistanceFix(old, fix, Date.now()));
        setStatus("active"); setMessage(null);
      }, (error) => {
        if (generation.current !== id) return;
        pause("unavailable"); setMessage(error);
      });
      if (generation.current !== id || !running.current) stop();
      else unsubscribe.current = stop;
    } catch {
      if (generation.current === id) { pause("unavailable"); setMessage("The location session could not start. No distance has been invented."); }
    }
  }, [host, pause]);
  const reset = useCallback(() => {
    pause(); setTrack(createDistanceTrack(Date.now())); setStatus("idle"); setMessage("Session reset. Tap Start to begin a new walk.");
  }, [pause]);
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === "hidden" && running.current) pause("background"); };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      stopSubscriptions();
    };
  }, [host, pause, stopSubscriptions]);
  return { track, status, message, start, pause, reset, supported: Boolean(host.watchPosition) };
}
