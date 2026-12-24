"use client";

/* eslint-disable react-hooks/set-state-in-effect -- Hydration and fetch lifecycles synchronize React with external browser storage and network services. */

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { BRAND } from "../config/brand";
import {
  DEFAULT_PLACE,
  DEMO_WEATHER,
  HEALTH_SYMPTOMS,
  RULE_VERSION,
  fetchWeather,
  fetchAirQuality,
  fetchNwsAlerts,
  searchPlaces,
  fetchHistory,
  formatTemp,
  formatTime,
  conditionLabel,
  freshness,
  weatherFreshness,
  isWeatherSnapshot,
  planWater,
  planGear,
  rankSunWindows,
  assessHealth,
  localGuide,
  summarizeHistory,
  type Place,
  type WeatherSnapshot,
  type AirQualitySnapshot,
  type AlertSnapshot,
  type HistorySnapshot,
  type WaterInput,
  type Activity,
  type HealthInput,
  type HealthSymptom,
} from "../core";
import Icon from "./components/icon";
import Link from "next/link";

type Tab =
  | "Today"
  | "Plan"
  | "Guard"
  | "Health"
  | "History"
  | "Guide"
  | "Navigate"
  | "Settings";
const TABS: { name: Tab; icon: string; description: string }[] = [
  {
    name: "Today",
    icon: "today",
    description: "Your day, thoughtfully prepared.",
  },
  {
    name: "Plan",
    icon: "plan",
    description: "A little preparation. A better journey.",
  },
  {
    name: "Guard",
    icon: "guard",
    description: "Know what deserves your attention.",
  },
  {
    name: "Health",
    icon: "health",
    description: "Pause. Check in with yourself.",
  },
  {
    name: "History",
    icon: "history",
    description: "The past adds context. It cannot promise tomorrow.",
  },
  {
    name: "Guide",
    icon: "guide",
    description: "Clear answers, grounded in what we know.",
  },
  {
    name: "Navigate",
    icon: "compass",
    description: "Stay oriented. Keep your options open.",
  },
  {
    name: "Settings",
    icon: "settings",
    description: "Your preferences. Your control.",
  },
];
const WEAR_ICONS = ["coat", "eye", "shoe", "droplet", "phone"];
const DEFAULT_WATER: WaterInput = {
  distanceMiles: 10.7,
  paceMph: 2,
  breaksHours: 0.65,
  rateLowLph: 0.5,
  rateHighLph: 0.7,
  reserveL: 0.75,
  bottleL: 1,
  fluidRestriction: "unsure",
  rateBasis: "example",
  refillStatus: "none",
  refillAtMile: 5.35,
};
const SAFETY_LINKS = [
  {
    icon: "traffic",
    title: "Traffic & road closures",
    label: "External official source · Oregon",
    copy: "Check reported incidents and road conditions. Reporting delays and road coverage vary.",
    url: "https://www.tripcheck.com/",
  },
  {
    icon: "guard",
    title: "Public-safety notices",
    label: "No local incident feed connected",
    copy: "Use your local authority’s alerts. Historical reports do not predict personal danger or identify a “safe” neighborhood.",
    url: "https://www.clackamas.us/publicalerts",
  },
  {
    icon: "droplet",
    title: "Recreational water",
    label: "Current local status not assessed",
    copy: "Beach, river and lake restrictions differ. No advisory found is not proof of clean water.",
    url: "https://www.oregon.gov/oha/ph/healthyenvironments/recreation/beachwaterquality/pages/status.aspx",
  },
  {
    icon: "warning",
    title: "Harmful algae & drinking water",
    label: "Check the responsible authority",
    copy: "Boil-water, do-not-drink and do-not-use are distinct. Boiling does not remove all toxins or chemicals.",
    url: "https://www.oregon.gov/oha/ph/healthyenvironments/recreation/harmfulalgaeblooms/pages/blue-greenalgaeadvisories.aspx",
  },
  {
    icon: "wind",
    title: "Ocean & sneaker waves",
    label: "Separate coastal hazards",
    copy: "Read official beach and surf warnings. No precise sneaker-wave encounter probability is available here.",
    url: "https://www.weather.gov/safety/ripcurrent-waves",
  },
  {
    icon: "guard",
    title: "Boating & cold water",
    label: "Preparation checklist",
    copy: "Wear a properly fitted, activity-appropriate life jacket. Warm air does not mean warm water.",
    url: "https://www.weather.gov/safety/coldwater",
  },
];
const HELP_STEPS = [
  [
    "Stop and assess",
    "Avoid wandering. Move only as necessary if your immediate location is dangerous.",
  ],
  [
    "Keep warm and visible",
    "Find nearby shelter if appropriate. Put on a dry layer; use your headlamp and reflective gear.",
  ],
  [
    "Use your physical whistle",
    "Keep signaling supplies accessible. Do not rely on your phone as your only light or signal.",
  ],
  [
    "Contact help when needed",
    "Call your local emergency number. Share coordinates, their age and accuracy. A queued message is not a rescue confirmation.",
  ],
];
function friendlyError(error: unknown) {
  return error instanceof Error
    ? error.message
    : "This service is unavailable. Try again.";
}
function readLocal<T>(key: string): T | null {
  try {
    const text = localStorage.getItem(key);
    return text ? (JSON.parse(text) as T) : null;
  } catch {
    return null;
  }
}
function writeLocal(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
function sourceDate(iso?: string, zone?: string) {
  if (!iso) return "Not available";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "Unknown";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: zone,
  }).format(date);
}
function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function External({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="v-external">
      {children}
      <Icon name="external" size={14} />
    </a>
  );
}
function Panel({
  title,
  kicker,
  children,
  className = "",
  action,
}: {
  title?: string;
  kicker?: string;
  children: React.ReactNode;
  className?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className={`v-panel ${className}`}>
      {title && (
        <div className="v-panel-heading">
          <div>
            {kicker && <p className="v-eyebrow">{kicker}</p>}
            <h2>{title}</h2>
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
function Notice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: string;
}) {
  return (
    <div
      className={`v-notice ${tone}`}
      role={tone === "emergency" ? "alert" : undefined}
    >
      <Icon name={tone === "info" ? "info" : "warning"} size={20} />
      <div>{children}</div>
    </div>
  );
}

export default function VeyentraApp() {
  const [tab, setTab] = useState<Tab>("Today");
  const [unit, setUnit] = useState<"F" | "C">("F");
  const [theme, setTheme] = useState("dark");
  const [more, setMore] = useState(false);
  const [place, setPlace] = useState<Place>(DEFAULT_PLACE);
  const [mode, setMode] = useState<"forecast" | "demo">("forecast");
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [air, setAir] = useState<AirQualitySnapshot | null>(null);
  const [alerts, setAlerts] = useState<AlertSnapshot | null>(null);
  const [weatherError, setWeatherError] = useState("");
  const [airError, setAirError] = useState("");
  const [alertsError, setAlertsError] = useState("");
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);
  const [retry, setRetry] = useState(0);
  const [locationOpen, setLocationOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [activity, setActivity] = useState<Activity>("hike");
  const [waterInput, setWaterInput] = useState<WaterInput>(DEFAULT_WATER);
  const [routeName, setRouteName] = useState("My next outing");
  const [weightKg, setWeightKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [checks, setChecks] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState("");
  const [health, setHealth] = useState<HealthInput>({
    symptoms: [],
    suddenOnset: false,
    adult: true,
    canSwallow: true,
  });
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [glucose, setGlucose] = useState("");
  const [healthStored, setHealthStored] = useState(false);
  const [healthLog, setHealthLog] = useState<
    { time: string; symptoms: string[]; note: string }[]
  >([]);
  const [note, setNote] = useState("");
  const [history, setHistory] = useState<HistorySnapshot | null>(null);
  const [historyStart, setHistoryStart] = useState("2025-01-01");
  const [historyEnd, setHistoryEnd] = useState("2025-12-31");
  const [historyBusy, setHistoryBusy] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [question, setQuestion] = useState(
    "What should I prepare before going outside?",
  );
  const [guideAnswer, setGuideAnswer] = useState<ReturnType<
    typeof localGuide
  > | null>(null);
  const [cloudConsent, setCloudConsent] = useState(false);
  const [cloudToken, setCloudToken] = useState("");
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudAnswer, setCloudAnswer] = useState("");
  const [cloudError, setCloudError] = useState("");
  const [heading, setHeading] = useState<number | null>(null);
  const [compassInfo, setCompassInfo] = useState(
    "Compass is off. Start only while stationary.",
  );
  const [position, setPosition] = useState<{
    latitude: number;
    longitude: number;
    accuracy: number;
    time: number;
  } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("Not requested");
  const [cacheStatus, setCacheStatus] = useState("Not prepared");
  const [cacheWeather, setCacheWeather] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [gpxInfo, setGpxInfo] = useState("");
  const compassCleanup = useRef<(() => void) | null>(null);
  const requestId = useRef(0);
  const locationRequestId = useRef(0);
  const searchAbort = useRef<AbortController | null>(null);
  const historyAbort = useRef<AbortController | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const [clock, setClock] = useState(0);

  useEffect(() => {
    const preferences = readLocal<{
      unit?: "F" | "C";
      theme?: string;
      checks?: Record<string, boolean>;
      cacheWeather?: boolean;
    }>("veyentra.preferences.v1");
    if (preferences) {
      if (preferences.unit === "C" || preferences.unit === "F")
        setUnit(preferences.unit);
      if (["dark", "light"].includes(preferences.theme || ""))
        setTheme(preferences.theme!);
      if (preferences.checks && typeof preferences.checks === "object")
        setChecks(preferences.checks);
      setCacheWeather(preferences.cacheWeather === true);
      if (preferences.cacheWeather === true) {
        const saved = readLocal<Place>("veyentra.weather.last-place");
        if (
          saved &&
          typeof saved.latitude === "number" &&
          Number.isFinite(saved.latitude) &&
          Math.abs(saved.latitude) <= 90 &&
          typeof saved.longitude === "number" &&
          Number.isFinite(saved.longitude) &&
          Math.abs(saved.longitude) <= 180 &&
          typeof saved.label === "string" &&
          saved.label.length <= 200
        )
          setPlace(saved);
      }
    }
    setPreferencesReady(true);
    setOnline(navigator.onLine);
    setClock(Date.now());
    const connection = () => setOnline(navigator.onLine);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    const timer = setInterval(() => setClock(Date.now()), 60000);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker
        .register("/sw.js")
        .then((registration) => {
          const worker =
            registration.installing ||
            registration.waiting ||
            registration.active;
          if (!worker) {
            setCacheStatus("Offline shell was not prepared");
            return;
          }
          const changed = () => {
            if (worker.state === "activated") {
              setCacheStatus(
                "Offline app shell prepared; weather storage is a separate choice",
              );
              worker.removeEventListener("statechange", changed);
            } else if (worker.state === "redundant") {
              setCacheStatus(
                "Offline shell could not be prepared; a full production build is required",
              );
              worker.removeEventListener("statechange", changed);
            } else setCacheStatus("Preparing the complete offline app shell…");
          };
          worker.addEventListener("statechange", changed);
          changed();
        })
        .catch(() => setCacheStatus("Offline shell could not be prepared"));
    return () => {
      window.removeEventListener("online", connection);
      window.removeEventListener("offline", connection);
      clearInterval(timer);
      compassCleanup.current?.();
      searchAbort.current?.abort();
      historyAbort.current?.abort();
    };
  }, []);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const storePrefs = (next?: {
    unit?: "F" | "C";
    theme?: string;
    checks?: Record<string, boolean>;
    cacheWeather?: boolean;
  }) =>
    writeLocal("veyentra.preferences.v1", {
      unit,
      theme,
      checks,
      cacheWeather,
      ...next,
    });
  useEffect(() => {
    if (!preferencesReady) return;
    const controller = new AbortController();
    const id = ++requestId.current;
    setWeather(null);
    setAir(null);
    setAlerts(null);
    setWeatherError("");
    setAirError("");
    setAlertsError("");
    setLoading(true);
    if (mode === "demo") {
      setWeather(DEMO_WEATHER);
      setLoading(false);
      return () => controller.abort();
    }
    const key = `veyentra.weather.${place.latitude.toFixed(3)}.${place.longitude.toFixed(3)}`;
    const cached = cacheWeather ? readLocal<unknown>(key) : null;
    if (
      isWeatherSnapshot(cached) &&
      cached.kind === "forecast" &&
      cached.current &&
      Array.isArray(cached.hours) &&
      cached.place?.latitude === place.latitude &&
      cached.place?.longitude === place.longitude
    )
      setWeather(cached);
    fetchWeather(place, controller.signal)
      .then((data) => {
        if (id === requestId.current && !controller.signal.aborted) {
          setWeather(data);
          if (cacheWeather) {
            writeLocal(key, data);
            writeLocal("veyentra.weather.last-place", data.place);
          }
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) setWeatherError(friendlyError(error));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    fetchAirQuality(place, controller.signal)
      .then((data) => {
        if (id === requestId.current && !controller.signal.aborted)
          setAir(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAirError(
            "Air-quality model is unavailable. This does not mean the air is clean.",
          );
      });
    fetchNwsAlerts(place, controller.signal)
      .then((data) => {
        if (id === requestId.current && !controller.signal.aborted)
          setAlerts(data);
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAlertsError(
            "Official alert coverage could not be checked. Check your local authority.",
          );
      });
    return () => controller.abort();
  }, [place, mode, retry, cacheWeather, preferencesReady]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 6500);
    return () => clearTimeout(timer);
  }, [toast]);
  const show = (next: Tab) => {
    setTab(next);
    setMore(false);
    window.scrollTo({ top: 0, behavior: "instant" });
    requestAnimationFrame(() =>
      mainRef.current?.focus({ preventScroll: true }),
    );
  };
  const water = useMemo(() => planWater(waterInput), [waterInput]);
  const activeAlerts =
    alerts?.alerts.filter(
      (a) =>
        !Number.isFinite(Date.parse(a.expiresAt)) ||
        Date.parse(a.expiresAt) > clock,
    ) || [];
  const urgentAlerts = activeAlerts.filter((a) =>
    ["Extreme", "Severe"].includes(a.severity),
  );
  const alertsStale =
    !!alerts && freshness(alerts.fetchedAt, clock, 15) !== "current";
  const airStale =
    !!air &&
    (freshness(air.fetchedAt, clock) !== "current" ||
      freshness(air.validAt, clock, 120) !== "current");
  const current = weather?.current;
  const isDemo = mode === "demo";
  const dataStale =
    !!weather && !isDemo && weatherFreshness(weather, clock) !== "current";
  const sunPaused =
    !isDemo &&
    (dataStale ||
      urgentAlerts.length > 0 ||
      (air?.aqi != null && air.aqi > 100));
  const gears = useMemo(
    () =>
      weather ? planGear(weather, activity, water.durationHours || 2) : [],
    [weather, activity, water.durationHours],
  );
  const sun = useMemo(
    () =>
      weather && !sunPaused
        ? rankSunWindows(
            weather,
            60,
            mode === "demo" ? Date.parse(weather.validAt) : clock,
          )
        : [],
    [weather, mode, clock, sunPaused],
  );
  const advice = useMemo(
    () =>
      assessHealth({
        ...health,
        systolic: systolic === "" ? undefined : Number(systolic),
        diastolic: diastolic === "" ? undefined : Number(diastolic),
        glucoseMgDl: glucose === "" ? undefined : Number(glucose),
      }),
    [health, systolic, diastolic, glucose],
  );
  const hasHealth =
    health.symptoms.length > 0 ||
    systolic !== "" ||
    diastolic !== "" ||
    glucose !== "";
  useEffect(() => {
    if (advice.severity === "emergency") {
      const urgent = document.getElementById("v-urgent");
      urgent?.focus({ preventScroll: true });
      urgent?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [advice.severity]);
  const stat = history ? summarizeHistory(history) : null;
  const displayPlace = isDemo ? "Illustrative Canby scenario" : place.label;
  const hours =
    weather?.hours
      .filter(
        (h) => Date.parse(h.time) >= Date.parse(weather.validAt) - 3600000,
      )
      .slice(0, 12) || [];
  const welcome =
    tab === "Today"
      ? "Make room for a better day."
      : TABS.find((t) => t.name === tab)?.description;
  const gearDone = gears.filter((g) => checks[g.id]).length;

  const search = async (e: FormEvent) => {
    e.preventDefault();
    locationRequestId.current++;
    searchAbort.current?.abort();
    const c = new AbortController();
    searchAbort.current = c;
    setLocationBusy(true);
    setLocationError("");
    try {
      const found = await searchPlaces(query, c.signal);
      if (!c.signal.aborted) {
        setPlaces(found);
        if (!found.length)
          setLocationError("No matching places. Try a nearby city.");
      }
    } catch (error) {
      if (!c.signal.aborted) setLocationError(friendlyError(error));
    } finally {
      if (!c.signal.aborted) setLocationBusy(false);
    }
  };
  const choosePlace = (p: Place) => {
    locationRequestId.current++;
    searchAbort.current?.abort();
    setLocationBusy(false);
    historyAbort.current?.abort();
    setHistory(null);
    setHistoryBusy(false);
    setHistoryError("");
    setPlace(p);
    setMode("forecast");
    setLocationOpen(false);
    setPosition(null);
    setMapOpen(false);
  };
  const locate = () => {
    if (!navigator.geolocation) {
      setLocationError("Location is unavailable on this device.");
      return;
    }
    setLocationBusy(true);
    setLocationError("");
    const request = ++locationRequestId.current;
    navigator.geolocation.getCurrentPosition(
      (p) => {
        if (request !== locationRequestId.current) return;
        setLocationBusy(false);
        const next = {
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          label: "Your selected current location",
        };
        choosePlace(next);
        setPosition({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          accuracy: p.coords.accuracy,
          time: p.timestamp,
        });
      },
      () => {
        if (request !== locationRequestId.current) return;
        setLocationBusy(false);
        setLocationError("Location was not shared. Search for a city instead.");
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  };
  const patchWater = (key: keyof WaterInput, value: unknown) =>
    setWaterInput((old) => ({ ...old, [key]: value }));
  const toggleCheck = (id: string) => {
    const next = { ...checks, [id]: !checks[id] };
    setChecks(next);
    storePrefs({ checks: next });
  };
  const loadHistory = async (e: FormEvent) => {
    e.preventDefault();
    historyAbort.current?.abort();
    const c = new AbortController();
    historyAbort.current = c;
    const selected = place;
    setHistoryBusy(true);
    setHistoryError("");
    setHistory(null);
    try {
      const data = await fetchHistory(
        selected,
        historyStart,
        historyEnd,
        c.signal,
      );
      if (!c.signal.aborted) setHistory(data);
    } catch (error) {
      if (!c.signal.aborted) setHistoryError(friendlyError(error));
    } finally {
      if (!c.signal.aborted) setHistoryBusy(false);
    }
  };
  const askGuide = (e?: FormEvent) => {
    e?.preventDefault();
    setCloudAnswer("");
    setCloudError("");
    setGuideAnswer(localGuide(question, { weather, water, air, alerts }));
  };
  const askCloud = async () => {
    if (!cloudConsent) return;
    setCloudBusy(true);
    setCloudError("");
    try {
      const response = await fetch("/api/guide", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cloudToken}`,
        },
        body: JSON.stringify({ question, consent: true }),
        signal: AbortSignal.timeout(25000),
      });
      const result = await response.json();
      if (!result || typeof result !== "object")
        throw new Error("Cloud guide returned an invalid response.");
      if (!response.ok)
        throw new Error(
          "error" in result && typeof result.error === "string"
            ? result.error
            : "Cloud guide unavailable",
        );
      if (!("answer" in result) || typeof result.answer !== "string")
        throw new Error("Cloud guide did not provide an answer.");
      setCloudAnswer(result.answer);
    } catch (error) {
      setCloudError(friendlyError(error));
    } finally {
      setCloudBusy(false);
    }
  };
  const startCompass = async () => {
    type HeadingEvent = DeviceOrientationEvent & {
      webkitCompassHeading?: number;
      webkitCompassAccuracy?: number;
    };
    try {
      const API =
        window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
          requestPermission?: () => Promise<string>;
        };
      if (!API) {
        setCompassInfo(
          "No orientation sensor is available. Use a physical compass.",
        );
        return;
      }
      if (
        API.requestPermission &&
        (await API.requestPermission()) !== "granted"
      ) {
        setCompassInfo("Compass access was not granted.");
        return;
      }
      compassCleanup.current?.();
      let lastReliable = Date.now();
      const listener = (event: DeviceOrientationEvent) => {
        const e = event as HeadingEvent;
        const valid =
          typeof e.webkitCompassHeading === "number" &&
          Number.isFinite(e.webkitCompassHeading) &&
          typeof e.webkitCompassAccuracy === "number" &&
          e.webkitCompassAccuracy >= 0 &&
          e.webkitCompassAccuracy <= 30;
        if (valid) {
          lastReliable = Date.now();
          setHeading(e.webkitCompassHeading!);
          setCompassInfo(
            `Device magnetic heading · ±${Math.round(e.webkitCompassAccuracy!)}°. Not a traversable route.`,
          );
        } else {
          setHeading(null);
          setCompassInfo(
            "Reliable compass accuracy is unavailable. Use a physical compass; this browser cannot verify north.",
          );
        }
      };
      window.addEventListener("deviceorientation", listener);
      const timeout = setInterval(() => {
        if (Date.now() - lastReliable < 15000) return;
        setHeading(null);
        setCompassInfo(
          "Heading is stale. Restart the compass or use backup navigation.",
        );
      }, 5000);
      compassCleanup.current = () => {
        window.removeEventListener("deviceorientation", listener);
        clearInterval(timeout);
      };
      setCompassInfo("Waiting for a reliable device heading…");
    } catch {
      setCompassInfo(
        "Compass permission or sensor unavailable. Use a physical compass.",
      );
    }
  };
  const notify = async () => {
    if (!("Notification" in window)) {
      setNotificationStatus(
        "Not supported. Use the native app or a supported installed web app.",
      );
      return;
    }
    try {
      const p = await Notification.requestPermission();
      setNotificationStatus(p);
      if (p === "granted") {
        const reg = await navigator.serviceWorker?.getRegistration();
        if (reg)
          await reg.showNotification(`${BRAND.displayName} · test`, {
            body: "Notification permission works here. Live hazard monitoring is not enabled.",
            tag: "veyentra-test",
          });
        else
          new Notification(`${BRAND.displayName} · test`, {
            body: "Test only. Background monitoring is not enabled.",
          });
        setToast(
          "Test notification requested. Delivery depends on your device settings.",
        );
      }
    } catch {
      setNotificationStatus(
        "Delivery unavailable. Check browser and device settings.",
      );
    }
  };
  const importRoute = async (file?: File) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      setGpxInfo("Use a GPX file smaller than 2 MB.");
      return;
    }
    try {
      const text = await file.text();
      if (/<!DOCTYPE|<!ENTITY/i.test(text))
        throw new Error("GPX files with document entities are not supported.");
      const doc = new DOMParser().parseFromString(text, "application/xml");
      if (doc.querySelector("parsererror"))
        throw new Error("Invalid GPX file.");
      const segments = doc.querySelectorAll("trkseg,rte");
      if (segments.length !== 1)
        throw new Error(
          "Choose one continuous track segment or route. Disconnected segments cannot establish the outing distance.",
        );
      const pointElements = Array.from(
        segments[0].querySelectorAll("trkpt,rtept"),
      );
      if (pointElements.length !== doc.querySelectorAll("trkpt,rtept").length)
        throw new Error("The GPX contains points outside the selected route.");
      const pts = pointElements.map((p) => {
        const lat = p.getAttribute("lat"),
          lon = p.getAttribute("lon");
        if (!lat?.trim() || !lon?.trim())
          throw new Error(
            "Each GPX point must contain explicit latitude and longitude.",
          );
        return { lat: Number(lat), lon: Number(lon) };
      });
      if (
        pts.length < 2 ||
        pts.length > 25000 ||
        pts.some(
          (p) =>
            !Number.isFinite(p.lat) ||
            !Number.isFinite(p.lon) ||
            Math.abs(p.lat) > 90 ||
            Math.abs(p.lon) > 180,
        )
      )
        throw new Error("Route needs 2–25,000 valid coordinates.");
      let km = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i],
          rad = Math.PI / 180;
        const h =
          Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
          Math.cos(a.lat * rad) *
            Math.cos(b.lat * rad) *
            Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
        km +=
          6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
      }
      if (km < 0.1 || km > 1000)
        throw new Error(
          "Route distance is outside this planner’s supported range.",
        );
      patchWater("distanceMiles", Math.round(km * 0.621371 * 100) / 100);
      setRouteName(file.name.replace(/\.gpx$/i, ""));
      setGpxInfo(
        `${pts.length.toLocaleString()} points imported · ${(km * 0.621371).toFixed(2)} mi. Distance only; terrain, access, elevation and water sources need verification. Coordinates stay in memory.`,
      );
    } catch (error) {
      setGpxInfo(friendlyError(error));
    }
  };

  return (
    <div className="v-app">
      <a href="#v-main" className="v-skip">
        Skip to content
      </a>
      <aside className="v-sidebar">
        <Link
          className="v-brand"
          href="/"
          aria-label={`${BRAND.displayName} home`}
        >
          <span className="v-brand-mark">
            <Icon name="mountain" size={28} />
            <i />
          </span>
          <strong>
            {BRAND.displayName}
            <span>EVERYDAY, BETTER PREPARED</span>
          </strong>
        </Link>
        <div className="v-nav-label">YOUR COMPANION</div>
        <nav aria-label="Main navigation">
          {TABS.map((t) => (
            <button
              key={t.name}
              className={tab === t.name ? "active" : ""}
              onClick={() => show(t.name)}
              aria-current={tab === t.name ? "page" : undefined}
            >
              <Icon name={t.icon} />
              {t.name}
              {t.name === "Guard" && urgentAlerts.length > 0 && (
                <span className="v-count">{urgentAlerts.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="v-sidebar-footer">
          <Icon name="lock" size={18} />
          <p>
            Designed around you.
            <br />
            <span>Private by default.</span>
          </p>
        </div>
      </aside>
      <div className="v-body">
        <header className="v-topbar">
          <div className="v-mobile-brand">
            <Icon name="mountain" />
            {BRAND.displayName}
          </div>
          <div className="v-breadcrumb">
            YOUR EVERYDAY COMPANION <span>/</span> <b>{tab}</b>
          </div>
          <div className="v-header-actions">
            <button
              className="v-place-button"
              onClick={() => setLocationOpen(true)}
            >
              <Icon name="pin" size={17} />
              <span>{displayPlace}</span>
              <span aria-hidden="true">⌄</span>
            </button>
            <button
              aria-label={`Switch to ${unit === "F" ? "Celsius" : "Fahrenheit"}`}
              className="v-icon-button v-unit"
              onClick={() => {
                const next = unit === "F" ? "C" : "F";
                setUnit(next);
                storePrefs({ unit: next });
              }}
            >
              °{unit}
            </button>
            <button
              className="v-icon-button"
              aria-label="Open alerts"
              onClick={() => show("Guard")}
            >
              <Icon name="bell" />
              {urgentAlerts.length > 0 && <i className="v-alert-dot" />}
            </button>
          </div>
        </header>
        <main id="v-main" ref={mainRef} tabIndex={-1} className="v-content">
          {isDemo && (
            <Notice tone="demo">
              <strong>Demonstration mode.</strong> All weather shown is
              illustrative. No live health, traffic, crime or safety status is
              inferred.{" "}
              <button onClick={() => setMode("forecast")}>
                Return to forecast
              </button>
            </Notice>
          )}
          {!online && (
            <Notice tone="caution">
              <strong>You’re offline.</strong> Saved weather may be outdated.
              Guide, planning and emergency information remain available; no new
              alerts can be checked.
            </Notice>
          )}
          {urgentAlerts.length > 0 && tab !== "Guard" && (
            <Notice tone="emergency">
              <strong>{urgentAlerts[0].title}</strong>
              <button onClick={() => show("Guard")}>
                Read official instructions <Icon name="arrow" size={16} />
              </button>
            </Notice>
          )}
          {hasHealth && advice.severity === "emergency" && (
            <section
              id="v-urgent"
              tabIndex={-1}
              style={{ scrollMarginTop: 100 }}
            >
              <Notice tone="emergency">
                <strong>{advice.title}</strong>
                <p>{advice.actions[0]}</p>
                <a className="v-emergency-button" href="tel:911">
                  Call 911 (U.S.)
                </a>
                <button onClick={() => show("Health")}>
                  Open urgent guidance
                </button>
              </Notice>
            </section>
          )}
          <div className="v-page-heading">
            <div>
              <p className="v-eyebrow">
                {tab === "Today" ? "LOOK AHEAD. LIVE WELL." : tab.toUpperCase()}
              </p>
              <h1>{welcome}</h1>
            </div>
            <div className="v-heading-tools">
              <span className={`v-status ${loading ? "loading" : ""}`}>
                <i />
                {loading
                  ? "Updating…"
                  : isDemo
                    ? "Example data"
                    : !online
                      ? "Offline"
                      : weather
                        ? "Forecast connected"
                        : "Source unavailable"}
              </span>
              <button
                className="v-icon-button"
                aria-label="Refresh sources"
                disabled={loading || isDemo}
                onClick={() => setRetry((n) => n + 1)}
              >
                <Icon name="refresh" size={18} />
              </button>
            </div>
          </div>

          {tab === "Today" && (
            <>
              <section className="v-hero">
                <div className="v-hero-art" />
                <div className="v-hero-shade" />
                <div className="v-hero-content">
                  <div className="v-hero-location">
                    <Icon name="pin" size={16} />
                    {displayPlace}
                  </div>
                  <div className="v-weather-now">
                    <span className="v-temperature">
                      {formatTemp(current?.tempC, unit)}
                    </span>
                    <div>
                      <Icon
                        name={current?.isDay ? "today" : "moon"}
                        size={36}
                      />
                      <strong>
                        {current
                          ? conditionLabel(current.code)
                          : "Reading the sky"}
                      </strong>
                      <span>
                        {current
                          ? `Feels like ${formatTemp(current.feelsLikeC, unit)}`
                          : "Forecast loading or unavailable"}
                      </span>
                    </div>
                  </div>
                  <p className="v-hero-description">
                    A thoughtful plan for the world outside.
                  </p>
                  <button className="v-primary" onClick={() => show("Plan")}>
                    Prepare my day <Icon name="arrow" size={18} />
                  </button>
                  <span className="v-art-label">
                    Illustrative landscape · not a live view
                  </span>
                </div>
                <div className="v-hero-side">
                  <span className="v-eyebrow">BEFORE YOU HEAD OUT</span>
                  <h2>
                    {gears[0]?.name || "A little planning goes a long way."}
                  </h2>
                  <p>
                    {gears[0]?.reason ||
                      "Choose a location to see weather-aware clothing and preparation tips."}
                  </p>
                  <button onClick={() => show("Plan")}>
                    See what to wear & carry <Icon name="arrow" size={16} />
                  </button>
                </div>
              </section>
              {weatherError && (
                <Notice tone="caution">
                  <strong>
                    {weather
                      ? "Showing saved weather."
                      : "Forecast unavailable."}
                  </strong>{" "}
                  {weatherError}{" "}
                  <button onClick={() => setMode("demo")}>
                    Explore a labeled demo
                  </button>
                </Notice>
              )}
              {weather && (
                <div className="v-source-row">
                  <a href={weather.sourceUrl} target="_blank" rel="noreferrer">
                    {weather.source}
                  </a>
                  <span>
                    {isDemo
                      ? "Demonstration"
                      : `Model valid ${sourceDate(weather.validAt, weather.timezone)}`}
                  </span>
                  <span>
                    {isDemo
                      ? "Illustrative values"
                      : `Fetched ${sourceDate(weather.fetchedAt, weather.timezone)}`}
                    {dataStale && !isDemo ? " · STALE" : ""}
                  </span>
                </div>
              )}
              <div className="v-quick-grid">
                <button className="v-quick" onClick={() => show("Plan")}>
                  <span className="v-icon-tile gold">
                    <Icon name="sun" />
                  </span>
                  <div>
                    <small>FIND YOUR WINDOW</small>
                    <strong>
                      {sun[0]
                        ? `${formatTime(sun[0].start, weather?.timezone)}–${formatTime(sun[0].end, weather?.timezone)}`
                        : sunPaused
                          ? "Check conditions first"
                          : "Sun window unavailable"}
                    </strong>
                    <p>
                      {sun[0]
                        ? "Sunlight only · not activity clearance"
                        : sunPaused
                          ? "Advisory or stale data pauses suggestions"
                          : "Daylight and forecast are needed"}
                    </p>
                  </div>
                  <Icon name="arrow" size={17} />
                </button>
                <button className="v-quick" onClick={() => show("Guard")}>
                  <span className="v-icon-tile teal">
                    <Icon name="wind" />
                  </span>
                  <div>
                    <small>AIR & ENVIRONMENT</small>
                    <strong>
                      {air?.aqi != null
                        ? `${airStale ? "Last known: " : ""}${Math.round(air.aqi)} US AQI · ${air.category}`
                        : "Air quality not assessed"}
                    </strong>
                    <p>
                      {air
                        ? `${airStale ? "STALE · " : ""}Modeled · valid ${sourceDate(air.validAt)}`
                        : "Missing data does not mean clean air"}
                    </p>
                  </div>
                  <Icon name="arrow" size={17} />
                </button>
                <button className="v-quick" onClick={() => show("Health")}>
                  <span className="v-icon-tile rose">
                    <Icon name="health" />
                  </span>
                  <div>
                    <small>A MOMENT FOR YOU</small>
                    <strong>How are you feeling?</strong>
                    <p>A private, optional health check-in</p>
                  </div>
                  <Icon name="arrow" size={17} />
                </button>
              </div>
              <div className="v-main-grid">
                <Panel
                  title="The next few hours"
                  kicker="YOUR WEATHER WINDOW"
                  action={
                    <a href="/legacy" className="v-text-button">
                      Full forecast <Icon name="arrow" size={15} />
                    </a>
                  }
                >
                  {hours.length ? (
                    <div
                      className="v-hourly"
                      tabIndex={0}
                      role="region"
                      aria-label="Hourly forecast, scroll horizontally"
                    >
                      {hours.map((h, i) => (
                        <div
                          className={`v-hour ${i === 0 ? "first" : ""}`}
                          key={h.time}
                        >
                          <span>{formatTime(h.time, weather?.timezone)}</span>
                          <Icon
                            name={
                              h.code >= 51 ? "rain" : h.isDay ? "today" : "moon"
                            }
                            size={25}
                          />
                          <strong>{formatTemp(h.tempC, unit)}</strong>
                          <small>
                            <Icon name="droplet" size={11} />
                            {h.rainChance == null ? "—" : `${h.rainChance}%`}
                          </small>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="v-empty">
                      <Icon name="today" size={30} />
                      <p>
                        A forecast timeline will appear when the source is
                        available.
                      </p>
                    </div>
                  )}
                  <div className="v-metric-strip">
                    <div>
                      <Icon name="wind" />
                      <span>
                        Wind
                        <strong>
                          {current
                            ? `${Math.round(current.windKph * 0.621371)} mph`
                            : "—"}
                        </strong>
                      </span>
                    </div>
                    <div>
                      <Icon name="droplet" />
                      <span>
                        Humidity
                        <strong>
                          {current ? `${Math.round(current.humidity)}%` : "—"}
                        </strong>
                      </span>
                    </div>
                    <div>
                      <Icon name="sun" />
                      <span>
                        UV index
                        <strong>
                          {current?.uv != null
                            ? current.uv.toFixed(1)
                            : "Unavailable"}
                        </strong>
                      </span>
                    </div>
                    <div>
                      <Icon name="clock" />
                      <span>
                        Sunset
                        <strong>
                          {weather?.days[0]?.sunset
                            ? formatTime(
                                weather.days[0].sunset,
                                weather.timezone,
                              )
                            : "—"}
                        </strong>
                      </span>
                    </div>
                  </div>
                </Panel>
                <Panel
                  title="Wear. Carry. Go."
                  kicker="PREPARATION, MADE SIMPLE"
                  action={<Icon name="coat" size={22} />}
                >
                  {gears.slice(0, 4).map((g, i) => (
                    <button
                      className="v-gear-row"
                      key={g.id}
                      onClick={() => show("Plan")}
                    >
                      <span className="v-gear-icon">
                        <Icon name={WEAR_ICONS[i]} />
                      </span>
                      <div>
                        <strong>{g.name}</strong>
                        <p>{g.reason}</p>
                      </div>
                      <Icon name="arrow" size={15} />
                    </button>
                  ))}
                  {!gears.length && (
                    <p className="v-muted">
                      Open the planner for a personal checklist.
                      Weather-dependent recommendations need a valid forecast.
                    </p>
                  )}
                  <button
                    className="v-text-button"
                    onClick={() => show("Plan")}
                  >
                    Build my checklist <Icon name="arrow" size={15} />
                  </button>
                </Panel>
              </div>
              <div className="v-bottom-grid">
                <Panel className="v-guide-promo">
                  <span className="v-icon-tile teal">
                    <Icon name="guide" />
                  </span>
                  <div>
                    <p className="v-eyebrow">MEET YOUR GUIDE</p>
                    <h2>
                      Good questions.
                      <br />
                      Grounded answers.
                    </h2>
                    <p>
                      Ask about your day, a trip, what to bring, or what is
                      still unknown.
                    </p>
                    <button
                      className="v-secondary"
                      onClick={() => show("Guide")}
                    >
                      Ask Veyentra <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </Panel>
                <Panel title="A wider view" kicker="SITUATIONAL AWARENESS">
                  {[
                    [
                      "traffic",
                      "Traffic & local notices",
                      "Official-source links; live feed not connected",
                    ],
                    [
                      "droplet",
                      "Water & coastal conditions",
                      "Check place-specific restrictions",
                    ],
                    [
                      "history",
                      "Historical context",
                      "Archive data, never a safety guarantee",
                    ],
                  ].map(([icon, title, sub]) => (
                    <button
                      className="v-context-row"
                      key={title}
                      onClick={() =>
                        show(icon === "history" ? "History" : "Guard")
                      }
                    >
                      <Icon name={icon} />
                      <span>
                        <strong>{title}</strong>
                        <small>{sub}</small>
                      </span>
                      <Icon name="arrow" size={16} />
                    </button>
                  ))}
                </Panel>
              </div>
            </>
          )}

          {tab === "Plan" && (
            <>
              <div className="v-plan-banner">
                <span className="v-icon-tile gold">
                  <Icon name="mountain" size={28} />
                </span>
                <div>
                  <h2>Your next good day starts here.</h2>
                  <p>
                    Make the assumptions visible. Bring what your plan calls
                    for.
                  </p>
                </div>
                <button
                  className="v-secondary"
                  onClick={() => {
                    setWaterInput((current) => ({
                      ...DEFAULT_WATER,
                      fluidRestriction: current.fluidRestriction,
                    }));
                    setRouteName("10.7-mile illustrative hike");
                    setToast(
                      "Example assumptions loaded. Your fluid-restriction answer is preserved. This is not your personal water requirement.",
                    );
                  }}
                >
                  Load 10.7-mile example
                </button>
              </div>
              <div className="v-main-grid">
                <Panel title="Shape your outing" kicker="01 · THE PLAN">
                  <div className="v-form-grid">
                    <label className="wide">
                      Outing name
                      <input
                        value={routeName}
                        maxLength={80}
                        onChange={(e) => setRouteName(e.target.value)}
                      />
                    </label>
                    <label>
                      Activity
                      <select
                        value={activity}
                        onChange={(e) =>
                          setActivity(e.target.value as Activity)
                        }
                      >
                        {[
                          ["walk", "Walk"],
                          ["hike", "Hike"],
                          ["run", "Run"],
                          ["commute", "Commute"],
                          ["water", "Boating / paddling"],
                          ["beach", "Beach visit"],
                        ].map(([v, l]) => (
                          <option key={v} value={v}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Distance (miles)
                      <input
                        type="number"
                        min="0.1"
                        max="200"
                        step="0.1"
                        value={
                          Number.isNaN(waterInput.distanceMiles)
                            ? ""
                            : waterInput.distanceMiles
                        }
                        onChange={(e) =>
                          patchWater(
                            "distanceMiles",
                            e.target.value === ""
                              ? NaN
                              : Number(e.target.value),
                          )
                        }
                      />
                    </label>
                    <label>
                      Planned pace (mph)
                      <input
                        type="number"
                        min="0.1"
                        max="15"
                        step="0.1"
                        value={
                          Number.isNaN(waterInput.paceMph)
                            ? ""
                            : waterInput.paceMph
                        }
                        onChange={(e) =>
                          patchWater(
                            "paceMph",
                            e.target.value === ""
                              ? NaN
                              : Number(e.target.value),
                          )
                        }
                      />
                    </label>
                    <label>
                      Breaks (hours)
                      <input
                        type="number"
                        min="0"
                        max="24"
                        step="0.05"
                        value={waterInput.breaksHours}
                        onChange={(e) =>
                          patchWater("breaksHours", Number(e.target.value))
                        }
                      />
                    </label>
                  </div>
                  <div className="v-import">
                    <label>
                      Import GPX distance
                      <input
                        aria-label="Import GPX route"
                        type="file"
                        accept=".gpx,application/gpx+xml"
                        onChange={(e) => void importRoute(e.target.files?.[0])}
                      />
                    </label>
                    {gpxInfo && <p role="status">{gpxInfo}</p>}
                  </div>
                  <Notice>
                    Planning pace must already reflect terrain and load. This
                    version does not validate trail access or route-wide
                    weather; the displayed forecast is for your selected place.
                  </Notice>
                </Panel>
                <Panel title="Time & conditions" kicker="02 · LOOK AHEAD">
                  <div className="v-plan-total">
                    <span>
                      {water.durationHours
                        ? water.durationHours.toFixed(1)
                        : "—"}
                      <small> hours</small>
                    </span>
                    <p>Distance ÷ pace + planned breaks</p>
                  </div>
                  {sunPaused && (
                    <Notice tone="caution">
                      Sunlight windows are paused because of stale weather, a
                      severe official notice or modeled AQI above 100. Read
                      Guard and confirm conditions before planning activity.
                    </Notice>
                  )}
                  <p className="v-small">
                    Sunlight availability is a model heuristic, not an activity
                    recommendation. Local hazards and your health remain
                    separate checks.
                  </p>
                  {sun.slice(0, 2).map((w, i) => (
                    <div className="v-window" key={w.start}>
                      <span className="v-icon-tile gold">
                        <Icon name="sun" />
                      </span>
                      <div>
                        <small>
                          {i === 0 ? "SUN OPPORTUNITY" : "ANOTHER WINDOW"}
                        </small>
                        <strong>
                          {formatTime(w.start, weather?.timezone)}–
                          {formatTime(w.end, weather?.timezone)}
                        </strong>
                        <p>{w.reasons.join(" · ")}</p>
                        <span>{w.confidence} confidence · heuristic</span>
                        {w.cautions.map((c) => (
                          <p className="v-caution-text" key={c}>
                            {c}
                          </p>
                        ))}
                      </div>
                    </div>
                  ))}
                  {!sun.length && (
                    <p>
                      No suitable sun window could be established from available
                      daylight data.
                    </p>
                  )}
                  <button
                    className="v-text-button"
                    onClick={() => show("Guard")}
                  >
                    Check official alerts before deciding{" "}
                    <Icon name="arrow" size={15} />
                  </button>
                </Panel>
              </div>
              <div className="v-main-grid">
                <Panel
                  title="Water to carry"
                  kicker="03 · AVAILABILITY, NOT A DRINKING PRESCRIPTION"
                >
                  <div className="v-form-grid">
                    <label className="wide">
                      Fluid-plan status
                      <select
                        value={waterInput.fluidRestriction}
                        onChange={(e) =>
                          patchWater("fluidRestriction", e.target.value)
                        }
                      >
                        <option value="unsure">Unsure / not answered</option>
                        <option value="no">
                          No prescribed fluid restriction
                        </option>
                        <option value="yes">
                          I have a prescribed fluid limit
                        </option>
                      </select>
                    </label>
                    <label className="wide">
                      Basis of planning rate
                      <select
                        value={waterInput.rateBasis}
                        onChange={(e) =>
                          patchWater("rateBasis", e.target.value)
                        }
                      >
                        <option value="example">
                          Hypothetical example — not personalized
                        </option>
                        <option value="calibrated">
                          My comparable measured sweat-rate range
                        </option>
                        <option value="chosen">
                          My chosen packing assumption
                        </option>
                      </select>
                    </label>
                    <label>
                      Low rate (L/hour)
                      <input
                        type="number"
                        min="0"
                        max="2"
                        step=".05"
                        value={waterInput.rateLowLph}
                        onChange={(e) =>
                          patchWater("rateLowLph", Number(e.target.value))
                        }
                      />
                    </label>
                    <label>
                      High rate (L/hour)
                      <input
                        type="number"
                        min="0"
                        max="2"
                        step=".05"
                        value={waterInput.rateHighLph}
                        onChange={(e) =>
                          patchWater("rateHighLph", Number(e.target.value))
                        }
                      />
                    </label>
                    <label>
                      Reserve (liters)
                      <input
                        type="number"
                        min="0"
                        max="5"
                        step=".25"
                        value={waterInput.reserveL}
                        onChange={(e) =>
                          patchWater("reserveL", Number(e.target.value))
                        }
                      />
                    </label>
                    <label>
                      Bottle size (liters)
                      <input
                        type="number"
                        min=".1"
                        max="5"
                        step=".25"
                        value={waterInput.bottleL}
                        onChange={(e) =>
                          patchWater("bottleL", Number(e.target.value))
                        }
                      />
                    </label>
                    <label>
                      Refill status
                      <select
                        value={waterInput.refillStatus}
                        onChange={(e) =>
                          patchWater("refillStatus", e.target.value)
                        }
                      >
                        <option value="none">No refill planned</option>
                        <option value="verified">
                          Personally verified suitable refill
                        </option>
                        <option value="unverified">Unverified</option>
                        <option value="closed">Closed</option>
                        <option value="contaminated">
                          Contamination advisory
                        </option>
                      </select>
                    </label>
                    <label>
                      Refill at mile
                      <input
                        type="number"
                        min="0"
                        step=".1"
                        value={waterInput.refillAtMile}
                        onChange={(e) =>
                          patchWater("refillAtMile", Number(e.target.value))
                        }
                      />
                    </label>
                  </div>
                  <details>
                    <summary>Optional body measurements</summary>
                    <div className="v-form-grid">
                      <label>
                        Body weight (kg)
                        <input
                          type="number"
                          min="20"
                          max="400"
                          value={weightKg}
                          onChange={(e) => setWeightKg(e.target.value)}
                        />
                      </label>
                      <label>
                        Height (cm)
                        <input
                          type="number"
                          min="80"
                          max="250"
                          value={heightCm}
                          onChange={(e) => setHeightCm(e.target.value)}
                        />
                      </label>
                    </div>
                    <p>
                      Weight helps show carrying load. Height and weight alone
                      cannot determine your sweat rate. These values stay in
                      memory and do not change the fluid calculation.
                    </p>
                  </details>
                </Panel>
                <Panel
                  title="Your packing estimate"
                  kicker={
                    waterInput.rateBasis === "example"
                      ? "ILLUSTRATIVE SCENARIO"
                      : "TRANSPARENT ASSUMPTIONS"
                  }
                  className="v-water-result"
                >
                  {water.status === "ready" ? (
                    <>
                      <div className="v-water-amount">
                        <Icon name="droplet" size={34} />
                        <strong>
                          {water.carryLowLiters?.toFixed(2)}–
                          {water.carryHighLiters?.toFixed(2)}
                          <span>L to have available initially</span>
                        </strong>
                      </div>
                      <div className="v-mini-stats">
                        <div>
                          <small>Water mass</small>
                          <strong>
                            up to {water.waterWeightKg?.toFixed(1)} kg
                          </strong>
                        </div>
                        <div>
                          <small>Full bottles at upper estimate</small>
                          <strong>{water.bottles}</strong>
                        </div>
                      </div>
                      {Number(weightKg) >= 20 &&
                        water.waterWeightKg != null && (
                          <p>
                            Water alone is about{" "}
                            {(
                              (water.waterWeightKg / Number(weightKg)) *
                              100
                            ).toFixed(1)}
                            % of entered body weight.
                          </p>
                        )}
                      <Notice>
                        This is water availability for planning, not a
                        requirement to consume it all. Actual needs vary. Do not
                        force fluids or treat this as a personal prescription.
                      </Notice>
                    </>
                  ) : (
                    <Notice tone="caution">
                      <strong>
                        {water.status === "restricted"
                          ? "Your fluid plan takes priority."
                          : "Review the inputs."}
                      </strong>{" "}
                      No automated personal water quantity is provided while
                      fluid restrictions are present or uncertain.
                    </Notice>
                  )}
                  <ul className="v-reasons">
                    {water.assumptions.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                  {water.warnings.map((r) => (
                    <Notice key={r} tone="caution">
                      {r}
                    </Notice>
                  ))}
                  <p className="v-small">
                    If carrying the load is impractical, change the route, start
                    time or dependable water access. A closed or contaminated
                    refill is excluded.
                  </p>
                  <button
                    className="v-secondary"
                    onClick={() =>
                      downloadJson("Veyentra_Outing_Plan.json", {
                        routeName,
                        activity,
                        waterInput,
                        water,
                        gear: gears,
                        ruleVersion: RULE_VERSION,
                        createdAt: new Date().toISOString(),
                        note: "Planning estimates. No verified route, health clearance or live traffic.",
                      })
                    }
                  >
                    <Icon name="download" size={16} />
                    Export my plan
                  </button>
                </Panel>
              </div>
              <Panel
                title="Your wear & carry checklist"
                kicker="04 · A QUICK CHECK BEFORE YOU GO"
                action={
                  <span className="v-pill">
                    {gearDone}/{gears.length} checked
                  </span>
                }
              >
                <div className="v-check-grid">
                  {gears.map((g) => (
                    <label
                      className={`v-check ${checks[g.id] ? "done" : ""}`}
                      key={g.id}
                    >
                      <input
                        type="checkbox"
                        checked={!!checks[g.id]}
                        onChange={() => toggleCheck(g.id)}
                      />
                      <span>
                        <small>{g.category.toUpperCase()}</small>
                        <strong>{g.name}</strong>
                        <p>{g.reason}</p>
                      </span>
                    </label>
                  ))}
                </div>
                {!gears.length && (
                  <p>
                    Weather-specific gear needs a forecast. Always check your
                    trip essentials, communication and return plan.
                  </p>
                )}
                <Notice>
                  Carry a charged phone, tested power bank and cable. Battery
                  Saver must remain compatible with glucose monitors, hearing
                  devices and essential alerts. Do not disable required
                  Bluetooth or background operation.
                </Notice>
              </Panel>
            </>
          )}

          {tab === "Guard" && (
            <>
              <Notice>
                Alerts are information, not continuous protection. No message or
                a missing feed does not mean there is no danger. Historical
                events cannot predict an individual crime or certify a safe
                route.
              </Notice>
              <div className="v-main-grid">
                <Panel
                  title="Official weather notices"
                  kicker="NATIONAL WEATHER SERVICE"
                  action={<Icon name="guard" />}
                >
                  {activeAlerts.map((a) => (
                    <details
                      className="v-alert-card"
                      key={a.id}
                      open={["Severe", "Extreme"].includes(a.severity)}
                    >
                      <summary>
                        <span className="v-pill warning">{a.severity}</span>
                        <strong>{a.title}</strong>
                      </summary>
                      <p>{a.instruction}</p>
                      <p className="v-preline">{a.description}</p>
                      <p className="v-small">
                        Starts {sourceDate(a.startsAt)} · Expires{" "}
                        {sourceDate(a.expiresAt)}
                      </p>
                      <External href={a.sourceUrl}>Issuing authority</External>
                    </details>
                  ))}
                  {!activeAlerts.length && (
                    <div className="v-empty">
                      <Icon name="guard" size={32} />
                      <h3>
                        {isDemo
                          ? "Demo · official feed not queried"
                          : alerts?.status === "out-of-coverage"
                            ? "Outside NWS coverage"
                            : alerts
                              ? alertsStale
                                ? "Alert check is out of date"
                                : "No unexpired alerts in the last response"
                              : "Alert coverage unavailable"}
                      </h3>
                      <p>
                        {alerts?.limitation ||
                          alertsError ||
                          "Waiting for the official source. Do not assume all clear."}
                      </p>
                    </div>
                  )}
                  {alertsStale && (
                    <Notice tone="caution">
                      Last alert check is more than 15 minutes old or its age is
                      unknown. Refresh and check the issuing authority; current
                      coverage is not established.
                    </Notice>
                  )}
                  {alerts && (
                    <p className="v-small">
                      Fetched {sourceDate(alerts.fetchedAt)} · {alerts.source}
                    </p>
                  )}
                  <External href="https://www.weather.gov/">
                    Open National Weather Service
                  </External>
                </Panel>
                <Panel
                  title="Air, smoke & exposure"
                  kicker="SOURCE & COVERAGE MATTER"
                >
                  <div className="v-air-value">
                    <Icon name="wind" size={36} />
                    <strong>
                      {air?.aqi != null ? Math.round(air.aqi) : "—"}
                      <small>US AQI · modeled</small>
                    </strong>
                  </div>
                  <h3>
                    {airStale ? "Last known: " : ""}
                    {air?.category || "Not assessed"}
                  </h3>
                  {airStale && (
                    <Notice tone="caution">
                      Air-quality evidence is stale or its age is unknown. This
                      value does not describe verified current exposure.
                    </Notice>
                  )}
                  <p>
                    {air?.limitation ||
                      airError ||
                      "Air quality is unavailable in this mode."}
                  </p>
                  {air && (
                    <div className="v-mini-stats">
                      <div>
                        <small>PM2.5</small>
                        <strong>
                          {air.pm25 != null
                            ? `${air.pm25.toFixed(1)} µg/m³`
                            : "—"}
                        </strong>
                      </div>
                      <div>
                        <small>Ozone</small>
                        <strong>
                          {air.ozone != null
                            ? `${air.ozone.toFixed(1)} µg/m³`
                            : "—"}
                        </strong>
                      </div>
                    </div>
                  )}
                  {air && (
                    <p className="v-small">
                      {air.source} · Valid {sourceDate(air.validAt)} · Fetched{" "}
                      {sourceDate(air.fetchedAt)}
                    </p>
                  )}
                  <Notice tone="caution">
                    Smoke can affect activity even when the sky is sunny.
                    Particle respirators do not protect against all gases.
                    Follow official evacuation instructions.
                  </Notice>
                  <External href="https://www.airnow.gov/">
                    Check AirNow
                  </External>
                </Panel>
              </div>
              <div className="v-card-grid">
                {SAFETY_LINKS.map((item) => (
                  <Panel key={item.title} className="v-source-card">
                    <span className="v-icon-tile teal">
                      <Icon name={item.icon} />
                    </span>
                    <h2>{item.title}</h2>
                    <span className="v-coverage">{item.label}</span>
                    <p>{item.copy}</p>
                    <External href={item.url}>
                      Open official information
                    </External>
                  </Panel>
                ))}
              </div>
              <Panel
                title="Situational awareness"
                kicker="ATTENTION, WITHOUT SURVEILLANCE"
              >
                <div className="v-three-cols">
                  <div>
                    <Icon name="eye" />
                    <h3>Look up. Listen.</h3>
                    <p>
                      Pause entertainment at crossings. Follow signals and use
                      designated crossings. The phone does not detect
                      approaching trains.
                    </p>
                  </div>
                  <div>
                    <Icon name="traffic" />
                    <h3>Review while parked.</h3>
                    <p>
                      Road conditions can change. Avoid interacting with lengthy
                      guidance while driving or crossing a road.
                    </p>
                  </div>
                  <div>
                    <Icon name="lock" />
                    <h3>Facts, not profiling.</h3>
                    <p>
                      Public reports may be incomplete, delayed or corrected. No
                      facial recognition, personal threat score, demographic
                      inference or crime ranking.
                    </p>
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "Health" && (
            <>
              <Notice>
                <strong>A health check-in, not a diagnosis.</strong> No camera
                or phone sensor is used to infer blood pressure or glucose. This
                development feature needs qualified clinical review before
                public clinical use. Entries stay in this session unless you
                explicitly export them.
              </Notice>
              <div className="v-main-grid">
                <Panel
                  title="How are you feeling?"
                  kicker="YOUR EXPERIENCE MATTERS"
                >
                  <p>
                    Choose anything you are experiencing. You do not need to
                    enter a reading to see urgent warning guidance.
                  </p>
                  <div className="v-symptom-grid">
                    {HEALTH_SYMPTOMS.map((s) => (
                      <button
                        key={s.id}
                        className={
                          health.symptoms.includes(s.id) ? "selected" : ""
                        }
                        aria-pressed={health.symptoms.includes(s.id)}
                        onClick={() =>
                          setHealth((h) => ({
                            ...h,
                            symptoms: h.symptoms.includes(s.id)
                              ? h.symptoms.filter((v) => v !== s.id)
                              : [...h.symptoms, s.id as HealthSymptom],
                          }))
                        }
                      >
                        {health.symptoms.includes(s.id) ? (
                          <Icon name="check" size={17} />
                        ) : (
                          <Icon name="health" size={17} />
                        )}
                        <span>{s.label}</span>
                      </button>
                    ))}
                  </div>
                  <label className="v-switch">
                    <input
                      type="checkbox"
                      checked={!!health.suddenOnset}
                      onChange={(e) =>
                        setHealth((h) => ({
                          ...h,
                          suddenOnset: e.target.checked,
                        }))
                      }
                    />
                    <span>Symptoms started suddenly or are new and severe</span>
                  </label>
                  <label className="v-switch">
                    <input
                      type="checkbox"
                      checked={!!health.canSwallow}
                      onChange={(e) =>
                        setHealth((h) => ({
                          ...h,
                          canSwallow: e.target.checked,
                        }))
                      }
                    />
                    <span>Awake and able to swallow safely</span>
                  </label>
                  <label className="v-switch">
                    <input
                      type="checkbox"
                      checked={!!health.adult}
                      onChange={(e) =>
                        setHealth((h) => ({ ...h, adult: e.target.checked }))
                      }
                    />
                    <span>This check-in is for an adult</span>
                  </label>
                  <label className="v-switch">
                    <input
                      type="checkbox"
                      checked={!!health.pregnant}
                      onChange={(e) =>
                        setHealth((h) => ({ ...h, pregnant: e.target.checked }))
                      }
                    />
                    <span>
                      Pregnant or recently postpartum — use a clinician-specific
                      plan
                    </span>
                  </label>
                  <details>
                    <summary>Optional current device readings</summary>
                    <div className="v-form-grid">
                      <label>
                        Systolic BP (mmHg)
                        <input
                          type="number"
                          inputMode="numeric"
                          value={systolic}
                          placeholder="e.g. 120"
                          onChange={(e) => setSystolic(e.target.value)}
                        />
                      </label>
                      <label>
                        Diastolic BP (mmHg)
                        <input
                          type="number"
                          inputMode="numeric"
                          value={diastolic}
                          placeholder="e.g. 80"
                          onChange={(e) => setDiastolic(e.target.value)}
                        />
                      </label>
                      <label className="wide">
                        Measured glucose (mg/dL)
                        <input
                          type="number"
                          value={glucose}
                          placeholder="Actual reading, not an estimate"
                          onChange={(e) => setGlucose(e.target.value)}
                        />
                      </label>
                    </div>
                    <p className="v-small">
                      Enter current device readings. Historical readings cannot
                      assess today’s symptoms. Use a validated BP cuff and
                      follow your device’s instructions. A normal-looking number
                      does not rule out serious symptoms.
                    </p>
                  </details>
                </Panel>
                <Panel
                  title="Your next step"
                  kicker="GUIDANCE THAT DOES NOT WAIT FOR AI"
                >
                  {hasHealth ? (
                    <>
                      <Notice tone={advice.severity}>
                        <h3>{advice.title}</h3>
                        <ul>
                          {advice.actions.map((a) => (
                            <li key={a}>{a}</li>
                          ))}
                        </ul>
                      </Notice>
                      {advice.errors.length > 0 && (
                        <Notice tone="caution">
                          {advice.errors.join(" ")}
                        </Notice>
                      )}
                      {advice.severity === "emergency" && (
                        <a className="v-emergency-button" href="tel:911">
                          <Icon name="phone" />
                          Call 911 (U.S.)
                        </a>
                      )}
                      <p>{advice.disclaimer}</p>
                      <div className="v-source-links">
                        {advice.sources.map((url, i) => (
                          <External key={url} href={url}>
                            Clinical source {i + 1}
                          </External>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div className="v-empty">
                      <span className="v-icon-tile rose">
                        <Icon name="health" size={30} />
                      </span>
                      <h3>Check in at your own pace.</h3>
                      <p>
                        Select symptoms or add an actual reading. Veyentra will
                        never mark you “fit to go” from this questionnaire.
                      </p>
                    </div>
                  )}
                  <div className="v-health-note">
                    <h3>Balance & dizziness</h3>
                    <p>
                      If unsteady, sit somewhere safe. Do not perform a standing
                      balance test alone while dizzy, climb ladders or drive.
                      Sudden new trouble walking, weakness, speech or vision
                      changes can require emergency help.
                    </p>
                    <h3>Darker urine</h3>
                    <p>
                      Color is one possible clue, affected by foods, vitamins,
                      medicines and illness. It is not a hydration measurement
                      or a reason to override a prescribed fluid limit.
                    </p>
                  </div>
                </Panel>
              </div>
              <Panel
                title="A private moment to reflect"
                kicker="OPTIONAL · SESSION-ONLY JOURNAL"
              >
                <label className="v-textarea-label">
                  Note
                  <textarea
                    value={note}
                    maxLength={2000}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="What changed? When did it start? What would you like to discuss with your clinician?"
                  />
                </label>
                <div className="v-button-row">
                  <button
                    className="v-secondary"
                    disabled={!note.trim() && !health.symptoms.length}
                    onClick={() => {
                      setHealthLog((log) => [
                        {
                          time: new Date().toISOString(),
                          symptoms: [...health.symptoms],
                          note,
                        },
                        ...log,
                      ]);
                      setNote("");
                      setHealthStored(true);
                      setToast(
                        "Added to this session only. Export if you want to keep a copy.",
                      );
                    }}
                  >
                    Add to this session
                  </button>
                  <button
                    className="v-secondary"
                    disabled={!healthLog.length}
                    onClick={() =>
                      downloadJson("Veyentra_Private_Checkins.json", healthLog)
                    }
                  >
                    <Icon name="download" size={16} />
                    Export check-ins
                  </button>
                  <button
                    className="v-text-button"
                    onClick={() => {
                      setHealthLog([]);
                      setHealthStored(false);
                      setHealth({
                        symptoms: [],
                        suddenOnset: false,
                        adult: true,
                        canSwallow: true,
                      });
                      setSystolic("");
                      setDiastolic("");
                      setGlucose("");
                      setNote("");
                    }}
                  >
                    Clear health entries
                  </button>
                </div>
                {healthStored && (
                  <p role="status">
                    {healthLog.length} session note(s). Health entries are never
                    sent to the guide or saved in browser storage.
                  </p>
                )}
              </Panel>
            </>
          )}

          {tab === "History" && (
            <>
              <div className="v-history-hero">
                <span className="v-icon-tile gold">
                  <Icon name="history" size={32} />
                </span>
                <h2>Learn from what has happened.</h2>
                <p>
                  When a forecast is unavailable or too far away, historical
                  context can help you prepare. It is not a substitute for
                  current conditions, a water test or a medical evaluation.
                </p>
              </div>
              <Panel
                title="Explore the historical weather archive"
                kicker="HISTORICAL REANALYSIS · NOT A FORECAST"
              >
                <p>
                  Selected location: <strong>{place.label}</strong>. Choose up
                  to one year of completed history, ending at least seven days
                  ago.
                </p>
                <form className="v-history-form" onSubmit={loadHistory}>
                  <label>
                    From
                    <input
                      type="date"
                      value={historyStart}
                      onChange={(e) => setHistoryStart(e.target.value)}
                    />
                  </label>
                  <label>
                    Through
                    <input
                      type="date"
                      value={historyEnd}
                      onChange={(e) => setHistoryEnd(e.target.value)}
                    />
                  </label>
                  <button className="v-primary" disabled={historyBusy}>
                    {historyBusy
                      ? "Reading the archive…"
                      : "Load historical context"}
                    <Icon name="arrow" size={17} />
                  </button>
                </form>
                {historyError && <Notice tone="caution">{historyError}</Notice>}
                {history && stat && (
                  <>
                    <div className="v-history-stats">
                      <div>
                        <span>Mean daily high</span>
                        <strong>{formatTemp(stat.meanHighC, unit)}</strong>
                      </div>
                      <div>
                        <span>Mean daily low</span>
                        <strong>{formatTemp(stat.meanLowC, unit)}</strong>
                      </div>
                      <div>
                        <span>Recorded wet days</span>
                        <strong>{stat.wetDays}</strong>
                      </div>
                      <div>
                        <span>Temperature coverage</span>
                        <strong>{stat.coveragePct}%</strong>
                      </div>
                    </div>
                    <Notice>
                      <strong>{stat.label}</strong> {stat.caveat}
                    </Notice>
                    <p className="v-small">
                      {stat.sampleDays} usable temperature days /{" "}
                      {stat.expectedDays} requested days · {history.source} ·
                      Fetched {sourceDate(history.fetchedAt)}. Wet days use
                      returned daily rain values; missing values are not zeros.
                    </p>
                    <details>
                      <summary>See the actual daily values, including gaps</summary>
                      <div
                        className="v-table-wrap"
                        tabIndex={0}
                        role="region"
                        aria-label="Historical daily measurements"
                      >
                        <table>
                          <thead>
                            <tr>
                              <th>Date</th>
                              <th>High</th>
                              <th>Low</th>
                              <th>Rain (mm)</th>
                              <th>Wind (km/h)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {history.days.map((d) => (
                              <tr key={d.date}>
                                <td>{d.date}</td>
                                <td>{formatTemp(d.highC, unit)}</td>
                                <td>{formatTemp(d.lowC, unit)}</td>
                                <td>{d.rainMm ?? "Missing"}</td>
                                <td>{d.windKph ?? "Missing"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </details>
                    <button
                      className="v-secondary"
                      onClick={() =>
                        downloadJson(
                          "Veyentra_Historical_Weather.json",
                          history,
                        )
                      }
                    >
                      <Icon name="download" size={16} />
                      Export data & provenance
                    </button>
                  </>
                )}
                <External href="https://open-meteo.com/en/docs/historical-weather-api">
                  Archive source and methodology
                </External>
              </Panel>
              <Panel title="What history can—and cannot—tell you">
                <div className="v-three-cols">
                  <div>
                    <h3>Seasonal context</h3>
                    <p>
                      Compare past temperature, rainfall and wind. A single
                      selected year is not a long-term climate normal.
                    </p>
                  </div>
                  <div>
                    <h3>Public incident context</h3>
                    <p>
                      Official incident records can show past reports, with
                      reporting bias and coverage gaps. No incident-history
                      database is connected here; counts are never used as a
                      personal crime forecast.
                    </p>
                  </div>
                  <div>
                    <h3>Your own patterns</h3>
                    <p>
                      Use recorded observations to discuss recurring symptoms
                      with a clinician. Small samples and coincidences do not
                      establish weather as the cause.
                    </p>
                  </div>
                </div>
              </Panel>
            </>
          )}

          {tab === "Guide" && (
            <>
              <div className="v-guide-hero">
                <span className="v-guide-orb">
                  <Icon name="guide" size={42} />
                </span>
                <h2>
                  A thoughtful answer.
                  <br />
                  <span>A clearer next step.</span>
                </h2>
                <p>
                  Your local planning guide works without an AI account. It
                  explains known data and names what is missing.
                </p>
              </div>
              <div className="v-prompt-chips">
                {[
                  "What should I wear?",
                  "How much water should I carry?",
                  "What about smoke and air?",
                  "What does history tell me?",
                  "How do I prepare my phone?",
                  "I feel dizzy.",
                ].map((q) => (
                  <button
                    key={q}
                    onClick={() => {
                      setQuestion(q);
                      setGuideAnswer(
                        localGuide(q, { weather, water, air, alerts }),
                      );
                      setCloudAnswer("");
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
              <Panel>
                <form onSubmit={askGuide} className="v-ask-form">
                  <label htmlFor="v-question" className="v-eyebrow">
                    ASK ABOUT YOUR PLAN
                  </label>
                  <div>
                    <input
                      id="v-question"
                      value={question}
                      maxLength={1500}
                      onChange={(e) => setQuestion(e.target.value)}
                      placeholder="What should I think about before I leave?"
                    />
                    <button className="v-primary" disabled={!question.trim()}>
                      Ask guide <Icon name="arrow" size={17} />
                    </button>
                  </div>
                </form>
                {guideAnswer && (
                  <div className="v-guide-answer" aria-live="polite">
                    <span className="v-pill">
                      Local, rule-based guidance · not a generative model
                    </span>
                    <h3>{guideAnswer.answer}</h3>
                    <ul>
                      {guideAnswer.actions.map((a) => (
                        <li key={a}>{a}</li>
                      ))}
                    </ul>
                    {guideAnswer.limitations.map((l) => (
                      <p className="v-small" key={l}>
                        {l}
                      </p>
                    ))}
                    <div className="v-source-links">
                      {guideAnswer.sources.map((s, i) => (
                        <External href={s} key={s}>
                          Source {i + 1}
                        </External>
                      ))}
                    </div>
                  </div>
                )}
              </Panel>
              <Panel
                title="Optional Claude connection"
                kicker="EXPLICIT CONSENT · SERVER CONFIGURATION REQUIRED"
              >
                <p>
                  The cloud guide sends only the question you submit. It does
                  not automatically send location, symptoms, readings, journal
                  entries or your plan. Avoid putting private medical
                  information in your question.
                </p>
                <label className="v-switch">
                  <input
                    type="checkbox"
                    checked={cloudConsent}
                    onChange={(e) => setCloudConsent(e.target.checked)}
                  />
                  <span>
                    I agree to send this question to the configured Claude
                    service.
                  </span>
                </label>
                <label className="v-token-label">
                  Owner access token
                  <input
                    type="password"
                    autoComplete="off"
                    value={cloudToken}
                    onChange={(e) => setCloudToken(e.target.value)}
                    placeholder="Provided by your configured server"
                  />
                </label>
                <button
                  className="v-secondary"
                  disabled={
                    !cloudConsent ||
                    !cloudToken ||
                    !question.trim() ||
                    cloudBusy
                  }
                  onClick={() => void askCloud()}
                >
                  {cloudBusy
                    ? "Waiting for Claude…"
                    : "Ask the configured Claude service"}
                </button>
                {cloudError && (
                  <Notice tone="caution">
                    {cloudError} Your local guide remains available.
                  </Notice>
                )}
                {cloudAnswer && (
                  <div className="v-guide-answer">
                    <span className="v-pill">
                      AI-generated explanation · verify before acting
                    </span>
                    <p className="v-preline">{cloudAnswer}</p>
                  </div>
                )}
              </Panel>
            </>
          )}

          {tab === "Navigate" && (
            <>
              <Notice tone="caution">
                A compass direction is not a safe route. This browser does not
                have verified offline map tiles or background rescue monitoring.
                Carry backup navigation.
              </Notice>
              <div className="v-main-grid">
                <Panel
                  title="Find your bearings"
                  kicker="DEVICE SENSOR · WHEN SUPPORTED"
                >
                  <div className="v-compass">
                    <span className="north">N</span>
                    <span className="east">E</span>
                    <span className="south">S</span>
                    <span className="west">W</span>
                    <div
                      className="v-compass-needle"
                      style={{
                        transform: `rotate(${-Number(heading || 0)}deg)`,
                      }}
                    />
                    <strong>
                      {heading == null ? "—" : `${Math.round(heading)}°`}
                      <small>magnetic heading</small>
                    </strong>
                  </div>
                  <p>{compassInfo}</p>
                  <div className="v-button-row">
                    <button
                      className="v-secondary"
                      onClick={() => void startCompass()}
                    >
                      Start compass
                    </button>
                    <button
                      className="v-text-button"
                      onClick={() => {
                        compassCleanup.current?.();
                        setHeading(null);
                        setCompassInfo("Compass is off.");
                      }}
                    >
                      Stop sensor
                    </button>
                  </div>
                </Panel>
                <Panel
                  title="Your current position"
                  kicker="SHARED ONLY WHEN YOU CHOOSE"
                >
                  <p>
                    Use location while stationary. Coordinates stay in this
                    session unless you deliberately share them.
                  </p>
                  <button
                    className="v-secondary"
                    onClick={locate}
                    disabled={locationBusy}
                  >
                    <Icon name="pin" size={17} />
                    {locationBusy ? "Locating…" : "Read my location"}
                  </button>
                  {locationError && (
                    <Notice tone="caution">{locationError}</Notice>
                  )}
                  {position && (
                    <>
                      <div className="v-coordinate">
                        {position.latitude.toFixed(5)},{" "}
                        {position.longitude.toFixed(5)}
                      </div>
                      <p>
                        Accuracy ±{Math.round(position.accuracy)} m · sampled{" "}
                        {sourceDate(new Date(position.time).toISOString())}
                      </p>
                      <button
                        className="v-secondary"
                        onClick={async () => {
                          const text = `My selected location: ${position.latitude.toFixed(5)}, ${position.longitude.toFixed(5)}. Accuracy ±${Math.round(position.accuracy)}m. Sampled ${new Date(position.time).toISOString()}.`;
                          try {
                            if (navigator.share)
                              await navigator.share({
                                title: "My location",
                                text,
                              });
                            else {
                              await navigator.clipboard.writeText(text);
                              setToast(
                                "Coordinates copied. No message has been sent.",
                              );
                            }
                          } catch {
                            setToast(
                              "Sharing cancelled or unavailable. No delivery confirmed.",
                            );
                          }
                        }}
                      >
                        Choose how to share
                      </button>
                    </>
                  )}
                  <details>
                    <summary>Online map of the selected location</summary>
                    <p className="v-small">
                      Opening this map shares the selected map area with
                      OpenStreetMap. Map availability does not verify a safe
                      route.
                    </p>
                    <button
                      className="v-text-button"
                      onClick={() => setMapOpen((v) => !v)}
                    >
                      {mapOpen ? "Close map" : "Load online map"}
                    </button>
                    {mapOpen && (
                      <iframe
                        title="OpenStreetMap selected area"
                        className="v-map"
                        loading="lazy"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${place.longitude - 0.03}%2C${place.latitude - 0.02}%2C${place.longitude + 0.03}%2C${place.latitude + 0.02}&layer=mapnik`}
                      />
                    )}
                  </details>
                </Panel>
              </div>
              <Panel
                title="Lost or unsure? Stop and assess."
                kicker="AVAILABLE WITHOUT CLOUD AI"
                className="v-lost-panel"
              >
                <div className="v-steps">
                  {HELP_STEPS.map(([title, copy], i) => (
                    <div key={title}>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <div>
                        <h3>{title}</h3>
                        <p>{copy}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <a href="tel:911" className="v-emergency-button">
                  <Icon name="phone" />
                  Call 911 (U.S.)
                </a>
                <p className="v-small">
                  Use the emergency number for your location. This link opens
                  the dialer; it does not confirm a call or rescue dispatch.
                </p>
              </Panel>
            </>
          )}

          {tab === "Settings" && (
            <>
              <div className="v-main-grid">
                <Panel title="Make it yours" kicker="PREFERENCES">
                  <label className="v-setting">
                    Temperature
                    <select
                      value={unit}
                      onChange={(e) => {
                        const v = e.target.value as "F" | "C";
                        setUnit(v);
                        storePrefs({ unit: v });
                      }}
                    >
                      <option value="F">Fahrenheit</option>
                      <option value="C">Celsius</option>
                    </select>
                  </label>
                  <label className="v-setting">
                    Appearance
                    <select
                      value={theme}
                      onChange={(e) => {
                        setTheme(e.target.value);
                        storePrefs({ theme: e.target.value });
                      }}
                    >
                      <option value="dark">Midnight</option>
                      <option value="light">Daylight</option>
                    </select>
                  </label>
                  <label className="v-setting">
                    Data mode
                    <select
                      value={mode}
                      onChange={(e) =>
                        setMode(e.target.value as "forecast" | "demo")
                      }
                    >
                      <option value="forecast">Public forecast</option>
                      <option value="demo">Labeled demonstration</option>
                    </select>
                  </label>
                  <p>
                    Reduced motion and large text follow your device/browser
                    preferences. All severity labels include text, not color
                    alone.
                  </p>
                  <button
                    className="v-secondary"
                    onClick={() => {
                      setLocationOpen(true);
                    }}
                  >
                    Choose a location
                  </button>
                </Panel>
                <Panel
                  title="Notifications & offline use"
                  kicker="YOUR LAPTOP CAN BE OFF"
                >
                  <p>
                    Installed native builds run on your phone independently of a
                    laptop. This website can cache its visited app shell; fresh
                    feeds and cloud AI still require a connection.
                  </p>
                  <div className="v-setting">
                    <span>Web notification permission</span>
                    <strong>{notificationStatus}</strong>
                  </div>
                  <label className="v-switch">
                    <input
                      type="checkbox"
                      checked={cacheWeather}
                      onChange={(e) => {
                        const enabled = e.target.checked;
                        setCacheWeather(enabled);
                        storePrefs({ cacheWeather: enabled });
                        if (!enabled) {
                          try {
                            for (const key of Object.keys(localStorage))
                              if (key.startsWith("veyentra.weather."))
                                localStorage.removeItem(key);
                          } catch {
                            setToast(
                              "Unable to remove cached weather. Use browser site settings.",
                            );
                          }
                        }
                      }}
                    />
                    <span>
                      Save weather and its selected coordinates on this device
                      for offline reference. Anyone with access to this browser
                      profile may read the cache.
                    </span>
                  </label>
                  <button className="v-secondary" onClick={() => void notify()}>
                    <Icon name="bell" size={17} />
                    Request a test notification
                  </button>
                  <p className="v-small">
                    iPhone web notifications require a supported Home Screen web
                    app and permission. This web version has no background
                    hazard push service or reliable closed-app reminder
                    scheduling.
                  </p>
                  <div className="v-setting">
                    <span>Offline shell</span>
                    <strong>{cacheStatus}</strong>
                  </div>
                  <p className="v-small">
                    Native iPhone/Android supports local reminders after
                    installation and permission. Remote push needs server,
                    APNs/FCM credentials and device registration. No device
                    delivery has been verified by this website.
                  </p>
                </Panel>
              </div>
              <Panel
                title="Privacy, sources & your data"
                kicker="NOTHING HIDDEN"
              >
                <div className="v-three-cols">
                  <div>
                    <Icon name="lock" />
                    <h3>Local preferences</h3>
                    <p>
                      Units, appearance and checklist are stored locally.
                      Weather snapshots with coordinates are saved only if you
                      enable the optional cache. Browser storage is not
                      encrypted. Health check-ins remain in memory. No
                      advertising or tracking SDK is included.
                    </p>
                  </div>
                  <div>
                    <Icon name="info" />
                    <h3>Data provenance</h3>
                    <p>
                      Open-Meteo / CAMS modeled forecasts, Open-Meteo historical
                      reanalysis and U.S. NWS alerts. Linked local services
                      remain clearly marked external and unintegrated.
                    </p>
                  </div>
                  <div>
                    <Icon name="guide" />
                    <h3>AI is optional</h3>
                    <p>
                      Local guidance works without credentials. Claude requires
                      configured server authentication and your consent. Brand
                      settings do not change safety logic or user data.
                    </p>
                  </div>
                </div>
                <div className="v-button-row">
                  <button
                    className="v-secondary"
                    onClick={() =>
                      downloadJson("Veyentra_Preferences.json", {
                        unit,
                        theme,
                        checks,
                      })
                    }
                  >
                    <Icon name="download" size={17} />
                    Export preferences
                  </button>
                  <button
                    className="v-danger-text"
                    onClick={async () => {
                      try {
                        for (const k of Object.keys(localStorage))
                          if (k.startsWith("veyentra."))
                            localStorage.removeItem(k);
                        if ("caches" in window) {
                          for (const key of await caches.keys())
                            if (key.startsWith("veyentra-"))
                              await caches.delete(key);
                        }
                        setCacheWeather(false);
                        setCacheStatus(
                          "Cleared; reopen online to prepare the shell again",
                        );
                        setChecks({});
                        setHealthLog([]);
                        setHealth({
                          symptoms: [],
                          adult: true,
                          canSwallow: true,
                        });
                        setSystolic("");
                        setDiastolic("");
                        setGlucose("");
                        setNote("");
                        setPosition(null);
                        setCloudToken("");
                        setToast(
                          "Veyentra local stored data cleared. Active forecasts are still in memory; close the app to clear the session.",
                        );
                      } catch {
                        setToast(
                          "Some browser storage could not be cleared. Check site settings.",
                        );
                      }
                    }}
                  >
                    Clear local stored data
                  </button>
                </div>
                <div className="v-source-links">
                  <External href="https://open-meteo.com/en/docs">
                    Weather attribution
                  </External>
                  <External href="https://open-meteo.com/en/docs/air-quality-api">
                    CAMS / air quality
                  </External>
                  <External href="https://www.weather.gov/">NWS</External>
                  <a href="/legacy" className="v-external">
                    Original Tempest weather views
                    <Icon name="arrow" size={14} />
                  </a>
                  <External href="https://github.com/drbeardall/tempest/tree/feature/veyentra-everyday-app">
                    Source code & Claude prompts
                  </External>
                </div>
                <p className="v-small">
                  {RULE_VERSION}. Veyentra is a configurable working brand.
                  Educational planning guidance does not replace official
                  authorities, emergency services, professional care or
                  independent navigation.
                </p>
              </Panel>
            </>
          )}
          <footer className="v-footer">
            <span>
              <Icon name="mountain" size={18} />
              {BRAND.displayName}
            </span>
            <p>{BRAND.tagline}</p>
            <button className="v-text-button" onClick={() => show("Settings")}>
              Privacy & sources
            </button>
          </footer>
        </main>
      </div>
      <nav className="v-bottom-nav" aria-label="Mobile navigation">
        {TABS.slice(0, 4).map((t) => (
          <button
            key={t.name}
            className={tab === t.name ? "active" : ""}
            onClick={() => show(t.name)}
            aria-current={tab === t.name ? "page" : undefined}
          >
            <Icon name={t.icon} size={21} />
            <span>{t.name}</span>
          </button>
        ))}
        <button
          className={
            TABS.slice(4).some((t) => t.name === tab) || more ? "active" : ""
          }
          aria-label="More sections"
          aria-expanded={more}
          onClick={() => setMore((v) => !v)}
        >
          <Icon name="menu" size={21} />
          <span>More</span>
        </button>
      </nav>
      {more && (
        <div className="v-more-sheet">
          <div className="v-more-heading">
            <strong>Explore more</strong>
            <button
              className="v-icon-button"
              onClick={() => setMore(false)}
              aria-label="Close more menu"
            >
              <Icon name="close" />
            </button>
          </div>
          {TABS.slice(4).map((t) => (
            <button key={t.name} onClick={() => show(t.name)}>
              <Icon name={t.icon} />
              <span>
                {t.name}
                <small>{t.description}</small>
              </span>
              <Icon name="arrow" size={16} />
            </button>
          ))}
        </div>
      )}
      {toast && (
        <div className="v-toast" role="status">
          <Icon name="info" size={18} />
          {toast}
          <button
            onClick={() => setToast("")}
            aria-label="Dismiss notification"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      )}
      {locationOpen && (
        <div
          className="v-modal-backdrop"
          onClick={() => setLocationOpen(false)}
        >
          <section
            className="v-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-title"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => {
              if (e.key === "Escape") setLocationOpen(false);
              if (e.key === "Tab") {
                const els = Array.from(
                  e.currentTarget.querySelectorAll<HTMLElement>(
                    "button:not([disabled]),input,a[href]",
                  ),
                );
                if (e.shiftKey && document.activeElement === els[0]) {
                  e.preventDefault();
                  els.at(-1)?.focus();
                } else if (
                  !e.shiftKey &&
                  document.activeElement === els.at(-1)
                ) {
                  e.preventDefault();
                  els[0]?.focus();
                }
              }
            }}
          >
            <header>
              <div>
                <p className="v-eyebrow">CHOOSE YOUR PLACE</p>
                <h2 id="location-title">Where is your day taking you?</h2>
              </div>
              <button
                className="v-icon-button"
                aria-label="Close location dialog"
                onClick={() => setLocationOpen(false)}
              >
                <Icon name="close" />
              </button>
            </header>
            <form onSubmit={search}>
              <label htmlFor="location-search">City or town</label>
              <div className="v-search-input">
                <Icon name="search" />
                <input
                  autoFocus
                  id="location-search"
                  placeholder="Search a city, e.g. Canby"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <button
                  className="v-primary"
                  disabled={locationBusy || query.trim().length < 2}
                >
                  Search
                </button>
              </div>
            </form>
            <button
              className="v-location-option"
              onClick={locate}
              disabled={locationBusy}
            >
              <Icon name="pin" />
              {locationBusy ? "Finding your place…" : "Use my location"}
              <Icon name="arrow" size={16} />
            </button>
            <p className="v-small">
              Your selected coordinates are sent to weather providers to request
              conditions. No location is shared with contacts or the AI guide
              automatically.
            </p>
            {locationError && <Notice tone="caution">{locationError}</Notice>}
            <div className="v-search-results">
              {places.map((p) => (
                <button
                  key={`${p.latitude}/${p.longitude}`}
                  onClick={() => choosePlace(p)}
                >
                  <Icon name="pin" size={18} />
                  {p.label}
                  <Icon name="arrow" size={16} />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
