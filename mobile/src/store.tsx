/**
 * Phone app state. The same saved state and the same engines as the web app
 * (packages/app); only the plumbing differs: on-device storage, the device's
 * location and compass, and the system color scheme.
 */
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as Speech from "expo-speech";
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppState, useColorScheme } from "react-native";
import { DEFAULT_SAVED, STORAGE_KEY, displayWorld, latestOnly, loadWorld, nearestStation, placeFromCoords, planModel, planRefresh, normalizeRefreshSettings, resolvePlace, reviveSaved, todayModel, worldKey } from "./core";
import type { Finding, GearItem, HealthLog, LiveSource, LiveWorld, OfficialAlert, PlaceRef, PlanModel, PlanState, PositionFix, PowerSample, Saved, TodayModel, UserPrefs, World, WorldStatus } from "./core";
import { useNativePower } from "./power";
import { useNativeActivity } from "./activity";
import { DARK, LIGHT } from "./theme";
import type { Palette } from "./theme";

export type Route = "today" | "plan" | "guard" | "navigate" | "health" | "guide" | "more";

export type Sheet =
  | { kind: "help" }
  | { kind: "place" }
  | { kind: "alert"; alert: OfficialAlert }
  | { kind: "item"; item: GearItem }
  | { kind: "finding"; finding: Finding }
  | { kind: "evidence"; ids: string[]; title: string }
  | { kind: "card"; id: string };

type Action = { type: "patch"; patch: Partial<Saved> } | { type: "replace"; saved: Saved };
const reducer = (state: Saved, action: Action): Saved => (action.type === "replace" ? action.saved : { ...state, ...action.patch });

export interface Store {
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
  refreshing: boolean;
  refreshNote: string | null;
  refreshSchedule: ReturnType<typeof planRefresh>;
  lastAttemptAt: Partial<Record<LiveSource, number>>;
  power: PowerSample;
  powerLabel: string;
  powerError: string | null;
  powerHistory: PowerSample[];
  refreshPower: () => Promise<void>;
  activity: ReturnType<typeof useNativeActivity>;
  place: PlaceRef;
  today: TodayModel;
  plan: PlanModel;
  at: number;
  setAt: (t: number | null) => void;
  route: Route;
  go: (route: Route) => void;
  sheet: Sheet | null;
  open: (sheet: Sheet) => void;
  close: () => void;
  dark: boolean;
  c: Palette;
  /** Multiplier applied to type sizes, on top of the system's own text-size setting. */
  scale: number;
  fix: PositionFix | null;
  locating: boolean;
  locateError: string | null;
  locate: () => Promise<PositionFix | null>;
  goToMyLocation: () => Promise<void>;
  speak: (text: string, onEnd: () => void) => void;
  stopSpeaking: () => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside <StoreProvider>");
  return s;
}

export function StoreProvider({ initial, children }: { initial: Saved; children: ReactNode }) {
  const [saved, dispatch] = useReducer(reducer, initial);
  const activity = useNativeActivity();
  const resetActivity = activity.reset;
  const savedRef = useRef(saved);
  const placeSelection = useRef(0);
  useEffect(() => {
    savedRef.current = saved;
    // Health data stays on the device: this is the only place it is written.
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => undefined);
  }, [saved]);

  const patch = useCallback((p: Partial<Saved>) => {
    if (p.placeId !== undefined || p.here !== undefined) placeSelection.current++;
    dispatch({ type: "patch", patch: p });
  }, []);
  const setPrefs = useCallback((p: Partial<UserPrefs>) => dispatch({ type: "patch", patch: { prefs: { ...savedRef.current.prefs, ...p } } }), []);
  const setPlan = useCallback((p: Partial<PlanState>) => dispatch({ type: "patch", patch: { plan: { ...savedRef.current.plan, ...p } } }), []);
  const setHealth = useCallback((p: Partial<HealthLog>) => dispatch({ type: "patch", patch: { health: { ...savedRef.current.health, ...p } } }), []);
  const reset = useCallback(() => {
    resetActivity();
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => undefined);
    dispatch({ type: "replace", saved: DEFAULT_SAVED });
  }, [resetActivity]);

  /* clock */
  const [tick, setTick] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTick(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  /* world */
  const savedPlace = resolvePlace(saved);
  const key = worldKey(null, savedPlace);
  const [live, setLive] = useState<LiveWorld | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const guard = useRef(latestOnly());
  const [refreshing, setRefreshing] = useState(false);
  const [refreshNote, setRefreshNote] = useState<string | null>(null);
  const [attemptState, setAttemptState] = useState<{ key: string; values: Partial<Record<LiveSource, number>> }>({ key, values: {} });
  const lastAttemptAt = attemptState.key === key ? attemptState.values : {};
  const attempts = useRef<Partial<Record<LiveSource, number>>>({});
  const [foreground, setForeground] = useState(AppState.currentState !== "background" && AppState.currentState !== "inactive");
  const battery = useNativePower();
  const powerRef = useRef(battery.sample);
  useEffect(() => { powerRef.current = battery.sample; }, [battery.sample]);
  const requestNow = useRef<(manual?: boolean) => void>(() => undefined);
  const refresh = useCallback(() => requestNow.current(true), []);
  useEffect(() => {
    const g = guard.current;
    let stopped = false;
    let busy = false;
    let previous: World | undefined;
    attempts.current = {};
    const run = (manual = false) => {
      const active = AppState.currentState !== "background" && AppState.currentState !== "inactive";
      if (stopped || busy || !active) return;
      const now = Date.now();
      const due = planRefresh(normalizeRefreshSettings(savedRef.current.refresh), { now, lastAttemptAt: attempts.current, online: true, visibility: "foreground", power: powerRef.current, manual });
      if (!due.due.length) {
        if (manual) setRefreshNote(due.pausedReason || "Sources were requested recently. Their minimum intervals prevent duplicate requests; the last request times are shown below.");
        return;
      }
      busy = true;
      setRefreshNote(null);
      setRefreshing(true);
      attempts.current = { ...attempts.current, ...Object.fromEntries(due.due.map((source) => [source, now])) };
      setAttemptState({ key, values: attempts.current });
      const req = g.begin();
      loadWorld(savedPlace, { fetch: (url, init) => fetch(url, init), now: () => Date.now() }, req.signal, { sources: due.due, previous })
        .then((result) => {
          if (stopped || !g.isCurrent(req.id)) return;
          previous = result.world;
          setFailed(null);
          setLive({ key, world: result.world, errors: result.errors });
        })
        .catch(() => {
          if (!stopped && g.isCurrent(req.id)) setFailed(key);
        })
        .finally(() => {
          busy = false;
          if (!stopped && g.isCurrent(req.id)) setRefreshing(false);
        });
    };
    requestNow.current = run;
    const initial = setTimeout(() => run(), 0);
    const id = setInterval(() => run(), 15_000);
    const app = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state === "active") { setTick(Date.now()); run(); }
    });
    return () => {
      stopped = true;
      clearTimeout(initial);
      clearInterval(id);
      app.remove();
      g.cancel();
    };
  }, [key, savedPlace]);

  const refreshSchedule = planRefresh(normalizeRefreshSettings(saved.refresh), { now: tick, lastAttemptAt, online: true, visibility: foreground ? "foreground" : "background", power: battery.sample });

  const shown = useMemo(
    () => displayWorld({ scenario: null, place: savedPlace, live, failedKey: failed, canFetch: saved.refresh.preset !== "manual" || refreshing, noFetchReason: "Automatic refresh is paused. Use Refresh in settings to request data.", now: tick }),
    [savedPlace, live, failed, tick, saved.refresh.preset, refreshing],
  );
  const world = shown.world;

  /* session */
  const [route, setRoute] = useState<Route>("today");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [atState, setAtState] = useState<{ key: string; t: number } | null>(null);
  const go = useCallback((r: Route) => {
    setRoute(r);
    setSheet(null);
  }, []);
  const open = useCallback((s: Sheet) => setSheet(s), []);
  const close = useCallback(() => setSheet(null), []);
  const setAt = useCallback((t: number | null) => setAtState(t == null ? null : { key, t }), [key]);
  const at = atState && atState.key === key ? atState.t : world.now;

  const today = useMemo(() => todayModel(world, saved.prefs, { at, outing: saved.outing }), [world, saved.prefs, saved.outing, at]);
  const plan = useMemo(() => planModel(saved.plan, saved.prefs, world), [saved.plan, saved.prefs, world]);

  /* appearance */
  const system = useColorScheme();
  const dark = saved.settings.theme === "system" ? system !== "light" : saved.settings.theme === "dark";
  const c = dark ? DARK : LIGHT;

  /* position: only ever on a tap */
  const [pos, setPos] = useState<{ fix: PositionFix | null; busy: boolean; error: string | null }>({ fix: null, busy: false, error: null });
  const positionRequest = useRef(0);
  const locate = useCallback(async (): Promise<PositionFix | null> => {
    const current = ++positionRequest.current;
    setPos((p) => ({ ...p, busy: true, error: null }));
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (current !== positionRequest.current) return null;
      if (!perm.granted) {
        setPos((p) => ({ ...p, busy: false, error: "Location permission was declined. You can turn it on in the system settings." }));
        return null;
      }
      const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      if (current !== positionRequest.current) return null;
      if (!Number.isFinite(loc.coords.latitude) || Math.abs(loc.coords.latitude) > 90 || !Number.isFinite(loc.coords.longitude) || Math.abs(loc.coords.longitude) > 180 || !Number.isFinite(loc.timestamp)) throw new Error("Invalid position");
      const accuracy = loc.coords.accuracy;
      const fix: PositionFix = { lat: loc.coords.latitude, lon: loc.coords.longitude, accuracyM: accuracy != null && Number.isFinite(accuracy) && accuracy >= 0 ? accuracy : null, at: loc.timestamp };
      setPos({ fix, busy: false, error: null });
      return fix;
    } catch {
      if (current !== positionRequest.current) return null;
      setPos((p) => ({ ...p, busy: false, error: "The device could not get a position." }));
      return null;
    }
  }, []);
  const goToMyLocation = useCallback(async () => {
    const currentSelection = placeSelection.current;
    const fix = await locate();
    if (!fix || currentSelection !== placeSelection.current) return;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    const here = placeFromCoords(fix.lat, fix.lon, "Current location", tz, -new Date().getTimezoneOffset() * 60, "From this device");
    const station = nearestStation(fix.lat, fix.lon, 15);
    placeSelection.current++;
    dispatch({ type: "patch", patch: { placeId: "here", here: station ? { ...here, coastal: true, terrain: "coast" } : here, scenario: null } });
  }, [locate]);

  const speak = useCallback((text: string, onEnd: () => void) => {
    Speech.stop().catch(() => undefined);
    Speech.speak(text, { onDone: onEnd, onStopped: onEnd, onError: onEnd, rate: 0.98 });
  }, []);
  const stopSpeaking = useCallback(() => {
    Speech.stop().catch(() => undefined);
  }, []);

  const store: Store = {
    saved,
    patch,
    setPrefs,
    setPlan,
    setHealth,
    reset,
    world,
    worldStatus: shown.status,
    worldErrors: shown.errors,
    refresh,
    refreshing,
    refreshNote,
    refreshSchedule,
    lastAttemptAt,
    power: battery.sample,
    powerLabel: battery.label,
    powerError: battery.error,
    powerHistory: battery.history,
    refreshPower: battery.update,
    activity,
    place: world.place,
    today,
    plan,
    at,
    setAt,
    route,
    go,
    sheet,
    open,
    close,
    dark,
    c,
    scale: saved.settings.textScale,
    fix: pos.fix,
    locating: pos.busy,
    locateError: pos.error,
    locate,
    goToMyLocation,
    speak,
    stopSpeaking,
  };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/** Read the saved state from on-device storage. */
export async function loadSaved(): Promise<Saved> {
  try {
    const text = await AsyncStorage.getItem(STORAGE_KEY);
    return reviveSaved(text ? JSON.parse(text) : null);
  } catch {
    return DEFAULT_SAVED;
  }
}
