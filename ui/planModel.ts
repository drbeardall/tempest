"use client";

/**
 * The outing being planned, computed once from the saved plan and the World.
 * Plan renders it and the Guide answers from it, so they cannot disagree.
 */
import { useMemo } from "react";
import {
  DAY,
  FIXTURE_10_7,
  FIXTURE_RATE,
  HOUR,
  REFERENCE_RATES,
  alertWindowOverlap,
  clothingPlan,
  dayLight,
  effectiveRecords,
  estimateDuration,
  evaluateWindow,
  hoursBetween,
  hydrationPlan,
  latestStart,
  refillStatusFrom,
  startOfLocalDay,
  summarizeOuting,
  turnaroundTime,
} from "./core.ts";
import type { PaceBasis, PlanningRate, RefillPoint, RefillStatus, RouteInput } from "./core.ts";
import { useStore } from "./store.tsx";

export function usePlanModel() {
  const { saved, world, place } = useStore();
  const plan = saved.plan;
  const prefs = saved.prefs;
  const zone = place.zone;

  /* ── route and time ── */
  const fixture = plan.preset === "fixture";
  const route: RouteInput = useMemo(
    () => (fixture ? FIXTURE_10_7.route : { name: "Your route", confirmed: true, segments: [{ km: plan.distanceKm, ascentM: plan.ascentM, descentM: plan.ascentM, surface: "trail" as const }] }),
    [fixture, plan.distanceKm, plan.ascentM],
  );
  const pace: PaceBasis = useMemo(
    () => (fixture ? FIXTURE_10_7.pace : plan.paceKind === "known" ? { kind: "known-pace", kmh: Math.max(0.5, plan.paceKmh), note: "your own pace on comparable outings" } : { kind: "flat-pace", kmh: Math.max(0.5, plan.paceKmh) }),
    [fixture, plan.paceKind, plan.paceKmh],
  );
  const est = useMemo(() => estimateDuration(route, pace, (fixture ? FIXTURE_10_7.breaksH * 60 : plan.breaksMin) / 60), [route, pace, fixture, plan.breaksMin]);

  const day0 = startOfLocalDay(world.now, zone);
  const startAt = day0 + plan.startDay * DAY + plan.startHour * HOUR;
  const finishAt = startAt + est.totalH * HOUR;
  const finishLate = startAt + est.rangeH[1] * HOUR;
  const light = dayLight(world.weather, startAt, place);
  const sunset = light.sunset;
  const sunrise = light.sunrise;
  const latest = sunset != null ? latestStart(est, sunset) : null;
  const turn = sunset != null ? turnaroundTime(est, startAt, sunset) : null;
  const lateDark = sunset != null && finishLate > sunset;
  const startsDark = sunrise != null && startAt < sunrise;

  /* ── conditions in those hours ── */
  const hours = useMemo(() => (world.weather ? hoursBetween(world.weather, Math.floor(startAt / HOUR) * HOUR, finishLate) : []), [world.weather, startAt, finishLate]);
  const covered = hours.length >= Math.max(1, Math.floor(est.totalH) - 1);
  const win = useMemo(() => (covered ? evaluateWindow(world, hours, prefs) : null), [covered, world, hours, prefs]);
  const cond = useMemo(() => (covered ? summarizeOuting(hours, place) : null), [covered, hours, place]);
  const clothing = useMemo(() => (covered ? clothingPlan(hours, { activity: "hike", intensity: "moderate", setting: "trail", place, prefs }) : null), [covered, hours, place, prefs]);
  const alerts = world.alerts.alerts.filter((a) => alertWindowOverlap(a, startAt, finishLate));

  /* ── water ── */
  const rateLo = Math.min(plan.customRate[0], plan.customRate[1]);
  const rateHi = Math.max(plan.customRate[0], plan.customRate[1]);
  const rate = useMemo(
    (): PlanningRate | null =>
      plan.rateId === "fixture" ? FIXTURE_RATE : plan.rateId === "custom" ? { lo: rateLo, hi: rateHi, basis: "user-entered", note: "the range you entered" } : (REFERENCE_RATES.find((r) => r.id === plan.rateId)?.rate ?? null),
    [plan.rateId, rateLo, rateHi],
  );
  const official = useMemo(() => refillStatusFrom(effectiveRecords(world.water.records)), [world.water.records]);
  const refillStatus: RefillStatus = official ? official.status : plan.refillStatus;
  const refills = useMemo((): RefillPoint[] => (plan.refillOn ? [{ id: "mid", name: "Halfway source", at: 0.5, status: refillStatus, note: official?.note }] : []), [plan.refillOn, refillStatus, official]);
  const hyd = useMemo(() => hydrationPlan({ totalH: est.totalH, rate, reserveL: plan.reserveL, refills, capacityL: plan.capacityL, fluid: prefs.fluid }), [est.totalH, rate, plan.reserveL, refills, plan.capacityL, prefs.fluid]);

  return { fixture, route, pace, est, day0, startAt, finishAt, finishLate, light, sunrise, sunset, latest, turn, lateDark, startsDark, hours, covered, win, cond, clothing, alerts, rate, official, refillStatus, refills, hyd };
}
