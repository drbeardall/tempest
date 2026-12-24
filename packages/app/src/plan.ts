/**
 * The outing being planned, computed from the saved plan and the World. The
 * Plan screen renders it and the Guide answers from it, on web and on the
 * phone, so none of them can disagree.
 */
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
  gearPlan,
  hoursBetween,
  hydrationPlan,
  latestStart,
  refillStatusFrom,
  reviewPacking,
  startOfLocalDay,
  summarizeOuting,
  turnaroundTime,
} from "../../core/src/index.ts";
import type { PaceBasis, PlanningRate, RefillPoint, RefillStatus, RouteInput, UserPrefs, World } from "../../core/src/index.ts";
import type { PlanState } from "./state.ts";

export function planModel(plan: PlanState, prefs: UserPrefs, world: World) {
  const place = world.place;
  const zone = place.zone;

  /* route and time */
  const fixture = plan.preset === "fixture";
  const route: RouteInput = fixture ? FIXTURE_10_7.route : { name: "Your route", confirmed: true, segments: [{ km: plan.distanceKm, ascentM: plan.ascentM, descentM: plan.ascentM, surface: "trail" }] };
  const pace: PaceBasis = fixture ? FIXTURE_10_7.pace : plan.paceKind === "known" ? { kind: "known-pace", kmh: Math.max(0.5, plan.paceKmh), note: "your own pace on comparable outings" } : { kind: "flat-pace", kmh: Math.max(0.5, plan.paceKmh) };
  const est = estimateDuration(route, pace, (fixture ? FIXTURE_10_7.breaksH * 60 : plan.breaksMin) / 60);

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

  /* conditions in those hours */
  const hours = world.weather ? hoursBetween(world.weather, Math.floor(startAt / HOUR) * HOUR, finishLate) : [];
  const covered = hours.length >= Math.max(1, Math.floor(est.totalH) - 1);
  const win = covered ? evaluateWindow(world, hours, prefs) : null;
  const cond = covered ? summarizeOuting(hours, place) : null;
  const clothing = covered ? clothingPlan(hours, { activity: "hike", intensity: "moderate", setting: "trail", place, prefs }) : null;
  const alerts = world.alerts.alerts.filter((a) => alertWindowOverlap(a, startAt, finishLate));

  /* water */
  const rateLo = Math.min(plan.customRate[0], plan.customRate[1]);
  const rateHi = Math.max(plan.customRate[0], plan.customRate[1]);
  const rate: PlanningRate | null =
    plan.rateId === "fixture" ? FIXTURE_RATE : plan.rateId === "custom" ? { lo: rateLo, hi: rateHi, basis: "user-entered", note: "the range you entered" } : (REFERENCE_RATES.find((r) => r.id === plan.rateId)?.rate ?? null);
  const official = refillStatusFrom(effectiveRecords(world.water.records));
  const refillStatus: RefillStatus = official ? official.status : plan.refillStatus;
  const refills: RefillPoint[] = plan.refillOn ? [{ id: "mid", name: "Halfway source", at: 0.5, status: refillStatus, note: official?.note }] : [];
  const hyd = hydrationPlan({ totalH: est.totalH, rate, reserveL: plan.reserveL, refills, capacityL: plan.capacityL, fluid: prefs.fluid });

  /* packing */
  const aqiPeak = world.air ? Math.max(0, ...world.air.hourly.filter((a) => a.t + HOUR > startAt && a.t < finishLate).map((a) => a.usAqi ?? 0)) : 0;
  const gear = gearPlan({ setting: "trail", hours: est.totalH, endsAfterDark: Boolean(lateDark || startsDark || cond?.endsAfterDark), waterPackL: hyd.packL, hasAcceptedRefill: hyd.accepted.length > 0, prefs, coldWater: false, smoky: aqiPeak > 100 }, clothing);
  const review = reviewPacking(gear, new Set(plan.packed));

  return { fixture, route, pace, est, day0, startAt, finishAt, finishLate, light, sunrise, sunset, latest, turn, lateDark, startsDark, hours, covered, win, cond, clothing, alerts, rate, official, refillStatus, refills, hyd, gear, review };
}

export type PlanModel = ReturnType<typeof planModel>;
