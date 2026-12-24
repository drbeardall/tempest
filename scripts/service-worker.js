/* Offline shell only. Never cache AI, health, provider requests, credentials, or user input. */
const CACHE = "veyentra-shell-__BUILD_REVISION__";
const BUILT_ASSETS = "__BUILD_ASSETS__";
const SHELL = [
  "/",
  "/manifest.webmanifest",
  "/favicon.svg",
  "/art/landscape.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      if (!Array.isArray(BUILT_ASSETS) || !BUILT_ASSETS.length)
        throw new Error(
          "A production build is required to prepare complete offline assets.",
        );
      const assets = BUILT_ASSETS.filter(
        (path) =>
          typeof path === "string" &&
          path.startsWith("/") &&
          !path.startsWith("//") &&
          !path.startsWith("/api/"),
      );
      await cache.addAll([...new Set([...SHELL, ...assets])]);
      await self.skipWaiting();
    })(),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith("veyentra-shell-") && name !== CACHE)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== self.location.origin ||
    request.headers.has("Authorization") ||
    url.pathname.startsWith("/api/")
  )
    return;
  // Only the unpersonalized app document and packaged static assets are eligible.
  const navigation = request.mode === "navigate" && url.pathname === "/";
  const staticAsset =
    /^\/(assets\/|_next\/static\/|art\/|fonts\/|favicon\.svg$|manifest\.webmanifest$)/.test(
      url.pathname,
    );
  if (!navigation && !staticAsset) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (staticAsset) {
        const stored = await cache.match(url.pathname);
        if (stored) return stored;
      }
      try {
        const response = await fetch(request, {
          signal: AbortSignal.timeout(6000),
        });
        if (
          response.ok &&
          !response.headers.get("cache-control")?.includes("no-store")
        )
          await cache.put(url.pathname, response.clone());
        return response;
      } catch {
        const stored = await cache.match(navigation ? "/" : url.pathname);
        return (
          stored ||
          new Response(
            "Offline. Open Veyentra online once to prepare this device.",
            { status: 503, headers: { "Content-Type": "text/plain" } },
          )
        );
      }
    })(),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const window = windows.find(
        (client) => new URL(client.url).origin === self.location.origin,
      );
      if (window) return window.focus();
      return self.clients.openWindow("/");
    })(),
  );
});
