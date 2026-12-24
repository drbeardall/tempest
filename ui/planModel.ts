"use client";

/** The outing being planned, shared by the Plan screen and the Guide. */
import { useMemo } from "react";
import { planModel } from "./core.ts";
import type { PlanModel } from "./core.ts";
import { useStore } from "./store.tsx";

export function usePlanModel(): PlanModel {
  const { saved, world } = useStore();
  return useMemo(() => planModel(saved.plan, saved.prefs, world), [saved.plan, saved.prefs, world]);
}
