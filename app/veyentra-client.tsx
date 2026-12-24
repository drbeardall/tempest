"use client";

/**
 * Mounts Veyentra in the browser. The server sends a small branded splash; the
 * app itself starts on the client, where the clock, storage and sensors live.
 */
import { useMemo, useSyncExternalStore } from "react";
import { BRAND } from "../config/brand";
import VeyentraApp from "../ui/App.tsx";
import { webHost } from "../ui/host.ts";

const subscribe = () => () => {};
const brand = { displayName: BRAND.displayName, tagline: BRAND.tagline, descriptor: BRAND.descriptor };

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
        {/* eslint-disable-next-line @next/next/no-img-element -- the splash is plain markup that must paint before any script runs */}
        <img className="vy-splash-img" src="/scenes/hiker-tall.webp" alt="" />
        {/* eslint-disable-next-line @next/next/no-img-element -- as above */}
        <img className="vy-splash-mark" src="/scenes/mark.webp" alt="" width={132} height={54} />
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
