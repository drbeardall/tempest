/**
 * Host for the static preview (the build published as a Claude artifact).
 *
 * The preview page cannot reach weather providers, the device's location or
 * its compass, so those are absent and the app says so. Voice, file saving and
 * the optional re-wording model come from the hosting page's capabilities when
 * it grants them; each one is looked up in the background and the app lights
 * the control up when (and only when) it arrives.
 */
import { safeStorage, webHost } from "../ui/host.ts";
import type { Host } from "../ui/host.ts";

interface TtsNamespace {
  speak(text: string, opts?: { rate?: number }): Promise<unknown>;
  stop(): void;
}
type SampleFn = (input: string, opts?: { modelTier?: "quick" | "default" | "complex"; cache?: boolean }) => Promise<{ text: string; truncated?: boolean }>;
interface DownloadsNamespace {
  save(req: { filename: string; data: string }): Promise<{ status: string }>;
}
interface ClaudeGlobal {
  use?: (name: string) => Promise<unknown>;
  hot?: { snapshot?: (get: () => unknown) => void; ready?: (start: (data: unknown) => void) => void; data?: unknown };
}

export function claudeGlobal(): ClaudeGlobal | undefined {
  return (window as unknown as { claude?: ClaudeGlobal }).claude;
}

export function previewHost(hotData: () => unknown): Host {
  const base = webHost();
  const claude = claudeGlobal();
  // ?live=1 lets a developer run this same build against live sources outside the hosted frame.
  const live = new URLSearchParams(window.location.search).get("live") === "1";
  return {
    ...base,
    kind: "preview",
    // The preview is served from wherever its page lives, so files are found relative to it.
    asset: (path) => new URL(path, document.baseURI).href,
    fetch: live ? base.fetch : null,
    noFetchReason: "This preview can't reach live weather sources.",
    // The hosted frame refuses downloads the page starts itself; saving arrives with the downloads capability.
    save: live ? base.save : null,
    locate: live ? base.locate : null,
    noLocateReason: "This preview can't read your location. The phone app asks the device for one fix when you tap.",
    watchHeading: live ? base.watchHeading : null,
    noHeadingReason: "The compass isn't available inside this preview. The phone app reads the device's compass directly.",
    ask: null,
    askLabel: "Claude",
    storage: safeStorage(),
    hot: {
      restore: () => hotData() ?? null,
      snapshot: (get) => {
        try {
          claude?.hot?.snapshot?.(get);
        } catch {
          /* hot reload is a convenience */
        }
      },
    },
  };
}

/**
 * Look up the page's capabilities. Each resolves on its own time (or never);
 * `update` is called with the pieces of the host that became available.
 */
export function wireCapabilities(update: (patch: Partial<Host>) => void): void {
  const lookup = claudeGlobal()?.use;
  if (typeof lookup !== "function") return;
  const get = (name: string) => lookup(name).catch(() => null);

  void get("tts").then((ns) => {
    const tts = ns as TtsNamespace | null;
    if (!tts || typeof tts.speak !== "function") return;
    update({
      speak: (text) => {
        let finished = false;
        const done = tts
          .speak(text.slice(0, 1990))
          .then(
            () => undefined,
            () => undefined,
          )
          .then(() => {
            finished = true;
          });
        return {
          done,
          stop: () => {
            if (!finished) {
              try {
                tts.stop();
              } catch {
                /* already idle */
              }
            }
          },
        };
      },
    });
  });

  void get("sample").then((fn) => {
    if (typeof fn !== "function") return;
    const sample = fn as SampleFn;
    update({
      ask: async (prompt) => {
        try {
          const res = await sample(prompt, { modelTier: "default", cache: false });
          return String(res.text ?? "");
        } catch (e) {
          // The viewer turned it off: stop offering it.
          if ((e as { code?: string } | null)?.code === "not_granted") update({ ask: null });
          throw e;
        }
      },
    });
  });

  void get("downloads").then((ns) => {
    const downloads = ns as DownloadsNamespace | null;
    if (!downloads || typeof downloads.save !== "function") return;
    update({
      save: async (filename, text) => {
        try {
          await downloads.save({ filename, data: text });
          return true;
        } catch {
          return false;
        }
      },
    });
  });
}
