/**
 * WaterQualityAdvisoryEngine (rule R-WATER-1).
 *
 * Ten advisory types, kept distinct. A swimming advisory is not a drinking-water
 * notice; a shellfish closure does not close the beach to walking. "No record
 * returned" is never shown as clean water: coverage and sample age are first-class.
 * The issuer's own action text is surfaced; the app never writes substitute
 * treatment instructions.
 */
import type { Action, Finding, WaterActivity, WaterAdvisory, WaterAdvisorySet, WaterHazardType, WaterStatus } from "./model.ts";
import { fmtAge, fmtDateTime } from "./time.ts";
import type { Zone } from "./time.ts";
import type { RefillStatus } from "./hydration.ts";

export const HAZARD_LABEL: Record<WaterHazardType, string> = {
  "recreational-bacteria": "Water-contact advisory",
  sewage: "Sewage or stormwater notice",
  "harmful-algal-bloom": "Harmful algal bloom advisory",
  "chemical-spill": "Chemical or fuel spill restriction",
  "boil-water": "Boil-water notice",
  "do-not-drink": "Do-not-drink notice",
  "do-not-use": "Do-not-use notice",
  "fish-consumption": "Fish-consumption advisory",
  "shellfish-harvest": "Shellfish harvest closure",
  "site-notice": "Site notice",
};

export const STATUS_LABEL: Record<WaterStatus, string> = {
  "active-advisory": "Active",
  "closed-by-authority": "Closed by authority",
  "rescinded-by-authority": "Rescinded by authority",
  "no-active-advisory-found": "No active advisory found in checked sources",
  "monitoring-unavailable": "Monitoring unavailable",
  "stale-unconfirmed": "Stale: not confirmed",
  "source-unavailable": "Source unavailable",
};

export const ACTIVITY_LABEL: Record<WaterActivity, string> = {
  "water-contact": "Swimming, wading and other water contact",
  swallowing: "Swallowing the water",
  drinking: "Drinking and cooking",
  harvest: "Harvesting fish or shellfish",
  pets: "Pets and livestock",
  "all-use": "All uses, including skin contact",
  "shore-walking": "Walking the shore",
};

/** What a notice type restricts by default when the issuer does not list activities. */
const DEFAULT_ACTIVITIES: Record<WaterHazardType, WaterActivity[]> = {
  "recreational-bacteria": ["water-contact", "swallowing"],
  sewage: ["water-contact", "swallowing", "pets"],
  "harmful-algal-bloom": ["water-contact", "swallowing", "pets", "drinking"],
  "chemical-spill": ["water-contact", "swallowing", "drinking", "pets"],
  "boil-water": ["drinking"],
  "do-not-drink": ["drinking"],
  "do-not-use": ["all-use"],
  "fish-consumption": ["harvest"],
  "shellfish-harvest": ["harvest"],
  "site-notice": [],
};

export function affectedActivities(a: WaterAdvisory): WaterActivity[] {
  return a.applicableActivities.length ? a.applicableActivities : DEFAULT_ACTIVITIES[a.hazardType];
}

export function isRestricting(status: WaterStatus): boolean {
  return status === "active-advisory" || status === "closed-by-authority";
}

export function isUnknown(status: WaterStatus): boolean {
  return status === "monitoring-unavailable" || status === "stale-unconfirmed" || status === "source-unavailable";
}

/** Does this record restrict this activity? `null` when the status is unknown. */
export function restricts(a: WaterAdvisory, activity: WaterActivity): boolean | null {
  if (isUnknown(a.status)) return null;
  if (!isRestricting(a.status)) return false;
  const acts = affectedActivities(a);
  if (acts.includes("all-use")) return true;
  return acts.includes(activity);
}

/** Treatment facts from CDC [S34] and Oregon DEQ [S39]: stated only to prevent a contradictory "filter and refill" plan. */
export function treatmentNote(a: WaterAdvisory): string | null {
  switch (a.hazardType) {
    case "boil-water":
      return "Boiling addresses germs: a rolling boil for 1 minute (3 minutes above 6,500 ft). Follow the issuer's instructions.";
    case "do-not-drink":
      return "Boiling does not make this water safe: the concern is a chemical or toxin, not germs.";
    case "do-not-use":
      return "No use at all, including washing. Boiling and filtering do not help.";
    case "harmful-algal-bloom":
      return "Boiling does not remove algal toxins, and camping filters are not a reliable answer. Do not refill here.";
    case "chemical-spill":
      return "Filters and boiling do not remove fuel or chemicals. Do not refill here.";
    case "recreational-bacteria":
    case "sewage":
      return "This is a contact advisory, not a statement about drinking water. Do not plan to refill here.";
    default:
      return null;
  }
}

/** Refill status implied by the records covering a refill's water body. */
export function refillStatusFrom(records: WaterAdvisory[]): { status: RefillStatus; note: string } | null {
  const restricting = records.find((r) => isRestricting(r.status) && r.hazardType !== "fish-consumption" && r.hazardType !== "shellfish-harvest");
  if (restricting) {
    return {
      status: restricting.status === "closed-by-authority" ? "closed" : "advisory",
      note: `${HAZARD_LABEL[restricting.hazardType]} from ${restricting.issuingAuthority}.`,
    };
  }
  const unknown = records.find((r) => isUnknown(r.status));
  if (unknown) return { status: "unverified", note: `${STATUS_LABEL[unknown.status]} (${unknown.issuingAuthority}).` };
  return null;
}

export interface WaterCard {
  id: string;
  tone: "danger" | "caution" | "unknown" | "neutral";
  /** e.g. "WATER-CONTACT ADVISORY — ACTIVE". In unknown states it never reads "safe". */
  headline: string;
  rows: { label: string; value: string }[];
  treatment: string | null;
  sourceLink: string | null;
  demo: boolean;
  unverified: boolean;
}

export function waterCard(a: WaterAdvisory, now: number, zone: Zone, planImpact: string | null): WaterCard {
  const unknown = isUnknown(a.status);
  const restricting = isRestricting(a.status);
  const headline = unknown
    ? "Current water-quality status unavailable"
    : `${HAZARD_LABEL[a.hazardType]} — ${STATUS_LABEL[a.status]}`;
  const acts = affectedActivities(a);
  const when = (t: number | null) => (t == null ? "Not supplied" : fmtDateTime(t, zone));
  const rows = [
    { label: "Area", value: a.placeName },
    { label: "Reason", value: a.contaminantOrIndicator ?? (unknown ? STATUS_LABEL[a.status] : "Not stated by the issuer") },
    { label: "Affected activities", value: acts.length ? acts.map((x) => ACTIVITY_LABEL[x]).join("; ") : unknown ? "Unknown" : "Not stated by the issuer" },
    { label: "Official action", value: a.originalActionText || "Not supplied" },
    { label: "Issued", value: when(a.issuedAt) },
    { label: "Latest sample", value: when(a.sampleCollectedAt) },
    { label: "Last source check", value: a.lastSuccessfulCheck == null ? "Never succeeded" : `${when(a.lastSuccessfulCheck)} (${fmtAge(a.lastSuccessfulCheck, now)})` },
    { label: "Monitoring coverage", value: a.coverageState === "current" ? "Current" : a.coverageState === "seasonal-gap" ? `Seasonal gap${a.monitoringSeason ? ` (monitored ${a.monitoringSeason})` : ""}` : "Unknown" },
  ];
  if (planImpact) rows.push({ label: "Plan impact", value: planImpact });
  rows.push({ label: "Source", value: a.issuingAuthority });
  return {
    id: a.id,
    tone: restricting ? (a.hazardType === "do-not-use" || a.hazardType === "do-not-drink" || a.status === "closed-by-authority" ? "danger" : "caution") : unknown ? "unknown" : "neutral",
    headline,
    rows,
    treatment: restricting ? treatmentNote(a) : null,
    sourceLink: a.sourceLink,
    demo: a.verificationState === "demo",
    unverified: a.verificationState === "unverified-user-report",
  };
}

/**
 * Merge a user report. It is labeled unverified and can add caution, but it can
 * never rescind or soften an official notice for the same water body.
 */
export function withUserReport(records: WaterAdvisory[], report: WaterAdvisory): WaterAdvisory[] {
  const tagged: WaterAdvisory = { ...report, verificationState: "unverified-user-report", extractionMethod: "user-report" };
  return [...records, tagged];
}

/** Effective records for decisions: an official restriction survives any conflicting user report. */
export function effectiveRecords(records: WaterAdvisory[]): WaterAdvisory[] {
  const official = records.filter((r) => r.verificationState !== "unverified-user-report");
  const reports = records.filter((r) => r.verificationState === "unverified-user-report");
  const kept = reports.filter((rep) => {
    const sameBody = official.filter((o) => o.waterBodyOrUtilityId === rep.waterBodyOrUtilityId);
    // A report saying "looks fine" cannot clear an official restriction.
    if (!isRestricting(rep.status) && sameBody.some((o) => isRestricting(o.status))) return false;
    return true;
  });
  return [...official, ...kept];
}

export function waterFinding(set: WaterAdvisorySet, activity: WaterActivity): Finding {
  const recs = effectiveRecords(set.records);
  const restricting = recs.filter((r) => restricts(r, activity) === true);
  const unknown = recs.filter((r) => isUnknown(r.status));
  if (restricting.length) {
    const r = restricting[0] as WaterAdvisory;
    const action: Action = r.hazardType === "do-not-use" || r.status === "closed-by-authority" ? "avoid" : "avoid";
    return {
      id: `water-${activity}`,
      dimension: "water",
      action,
      headline: `${HAZARD_LABEL[r.hazardType]} at ${r.placeName}`,
      detail: r.originalActionText || `${ACTIVITY_LABEL[activity]} is restricted here.`,
      trigger: `${r.issuingAuthority}: ${STATUS_LABEL[r.status].toLowerCase()}`,
      scope: `${ACTIVITY_LABEL[activity]} at ${r.placeName}. Other activities may not be restricted.`,
      evidence: [{ id: r.sourceId, label: r.issuingAuthority, kind: r.verificationState === "demo" ? "demo" : "official-notice", at: r.issuedAt }],
      missing: r.sampleCollectedAt == null ? ["Sample date (not supplied by the issuer)"] : [],
      ruleId: "R-WATER-1",
    };
  }
  if (set.coverage !== "available" || unknown.length || recs.length === 0) {
    const why =
      unknown[0]?.coverageState === "seasonal-gap"
        ? `Monitoring is seasonal${unknown[0].monitoringSeason ? ` (${unknown[0].monitoringSeason})` : ""} and is not running now.`
        : set.reason ?? "No water-quality source covers this place.";
    return {
      id: `water-${activity}`,
      dimension: "water",
      action: "cannot-assess",
      headline: "Current water-quality status unavailable",
      detail: `${why} The absence of an advisory is not a test result.`,
      trigger: "No current monitoring",
      scope: ACTIVITY_LABEL[activity],
      evidence: unknown[0] ? [{ id: unknown[0].sourceId, label: unknown[0].issuingAuthority, kind: "official-notice", at: unknown[0].lastSuccessfulCheck }] : [],
      missing: ["A current sample or advisory status"],
      ruleId: "R-WATER-1",
    };
  }
  return {
    id: `water-${activity}`,
    dimension: "water",
    action: "none",
    headline: "No active advisory found in checked sources",
    detail: `${set.scope}. This reflects what the issuers have posted, not a test taken today.`,
    trigger: "Checked sources list no active advisory",
    scope: ACTIVITY_LABEL[activity],
    evidence: recs.slice(0, 2).map((r) => ({ id: r.sourceId, label: r.issuingAuthority, kind: "official-notice" as const, at: r.lastSuccessfulCheck })),
    missing: [],
    ruleId: "R-WATER-1",
  };
}

export const RUNOFF_NOTE =
  "After heavy rain, stay out of water that looks cloudy, and away from pipes draining into it. Rain is a reason for caution, not a water test: follow local officials' guidance on how long to wait.";
