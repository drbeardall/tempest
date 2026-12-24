import type { PlaceRef } from "../../core/src/model.ts";

const PACIFIC = { tz: "America/Los_Angeles", fallbackOffsetSec: -28800 };

export const CANBY: PlaceRef = {
  id: "canby",
  name: "Canby",
  region: "Oregon",
  lat: 45.2629,
  lon: -122.6926,
  elevationM: 47,
  zone: PACIFIC,
  terrain: "valley",
  coastal: false,
};

export const NEWPORT: PlaceRef = {
  id: "newport",
  name: "Newport",
  region: "Oregon coast",
  lat: 44.6368,
  lon: -124.0535,
  elevationM: 5,
  zone: PACIFIC,
  terrain: "coast",
  coastal: true,
};

export const SAVED_PLACES: PlaceRef[] = [CANBY, NEWPORT];

/** A place from device coordinates. Terrain is unknown, so the scene stays generic. */
export function placeFromCoords(lat: number, lon: number, name: string, tz: string, utcOffsetSec: number, region?: string): PlaceRef {
  return {
    id: `here-${lat.toFixed(2)}-${lon.toFixed(2)}`,
    name,
    region,
    lat,
    lon,
    elevationM: null,
    zone: { tz, fallbackOffsetSec: utcOffsetSec },
    terrain: "valley",
    coastal: false,
  };
}

/** Roughly inside the United States and its territories: where NWS alerts apply. */
export function inNwsCoverage(lat: number, lon: number): boolean {
  const conus = lat >= 24 && lat <= 50 && lon >= -125.5 && lon <= -66;
  const alaska = lat >= 51 && lat <= 72 && lon >= -180 && lon <= -129;
  const hawaii = lat >= 18 && lat <= 23 && lon >= -161 && lon <= -154;
  const pr = lat >= 17 && lat <= 19 && lon >= -68 && lon <= -64;
  return conus || alaska || hawaii || pr;
}
