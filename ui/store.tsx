"use client";

/**
 * App state. Two kinds:
 *  - Saved: preferences, the plan being built and the health log. Kept on this
 *    device only (local storage), never sent anywhere by this code.
 *  - Session: the route, the hour being looked at, which sheet is open, and the
 *    World (forecast, alerts, air) for the chosen place.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  DEFAULT_PREFS,
  FIXTURE_RESERVE_L,
  SAVED_PLACES,
  isBlackout,
  latestOnly,
  loadWorld,
  nearestStation,
  placeFromCoords,
  recordedWorld,
  scenarioWorld,
  todayModel,
  unavailable,
  waterFor,
} from "./core.ts";
import type {
  BpReading,
  CoordFormat,
  Finding,
  FluidEntry,
  GearItem,
  GlucoseReading,
  OfficialAlert,
  OutingChoice,
  PlaceRef,
  PositionFix,
  RecordedPlaceId,
  RefillStatus,
  ScenarioId,
  TodayModel,
  UserPrefs,
  World,
} from "./core.ts";
import type { Host } from "./host.ts";

export type Route = "today" | "plan" | "guard" | "navigate" | "health" | "guide" | "more";
export const ROUTES: Route[] = ["today", "plan", "guard", "navigate", "health", "guide", "more"];

export interface Settings {
  theme: "system" | "light" | "dark";
  textScale: 1 | 1.15 | 1.3;
  motion: "system" | "reduce";
  coordFormat: CoordFormat;
}

export interface PlanState {
  /** "fixture" is the specification's 10.7-mile demonstration route; "custom" is the user's own numbers. */
  preset: "fixture" | "custom";
  distanceKm: number;
  ascentM: number;
  paceKmh: number;
  /** Whether the pace already includes hills ("known") or is a flat-ground pace ("flat"). */
  paceKind: "known" | "flat";
  breaksMin: number;
  /** Start time, as hours after local midnight on the chosen day. */
  startHour: number;
  startDay: 0 | 1 | 2;
  rateId: string;
  customRate: [number, number];
  reserveL: number;
  capacityL: number | null;
  refillOn: boolean;
  refillStatus: RefillStatus;
  packed: string[];
}

export interface HealthLog {
  bp: BpReading[];
  glucose: GlucoseReading[];
  fluids: FluidEntry[];
}

export interface Saved {
  v: 1;
  prefs: UserPrefs;
  settings: Settings;
  placeId: RecordedPlaceId | "here";
  /** The place made from the device's position, when the user asked for it. */
  here: PlaceRef | null;
  scenario: ScenarioId | null;
  outing: OutingChoice;
  plan: PlanState;
  health: HealthLog;
  /** The user agreed to send the facts on screen to a language model for re-wording. */
  aiConsent: boolean;
  usesHearingDevice: boolean;
}

export const DEFAULT_PLAN: PlanState = {
  preset: "fixture",
  distanceKm: 10.7 * 1.609344,
  ascentM: 740,
  paceKmh: 2.0 * 1.609344,
  paceKind: "known",
  breaksMin: 39,
  startHour: 8,
  startDay: 1,
  rateId: "fixture",
  customRate: [0.4, 0.6],
  reserveL: FIXTURE_RESERVE_L,
  capacityL: null,
  refillOn: false,
  refillStatus: "unverified",
  packed: [],
};

export const DEFAULT_SAVED: Saved = {
  v: 1,
  prefs: DEFAULT_PREFS,
  settings: { theme: "system", textScale: 1, motion: "system", coordFormat: "dd" },
  placeId: "canby",
  here: null,
  scenario: null,
  outing: { activity: "walk", durationH: 1 },
  plan: DEFAULT_PLAN,
  health: { bp: [], glucose: [], fluids: [] },
  aiConsent: false,
  usesHearingDevice: false,
};

const KEY = "veyentra.v1";

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** Merge whatever was stored over the defaults, so an old or damaged save never breaks the app. */
export function reviveSaved(raw: unknown): Saved {
  if (!isObject(raw) || raw.v !== 1) return DEFAULT_SAVED;
  const r = raw as Partial<Saved>;
  const health = isObject(r.health) ? (r.health as Partial<HealthLog>) : {};
  return {
    ...DEFAULT_SAVED,
    ...r,
    prefs: { ...DEFAULT_PREFS, ...(isObject(r.prefs) ? r.prefs : {}), fluid: { ...DEFAULT_PREFS.fluid, ...(isObject(r.prefs) && isObject((r.prefs as UserPrefs).fluid) ? (r.prefs as UserPrefs).fluid : {}) } },
    settings: { ...DEFAULT_SAVED.settings, ...(isObject(r.settings) ? r.settings : {}) },
    outing: { ...DEFAULT_SAVED.outing, ...(isObject(r.outing) ? r.outing : {}) },
    plan: { ...DEFAULT_PLAN, ...(isObject(r.plan) ? r.plan : {}) },
    health: { bp: Array.isArray(health.bp) ? health.bp : [], glucose: Array.isArray(health.glucose) ? health.glucose : [], fluids: Array.isArray(health.fluids) ? health.fluids : [] },
    placeId: r.placeId === "newport" ? "newport" : r.placeId === "here" && isObject(r.here) ? "here" : "canby",
    here: isObject(r.here) ? (r.here as unknown as PlaceRef) : null,
  };
}

export type Sheet =
  | { kind: "help" }
  | { kind: "place" }
  | { kind: "alert"; alert: OfficialAlert }
  | { kind: "item"; item: GearItem }
  | { kind: "finding"; finding: Finding }
  | { kind: "evidence"; ids: string[]; title: string }
  | { kind: "card"; id: string };

export type WorldStatus = "live" | "loading" | "recorded" | "demo";

interface Session {
  route: Route;
  /** The hour being looked at, tied to the world it was chosen in. */
  at: { key: string; t: number } | null;
  sheet: Sheet | null;
}

type Action = { type: "patch"; patch: Partial<Saved> } | { type: "replace"; saved: Saved };

function reducer(state: Saved, action: Action): Saved {
  return action.type === "replace" ? action.saved : { ...state, ...action.patch };
}

export interface Store {
  host: Host;
  saved: Saved;
  patch: (patch: Partial<Saved>) => void;
  setPrefs: (patch: Partial<UserPrefs>) => void;
  setPlan: (patch: Partial<PlanState>) => void;
  setHealth: (patch: Partial<HealthLog>) => void;
  reset: () => void;
  world: World;
  worldStatus: WorldStatus;
  worldErrors: { source: string; message: string }[];
  refresh: () => void;
  place: PlaceRef;
  today: TodayModel;
  /** The hour shown: "now" unless the user scrubbed the ribbon. */
  at: number;
  setAt: (t: number | null) => void;
  route: Route;
  go: (route: Route) => void;
  sheet: Sheet | null;
  open: (sheet: Sheet) => void;
  close: () => void;
  theme: "light" | "dark";
  reducedMotion: boolean;
  /** The last position fix the user asked for. Never taken in the background. */
  fix: PositionFix | null;
  locating: boolean;
  locateError: string | null;
  /** Ask the device for one position fix. */
  locate: () => Promise<PositionFix | null>;
  /** Make the device's position the place being shown. */
  goToMyLocation: () => Promise<void>;
}

/** A World for a place nothing could be fetched for. Every source reads as unavailable, never as clear. */
function unavailableWorld(place: PlaceRef, now: number, reason: string): World {
  return {
    place,
    now,
    weather: null,
    weatherCoverage: "source-unavailable",
    air: null,
    airCoverage: "source-unavailable",
    alerts: unavailable(reason),
    tides: null,
    marine: null,
    water: waterFor(place, now),
    pollenCoverage: "not-connected",
    demo: null,
    recorded: null,
  };
}

function resolvePlace(saved: Saved): PlaceRef {
  if (saved.placeId === "here" && saved.here) return saved.here;
  return SAVED_PLACES.find((p) => p.id === saved.placeId) ?? (SAVED_PLACES[0] as PlaceRef);
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

function readRoute(): Route {
  if (typeof window === "undefined") return "today";
  const h = window.location.hash.replace(/^#\/?/, "") as Route;
  return ROUTES.includes(h) ? h : "today";
}

/** Query overrides, used for deep links and screenshots. They are not saved. */
function readOverrides(): { saved: Partial<Saved>; atHours: number | null; sheet: Sheet | null } {
  const out: { saved: Partial<Saved>; atHours: number | null; sheet: Sheet | null } = { saved: {}, atHours: null, sheet: null };
  if (typeof window === "undefined") return out;
  const q = new URLSearchParams(window.location.search);
  const place = q.get("place");
  if (place === "canby" || place === "newport") out.saved.placeId = place;
  const demo = q.get("demo");
  if (demo) out.saved.scenario = demo as ScenarioId;
  if (q.get("sheet") === "help") out.sheet = { kind: "help" };
  if (q.get("sheet") === "place") out.sheet = { kind: "place" };
  const at = q.get("at");
  if (at != null && Number.isFinite(Number(at))) out.atHours = Number(at);
  return out;
}

function useMedia(query: string): boolean {
  const [on, setOn] = useState(() => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(query).matches : false));
  useEffect(() => {
    if (!window.matchMedia) return;
    const m = window.matchMedia(query);
    const onChange = () => setOn(m.matches);
    m.addEventListener("change", onChange);
    return () => m.removeEventListener("change", onChange);
  }, [query]);
  return on;
}

interface LiveState {
  key: string;
  world: World;
  errors: { source: string; message: string }[];
}

export function StoreProvider({ host, children }: { host: Host; children: ReactNode }) {
  const [boot] = useState(() => {
    const overrides = readOverrides();
    let stored: unknown = host.hot?.restore() ?? null;
    if (!isObject(stored) || stored.v !== 1) {
      const text = host.storage.get(KEY);
      if (text) {
        try {
          stored = JSON.parse(text);
        } catch {
          stored = null;
        }
      }
    }
    const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : new URLSearchParams();
    const base = reviveSaved(stored);
    const theme = q.get("theme");
    const scale = Number(q.get("scale"));
    const units = q.get("units");
    const saved: Saved = {
      ...base,
      ...overrides.saved,
      settings: {
        ...base.settings,
        ...(theme === "light" || theme === "dark" ? { theme } : {}),
        ...(scale === 1.15 || scale === 1.3 ? { textScale: scale } : {}),
        ...(q.get("motion") === "reduce" ? { motion: "reduce" as const } : {}),
      },
      prefs: { ...base.prefs, ...(units === "metric" || units === "us" ? { units } : {}) },
    };
    return { saved, overrides };
  });

  const [saved, dispatch] = useReducer(reducer, boot.saved);
  const savedRef = useRef(saved);
  useEffect(() => {
    savedRef.current = saved;
    host.storage.set(KEY, JSON.stringify(saved));
  }, [saved, host]);
  useEffect(() => {
    host.hot?.snapshot(() => savedRef.current);
  }, [host]);

  const patch = useCallback((p: Partial<Saved>) => dispatch({ type: "patch", patch: p }), []);
  const setPrefs = useCallback((p: Partial<UserPrefs>) => dispatch({ type: "patch", patch: { prefs: { ...savedRef.current.prefs, ...p } } }), []);
  const setPlan = useCallback((p: Partial<PlanState>) => dispatch({ type: "patch", patch: { plan: { ...savedRef.current.plan, ...p } } }), []);
  const setHealth = useCallback((p: Partial<HealthLog>) => dispatch({ type: "patch", patch: { health: { ...savedRef.current.health, ...p } } }), []);
  const reset = useCallback(() => {
    host.storage.remove(KEY);
    dispatch({ type: "replace", saved: DEFAULT_SAVED });
  }, [host]);

  /* clock */
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  /* world */
  const savedPlace = useMemo(() => resolvePlace(saved), [saved]);
  const key = saved.scenario ? `demo:${saved.scenario}` : `place:${savedPlace.id}`;
  const [live, setLive] = useState<LiveState | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const guard = useRef(latestOnly());
  const [refreshCount, setRefreshCount] = useState(0);
  const refresh = useCallback(() => setRefreshCount((n) => n + 1), []);

  useEffect(() => {
    const fetcher = host.fetch;
    if (saved.scenario || !fetcher) return;
    const place = savedPlace;
    const g = guard.current;
    const run = () => {
      const req = g.begin();
      loadWorld(place, { fetch: fetcher, now: () => Date.now() }, req.signal)
        .then((result) => {
          if (!g.isCurrent(req.id)) return;
          if (isBlackout(result)) setFailed(key);
          else {
            setFailed(null);
            setLive({ key, world: result.world, errors: result.errors });
          }
        })
        .catch(() => {
          if (g.isCurrent(req.id)) setFailed(key);
        });
    };
    run();
    const id = window.setInterval(run, 10 * 60_000);
    return () => {
      window.clearInterval(id);
      g.cancel();
    };
  }, [host, key, savedPlace, saved.scenario, refreshCount]);

  const { world, worldStatus, worldErrors } = useMemo((): { world: World; worldStatus: WorldStatus; worldErrors: LiveState["errors"] } => {
    if (saved.scenario) {
      try {
        return { world: scenarioWorld(saved.scenario), worldStatus: "demo", worldErrors: [] };
      } catch {
        /* an unknown scenario id falls through to the saved place */
      }
    }
    if (live && live.key === key) return { world: { ...live.world, now: tick }, worldStatus: "live", worldErrors: live.errors };
    const recordedId: RecordedPlaceId | null = savedPlace.id === "canby" || savedPlace.id === "newport" ? savedPlace.id : null;
    if (!recordedId) {
      const reason = !host.fetch ? host.noFetchReason : failed === key ? "No source answered for this place. This is not the same as no alerts." : "Loading live data for this place.";
      return { world: unavailableWorld(savedPlace, tick, reason), worldStatus: failed === key || !host.fetch ? "recorded" : "loading", worldErrors: [] };
    }
    if (!host.fetch) return { world: recordedWorld(recordedId, tick, host.noFetchReason), worldStatus: "recorded", worldErrors: [] };
    if (failed === key) return { world: recordedWorld(recordedId, tick, "Live data couldn't be reached just now."), worldStatus: "recorded", worldErrors: [] };
    return { world: recordedWorld(recordedId, tick, "Loading live data."), worldStatus: "loading", worldErrors: [] };
  }, [saved.scenario, savedPlace, live, key, tick, host, failed]);

  /* session */
  const [session, setSession] = useState<Session>(() => ({ route: readRoute(), at: null, sheet: boot.overrides.sheet }));
  useEffect(() => {
    const onHash = () => setSession((s) => ({ ...s, route: readRoute(), sheet: null }));
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const go = useCallback((route: Route) => {
    if (readRoute() !== route) window.location.hash = route;
    setSession((s) => ({ ...s, route, sheet: null }));
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  const open = useCallback((sheet: Sheet) => setSession((s) => ({ ...s, sheet })), []);
  const close = useCallback(() => setSession((s) => ({ ...s, sheet: null })), []);
  const setAt = useCallback((t: number | null) => setSession((s) => ({ ...s, at: t == null ? null : { key, t } })), [key]);

  const bootAt = boot.overrides.atHours;
  const at = session.at && session.at.key === key ? session.at.t : bootAt != null && session.at == null ? Math.floor(world.now / 3_600_000) * 3_600_000 + bootAt * 3_600_000 : world.now;

  const today = useMemo(() => todayModel(world, saved.prefs, { at, outing: saved.outing }), [world, saved.prefs, saved.outing, at]);

  /* appearance */
  const systemDark = useMedia("(prefers-color-scheme: dark)");
  const systemReduce = useMedia("(prefers-reduced-motion: reduce)");
  const theme: "light" | "dark" = saved.settings.theme === "system" ? (systemDark ? "dark" : "light") : saved.settings.theme;
  const reducedMotion = saved.settings.motion === "reduce" || systemReduce;
  useEffect(() => {
    document.documentElement.style.fontSize = `${Math.round(saved.settings.textScale * 100)}%`;
    return () => {
      document.documentElement.style.fontSize = "";
    };
  }, [saved.settings.textScale]);

  /* position: only ever on a tap */
  const [pos, setPos] = useState<{ fix: PositionFix | null; busy: boolean; error: string | null }>({ fix: null, busy: false, error: null });
  const locate = useCallback(async (): Promise<PositionFix | null> => {
    if (!host.locate) {
      setPos((p) => ({ ...p, error: host.noLocateReason }));
      return null;
    }
    setPos((p) => ({ ...p, busy: true, error: null }));
    try {
      const fix = await host.locate();
      setPos({ fix, busy: false, error: null });
      return fix;
    } catch (e) {
      setPos((p) => ({ ...p, busy: false, error: e instanceof Error ? e.message : "The device could not get a position." }));
      return null;
    }
  }, [host]);
  const goToMyLocation = useCallback(async () => {
    const fix = await locate();
    if (!fix) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const here = placeFromCoords(fix.lat, fix.lon, "Current location", tz, -new Date().getTimezoneOffset() * 60, "From this device");
    const station = nearestStation(fix.lat, fix.lon, 15);
    dispatch({ type: "patch", patch: { placeId: "here", here: station ? { ...here, coastal: true, terrain: "coast" } : here, scenario: null } });
  }, [locate]);

  const store: Store = {
    host,
    saved,
    patch,
    setPrefs,
    setPlan,
    setHealth,
    reset,
    world,
    worldStatus,
    worldErrors,
    refresh,
    place: world.place,
    today,
    at,
    setAt,
    route: session.route,
    go,
    sheet: session.sheet,
    open,
    close,
    theme,
    reducedMotion,
    fix: pos.fix,
    locating: pos.busy,
    locateError: pos.error,
    locate,
    goToMyLocation,
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
