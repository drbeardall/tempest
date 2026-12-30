"use client";

import { useEffect, useState } from "react";

/** The current clock is sampled outside render so position freshness is stable. */
export function useNavigationClock(): number {
  const [clock, setClock] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return clock;
}
