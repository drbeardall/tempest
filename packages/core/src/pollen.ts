/** Pollen concentrations remain species-specific model values, never an allergy diagnosis. */
import { POLLEN_SPECIES } from "./model.ts";
import type { PollenPoint, PollenSnapshot, PollenSpecies } from "./model.ts";

export const POLLEN_LABELS: Record<PollenSpecies, string> = {
  alder: "Alder", birch: "Birch", grass: "Grass", mugwort: "Mugwort", olive: "Olive", ragweed: "Ragweed",
};

/** A point is usable only for its represented hour; a nearby future value is not 'now'. */
export function pollenAt(snapshot: PollenSnapshot | null | undefined, at: number): PollenPoint | null {
  if (!snapshot || !Number.isFinite(at)) return null;
  return snapshot.hourly.find((point) => point.t <= at && at < point.t + 3_600_000) ?? null;
}

export function pollenHasValues(point: PollenPoint | null | undefined): boolean {
  return !!point && POLLEN_SPECIES.some((s) => point.concentrations[s] != null);
}

export function pollenRows(snapshot: PollenSnapshot | null | undefined, at: number) {
  const point = pollenAt(snapshot, at);
  return POLLEN_SPECIES.map((species) => ({ species, label: POLLEN_LABELS[species], value: point?.concentrations[species] ?? null, unit: "grains/m³" as const }));
}
