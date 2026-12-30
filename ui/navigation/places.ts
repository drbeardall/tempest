import { validCoordinates } from "../../packages/core/src/nav.ts";
import type { FetchLike } from "../../packages/providers/src/live.ts";

export interface NavigationPlace {
  id: string;
  label: string;
  detail: string;
  lat: number;
  lon: number;
  zone?: string;
}

/** City/postcode search only. The query is sent on submit, never on each key. */
export async function searchNavigationPlaces(query: string, fetcher: FetchLike, signal: AbortSignal): Promise<NavigationPlace[]> {
  const name = query.trim();
  if (name.length < 2 || name.length > 100) throw new Error("Enter a city or postcode using 2–100 characters.");
  if (signal.aborted) throw new Error("Search cancelled.");
  const params = new URLSearchParams({ name, count: "8", language: "en", format: "json" });
  const response = await fetcher(`https://geocoding-api.open-meteo.com/v1/search?${params}`, { signal, headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`Place search is unavailable (HTTP ${response.status}). Try again or enter coordinates.`);
  const raw: unknown = await response.json();
  if (!raw || typeof raw !== "object") throw new Error("The search service returned an unreadable response.");
  const data = raw as Record<string, unknown>;
  if (data.error === true) throw new Error("The place search could not be completed.");
  if (data.results == null) return [];
  if (!Array.isArray(data.results)) throw new Error("The search service returned an unreadable result list.");
  const places: NavigationPlace[] = [];
  for (const entry of data.results.slice(0, 8)) {
    if (!entry || typeof entry !== "object") continue;
    const item = entry as Record<string, unknown>;
    if (typeof item.latitude !== "number" || typeof item.longitude !== "number" || !validCoordinates(item.latitude, item.longitude) || typeof item.name !== "string" || !item.name.trim()) continue;
    const label = item.name.slice(0, 100);
    const detail = [item.admin1, item.country].filter((v): v is string => typeof v === "string" && Boolean(v.trim())).map((v) => v.slice(0, 100)).join(", ");
    let zone: string | undefined;
    if (typeof item.timezone === "string") {
      try { new Intl.DateTimeFormat("en", { timeZone: item.timezone }).format(0); zone = item.timezone; } catch { /* use UTC when the provider omits a valid time zone */ }
    }
    places.push({ id: typeof item.id === "number" ? `geo-${item.id}` : `geo-${item.latitude}-${item.longitude}`, label, detail, lat: item.latitude, lon: item.longitude, zone });
  }
  return places;
}

export function coordinateDestination(latitude: string, longitude: string, name: string): NavigationPlace | null {
  const latText = latitude.trim().replace(/^−/, "-");
  const lonText = longitude.trim().replace(/^−/, "-");
  const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;
  if (!decimal.test(latText) || !decimal.test(lonText)) return null;
  const lat = Number(latText);
  const lon = Number(lonText);
  if (!validCoordinates(lat, lon)) return null;
  return { id: `coord-${lat}-${lon}`, label: name.trim().slice(0, 100) || "Chosen coordinates", detail: "Coordinates entered by you", lat, lon };
}

export type TravelMode = "walking" | "driving" | "bicycling";

/** Maps URL handoff; the external app calculates its own route and ETA. */
export function navigationHandoff(provider: "google" | "apple", target: Pick<NavigationPlace, "lat" | "lon">, mode: TravelMode): string | null {
  if (!validCoordinates(target.lat, target.lon)) return null;
  if (provider === "apple") {
    if (mode === "bicycling") return null;
    const q = new URLSearchParams({ daddr: `${target.lat},${target.lon}`, dirflg: mode === "walking" ? "w" : "d" });
    return `https://maps.apple.com/?${q}`;
  }
  const q = new URLSearchParams({ api: "1", destination: `${target.lat},${target.lon}`, travelmode: mode });
  return `https://www.google.com/maps/dir/?${q}`;
}

/** Uses the official share/embed surface, which owns normal interactive tiles. */
export function osmEmbedUrl(point: Pick<NavigationPlace, "lat" | "lon">): string | null {
  if (!validCoordinates(point.lat, point.lon) || Math.abs(point.lat) > 85.05) return null;
  const width = Math.min(1, 0.035 / Math.max(0.1, Math.cos(point.lat * Math.PI / 180)));
  const bounds = [Math.max(-180, point.lon - width), Math.max(-85.05, point.lat - 0.025), Math.min(180, point.lon + width), Math.min(85.05, point.lat + 0.025)];
  const q = new URLSearchParams({ bbox: bounds.map((v) => v.toFixed(6)).join(","), layer: "mapnik", marker: `${point.lat.toFixed(6)},${point.lon.toFixed(6)}` });
  return `https://www.openstreetmap.org/export/embed.html?${q}`;
}

export function osmPageUrl(point: Pick<NavigationPlace, "lat" | "lon">): string | null {
  if (!validCoordinates(point.lat, point.lon)) return null;
  const q = new URLSearchParams({ mlat: point.lat.toFixed(6), mlon: point.lon.toFixed(6) });
  return `https://www.openstreetmap.org/?${q}#map=14/${point.lat.toFixed(6)}/${point.lon.toFixed(6)}`;
}
