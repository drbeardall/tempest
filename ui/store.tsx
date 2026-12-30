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
import { DEFAULT_SAVED, STORAGE_KEY, displayWorld, isSaved, latestOnly, loadWorld, nearestStation, normalizeRefreshSettings, planRefresh, placeFromCoords, resolvePlace, reviveSaved, todayModel, worldKey } from "./core.ts";
import type { Finding, GearItem, HealthLog, LiveWorld, LiveSource, OfficialAlert, PlaceRef, PlanState, PositionFix, RefreshPlan, Saved, TodayModel, UserPrefs, World, WorldStatus } from "./core.ts";
import type { Host } from "./host.ts";
import { usePowerMonitor } from "./usePower.ts";
import { useActivityTracker } from "./useActivity.ts";

export type { HealthLog, PlanState, Saved, Settings, WorldStatus } from "./core.ts";

export type Route = "today" | "plan" | "guard" | "navigate" | "health" | "guide" | "more";
export const ROUTES: Route[] = ["today", "plan", "guard", "navigate", "health", "guide", "more"];

export type Sheet =
  | { kind: "help" }
  | { kind: "place" }
  | { kind: "alert"; alert: OfficialAlert }
  | { kind: "item"; item: GearItem }
  | { kind: "finding"; finding: Finding }
  | { kind: "evidence"; ids: string[]; title: string }
  | { kind: "card"; id: string };

interface Session {
  route: Route;
  /** The hour being looked at, tied to the world it was chosen in. */
  at: { key: string; t: number } | null;
  sheet: Sheet | null;
}

type Action = { type: "patch"; patch: Partial<Saved> } | { type: "replace"; saved: Saved };

function reducer(state: Saved, action: Action): Saved {
  return action.type === "replace" ? action.saved : { ...state, ...action.patch, scenario: null, aiConsent: false };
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
  refreshBusy: boolean;
  refreshMessage: string | null;
  refreshPlan: RefreshPlan;
  sourceAttempts: Partial<Record<LiveSource, number>>;
  online: boolean;
  power: ReturnType<typeof usePowerMonitor>;
  activity: ReturnType<typeof useActivityTracker>;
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

export function StoreProvider({ host, children }: { host: Host; children: ReactNode }) {
  const [boot] = useState(() => {
    const overrides = readOverrides();
    let stored: unknown = host.hot?.restore() ?? null;
    if (!isSaved(stored)) {
      const text = host.storage.get(STORAGE_KEY);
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
      // ?welcome=0 opens straight on the app, for screenshots and tests; ?welcome=1 shows the first-run screen again
      ...(q.get("welcome") === "0" ? { welcomed: true as const } : q.get("welcome") === "1" ? { welcomed: undefined } : {}),
    };
    return { saved, overrides };
  });

  const [saved, dispatch] = useReducer(reducer, boot.saved);
  const savedRef = useRef(saved);
  useEffect(() => {
    savedRef.current = saved;
    host.storage.set(STORAGE_KEY, JSON.stringify(saved));
  }, [saved, host]);
  useEffect(() => {
    host.hot?.snapshot(() => savedRef.current);
  }, [host]);

  const patch = useCallback((p: Partial<Saved>) => dispatch({ type: "patch", patch: p }), []);
  const setPrefs = useCallback((p: Partial<UserPrefs>) => dispatch({ type: "patch", patch: { prefs: { ...savedRef.current.prefs, ...p } } }), []);
  const setPlan = useCallback((p: Partial<PlanState>) => dispatch({ type: "patch", patch: { plan: { ...savedRef.current.plan, ...p } } }), []);
  const setHealth = useCallback((p: Partial<HealthLog>) => dispatch({ type: "patch", patch: { health: { ...savedRef.current.health, ...p } } }), []);
  const reset = useCallback(() => {
    host.storage.remove(STORAGE_KEY);
    dispatch({ type: "replace", saved: DEFAULT_SAVED });
  }, [host]);

  /* clock */
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setTick(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const power = usePowerMonitor(host, tick);
  const activity = useActivityTracker(host);
  const [online, setOnline] = useState(() => typeof navigator === "undefined" || navigator.onLine);
  const [visible, setVisible] = useState(() => typeof document === "undefined" || document.visibilityState !== "hidden");
  useEffect(() => {
    const network = () => { setTick(Date.now()); setOnline(navigator.onLine); };
    const visibility = () => { setTick(Date.now()); setVisible(document.visibilityState !== "hidden"); };
    window.addEventListener("online", network);
    window.addEventListener("offline", network);
    document.addEventListener("visibilitychange", visibility);
    return () => { window.removeEventListener("online", network); window.removeEventListener("offline", network); document.removeEventListener("visibilitychange", visibility); };
  }, []);

  /* world */
  const savedPlace = useMemo(() => resolvePlace({ ...DEFAULT_SAVED, placeId: saved.placeId, here: saved.here }), [saved.placeId, saved.here]);
  const key = worldKey(null, savedPlace);
  const [live, setLive] = useState<LiveWorld | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const guard = useRef(latestOnly());
  const [sourceAttempts, setSourceAttempts] = useState<Partial<Record<LiveSource, number>>>({});
  const [refreshBusy, setRefreshBusy] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState<string | null>(null);
  const requestRef = useRef<((manual: boolean) => void) | null>(null);
  const dynamicRef = useRef({ refresh: saved.refresh, power: power.sample, online, visible });
  useEffect(() => { dynamicRef.current = { refresh: saved.refresh, power: power.sample, online, visible }; requestRef.current?.(false); }, [saved.refresh, power.sample, online, visible]);
  const refresh = useCallback(() => requestRef.current?.(true), []);
  const refreshPlan = useMemo(() => planRefresh(normalizeRefreshSettings(saved.refresh), { now: tick, lastAttemptAt: sourceAttempts, online, visibility: visible ? "foreground" : "background", power: power.sample }), [saved.refresh, tick, sourceAttempts, online, visible, power.sample]);

  useEffect(() => {
    const fetcher = host.fetch;
    if (!fetcher) return;
    const place = savedPlace;
    const g = guard.current;
    let attempts: Partial<Record<LiveSource, number>> = {};
    let prior: World | undefined;
    let busy = false;
    let disposed = false;
    setSourceAttempts({});
    setRefreshBusy(false);
    setRefreshMessage(null);
    const run = (manual = false) => {
      if (disposed || busy) return;
      const d = dynamicRef.current;
      const now = Date.now();
      const policy = planRefresh(normalizeRefreshSettings(d.refresh), { now, lastAttemptAt: attempts, online: d.online, visibility: d.visible ? "foreground" : "background", power: d.power, manual });
      if (!policy.due.length) {
        if (manual) setRefreshMessage(policy.pausedReason ?? "These sources were checked recently. The provider-friendly minimum intervals prevent repeated requests.");
        return;
      }
      busy = true;
      setRefreshBusy(true);
      setRefreshMessage(manual ? "Checking live sources…" : null);
      attempts = { ...attempts, ...Object.fromEntries(policy.due.map((s) => [s, now])) };
      setSourceAttempts(attempts);
      const req = g.begin();
      loadWorld(place, { fetch: fetcher, now: () => Date.now() }, req.signal, { sources: policy.due, previous: prior })
        .then((result) => {
          if (disposed || !g.isCurrent(req.id)) return;
          prior = result.world;
          setFailed(null);
          setLive({ key, world: result.world, errors: result.errors });
          setRefreshMessage(result.errors.length ? "Some sources could not be refreshed. Check their status and original timestamps below." : manual ? "Live source check finished. Source-validity times remain visible." : null);
        })
        .catch(() => {
          if (!disposed && g.isCurrent(req.id)) { setFailed(key); setRefreshMessage("The sources could not be reached. No prerecorded readings are substituted."); }
        }).finally(() => { busy = false; if (!disposed) setRefreshBusy(false); });
    };
    requestRef.current = run;
    run();
    const id = window.setInterval(() => run(), 15_000);
    return () => {
      disposed = true;
      requestRef.current = null;
      window.clearInterval(id);
      g.cancel();
    };
  }, [host, key, savedPlace]);

  const shown = useMemo(
    () => displayWorld({ scenario: null, place: savedPlace, live, failedKey: failed, canFetch: Boolean(host.fetch) && online && (saved.refresh.preset !== "manual" || refreshBusy), noFetchReason: !online ? "Offline. Live information will be checked when connectivity returns." : saved.refresh.preset === "manual" ? "Manual refresh is selected. Use Refresh now in Data & Power to check live sources." : host.noFetchReason, now: tick }),
    [savedPlace, live, failed, host.fetch, host.noFetchReason, tick, online, saved.refresh.preset, refreshBusy],
  );
  const world: World = shown.world;
  const worldStatus: WorldStatus = shown.status;
  const worldErrors = shown.errors;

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
    const requestedPlace = `${savedRef.current.placeId}:${savedRef.current.here?.id ?? ""}`;
    const fix = await locate();
    if (!fix) return;
    if (`${savedRef.current.placeId}:${savedRef.current.here?.id ?? ""}` !== requestedPlace) return;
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
    refreshBusy,
    refreshMessage,
    refreshPlan,
    sourceAttempts,
    online,
    power,
    activity,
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
