/**
 * Water-quality sources. There is no universal real-time water-quality API, and
 * this module does not pretend there is. The Oregon pilot reads one authority's
 * published status (Oregon Health Authority beach monitoring) by hand and says
 * so; everything else is reported as not connected.
 */
import type { PlaceRef, WaterAdvisory, WaterAdvisorySet } from "../../core/src/model.ts";
import { localParts } from "../../core/src/time.ts";

const OHA_URL = "https://www.oregon.gov/oha/ph/healthyenvironments/recreation/beachwaterquality/pages/status.aspx";

/** When the OHA status page was last read for this build, and what it said. */
export const OHA_PAGE_READ = {
  readAt: Date.UTC(2026, 11, 24, 2, 20),
  copyDated: "2026-11-09",
  statement: "The 2026 monitoring season has ended.",
  season: "mid-May to mid-September",
};

/** OHA monitors Oregon ocean beaches roughly May 15 to September 15. */
export function ohaInSeason(t: number, place: PlaceRef): boolean {
  const p = localParts(t, place.zone);
  const md = p.month * 100 + p.day;
  return md >= 515 && md <= 915;
}

function blank(id: string, fetchedAt: number): WaterAdvisory {
  return {
    id, sourceId: "oha-beach", issuingAuthority: "Oregon Health Authority, Beach Monitoring Program", jurisdiction: "Oregon",
    waterBodyOrUtilityId: "or-ocean-beaches", placeName: "Oregon ocean beaches", boundaryPrecision: "named-segment",
    hazardType: "recreational-bacteria", contaminantOrIndicator: null, status: "monitoring-unavailable", applicableActivities: [],
    affectedSpeciesOrPopulations: null, issuedAt: null, effectiveAt: null, updatedAt: null, expiresAt: null, rescindedAt: null,
    sampleCollectedAt: null, labReportedAt: null, sampleLocation: null, resultValue: null, resultUnit: null, thresholdBasis: null,
    originalActionText: "", sourceLink: OHA_URL, fetchedAt, lastSuccessfulCheck: null, monitoringSeason: OHA_PAGE_READ.season,
    coverageState: "unknown", extractionMethod: "page-read", parserVersion: "manual-2026-12-23", verificationState: "official",
  };
}

/**
 * Oregon ocean beach status. Out of season the program does not sample, so the
 * honest status is "monitoring unavailable", never "no advisory".
 */
export function oregonBeachStatus(place: PlaceRef, now: number): WaterAdvisorySet {
  const rec = blank(`oha-${place.id}`, now);
  rec.placeName = `Ocean beaches near ${place.name}`;
  if (!ohaInSeason(now, place)) {
    rec.status = "monitoring-unavailable";
    rec.coverageState = "seasonal-gap";
    rec.contaminantOrIndicator = "Not sampled outside the monitoring season";
    rec.originalActionText = `${OHA_PAGE_READ.statement} Beaches are listed as not monitored: swimming is at your own risk.`;
    rec.lastSuccessfulCheck = OHA_PAGE_READ.readAt;
    return {
      coverage: "out-of-coverage",
      records: [rec],
      scope: "Oregon Health Authority beach monitoring",
      reason: `Oregon's ocean beaches are sampled ${OHA_PAGE_READ.season}. Nobody is testing them now.`,
    };
  }
  // In season the page has to be read each time, and no feed is connected to do that.
  rec.status = "source-unavailable";
  rec.coverageState = "unknown";
  rec.originalActionText = "The monitoring season is under way, but this app has no live connection to the status page. Check the Oregon Health Authority page before going in the water.";
  return { coverage: "not-connected", records: [rec], scope: "Oregon Health Authority beach monitoring", reason: "No live feed for Oregon beach advisories is connected." };
}

export function waterNotConnected(place: PlaceRef): WaterAdvisorySet {
  return {
    coverage: "not-connected",
    records: [],
    scope: `Water quality near ${place.name}`,
    reason: "No water-quality source is connected for this place. That is a gap, not a clean result.",
  };
}

export function waterFor(place: PlaceRef, now: number): WaterAdvisorySet {
  if (place.coastal && place.region?.toLowerCase().includes("oregon")) return oregonBeachStatus(place, now);
  return waterNotConnected(place);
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
