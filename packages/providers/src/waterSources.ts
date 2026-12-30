/**
 * Water-quality sources. There is no universal real-time water-quality API, and
 * this module does not pretend there is. Oregon has an official status-page
 * link and a dated manual reference. Neither is a live current-status check.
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
  // The original reference date must not become a new fetch each time the app opens.
  const rec = blank(`oha-${place.id}`, OHA_PAGE_READ.readAt);
  rec.placeName = `Ocean beaches near ${place.name}`;
  if (!ohaInSeason(now, place)) {
    rec.status = "monitoring-unavailable";
    rec.coverageState = "seasonal-gap";
    rec.contaminantOrIndicator = "Outside the usual monitoring season; current sample status not checked";
    rec.originalActionText = `On the page read on December 23, 2026, OHA stated: ${OHA_PAGE_READ.statement} That dated reference does not establish today's monitoring or advisory status. Check the official status page before water contact.`;
    rec.lastSuccessfulCheck = OHA_PAGE_READ.readAt;
    return {
      coverage: "out-of-coverage",
      records: [rec],
      scope: "Oregon Health Authority beach monitoring",
      reason: `This date is outside the usual ${OHA_PAGE_READ.season} schedule. Current monitoring and advisories have not been checked; a seasonal gap is not a clean water result.`,
    };
  }
  // In season the page has to be read each time, and no feed is connected to do that.
  rec.status = "source-unavailable";
  rec.coverageState = "unknown";
  rec.originalActionText = "This date is within the usual monitoring season, but this app has no live connection to the status page. Check the Oregon Health Authority page before going in the water.";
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
