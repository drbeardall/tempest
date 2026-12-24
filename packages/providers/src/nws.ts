/**
 * National Weather Service alerts (api.weather.gov). Official US watches,
 * warnings and advisories for a point. Keyless and CORS-enabled.
 *
 * The issuer's text is kept verbatim and treated as untrusted data: it is shown
 * as plain text and is never interpreted or passed to a language model.
 */
import type { AlertSet, AlertSeverity, OfficialAlert, Provenance } from "../../core/src/model.ts";
import { ProviderError } from "./openMeteo.ts";

export function alertsUrl(lat: number, lon: number): string {
  return `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`;
}

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown, max = 8000): string => (typeof v === "string" ? v.slice(0, max) : "");
const time = (v: unknown): number | null => {
  if (typeof v !== "string") return null;
  const t = Date.parse(v);
  return Number.isNaN(t) ? null : t;
};

const SEVERITIES: AlertSeverity[] = ["Extreme", "Severe", "Moderate", "Minor", "Unknown"];

/** Strip control characters. Newlines are kept: NWS text is laid out with them. */
function clean(s: string): string {
  return s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

export function normalizeAlerts(raw: unknown, retrievedAt: number): AlertSet {
  if (!isRec(raw) || !Array.isArray(raw.features)) throw new ProviderError("nws", "response has no features array");
  const alerts: OfficialAlert[] = [];
  for (const f of raw.features) {
    if (!isRec(f) || !isRec(f.properties)) continue;
    const p = f.properties;
    // Tests, exercises and cancellations are not actionable alerts.
    if (str(p.status) && str(p.status) !== "Actual") continue;
    if (str(p.messageType) === "Cancel") continue;
    const event = clean(str(p.event, 120));
    if (!event) continue;
    const sev = str(p.severity) as AlertSeverity;
    const id = str(p.id, 200) || str(f.id, 200);
    alerts.push({
      id,
      event,
      headline: clean(str(p.headline, 400)),
      severity: SEVERITIES.includes(sev) ? sev : "Unknown",
      urgency: clean(str(p.urgency, 40)),
      certainty: clean(str(p.certainty, 40)),
      areaDesc: clean(str(p.areaDesc, 600)),
      sent: time(p.sent),
      onset: time(p.onset) ?? time(p.effective),
      ends: time(p.ends),
      expires: time(p.expires),
      description: clean(str(p.description)),
      instruction: clean(str(p.instruction, 4000)),
      senderName: clean(str(p.senderName, 120)) || "National Weather Service",
      url: /^https:\/\/api\.weather\.gov\//.test(str(p["@id"], 300)) ? str(p["@id"], 300) : null,
    });
  }
  const prov: Provenance = {
    sourceId: "nws", sourceName: "National Weather Service", kind: "official-notice", retrievedAt, issuedAt: time(raw.updated),
    url: "https://www.weather.gov/", representativeness: "Alerts whose area contains this point",
  };
  return { coverage: "available", alerts, scope: "NWS active alerts for this point", prov };
}

/** NWS covers the United States and its territories. Elsewhere this source is out of coverage, not empty. */
export function outOfCoverage(): AlertSet {
  return { coverage: "out-of-coverage", alerts: [], scope: "NWS alerts cover the United States only", prov: null, reason: "No official alert source is connected for this country. That is not the same as no alerts." };
}

export function unavailable(reason: string): AlertSet {
  return { coverage: "source-unavailable", alerts: [], scope: "NWS active alerts for this point", prov: null, reason };
}
