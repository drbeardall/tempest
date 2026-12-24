import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Alert, AppState, ImageBackground, Linking, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import { BRAND } from "../config/brand";
import {
  DEFAULT_PLACE, DEMO_WEATHER, HEALTH_SYMPTOMS, SOURCES,
  assessHealth, conditionLabel, fetchAirQuality, fetchHistory, fetchNwsAlerts, fetchWeather, formatTemp, formatTime, freshness, weatherFreshness,
  localGuide, planGear, planWater, rankSunWindows, searchPlaces, summarizeHistory,
  type Activity, type GearItem, type AirQualitySnapshot, type AlertSnapshot, type HealthAdvice, type HealthSymptom,
  type HistorySnapshot, type Place, type WaterInput, type WeatherSnapshot,
} from "../core";
import { cancelPreparationReminder, schedulePreparationReminder, scheduleTestNotification } from "./services/notifications";
import { clearWeather, DEFAULT_PREFERENCES, deleteStoredData, readPreferences, readWeather, saveWeather, writePreferences, type Preferences } from "./services/storage";
import { Button, Check, Copy, DAY, Eyebrow, Field, Heading, NIGHT, Panel, Pill, ThemeContext, common, serif, usePalette } from "./ui";

type Tab = "Today" | "Plan" | "Guard" | "Health" | "Guide";
const TABS: { id: Tab; glyph: string }[] = [{ id: "Today", glyph: "◉" }, { id: "Plan", glyph: "↗" }, { id: "Guard", glyph: "◇" }, { id: "Health", glyph: "♡" }, { id: "Guide", glyph: "✦" }];
const ACTIVITIES: { id: Activity; name: string }[] = [{ id: "walk", name: "Walk" }, { id: "hike", name: "Hike" }, { id: "run", name: "Run" }, { id: "commute", name: "Commute" }, { id: "water", name: "On water" }, { id: "beach", name: "Beach" }];
const ALWAYS_GEAR: GearItem[] = [
  { id: "phone", name: "Charged phone, power bank & cable", reason: "Use battery saving only if compatible with your CGM and essential alerts.", category: "carry" },
  { id: "navigation", name: "Downloaded map, compass & whistle", reason: "This app does not bundle offline trail maps. A compass is not evidence of a traversable route.", category: "carry" },
  { id: "visibility", name: "Headlamp and reflective gear", reason: "Prepare for a delayed return. Do not rely on a phone flashlight alone.", category: "carry" },
  { id: "contact", name: "Share a trip plan with someone you trust", reason: "Include expected return, route and a plan if you do not check in.", category: "check" },
];
const num = (text: string): number | undefined => text.trim() ? Number(text) : undefined;
const message = (error: unknown): string => error instanceof Error ? error.message : "This action could not be completed. Please try again.";
const isoDay = (date: Date) => date.toISOString().slice(0, 10);
function openUrl(url: string) {
  if (!/^https:\/\//.test(url) && !/^tel:\+?[\d]+$/.test(url)) return;
  Linking.openURL(url).catch(() => Alert.alert("Link unavailable", "Open the source in your browser or contact emergency services directly."));
}
function Metric({ label, value }: { label: string; value: string }) {
  const p = usePalette();
  return <View style={common.metric}><Text style={{ color: p.muted, fontSize: 12, lineHeight: 18 }}>{label}</Text><Text style={{ color: p.text, fontSize: 24, fontFamily: serif, lineHeight: 32 }}>{value}</Text></View>;
}
function Source({ name, time, timezone, detail }: { name: string; time: string; timezone?: string; detail?: string }) {
  let dateLabel = "Unknown date";
  try { dateLabel = new Date(time).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: timezone }); } catch { /* Time is still formatted defensively below. */ }
  return <Copy small muted>{name} · {dateLabel}, {formatTime(time, timezone)}{detail ? ` · ${detail}` : ""}</Copy>;
}
function SectionTitle({ children }: React.PropsWithChildren) { const p = usePalette(); return <Text accessibilityRole="header" style={{ color: p.text, fontFamily: serif, fontSize: 23, lineHeight: 30 }}>{children}</Text>; }
function Notice({ children, critical = false }: React.PropsWithChildren<{ critical?: boolean }>) {
  const p = usePalette();
  return <View accessibilityRole={critical ? "alert" : undefined} style={{ padding: 15, backgroundColor: critical ? p.dangerBg : p.cautionBg, borderColor: critical ? p.danger : p.caution, borderLeftWidth: 3, borderRadius: 9 }}><Text style={{ color: critical ? p.danger : p.caution, lineHeight: 22, fontSize: 14 }}>{children}</Text></View>;
}

function AppContent() {
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("Today");
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [air, setAir] = useState<AirQualitySnapshot | null>(null);
  const [alerts, setAlerts] = useState<AlertSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [fromCache, setFromCache] = useState(false);
  const [clock, setClock] = useState(Date.now());
  const controller = useRef<AbortController | null>(null);
  const request = useRef(0);
  const scrolling = useRef<ScrollView>(null);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [searching, setSearching] = useState(false);
  const [activity, setActivity] = useState<Activity>("hike");
  const [distance, setDistance] = useState("10.7");
  const [pace, setPace] = useState("2");
  const [breaks, setBreaks] = useState("0.65");
  const [rateLow, setRateLow] = useState("0.5");
  const [rateHigh, setRateHigh] = useState("0.7");
  const [reserve, setReserve] = useState("0.75");
  const [restriction, setRestriction] = useState<WaterInput["fluidRestriction"]>("unsure");
  const [basis, setBasis] = useState<WaterInput["rateBasis"]>("example");
  const [refill, setRefill] = useState<NonNullable<WaterInput["refillStatus"]>>("none");
  const [symptoms, setSymptoms] = useState<HealthSymptom[]>([]);
  const [sudden, setSudden] = useState(false);
  const [specialCare, setSpecialCare] = useState(false);
  const [pregnancyCare, setPregnancyCare] = useState(false);
  const [swallowTrouble, setSwallowTrouble] = useState(false);
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [glucose, setGlucose] = useState("");
  const [healthResult, setHealthResult] = useState<HealthAdvice | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<ReturnType<typeof localGuide> | null>(null);
  const [notificationMinutes, setNotificationMinutes] = useState("30");
  const [notificationBusy, setNotificationBusy] = useState(false);
  const [historyStart, setHistoryStart] = useState(isoDay(new Date(Date.now() - 38 * 86400000)));
  const [historyEnd, setHistoryEnd] = useState(isoDay(new Date(Date.now() - 8 * 86400000)));
  const [history, setHistory] = useState<HistorySnapshot | null>(null);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [heading, setHeading] = useState<Location.LocationHeadingObject | null>(null);
  const [headingAt, setHeadingAt] = useState(0);
  const headingWatch = useRef<Location.LocationSubscription | null>(null);
  const activeTab = useRef<Tab>(tab);
  activeTab.current = tab;
  const [position, setPosition] = useState<Location.LocationObject | null>(null);
  const [navigationBusy, setNavigationBusy] = useState(false);
  const palette = preferences.theme === "day" ? DAY : NIGHT;

  useEffect(() => {
    let alive = true;
    (async () => {
      const prefs = await readPreferences();
      const cache = prefs.cacheWeather ? await readWeather() : null;
      if (!alive) return;
      setPreferences(prefs);
      if (cache) { setWeather(cache); setPlace(cache.place); setFromCache(true); }
      setReady(true);
    })();
    return () => { alive = false; };
  }, []);
  useEffect(() => { if (ready) writePreferences(preferences).catch(() => setStatus("Settings could not be saved. Your current session still works.")); }, [preferences, ready]);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 60000);
    const state = AppState.addEventListener("change", next => { if (next === "active") setClock(Date.now()); });
    return () => { clearInterval(timer); state.remove(); };
  }, []);
  useEffect(() => {
    let alive = true;
    const handle = (event: Notifications.NotificationResponse | null) => {
      if (!alive || !event) return;
      if (event.notification.request.content.data?.screen === "Plan") setTab("Plan");
      else setTab("Guide");
      Notifications.clearLastNotificationResponseAsync().catch(() => undefined);
    };
    const response = Notifications.addNotificationResponseReceivedListener(handle);
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => undefined);
    return () => { alive = false; response.remove(); };
  }, []);
  useEffect(() => () => { controller.current?.abort(); headingWatch.current?.remove(); }, []);
  useEffect(() => {
    scrolling.current?.scrollTo({ y: 0, animated: false });
    if (tab !== "Guard") { headingWatch.current?.remove(); headingWatch.current = null; setHeading(null); }
  }, [tab]);

  const load = useCallback(async (chosen: Place) => {
    controller.current?.abort();
    const abort = new AbortController(); controller.current = abort;
    const id = ++request.current;
    setLoading(true); setError(""); setAir(null); setAlerts(null); setHistory(null); setAnswer(null);
    const results = await Promise.allSettled([fetchWeather(chosen, abort.signal), fetchAirQuality(chosen, abort.signal), fetchNwsAlerts(chosen, abort.signal)]);
    if (id !== request.current || abort.signal.aborted) return;
    const [w, a, n] = results;
    if (w.status === "fulfilled") {
      setWeather(w.value); setFromCache(false);
    } else {
      setError("Live weather is unavailable. Retry or explicitly open the example. Cached information is dated, not live.");
    }
    if (a.status === "fulfilled") setAir(a.value);
    if (n.status === "fulfilled") setAlerts(n.value);
    setLoading(false);
  }, []);
  useEffect(() => { if (ready) void load(place); }, [ready, place, load]);
  useEffect(() => {
    if (ready && preferences.cacheWeather && weather?.kind === "forecast") saveWeather(weather).catch(() => setStatus("Weather could not be saved offline."));
  }, [ready, preferences.cacheWeather, weather]);

  function choose(next: Place) { controller.current?.abort(); request.current++; setHistory(null); setAnswer(null); setWeather(null); setAir(null); setAlerts(null); setFromCache(false); setPlace(next); setPlaces([]); setStatus(""); }
  const water = useMemo(() => planWater({ distanceMiles: Number(distance), paceMph: Number(pace), breaksHours: Number(breaks), rateLowLph: Number(rateLow), rateHighLph: Number(rateHigh), reserveL: Number(reserve), bottleL: 1, fluidRestriction: restriction, rateBasis: basis, refillStatus: refill, refillAtMile: Number(distance) / 2 }), [distance, pace, breaks, rateLow, rateHigh, reserve, restriction, basis, refill]);
  const gear = useMemo(() => weather ? planGear(weather, activity, water.durationHours || 2) : [], [weather, activity, water.durationHours]);
  const packingList = useMemo(() => [...gear, ...ALWAYS_GEAR.filter(extra => !gear.some(item => item.id === extra.id))], [gear]);
  const sunWindows = useMemo(() => weather ? rankSunWindows(weather, 60, weather.kind === "demo" ? Date.parse(weather.validAt) : clock) : [], [weather, clock]);
  const historicalSummary = useMemo(() => history ? summarizeHistory(history) : null, [history]);
  const weatherStale = weather ? weatherFreshness(weather, clock) !== "current" : false;
  const emergency = useMemo(() => assessHealth({ symptoms, suddenOnset: sudden, systolic: num(systolic), diastolic: num(diastolic), glucoseMgDl: num(glucose), adult: !specialCare, pregnant: pregnancyCare, canSwallow: !swallowTrouble }), [symptoms, sudden, systolic, diastolic, glucose, specialCare, pregnancyCare, swallowTrouble]);
  const globalEmergency = emergency.severity === "emergency";
  const activeAlertList = alerts?.alerts.filter(a => !a.expiresAt || Date.parse(a.expiresAt) > clock) ?? [];
  const alertsAreFresh = alerts ? freshness(alerts.fetchedAt, clock, 15) === "current" : false;
  const hasSevereAlert = activeAlertList.some(a => ["Extreme", "Severe"].includes(a.severity));
  const conditionsNeedReview = hasSevereAlert || (air?.aqi != null && air.aqi > 100);

  async function locate() {
    setNavigationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error("Location was not shared. Search for a city instead.");
      const fix = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setPosition(fix);
      choose({ latitude: fix.coords.latitude, longitude: fix.coords.longitude, label: "Your selected current location" });
    } catch (e) { setError(message(e)); } finally { setNavigationBusy(false); }
  }
  async function citySearch() {
    setSearching(true); setError("");
    try { const next = await searchPlaces(query); setPlaces(next); if (!next.length) setStatus("No matching locations found. Try a city name."); }
    catch (e) { setError(message(e)); } finally { setSearching(false); }
  }
  async function historicalLoad() {
    setHistoryBusy(true); setStatus(""); setHistory(null);
    const selected = { ...place };
    const generation = request.current;
    try { const result = await fetchHistory(selected, historyStart, historyEnd); if (generation === request.current) setHistory(result); }
    catch (e) { setStatus(message(e)); } finally { setHistoryBusy(false); }
  }
  async function compass() {
    if (headingWatch.current) { headingWatch.current.remove(); headingWatch.current = null; setHeading(null); return; }
    setNavigationBusy(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) throw new Error("Compass location permission was declined.");
      const subscription = await Location.watchHeadingAsync(next => { if (activeTab.current === "Guard") { setHeading(next); setHeadingAt(Date.now()); } });
      if (activeTab.current !== "Guard") subscription.remove(); else headingWatch.current = subscription;
    } catch (e) { setStatus(message(e)); } finally { setNavigationBusy(false); }
  }
  async function notify(kind: "test" | "reminder" | "cancel") {
    setNotificationBusy(true);
    try {
      if (kind === "cancel") { await cancelPreparationReminder(); setStatus("Your preparation reminder was cancelled."); }
      else if (kind === "test") { await scheduleTestNotification(); setStatus("A local test was scheduled for about five seconds from now. Delivery is controlled by your phone settings."); }
      else { await schedulePreparationReminder(Number(notificationMinutes)); setStatus(`Preparation reminder scheduled in approximately ${notificationMinutes} minutes. It is not a live weather or emergency alert.`); }
    } catch (e) { setStatus(message(e)); } finally { setNotificationBusy(false); }
  }
  function toggleGear(id: string) { setPreferences(v => ({ ...v, checked: v.checked.includes(id) ? v.checked.filter(x => x !== id) : [...v.checked, id] })); }
  function toggleSymptom(id: HealthSymptom) { setSymptoms(v => v.includes(id) ? v.filter(x => x !== id) : [...v, id]); setHealthResult(null); }
  async function exportPlan() {
    const checklist = packingList.map(g => `${preferences.checked.includes(g.id) ? "[x]" : "[ ]"} ${g.name}: ${g.reason}`).join("\n");
    await Share.share({ title: `${BRAND.displayName} packing plan`, message: `${BRAND.displayName} preparation plan\nActivity: ${activity}\nDistance: ${distance} miles; duration estimate: ${(water.durationHours?.toFixed(1) ?? "—")} hours\nWater availability: ${water.status === "ready" ? `${(water.carryLowLiters?.toFixed(2) ?? "—")}–${(water.carryHighLiters?.toFixed(2) ?? "—")} L` : "Needs a confirmed personal plan"}\nPacking estimate, not a drinking prescription. Basis: ${basis}.\n${water.assumptions.join("\n")}\n${water.warnings.join("\n")}\n\n${checklist}\n\nRecheck current official notices before departure. No exact coordinates or health entries included.` }).catch(e => setStatus(message(e)));
  }
  function deleteData() {
    Alert.alert("Delete app data?", "This removes saved preferences, packing ticks and weather cache from this app. It also clears the current health check-in and cancels your preparation reminder.", [
      { text: "Keep data", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => { void (async () => { await deleteStoredData(); await cancelPreparationReminder(); setPreferences(DEFAULT_PREFERENCES); setSymptoms([]); setSudden(false); setSpecialCare(false); setPregnancyCare(false); setSwallowTrouble(false); setSystolic(""); setDiastolic(""); setGlucose(""); setHealthResult(null); setAnswer(null); setStatus("Saved app data removed. Health entries were kept only in this session."); })().catch(e => setStatus(message(e))); } },
    ]);
  }

  return <ThemeContext.Provider value={palette}><SafeAreaView style={{ flex: 1, backgroundColor: palette.background }} edges={["top", "bottom"]}>
    <StatusBar style={preferences.theme === "day" ? "dark" : "light"} />
    <View style={[styles.topbar, { borderBottomColor: palette.line }]}>
      <View><Text accessibilityRole="header" style={{ fontFamily: serif, fontSize: 28, color: palette.text }}>{BRAND.displayName}<Text style={{ color: palette.gold }}> /</Text></Text><Text style={{ fontSize: 9, letterSpacing: 1.9, color: palette.muted, marginTop: 3 }}>EVERYDAY, BETTER PREPARED</Text></View>
      <View style={common.row}><Pill onPress={() => setPreferences(v => ({ ...v, unit: v.unit === "F" ? "C" : "F" }))}>°{preferences.unit}</Pill><Pill onPress={() => setPreferences(v => ({ ...v, theme: v.theme === "night" ? "day" : "night" }))}>{preferences.theme === "night" ? "Light" : "Dark"}</Pill></View>
    </View>
    <ScrollView ref={scrolling} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" refreshControl={<RefreshControl refreshing={loading} onRefresh={() => void load(place)} tintColor={palette.teal} />}>
      {weather?.kind === "demo" && <Notice>ILLUSTRATIVE EXAMPLE · Every weather value here is demo data. No live air, alerts or route observations are included.</Notice>}
      {(fromCache || weatherStale) && weather?.kind !== "demo" && <Notice>Stored or stale weather · Valid {new Date(weather?.validAt ?? 0).toLocaleString()}. Recheck live conditions before acting.</Notice>}
      {globalEmergency && <Panel tone="danger"><Eyebrow>ACT ON SYMPTOMS</Eyebrow><SectionTitle>{emergency.title}</SectionTitle><Copy>{emergency.actions[0]}</Copy><Button danger onPress={() => openUrl("tel:911")}>Call 911 in the U.S. / Canada</Button><Copy small>Elsewhere, contact the local emergency number. The app does not call automatically.</Copy></Panel>}
      {hasSevereAlert && <Notice critical>A retrieved severe weather notice has not expired. Open Guard, check its timestamp and follow the issuing authority’s instructions.</Notice>}
      {error ? <Notice>{error}</Notice> : null}
      {status ? <Panel><Copy>{status}</Copy><Button secondary onPress={() => setStatus("")}>Dismiss</Button></Panel> : null}
      {tab === "Today" && <>
        <View style={styles.placeRow}><View style={{ flex: 1 }}><Eyebrow>{weather?.kind === "demo" ? "DEMO LOCATION" : place.label === DEFAULT_PLACE.label ? "SELECTED EXAMPLE LOCATION" : "SELECTED LOCATION"}</Eyebrow><Copy>{weather?.kind === "demo" ? weather.place.label : place.label}</Copy></View><Button secondary onPress={() => setTab("Guide")}>Change</Button></View>
        <View style={styles.hero}>
          <ImageBackground source={require("./assets/landscape.png")} resizeMode="cover" style={styles.heroImage} imageStyle={{ borderRadius: 25 }} accessible={false}>
            <LinearGradient colors={["rgba(3,21,28,.28)", "rgba(3,21,28,.94)"]} style={styles.heroShade}>
              <Text style={styles.heroEyebrow}>A LITTLE CLARITY FOR YOUR DAY</Text>
              <Text style={styles.heroTitle}>{weather ? conditionLabel(weather.current.code) : "The day is yours."}</Text>
              <View style={styles.heroBottom}><Text style={styles.heroDegrees}>{weather ? formatTemp(weather.current.tempC, preferences.unit) : "—"}</Text><View style={{ gap: 5, flex: 1 }}><Text style={styles.heroMeta}>{weather ? `Feels like ${formatTemp(weather.current.feelsLikeC, preferences.unit)}` : "Choose your place. See what matters."}</Text><Text style={styles.heroMeta}>{weather ? `High ${formatTemp(weather.days[0]?.highC, preferences.unit)} · Low ${formatTemp(weather.days[0]?.lowC, preferences.unit)}` : "Weather, preparation and awareness."}</Text></View></View>
              <Text style={styles.heroFoot}>Illustrative landscape · not a live camera</Text>
            </LinearGradient>
          </ImageBackground>
        </View>
        {loading && !weather ? <View style={{ padding: 18 }}><ActivityIndicator size="large" color={palette.teal} /><Copy muted>Checking public weather sources…</Copy></View> : null}
        {!weather && <Panel><SectionTitle>Your forecast is one tap away.</SectionTitle><Copy muted>Live information may be unavailable without a connection. You can explore a clearly labeled example.</Copy><Button onPress={() => void load(place)}>Retry live weather</Button><Button secondary onPress={() => { controller.current?.abort(); request.current++; setWeather(DEMO_WEATHER); setAir(null); setAlerts(null); setHistory(null); setAnswer(null); setLoading(false); setError(""); setFromCache(false); }}>Explore the demo</Button></Panel>}
        {weather && <>
          <Source name={weather.source} time={weather.validAt} timezone={weather.timezone} detail={weather.kind === "demo" ? "Example" : `Model forecast · ${weatherFreshness(weather, clock)}`} /><Source name="Fetched" time={weather.fetchedAt} timezone={weather.timezone} />
          <Panel><Eyebrow>BEFORE YOU GO</Eyebrow><SectionTitle>Wear well. Carry what matters.</SectionTitle>{gear.slice(0, 3).map(g => <View key={g.id} style={{ gap: 4 }}><Copy>{g.name}</Copy><Copy small muted>{g.reason}</Copy></View>)}<Button onPress={() => setTab("Plan")}>Build my packing plan ↗</Button></Panel>
          <Panel><Eyebrow>SUNLIGHT ESTIMATE · WEATHER ONLY</Eyebrow><SectionTitle>{conditionsNeedReview ? "Review warnings before outdoor plans" : sunWindows[0] ? `${formatTime(sunWindows[0].start, weather.timezone)} – ${formatTime(sunWindows[0].end, weather.timezone)}` : "No daylight window identified"}</SectionTitle>{conditionsNeedReview ? <Notice>A severe notice or modeled AQI above 100 needs review. A sunny forecast does not establish safe outdoor conditions. Open Guard for the available sources.</Notice> : <><Copy muted>{sunWindows[0]?.reasons.join(" · ") ?? "The available forecast does not identify a daylight window. This is not a guarantee of sunshine."}</Copy>{sunWindows[0] && <Copy small muted>{sunWindows[0].confidence} confidence · {sunWindows[0].cautions.join(" · ") || "Check UV, air and local alerts separately."}</Copy>}</>}<Copy small muted>This ranks forecast sunlight only. It is not an activity recommendation or a clearance to go outdoors.</Copy></Panel>
          <Panel><View style={common.metrics}><Metric label="WIND" value={`${Math.round(weather.current.windKph * .621371)} mph`} /><Metric label="HUMIDITY" value={`${Math.round(weather.current.humidity)}%`} /><Metric label="UV INDEX" value={weather.current.uv == null ? "Unknown" : weather.current.uv.toFixed(1)} /></View></Panel>
          <Panel><Eyebrow>THE NEXT 12 HOURS</Eyebrow><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>{weather.hours.filter(h => Date.parse(h.time) >= (weather.kind === "demo" ? Date.parse(weather.validAt) : clock) - 3600000).slice(0, 12).map(h => <View key={h.time} style={{ alignItems: "center", gap: 9, minWidth: 70, paddingVertical: 8 }}><Copy small muted>{formatTime(h.time, weather.timezone)}</Copy><Text style={{ color: palette.gold, fontSize: 25 }}>{h.code <= 1 ? "☀" : h.code <= 3 ? "☁" : h.code >= 71 && h.code < 80 ? "❄" : "☂"}</Text><Copy>{formatTemp(h.tempC, preferences.unit)}</Copy><Copy small muted>{h.rainChance == null ? "Rain —" : `${h.rainChance}% rain`}</Copy></View>)}</ScrollView></Panel>
          <Panel><Eyebrow>THE WEEK AHEAD</Eyebrow>{weather.days.map(d => <View key={d.date} style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", paddingVertical: 7, gap: 8 }}><Copy>{d.date}</Copy><Copy muted>{conditionLabel(d.code)}</Copy><Copy>{formatTemp(d.lowC, preferences.unit)} / {formatTemp(d.highC, preferences.unit)}</Copy></View>)}</Panel>
        </>}
        <Button secondary onPress={() => setTab("Guard")}>Check air, travel and public advisories</Button>
      </>}
      {tab === "Plan" && <>
        <Heading subtitle="An explainable packing plan for the whole outing.">Make room for a better day.</Heading>
        <View style={common.row}>{ACTIVITIES.map(a => <Pill key={a.id} active={a.id === activity} onPress={() => setActivity(a.id)}>{a.name}</Pill>)}</View>
        <Panel><Eyebrow>WATER TO CARRY</Eyebrow><SectionTitle>Start with time, not a quota.</SectionTitle><Copy muted>A packing estimate describes water availability. It is not an instruction to drink the whole amount. This planner uses your chosen or comparable calibrated range; it does not calculate physiology from body size.</Copy>
          <View style={common.row}><Field label="Distance · miles" numeric value={distance} onChange={setDistance} /><Field label="Pace · mph" numeric value={pace} onChange={setPace} /><Field label="Breaks · hours" numeric value={breaks} onChange={setBreaks} /></View>
          <Copy small muted>Make pace account for terrain, ascent, pack weight and personal ability. This calculator does not inspect the trail.</Copy>
          <Copy>Has a clinician limited your fluids?</Copy><View style={common.row}>{(["unsure", "no", "yes"] as const).map(x => <Pill key={x} active={restriction === x} onPress={() => setRestriction(x)}>{x === "unsure" ? "Unsure" : x === "no" ? "No" : "Yes"}</Pill>)}</View>
          <Copy>Planning-rate basis</Copy><View style={common.row}>{(["example", "calibrated", "chosen"] as const).map(x => <Pill key={x} active={basis === x} onPress={() => setBasis(x)}>{x === "example" ? "Example only" : x === "calibrated" ? "My calibration" : "My chosen range"}</Pill>)}</View>
          {basis === "example" && <Notice>The 10.7-mile example and 0.5–0.7 L/hour are illustrative, not a personal recommendation.</Notice>}
          <View style={common.row}><Field label="Low · L/hour" numeric value={rateLow} onChange={setRateLow} /><Field label="High · L/hour" numeric value={rateHigh} onChange={setRateHigh} /><Field label="Reserve · L" numeric value={reserve} onChange={setReserve} /></View>
          <Copy>Midpoint refill (your confirmation)</Copy><View style={common.row}>{(["none", "verified", "unverified", "contaminated"] as const).map(x => <Pill key={x} active={refill === x} onPress={() => setRefill(x)}>{x === "none" ? "None" : x === "verified" ? "Verified" : x === "unverified" ? "Unverified" : "Advisory / closed"}</Pill>)}</View>
          <Copy small muted>A map pin or a lack of advisories does not establish potability. Do not accept a refill unless access and water suitability are confirmed.</Copy>
        </Panel>
        <Panel tone={water.status === "ready" ? undefined : "caution"}><Eyebrow>{water.status === "ready" ? "PACKING ESTIMATE" : "PERSONAL PLAN NEEDED"}</Eyebrow><SectionTitle>{water.status === "ready" ? `${(water.carryLowLiters?.toFixed(2) ?? "—")}–${(water.carryHighLiters?.toFixed(2) ?? "—")} liters available` : water.status === "restricted" ? "Follow your clinician-directed plan" : "Complete valid planning inputs"}</SectionTitle><View style={common.metrics}><Metric label="OUTING TIME" value={`${(water.durationHours?.toFixed(1) ?? "—")} h`} /><Metric label="WATER MASS · HIGH" value={water.status === "ready" ? `${(water.waterWeightKg?.toFixed(1) ?? "—")} kg` : "—"} /></View>{water.assumptions.map((x, i) => <Copy small muted key={`a${i}`}>{x}</Copy>)}{water.warnings.map((x, i) => <Copy key={`w${i}`}>{x}</Copy>)}<Button secondary onPress={() => openUrl(SOURCES.water)}>Read the hydration evidence</Button></Panel>
        <Panel><Eyebrow>WEAR / CARRY / CHECK</Eyebrow><SectionTitle>Your preparation list</SectionTitle>{!weather && <Copy muted>Load weather on Today for condition-specific gear. Always check local conditions before leaving.</Copy>}{packingList.map(g => <Check key={g.id} label={g.name} detail={g.reason} checked={preferences.checked.includes(g.id)} onPress={() => toggleGear(g.id)} />)}<Button onPress={() => void exportPlan()}>Share this packing plan</Button></Panel>
      </>}
      {tab === "Guard" && <>
        <Heading subtitle="Know what is sourced, what is old, and what is unknown.">Awareness, without guesswork.</Heading>
        <Panel><Eyebrow>AIR & SMOKE</Eyebrow><SectionTitle>{air?.aqi == null ? "Air quality unavailable" : `${Math.round(air.aqi)} AQI · ${air.category}`}</SectionTitle>{air ? <><Copy>{air.limitation}</Copy><View style={common.metrics}><Metric label="PM2.5 · µg/m³" value={air.pm25?.toFixed(1) ?? "—"} /><Metric label="OZONE · µg/m³" value={air.ozone?.toFixed(1) ?? "—"} /></View><Source name={air.source} time={air.validAt} timezone={weather?.timezone} detail={freshness(air.validAt, clock, 180)} /></> : <Copy muted>No current result is available. Missing air-quality data does not mean the air is good.</Copy>}<Button secondary onPress={() => openUrl("https://fire.airnow.gov/")}>Open AirNow smoke map</Button></Panel>
        <Panel><Eyebrow>OFFICIAL WEATHER ALERTS</Eyebrow><SectionTitle>{alerts?.status === "out-of-coverage" ? "Official feed unavailable here" : !alerts ? "Alert coverage not confirmed" : !alertsAreFresh ? "Stored notices · recheck the source" : activeAlertList.length ? `${activeAlertList.length} unexpired notice${activeAlertList.length > 1 ? "s" : ""}` : alerts.alerts.length ? "Returned notices expired · recheck" : "No active notices returned"}</SectionTitle><Copy small muted>{alerts?.limitation ?? "Check the local authority directly. We cannot infer conditions from an unavailable feed."}</Copy>{alerts?.alerts.map(a => <Panel key={a.id} tone={["Extreme", "Severe"].includes(a.severity) ? "danger" : "caution"}><Copy>{a.expiresAt && Date.parse(a.expiresAt) <= clock ? "EXPIRED · " : ""}{a.title}</Copy><Copy small>{a.instruction || a.description}</Copy><Copy small muted>{a.severity} · Ends {a.expiresAt ? new Date(a.expiresAt).toLocaleString() : "not specified"}</Copy><Button secondary onPress={() => openUrl(a.sourceUrl)}>Read official notice</Button></Panel>)}{alerts && <Source name={alerts.source} time={alerts.fetchedAt} timezone={weather?.timezone} detail={`Last fetched · ${alertsAreFresh ? "within 15 minutes" : "stale / age unknown"}`} />}<Button secondary onPress={() => void load(place)} busy={loading}>Recheck available feeds</Button></Panel>
        <Panel><Eyebrow>TRAFFIC & PUBLIC-SAFETY CONTEXT</Eyebrow><SectionTitle>Check reports. Keep perspective.</SectionTitle><Copy muted>Live traffic and crime data are not connected here. Historical reported incidents can be delayed, incomplete and biased by reporting. They do not predict a person’s behavior or certify a safe route.</Copy><Button secondary onPress={() => openUrl("https://www.tripcheck.com/")}>Oregon TripCheck · road conditions</Button><Button secondary onPress={() => openUrl("https://www.portland.gov/police/open-data")}>Portland public crime-data sources</Button><Copy small muted>These links are Oregon / Portland sources, not automatic coverage for the selected location. No person tracking or individual risk scoring.</Copy></Panel>
        <Panel><Eyebrow>COAST & WATER QUALITY</Eyebrow><SectionTitle>Separate hazards. Clear actions.</SectionTitle><Copy>Wear a fitted, approved life jacket on the water. Check cold water, surf, tides and exit routes. Sneaker waves can arrive after a quiet interval; this app cannot detect them.</Copy><Copy muted>No live pollution feed is connected. Boil-water, do-not-drink, do-not-use, beach-contact and shellfish advisories are different. Historical samples cannot clear today’s water.</Copy><Button secondary onPress={() => openUrl("https://www.oregon.gov/oha/ph/healthyenvironments/recreation/beachwaterquality/pages/status.aspx")}>Oregon beach monitoring / advisories</Button><Button secondary onPress={() => openUrl("https://www.weather.gov/safety/ripcurrent-waves")}>NWS sneaker-wave guidance</Button><Button secondary onPress={() => openUrl(SOURCES.waterAdvisories)}>Understand drinking-water advisories</Button></Panel>
        <Panel><Eyebrow>NAVIGATION & LOST MODE</Eyebrow><SectionTitle>Stop. Assess. Stay oriented.</SectionTitle><Copy>Stop moving if you are unsure of the route. Assess immediate hazards, your last reliable position, daylight and a way to contact help. A compass bearing is not evidence of a traversable route.</Copy><View style={styles.compass}><Text style={{ color: palette.gold, fontSize: 20 }}>N</Text><Text style={{ color: palette.teal, fontSize: 60, transform: [{ rotate: `${-(heading && heading.trueHeading >= 0 ? heading.trueHeading : heading?.magHeading ?? 0)}deg` }] }}>↑</Text><Copy>{heading ? `${Math.round(heading.trueHeading >= 0 ? heading.trueHeading : heading.magHeading)}° ${heading.trueHeading >= 0 ? "true" : "magnetic"}` : "Compass off"}</Copy>{heading && <Copy small muted>Sensor accuracy level {heading.accuracy}/3 · updated {Math.max(0, Math.round((Date.now() - headingAt) / 1000))}s ago</Copy>}</View><Button secondary busy={navigationBusy} onPress={() => void compass()}>{heading ? "Stop compass" : "Enable compass sensor"}</Button><Button secondary busy={navigationBusy} onPress={() => void locate()}>Get my current position</Button>{position && <Copy>Latitude {position.coords.latitude.toFixed(5)} · Longitude {position.coords.longitude.toFixed(5)} · Accuracy {position.coords.accuracy == null ? "unknown" : `±${Math.round(position.coords.accuracy)} m`} · {new Date(position.timestamp).toLocaleTimeString()}</Copy>}<Notice>No offline topographic map or trail routing is bundled. Download a licensed map elsewhere before leaving coverage. GPS, headings and phone battery can fail.</Notice><Copy small muted>At rail crossings, pause media and look/listen. The phone does not detect trains through vibration. Keep communication and medical-device audio available.</Copy><Button danger onPress={() => openUrl("tel:911")}>Emergency call · U.S. / Canada</Button></Panel>
      </>}
      {tab === "Health" && <>
        <Heading subtitle="A private check-in, using what you report—not invented readings.">How are you feeling?</Heading>
        <Notice>General guidance for adults, not a diagnosis or clearance to drive or exercise. Sudden loss of balance, weakness, speech trouble or severe symptoms require urgent action even with a usual blood-pressure reading.</Notice>
        <Panel><Eyebrow>SYMPTOM CHECK-IN</Eyebrow><Copy>Select symptoms you are experiencing.</Copy><View style={common.row}>{HEALTH_SYMPTOMS.map(item => <Pill key={item.id} active={symptoms.includes(item.id)} onPress={() => toggleSymptom(item.id)}>{item.label}</Pill>)}</View><Check label="Symptoms began suddenly or changed abruptly" detail="This affects urgency. Do not wait to measure blood pressure if stroke warning signs are present." checked={sudden} onPress={() => { setSudden(v => !v); setHealthResult(null); }} /></Panel>
        <Panel><Check label="I need a child or other specific care plan" detail="General adult thresholds may not apply. Follow the appropriate clinician-directed plan." checked={specialCare} onPress={() => { setSpecialCare(v => !v); setHealthResult(null); }} /><Check label="I am pregnant or recently postpartum" detail="Pregnancy-specific blood-pressure warning thresholds apply. Follow your maternity care team’s plan." checked={pregnancyCare} onPress={() => { setPregnancyCare(v => !v); setHealthResult(null); }} /><Check label="Cannot safely swallow / needs help taking food or drink" detail="Caregiver input: do not give oral food or fluids to someone who cannot safely swallow." checked={swallowTrouble} onPress={() => { setSwallowTrouble(v => !v); setHealthResult(null); }} /></Panel>
        <Panel><Eyebrow>OPTIONAL ACTUAL READINGS</Eyebrow><SectionTitle>Enter current readings from your device.</SectionTitle><View style={common.row}><Field label="Systolic · mmHg" numeric value={systolic} onChange={v => { setSystolic(v); setHealthResult(null); }} placeholder="e.g. 120" /><Field label="Diastolic · mmHg" numeric value={diastolic} onChange={v => { setDiastolic(v); setHealthResult(null); }} placeholder="e.g. 80" /></View><Field label="Blood glucose · mg/dL" numeric value={glucose} onChange={v => { setGlucose(v); setHealthResult(null); }} helper="Manual entry, not a connected CGM. Do not enter mmol/L here. Follow your personal care plan." /><Copy muted small>An old reading cannot assess current symptoms. For a routine blood-pressure reading, rest, support your arm, use the correct cuff and follow your device instructions. Symptoms take priority; do not delay emergency help to take a measurement.</Copy><Button onPress={() => setHealthResult(emergency)}>Review my check-in</Button></Panel>
        {!healthResult && emergency.severity === "urgent" && <Panel tone="caution"><SectionTitle>{emergency.title}</SectionTitle>{emergency.actions.map((x, i) => <Copy key={i}>{x}</Copy>)}</Panel>}
        {healthResult && <Panel tone={healthResult.severity === "emergency" ? "danger" : healthResult.severity === "info" ? undefined : "caution"}><Eyebrow>{healthResult.severity.toUpperCase()} · GENERAL GUIDANCE</Eyebrow><SectionTitle>{healthResult.title}</SectionTitle>{healthResult.errors.map((x, i) => <Copy key={`e${i}`}>{x}</Copy>)}{healthResult.actions.map((x, i) => <Copy key={`a${i}`}>{x}</Copy>)}<Copy small muted>{healthResult.disclaimer}</Copy>{healthResult.sources.map((url, i) => <Button secondary key={url} onPress={() => openUrl(url)}>Read source {i + 1}</Button>)}</Panel>}
        <Panel><Eyebrow>YOUR DATA, YOUR CONTROL</Eyebrow><Copy>Health entries stay in this app session and are not saved or sent to an AI model. Darker urine may be one hydration clue; vitamins, medicines and other causes can change color. Dizziness or irritability can also have causes unrelated to hydration.</Copy><Copy muted>A normal blood-pressure reading does not rule out serious illness. Do not attempt a standing balance challenge while dizzy or alone.</Copy><Button secondary onPress={() => { setSymptoms([]); setSudden(false); setSpecialCare(false); setPregnancyCare(false); setSwallowTrouble(false); setSystolic(""); setDiastolic(""); setGlucose(""); setHealthResult(null); }}>Clear my health check-in</Button></Panel>
      </>}
      {tab === "Guide" && <>
        <Heading subtitle="Plans with a reason. Data with a source.">Your everyday guide.</Heading>
        <Panel><Eyebrow>LOCAL PLANNING ASSISTANT</Eyebrow><Copy muted>This guide uses the app’s deterministic rules and available context. It works without a cloud AI account. It is not a diagnosis, live monitoring service or connected calendar agent.</Copy><Field label="What would you like help preparing for?" value={question} onChange={setQuestion} multiline placeholder="What should I carry for a walk?" /><View style={common.row}>{["What should I wear?", "How much water to carry?", "What does historical data mean?"].map(q => <Pill key={q} onPress={() => { setQuestion(q); setAnswer(localGuide(q, { weather, water, air, alerts })); }}>{q}</Pill>)}</View><Button onPress={() => setAnswer(localGuide(question, { weather, water, air, alerts }))} disabled={!question.trim()}>Build a grounded answer</Button>{answer && <View style={{ gap: 10, paddingTop: 12 }}><Copy>{answer.answer}</Copy>{answer.actions.map((x, i) => <Copy key={i}>• {x}</Copy>)}{answer.limitations.map((x, i) => <Copy small muted key={`l${i}`}>{x}</Copy>)}{answer.sources.map((url, i) => <Button secondary key={url} onPress={() => openUrl(url)}>Source {i + 1}</Button>)}</View>}</Panel>
        <Panel><Eyebrow>CHOOSE YOUR PLACE</Eyebrow><Copy>{place.label}</Copy><Field label="City or town" value={query} onChange={setQuery} placeholder="Canby, Portland, Seattle…" /><Button onPress={() => void citySearch()} busy={searching}>Search places</Button>{places.map((candidate, i) => <Button secondary key={`${candidate.latitude}-${i}`} onPress={() => choose(candidate)}>{candidate.label}</Button>)}<Button secondary onPress={() => void locate()} busy={navigationBusy}>Use my location · optional</Button><Button secondary onPress={() => choose(DEFAULT_PLACE)}>Use Canby example location</Button></Panel>
        <Panel><Eyebrow>HISTORICAL CONTEXT</Eyebrow><SectionTitle>Past conditions. Honest limits.</SectionTitle><Copy muted>Load actual public historical reanalysis for your selected place. It describes a past period; it cannot replace today’s forecast, health readings, water sampling, traffic report or crime information.</Copy><View style={common.row}><Field label="Start · YYYY-MM-DD" value={historyStart} onChange={setHistoryStart} /><Field label="End · YYYY-MM-DD" value={historyEnd} onChange={setHistoryEnd} /></View><Copy small muted>Choose an end at least seven days ago; maximum one year per query.</Copy><Button onPress={() => void historicalLoad()} busy={historyBusy}>Load historical database</Button>{historicalSummary && history && <><SectionTitle>{historicalSummary.label}</SectionTitle><Copy>{history.place.label} · {history.startDate} to {history.endDate}</Copy><View style={common.metrics}><Metric label="MEAN HIGH" value={formatTemp(historicalSummary.meanHighC, preferences.unit)} /><Metric label="MEAN LOW" value={formatTemp(historicalSummary.meanLowC, preferences.unit)} /><Metric label="WET DAYS" value={String(historicalSummary.wetDays)} /></View><Copy muted small>{historicalSummary.sampleDays}/{historicalSummary.expectedDays} days · {historicalSummary.coveragePct}% coverage. {historicalSummary.caveat}</Copy><Button secondary onPress={() => openUrl(history.sourceUrl)}>Historical source and methods</Button></>}</Panel>
        <Panel><Eyebrow>NOTIFICATIONS & LAPTOP-OFF USE</Eyebrow><SectionTitle>Prepare, then disconnect.</SectionTitle><Copy>A signed release app runs without your laptop. Local reminders can run without internet after being scheduled. Remote push needs your configured server, Apple/Google credentials and connectivity. Neither is guaranteed emergency monitoring.</Copy><Field label="Remind me in · minutes" numeric value={notificationMinutes} onChange={setNotificationMinutes} /><Button onPress={() => void notify("reminder")} busy={notificationBusy}>Enable / replace my preparation reminder</Button><View style={{ gap: 10 }}><Button secondary onPress={() => void notify("test")} busy={notificationBusy}>Test a local notification</Button><Button secondary onPress={() => void notify("cancel")} busy={notificationBusy}>Cancel preparation reminder</Button></View><Copy small muted>Keep essential CGM, Bluetooth and medical-device functions enabled. Low Power Mode can change delivery. No unsolicited permission prompt is shown at launch.</Copy></Panel>
        <Panel><Eyebrow>PRIVACY & STORAGE</Eyebrow><View style={{ flexDirection: "row", alignItems: "center", gap: 15 }}><View style={{ flex: 1 }}><Copy>Save weather for offline reference</Copy><Copy small muted>Optional. Includes your chosen location in unencrypted device storage. Health entries are not saved.</Copy></View><Switch accessibilityLabel="Save weather for offline reference" value={preferences.cacheWeather} onValueChange={value => { setPreferences(v => ({ ...v, cacheWeather: value })); if (!value) clearWeather().catch(e => setStatus(message(e))); }} trackColor={{ false: palette.line, true: palette.teal }} /></View><Copy small muted>Units, theme and checklist are stored locally. Location permission is optional. Providers receive coordinates when you request live information; no precise coordinates are shared in your exported packing plan.</Copy><Button secondary onPress={deleteData}>Delete stored app data</Button></Panel>
        <Panel><Eyebrow>DATA SOURCES</Eyebrow><Copy small muted>Weather and historical reanalysis: Open-Meteo. Modeled air quality: CAMS via Open-Meteo. Official U.S. weather alerts: National Weather Service. Source coverage differs. Provider terms and commercial usage must be reviewed before release.</Copy><Button secondary onPress={() => openUrl("https://open-meteo.com/")}>Open-Meteo attribution</Button><Button secondary onPress={() => openUrl("https://www.weather.gov/")}>National Weather Service</Button><Copy small muted>General weather and wellness preparation. Not a medical device, a diagnosis, a navigation guarantee, or a replacement for official emergency authorities.</Copy></Panel>
      </>}
      <View style={styles.footer}><Copy muted small>{BRAND.tagline}</Copy><Copy muted small>Forecast ≠ observation · History ≠ prediction</Copy></View>
    </ScrollView>
    <View accessibilityRole="tablist" style={[styles.tabbar, { backgroundColor: palette.background, borderTopColor: palette.line }]}>{TABS.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: item.id === tab }} accessibilityLabel={`${item.id} tab`} onPress={() => setTab(item.id)} style={[styles.tab, { backgroundColor: tab === item.id ? palette.elevated : "transparent" }]}><Text style={{ color: item.id === tab ? palette.gold : palette.muted, fontSize: 22 }}>{item.glyph}</Text><Text style={{ color: item.id === tab ? palette.text : palette.muted, fontSize: 11, fontWeight: "600", marginTop: 4 }}>{item.id}</Text></Pressable>)}</View>
  </SafeAreaView></ThemeContext.Provider>;
}

class AppErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <View style={{ flex: 1, backgroundColor: NIGHT.background, justifyContent: "center", padding: 28, gap: 20 }}><Text style={{ color: NIGHT.text, fontSize: 25 }}>Veyentra needs a fresh start.</Text><Text style={{ color: NIGHT.muted, fontSize: 17 }}>The app cannot assess conditions right now. For an emergency, contact local emergency services directly.</Text><Pressable onPress={() => this.setState({ failed: false })} style={{ padding: 20, backgroundColor: NIGHT.button, borderRadius: 15 }}><Text style={{ color: NIGHT.buttonText }}>Try again</Text></Pressable></View>;
    return this.props.children;
  }
}
export default function App() { return <AppErrorBoundary><SafeAreaProvider><AppContent /></SafeAreaProvider></AppErrorBoundary>; }

const styles = StyleSheet.create({
  topbar: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 21, paddingTop: 13, paddingBottom: 17, borderBottomWidth: 1, gap: 8 },
  content: { padding: 20, paddingBottom: 28, gap: 18, width: "100%", maxWidth: 820, alignSelf: "center" },
  placeRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  hero: { borderRadius: 25, overflow: "hidden", minHeight: 310 },
  heroImage: { flex: 1, minHeight: 310 },
  heroShade: { padding: 23, minHeight: 310, justifyContent: "space-between", gap: 14 },
  heroEyebrow: { color: "#DDEDE6", fontSize: 10, fontWeight: "700", letterSpacing: 1.8 },
  heroTitle: { fontFamily: serif, fontSize: 33, lineHeight: 40, color: "#FFFFFF", maxWidth: 260 },
  heroBottom: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 16 },
  heroDegrees: { color: "#FFFFFF", fontSize: 76, fontWeight: "300", letterSpacing: -5 },
  heroMeta: { color: "#E9F0EF", fontSize: 14, lineHeight: 22 },
  heroFoot: { fontSize: 10, lineHeight: 16, color: "#CEDBDD" },
  compass: { paddingVertical: 20, alignItems: "center", gap: 9 },
  tabbar: { flexDirection: "row", paddingHorizontal: 8, paddingVertical: 8, borderTopWidth: 1, gap: 3 },
  tab: { flex: 1, minHeight: 59, paddingVertical: 6, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  footer: { alignItems: "center", gap: 4, paddingVertical: 14 },
});
