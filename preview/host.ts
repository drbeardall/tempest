/** The static build uses the same live browser capabilities as the web app. */
import { webHost } from "../ui/host.ts";
import type { Host } from "../ui/host.ts";

export function previewHost(): Host {
  return {
    ...webHost(),
    asset: (path) => new URL(path, document.baseURI).href,
    // Guidance remains on this device. There is no paid cloud model connection.
    ask: null,
  };
}
