/**
 * The outing being planned, computed from the saved plan and the World. The
 * Plan screen renders it and the Guide answers from it, on web and on the
 * phone, so none of them can disagree.
 */
import {
  DAY,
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
  provenanceFreshness,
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
  // Legacy fixture flags are ignored. Only actual entered route inputs count.
  const fixture = false;
  const routeReady = Number.isFinite(plan.distanceKm) && plan.distanceKm > 0 && Number.isFinite(plan.ascentM) && plan.ascentM >= 0 && Number.isFinite(plan.paceKmh) && plan.paceKmh > 0 && Number.isFinite(plan.breaksMin) && plan.breaksMin >= 0;
  const route: RouteInput = { name: "Your route", confirmed: routeReady, segments: routeReady ? [{ km: plan.distanceKm, ascentM: plan.ascentM, descentM: plan.ascentM, surface: "trail" }] : [] };
  const kmh = routeReady ? plan.paceKmh : 1;
  const pace: PaceBasis = plan.paceKind === "known" ? { kind: "known-pace", kmh, note: "your own pace on comparable outings" } : { kind: "flat-pace", kmh };
  const est = estimateDuration(route, pace, routeReady ? plan.breaksMin / 60 : 0);

  const day0 = startOfLocalDay(world.now, zone);
  const startAt = day0 + plan.startDay * DAY + plan.startHour * HOUR;
  const finishAt = startAt + est.totalH * HOUR;
  const finishLate = startAt + est.rangeH[1] * HOUR;
  const light = dayLight(world.weather, startAt, place);
  const sunset = light.sunset;
  const sunrise = light.sunrise;
  const latest = routeReady && sunset != null ? latestStart(est, sunset) : null;
  const turn = routeReady && sunset != null ? turnaroundTime(est, startAt, sunset) : null;
  const lateDark = routeReady && sunset != null && finishLate > sunset;
  const startsDark = routeReady && sunrise != null && startAt < sunrise;

  /* conditions in those hours */
  const weatherUsable = world.weatherCoverage === "available" && world.weather && provenanceFreshness(world.weather.prov, world.now) !== "stale";
  const hours = routeReady && weatherUsable && world.weather ? hoursBetween(world.weather, Math.floor(startAt / HOUR) * HOUR, finishLate) : [];
  const covered = routeReady && hours.length >= Math.max(1, Math.floor(est.totalH) - 1);
  const win = covered ? evaluateWindow(world, hours, prefs) : null;
  const cond = covered ? summarizeOuting(hours, place) : null;
  const clothing = covered ? clothingPlan(hours, { activity: "hike", intensity: "moderate", setting: "trail", place, prefs }) : null;
  const alerts = world.alerts.alerts.filter((a) => alertWindowOverlap(a, startAt, finishLate));

  /* water */
  const rateLo = Math.min(plan.customRate[0], plan.customRate[1]);
  const rateHi = Math.max(plan.customRate[0], plan.customRate[1]);
  const customRateReady = Number.isFinite(rateLo) && Number.isFinite(rateHi) && rateLo > 0 && rateHi >= rateLo;
  const rate: PlanningRate | null = !routeReady ? null : plan.rateId === "custom" ? (customRateReady ? { lo: rateLo, hi: rateHi, basis: "user-entered", note: "the range you entered" } : null) : (REFERENCE_RATES.find((r) => r.id === plan.rateId)?.rate ?? null);
  const official = refillStatusFrom(effectiveRecords(world.water.records));
  const refillStatus: RefillStatus = official ? official.status : plan.refillStatus;
  const refills: RefillPoint[] = plan.refillOn ? [{ id: "mid", name: "Halfway source", at: 0.5, status: refillStatus, note: official?.note }] : [];
  const hyd = hydrationPlan({ totalH: est.totalH, rate, reserveL: Number.isFinite(plan.reserveL) && plan.reserveL >= 0 ? plan.reserveL : 0, refills, capacityL: plan.capacityL, fluid: prefs.fluid });
  if (!routeReady) hyd.flags.unshift("Enter a positive route distance and valid pace before estimating outing time or water to carry.");

  /* packing */
  const aqiPeak = world.air ? Math.max(0, ...world.air.hourly.filter((a) => a.t + HOUR > startAt && a.t < finishLate).map((a) => a.usAqi ?? 0)) : 0;
  const gear = gearPlan({ setting: "trail", hours: est.totalH, endsAfterDark: Boolean(lateDark || startsDark || cond?.endsAfterDark), waterPackL: hyd.packL, hasAcceptedRefill: hyd.accepted.length > 0, prefs, coldWater: false, smoky: aqiPeak > 100 }, clothing);
  const review = reviewPacking(gear, new Set(plan.packed));

  return { fixture, routeReady, route, pace, est, day0, startAt, finishAt, finishLate, light, sunrise, sunset, latest, turn, lateDark, startsDark, hours, covered, win, cond, clothing, alerts, rate, official, refillStatus, refills, hyd, gear, review };
}

export type PlanModel = ReturnType<typeof planModel>;
