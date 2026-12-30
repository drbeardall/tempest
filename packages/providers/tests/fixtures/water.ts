import type { WaterAdvisory } from "../../../core/src/model.ts";

function blank(id: string, fetchedAt: number): WaterAdvisory {
  return {
    id, sourceId: "oha-beach", issuingAuthority: "Oregon Health Authority, Beach Monitoring Program", jurisdiction: "Oregon",
    waterBodyOrUtilityId: "or-ocean-beaches", placeName: "Oregon ocean beaches", boundaryPrecision: "named-segment",
    hazardType: "recreational-bacteria", contaminantOrIndicator: null, status: "monitoring-unavailable", applicableActivities: [],
    affectedSpeciesOrPopulations: null, issuedAt: null, effectiveAt: null, updatedAt: null, expiresAt: null, rescindedAt: null,
    sampleCollectedAt: null, labReportedAt: null, sampleLocation: null, resultValue: null, resultUnit: null, thresholdBasis: null,
    originalActionText: "", sourceLink: null, fetchedAt, lastSuccessfulCheck: null, monitoringSeason: null,
    coverageState: "unknown", extractionMethod: "page-read", parserVersion: "manual-2026-12-23", verificationState: "official",
  };
}


/** Invented records for demo scenarios and tests. Always marked as demo. */
export function demoAdvisory(kind: "creek-bacteria" | "lake-hab" | "utility-do-not-drink" | "utility-boil" | "bay-shellfish" | "beach-bacteria", now: number): WaterAdvisory {
  const base = blank(`demo-${kind}`, now);
  base.sourceId = "demo";
  base.sourceLink = null;
  base.verificationState = "demo";
  base.extractionMethod = "demo";
  base.coverageState = "current";
  base.monitoringSeason = null;
  base.lastSuccessfulCheck = now - 25 * 60_000;
  base.issuedAt = now - 20 * 3_600_000;
  base.status = "active-advisory";
  switch (kind) {
    case "creek-bacteria":
      return { ...base, issuingAuthority: "Example County Health (demo)", jurisdiction: "Example County", waterBodyOrUtilityId: "demo-creek", placeName: "Midpoint creek crossing (demo)", contaminantOrIndicator: "Elevated E. coli", sampleCollectedAt: now - 44 * 3_600_000, originalActionText: "Avoid contact with the water. Do not drink it, even filtered.", applicableActivities: ["water-contact", "swallowing", "drinking", "pets"] };
    case "lake-hab":
      return { ...base, hazardType: "harmful-algal-bloom", issuingAuthority: "Example State Health Authority (demo)", waterBodyOrUtilityId: "demo-lake", placeName: "Example Lake (demo)", contaminantOrIndicator: "Cyanobacteria bloom, toxins above recreational value", sampleCollectedAt: now - 70 * 3_600_000, originalActionText: "Stay out of the water. Keep pets out. Do not drink lake water: boiling and camp filters do not remove the toxins." };
    case "utility-do-not-drink":
      return { ...base, hazardType: "do-not-drink", issuingAuthority: "Example Water District (demo)", boundaryPrecision: "service-area", waterBodyOrUtilityId: "demo-utility", placeName: "Example Water District service area (demo)", contaminantOrIndicator: "Fuel contamination under investigation", originalActionText: "Do not drink tap water. Do not boil it. Use bottled water for drinking and cooking." };
    case "utility-boil":
      return { ...base, hazardType: "boil-water", issuingAuthority: "Example Water District (demo)", boundaryPrecision: "service-area", waterBodyOrUtilityId: "demo-utility", placeName: "Example Water District service area (demo)", contaminantOrIndicator: "Loss of pressure; possible bacterial contamination", originalActionText: "Boil tap water for 1 minute before drinking or cooking, or use bottled water." };
    case "bay-shellfish":
      return { ...base, hazardType: "shellfish-harvest", issuingAuthority: "Example Dept. of Agriculture (demo)", waterBodyOrUtilityId: "demo-bay", placeName: "Example Bay (demo)", contaminantOrIndicator: "Domoic acid above the closure limit", affectedSpeciesOrPopulations: "Razor clams, mussels", originalActionText: "Recreational harvest of razor clams and mussels is closed. Crab harvest is open.", status: "closed-by-authority", applicableActivities: ["harvest"] };
    default:
      return { ...base, issuingAuthority: "Example State Health Authority (demo)", waterBodyOrUtilityId: "demo-beach", placeName: "Example Beach (demo)", contaminantOrIndicator: "Elevated enterococcus bacteria", sampleCollectedAt: now - 30 * 3_600_000, originalActionText: "Swimming and bathing are not recommended at this time. Avoid wading in nearby creeks and pools of water on the beach." };
  }
}
