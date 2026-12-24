"use client";

/**
 * Mounts Veyentra in the browser. The server sends a small branded splash; the
 * app itself starts on the client, where the clock, storage and sensors live.
 */
import { useMemo, useSyncExternalStore } from "react";
import { BRAND } from "../config/brand";
import VeyentraApp from "../ui/App.tsx";
import { MARK_ON_DARK, brandMark } from "../ui/core.ts";
import { webHost } from "../ui/host.ts";
import { Art } from "../ui/svg.tsx";

const subscribe = () => () => {};
const brand = { displayName: BRAND.displayName, tagline: BRAND.tagline, descriptor: BRAND.descriptor };
const mark = brandMark(MARK_ON_DARK);

export default function VeyentraClient() {
  const onClient = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const host = useMemo(() => (onClient ? webHost() : null), [onClient]);
  if (!host) {
    return (
      <div className="vy vy-splash" data-theme="dark">
        <Art picture={mark} decorative style={{ width: 72, height: 72 }} />
        <h1>{brand.displayName}</h1>
        <p>{brand.tagline}</p>
        <noscript>
          <p>Veyentra needs JavaScript to load the forecast.</p>
        </noscript>
      </div>
    );
  }
  return <VeyentraApp host={host} brand={brand} />;
}
