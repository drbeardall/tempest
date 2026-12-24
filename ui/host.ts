/**
 * The host adapter. Everything the UI needs from the environment it runs in
 * (network, voice, a language model, file saving, sensors, storage) goes through
 * this interface, so the same screens run on the web app, inside a Claude
 * artifact preview, and under test. A capability that is absent is `null`, and
 * the UI says so rather than pretending.
 */
import type { FetchLike, HeadingSample, PositionFix } from "./core.ts";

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
  /** Compass heading stream. Returns an unsubscribe function. */
  watchHeading: ((cb: (s: HeadingSample) => void) => Promise<() => void>) | null;
  noHeadingReason: string;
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
  if (typeof navigator === "undefined" || !navigator.geolocation) return null;
  return () =>
    new Promise<PositionFix>((resolve, reject) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracyM: pos.coords.accuracy ?? null, at: pos.timestamp }),
        (err) => reject(new Error(err.code === err.PERMISSION_DENIED ? "Location permission was declined." : "The device could not get a position.")),
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
      );
    });
}

interface OrientationEventLike extends Event {
  alpha: number | null;
  absolute?: boolean;
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}

function browserHeading(): Host["watchHeading"] {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return null;
  return async (cb) => {
    const ctor = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof ctor.requestPermission === "function") {
      const answer = await ctor.requestPermission();
      if (answer !== "granted") throw new Error("Motion permission was declined.");
    }
    const onEvent = (ev: Event) => {
      const e = ev as OrientationEventLike;
      if (typeof e.webkitCompassHeading === "number") {
        cb({ heading: e.webkitCompassHeading, accuracy: e.webkitCompassAccuracy ?? null, reference: "magnetic", at: Date.now() });
      } else if (e.absolute && e.alpha != null) {
        cb({ heading: (360 - e.alpha) % 360, accuracy: null, reference: "magnetic", at: Date.now() });
      }
    };
    window.addEventListener("deviceorientationabsolute", onEvent);
    window.addEventListener("deviceorientation", onEvent);
    return () => {
      window.removeEventListener("deviceorientationabsolute", onEvent);
      window.removeEventListener("deviceorientation", onEvent);
    };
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
    noLocateReason: "This browser doesn't offer location.",
    watchHeading: browserHeading(),
    noHeadingReason: "This device doesn't report a compass heading to web pages.",
    storage: safeStorage(),
    hot: null,
  };
}
