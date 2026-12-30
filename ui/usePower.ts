"use client";

import { useEffect, useMemo, useState } from "react";
import { normalizePowerSample, summarizePower, unavailablePower } from "./core.ts";
import type { PowerSample } from "./core.ts";
import type { Host } from "./host.ts";

/** Session-only genuine OS readings. No battery or location history is persisted. */
export function usePowerMonitor(host: Host, now: number) {
  const [sample, setSample] = useState<PowerSample>(() => unavailablePower(Date.now()));
  const [samples, setSamples] = useState<PowerSample[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let disposed = false;
    let stop: (() => void) | null = null;
    const watch = host.watchPower;
    if (!watch) return;
    void watch((raw) => {
      if (disposed) return;
      const next = normalizePowerSample(raw, Date.now());
      setSample(next);
      if (next.supported) setError(null);
      setSamples((old) => [...old.filter((s) => s.at < next.at && next.at - s.at < 2 * 3_600_000), next].slice(-180));
    }, (message) => { if (!disposed) setError(message); }).then((unsubscribe) => {
      if (disposed) unsubscribe();
      else stop = unsubscribe;
    }).catch(() => { if (!disposed) setError("Battery readings are unavailable in this browser."); });
    return () => { disposed = true; stop?.(); };
  }, [host]);
  const trend = useMemo(() => summarizePower(samples, now), [samples, now]);
  return { sample, samples, trend, error };
}
