/**
 * The host adapter. Everything the UI needs from the environment it runs in
 * (network, voice, a language model, file saving, sensors, storage) goes through
 * this interface, so the same screens run on the web app, its static build,
 * and under test. A capability that is absent is `null`, and
 * the UI says so rather than pretending.
 */
import type { FetchLike, HeadingSample, PositionFix } from "./core.ts";
import { headingFromOrientation, validCoordinates } from "../packages/core/src/nav.ts";
import { normalizePowerSample } from "../packages/core/src/power.ts";
import type { PowerSample } from "../packages/core/src/power.ts";

export interface Host {
  kind: "web" | "preview";
  /** Address of a file that ships with the app, such as a painted scene. */
  asset: (path: string) => string;
  /** Network access to weather providers. Null where the host blocks it. */
  fetch: FetchLike | null;
  /** Why live data is unavailable, in the user's terms. Shown when `fetch` is null. */
  noFetchReason: string;
  /** Read text aloud. Resolves when speech ends or is stopped. */
  speak: ((text: string) => { done: Promise<void>; stop: () => void }) | null;
  /**
   * Ask a language model to re-word a grounded answer. Only ever called after
   * the user opts in, and only with the facts the screen already shows.
   */
  ask: ((prompt: string) => Promise<string>) | null;
  /** What `ask` talks to, for the consent text. */
  askLabel: string;
  /** Save a text file to the device. */
  save: ((filename: string, text: string, mime: string) => Promise<boolean>) | null;
  /** One position fix, on a user tap. */
  locate: (() => Promise<PositionFix>) | null;
  noLocateReason: string;
  /** Foreground location stream for an explicitly started distance session. */
  watchPosition?: (onFix: (fix: PositionFix) => void, onError: (message: string) => void) => Promise<() => void>;
  /** Compass heading stream. Returns an unsubscribe function. */
  watchHeading: ((cb: (s: HeadingSample) => void) => Promise<() => void>) | null;
  noHeadingReason: string;
  /** Supported browser device readings, never a simulated level or app-energy estimate. */
  watchPower?: (onSample: (sample: PowerSample) => void, onError: (message: string) => void) => Promise<() => void>;
  storage: { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void };
  /** Hot-reload state carry-over, where the host offers it. */
  hot: { restore(): unknown; snapshot(get: () => unknown): void } | null;
}

export function safeStorage(): Host["storage"] {
  return {
    get(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        /* storage can be unavailable; the app keeps working from memory */
      }
    },
    remove(key) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* nothing to remove */
      }
    },
  };
}

function browserSpeak(): Host["speak"] {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  return (text: string) => {
    const synth = window.speechSynthesis;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.98;
    let finish: () => void = () => {};
    const done = new Promise<void>((resolve) => {
      finish = resolve;
    });
    u.onend = () => finish();
    u.onerror = () => finish();
    synth.speak(u);
    return {
      done,
      stop: () => {
        synth.cancel();
        finish();
      },
    };
  };
}

function browserSave(): Host["save"] {
  return async (filename, text, mime) => {
    try {
      const url = URL.createObjectURL(new Blob([text], { type: mime }));
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      return true;
    } catch {
      return false;
    }
  };
}

function browserLocate(): Host["locate"] {
  if (typeof navigator === "undefined" || !navigator.geolocation || typeof window === "undefined" || !window.isSecureContext) return null;
  return () =>
    new Promise<PositionFix>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (!validCoordinates(pos.coords.latitude, pos.coords.longitude) || !Number.isFinite(pos.timestamp)) {
            reject(new Error("The device returned an invalid position."));
            return;
          }
          resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracyM: typeof pos.coords.accuracy === "number" && Number.isFinite(pos.coords.accuracy) && pos.coords.accuracy >= 0 ? pos.coords.accuracy : null, at: pos.timestamp });
        },
        (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? "Location permission was declined." : "The device could not get a position.")),
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
      );
    });
}

export function browserPositionWatch(): Host["watchPosition"] {
  if (typeof navigator === "undefined" || !navigator.geolocation || typeof window === "undefined" || !window.isSecureContext) return undefined;
  return async (onFix, onError) => {
    let active = true;
    const id = navigator.geolocation.watchPosition((position) => {
      if (!active || document.visibilityState === "hidden") return;
      onFix({ lat: position.coords.latitude, lon: position.coords.longitude, accuracyM: Number.isFinite(position.coords.accuracy) && position.coords.accuracy >= 0 ? position.coords.accuracy : null, at: position.timestamp });
    }, (error) => {
      if (active) onError(error.code === 1 ? "Location permission was declined. Distance tracking is stopped." : "The device could not provide a location. Tracking is paused; no missing distance is filled in.");
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15_000 });
    return () => { active = false; navigator.geolocation.clearWatch(id); };
  };
}

interface OrientationEventLike extends Event {
  alpha: number | null;
  beta: number | null;
  gamma: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

export function browserHeading(): Host["watchHeading"] {
  if (typeof window === "undefined" || !window.isSecureContext || !("DeviceOrientationEvent" in window)) return null;
  return async (cb) => {
    const ctor = window.DeviceOrientationEvent as unknown as { requestPermission?: (absolute?: boolean) => Promise<string> };
    if (typeof ctor.requestPermission === "function") {
      const answer = await ctor.requestPermission(true);
      if (answer !== "granted") throw new Error("Motion permission was declined.");
    }
    let active = true;
    const screenAngle = () => {
      const angle = window.screen?.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation;
      return typeof angle === "number" && Number.isFinite(angle) ? angle : 0;
    };
    const onEvent = (ev: Event) => {
      if (!active || (typeof document !== "undefined" && document.visibilityState === "hidden")) return;
      const sample = headingFromOrientation(ev as OrientationEventLike, screenAngle(), Date.now());
      if (sample) cb(sample);
    };
    const invalidate = () => cb({ heading: null, accuracy: null, reference: "magnetic", at: Date.now(), reason: typeof document !== "undefined" && document.visibilityState === "hidden" ? "Compass paused while the app is hidden." : "Waiting for a fresh reading after the screen changed." });
    window.addEventListener("deviceorientationabsolute", onEvent);
    window.addEventListener("deviceorientation", onEvent);
    window.addEventListener("orientationchange", invalidate);
    window.screen?.orientation?.addEventListener?.("change", invalidate);
    document.addEventListener("visibilitychange", invalidate);
    return () => {
      active = false;
      window.removeEventListener("deviceorientationabsolute", onEvent);
      window.removeEventListener("deviceorientation", onEvent);
      window.removeEventListener("orientationchange", invalidate);
      window.screen?.orientation?.removeEventListener?.("change", invalidate);
      document.removeEventListener("visibilitychange", invalidate);
    };
  };
}

interface BrowserBattery extends EventTarget {
  level: number;
  charging: boolean;
}

export function browserPower(): Host["watchPower"] {
  return async (onSample, onError) => {
    const batteryNavigator = typeof navigator !== "undefined" ? navigator as Navigator & { getBattery?: () => Promise<BrowserBattery> } : null;
    if (typeof window === "undefined" || !window.isSecureContext || typeof batteryNavigator?.getBattery !== "function") {
      onSample({ level: null, charging: null, lowPowerMode: null, at: Date.now(), source: "unavailable", supported: false });
      onError("This browser does not expose device battery readings. Check the phone's battery indicator.");
      return () => {};
    }
    try {
      const battery = await batteryNavigator.getBattery();
      let active = true;
      const emit = () => {
        if (!active || document.visibilityState === "hidden") return;
        const at = Date.now();
        onSample(normalizePowerSample({ level: battery.level, charging: battery.charging, lowPowerMode: null, at, source: "web-battery", supported: true }, at));
      };
      emit();
      battery.addEventListener("levelchange", emit);
      battery.addEventListener("chargingchange", emit);
      document.addEventListener("visibilitychange", emit);
      const interval = window.setInterval(emit, 60_000);
      return () => {
        active = false;
        window.clearInterval(interval);
        battery.removeEventListener("levelchange", emit);
        battery.removeEventListener("chargingchange", emit);
        document.removeEventListener("visibilitychange", emit);
      };
    } catch {
      onSample({ level: null, charging: null, lowPowerMode: null, at: Date.now(), source: "unavailable", supported: false });
      onError("Battery access was unavailable or declined. Check the phone's battery indicator.");
      return () => {};
    }
  };
}

/** The ordinary web host: live data, browser voice, browser sensors. No language model. */
export function webHost(): Host {
  return {
    kind: "web",
    asset: (path) => `/${path}`,
    fetch: (url, init) => fetch(url, init),
    noFetchReason: "",
    speak: browserSpeak(),
    ask: null,
    askLabel: "",
    save: browserSave(),
    locate: browserLocate(),
    noLocateReason: "Location needs HTTPS and a browser with geolocation support.",
    watchPosition: browserPositionWatch(),
    watchHeading: browserHeading(),
    noHeadingReason: "A compass needs HTTPS, device motion permission, and a browser that exposes an absolute heading.",
    watchPower: browserPower(),
    storage: safeStorage(),
    hot: null,
  };
}
