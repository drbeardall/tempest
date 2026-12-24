/**
 * Static preview entry. This is the build published as the Claude artifact: the
 * same screens and engines as the web app, with a host that has no network
 * access, so it shows a recorded real forecast and says so.
 */
import { createRoot } from "react-dom/client";
import { BRAND } from "../config/brand.ts";
import VeyentraApp from "../ui/App.tsx";
import type { Host } from "../ui/host.ts";
import "../ui/veyentra.css";
import { claudeGlobal, previewHost, wireCapabilities } from "./host.ts";

const brand = { displayName: BRAND.displayName, tagline: BRAND.tagline, descriptor: BRAND.descriptor };

const el = document.getElementById("root");
if (el) {
  const root = createRoot(el);
  const hot = claudeGlobal()?.hot;
  let hotData: unknown = hot?.data ?? null;
  let host: Host = previewHost(() => hotData);
  let epoch = 0;
  // Draw at once from this browser's saved state. Nothing waits on the hosting page.
  const render = () => root.render(<VeyentraApp key={epoch} host={host} brand={brand} />);
  render();
  wireCapabilities((patch) => {
    host = { ...host, ...patch };
    render();
  });
  // State carried across a republish arrives later through claude.hot. It matters only when this
  // browser's own storage had nothing (storage blocked), so that is the only time the app restarts with it.
  try {
    hot?.ready?.((data) => {
      const usable = typeof data === "object" && data !== null && (data as { v?: unknown }).v === 1;
      if (!usable || host.storage.get("veyentra.v1")) return;
      hotData = data;
      epoch += 1;
      render();
    });
  } catch {
    /* hot reload is a convenience */
  }
}
