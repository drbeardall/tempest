"use client";

/** Bottom sheets: emergency help, place switcher, alert detail, the "why" behind an item, and field cards. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACTION_LABEL,
  CLINICAL_REVIEW_STATE,
  DIAGRAM_DARK,
  DIAGRAM_LIGHT,
  FIELD_CARDS,
  LOST_TELL_RESPONDERS,
  RULES,
  SAVED_PLACES,
  alertParts,
  alertState,
  bearingDiagram,
  coldWaterDiagram,
  coolingPointsDiagram,
  eventMeta,
  evidence,
  fieldCard,
  fifteenDiagram,
  fmtAlertSpan,
  fmtCoord,
  fmtDateTime,
  fmtGlucose,
  fmtTemp,
  layersDiagram,
  lifeJacketDiagram,
  lightningShelterDiagram,
  positionSummary,
  ripCurrentDiagram,
  sneakerWaveDiagram,
  whistleDiagram,
} from "./core.ts";
import type { Diagram, FieldCard, Finding, GearItem, OfficialAlert, RuleId } from "./core.ts";
import { ActionTag, Button, Figure, KeyValue, List, PicCard, Row, Sheet, Sources, ToneTag } from "./kit.tsx";
import { useStore } from "./store.tsx";
import { Icon } from "./svg.tsx";
import { searchNavigationPlaces } from "./navigation/places.ts";
import type { NavigationPlace } from "./navigation/places.ts";

/* ───────── diagrams by id ───────── */

export function useDiagram(id: FieldCard["diagram"] | undefined): Diagram | null {
  const { theme, world, saved } = useStore();
  const units = saved.prefs.units;
  const airC = world.weather?.current.tempC ?? null;
  const seaC = world.marine?.current.seaTempC ?? null;
  const gUnit = saved.prefs.glucoseUnit;
  return useMemo(() => {
    const p = theme === "dark" ? DIAGRAM_DARK : DIAGRAM_LIGHT;
    switch (id) {
      case "rip-current":
        return ripCurrentDiagram(p);
      case "sneaker-wave":
        return sneakerWaveDiagram(p);
      case "lightning-shelter":
        return lightningShelterDiagram(p);
      case "cooling-points":
        return coolingPointsDiagram(p);
      case "life-jacket":
        return lifeJacketDiagram(p);
      case "cold-water":
        return airC != null && seaC != null ? coldWaterDiagram(p, `Air ${fmtTemp(airC, units, true)}`, `Water ${fmtTemp(seaC, units, true)}`) : coldWaterDiagram(p, "Air: warm", "Water: cold");
      case "whistle":
        return whistleDiagram(p);
      case "fifteen":
        return fifteenDiagram(p, fmtGlucose(70, gUnit));
      case "layers":
        return layersDiagram(p);
      case "bearing":
        return bearingDiagram(p);
      default:
        return null;
    }
  }, [id, theme, airC, seaC, units, gUnit]);
}

export function CardBody({ card }: { card: FieldCard }) {
  const diagram = useDiagram(card.diagram);
  return (
    <div className="vy-card-body">
      <p className="vy-lead">{card.summary}</p>
      {card.call911 ? (
        <a className="vy-btn vy-btn-danger vy-btn-full" href="tel:911">
          <Icon name="phone" size={18} />
          Call 911
        </a>
      ) : null}
      {card.sections.map((s) => (
        <section key={s.heading}>
          <h3>{s.heading}</h3>
          <List items={s.items} ordered={s.ordered} />
        </section>
      ))}
      {diagram ? <Figure diagram={diagram} /> : null}
      {card.notes.map((n) => (
        <p className="vy-note" key={n}>
          {n}
        </p>
      ))}
      <p className="vy-hint">
        General public-health guidance, not a diagnosis. {CLINICAL_REVIEW_STATE === "development-only: not clinically reviewed" ? "This card has not been reviewed by a clinician." : ""}
      </p>
      <Sources ids={card.sourceIds} />
    </div>
  );
}

/* ───────── Help ───────── */

const HELP_CARDS = ["heat-stroke", "stroke", "heart-attack", "low-glucose", "hypothermia", "rip-current", "lightning", "lost"];

export function HelpSheet() {
  const { close, open, fix, locate, locating, locateError, host, place, world, saved } = useStore();
  const pos = positionSummary(fix, world.now);
  return (
    <Sheet title="Emergency help" onClose={close} tone="danger">
      <a className="vy-btn vy-btn-danger vy-btn-full vy-btn-xl" href="tel:911">
        <Icon name="phone" size={22} />
        Call 911
      </a>
      <p className="vy-hint">Veyentra can&apos;t place the call for you, and it can&apos;t confirm that help is coming. If the button does nothing here, dial 911 on your phone.</p>

      <h3>Where you are</h3>
      {fix ? (
        <div className="vy-coords">
          <strong>{fmtCoord(fix.lat, fix.lon, saved.settings.coordFormat)}</strong>
          <span>{pos.text}</span>
          {!pos.reliable ? <span>Treat this as approximate. Say what you can see around you too.</span> : null}
        </div>
      ) : (
        <p className="vy-note">
          No position has been taken. {host.locate ? "Tap below to ask this device for one." : host.noLocateReason}
          {place.id !== "here" ? ` The forecast shown is for ${place.name}, which may not be where you are.` : ""}
        </p>
      )}
      {host.locate ? (
        <Button icon="pin" onClick={() => void locate()} disabled={locating}>
          {locating ? "Getting position…" : fix ? "Update my position" : "Get my position"}
        </Button>
      ) : null}
      {locateError ? <p className="vy-note">{locateError}</p> : null}

      <h3>Tell the dispatcher</h3>
      <List items={LOST_TELL_RESPONDERS} />

      <h3>What to do while you wait</h3>
      <div className="vy-cardgrid">
        {HELP_CARDS.map((id) => {
          const c = fieldCard(id);
          return c ? (
            <button key={id} type="button" className="vy-cardlink" onClick={() => open({ kind: "card", id })}>
              <Icon name={c.icon} size={22} />
              {c.title}
            </button>
          ) : null;
        })}
      </div>

      <h3>Other lines</h3>
      <div className="vy-ledger">
        <Row icon="phone" title="988 Suicide & Crisis Lifeline" detail="Call or text 988, any time (United States)." trailing={<a href="tel:988">988</a>} />
        <Row icon="phone" title="Poison Control" detail="For a poisoning or a toxic exposure, including algae-bloom water." trailing={<a href="tel:18002221222">1-800-222-1222</a>} />
      </div>
    </Sheet>
  );
}

/* ───────── Places ───────── */

export function PlaceSheet() {
  const { close, saved, patch, host, goToMyLocation, locating, locateError } = useStore();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<NavigationPlace[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const search = useRef<AbortController | null>(null);
  useEffect(() => () => search.current?.abort(), []);
  const pick = (placeId: "canby" | "newport") => {
    patch({ placeId, scenario: null });
    close();
  };
  const find = async () => {
    if (!host.fetch) return;
    search.current?.abort();
    const controller = new AbortController();
    search.current = controller;
    setSearching(true); setMessage(null); setResults([]);
    try {
      const found = await searchNavigationPlaces(query, host.fetch, controller.signal);
      if (controller.signal.aborted) return;
      setResults(found);
      if (!found.length) setMessage("No matching city or postcode. Try a nearby city.");
    } catch (error) {
      if (!controller.signal.aborted) setMessage(error instanceof Error ? error.message : "Place search is unavailable.");
    } finally { if (!controller.signal.aborted) setSearching(false); }
  };
  return (
    <Sheet title="Places" onClose={close}>
      <p className="vy-hint">Choose where the forecast applies. Provider coverage varies by country. A saved place is not a current GPS fix.</p>
      {host.fetch ? (
        <form className="vy-fields vy-fields-form" onSubmit={(e) => { e.preventDefault(); void find(); }}>
          <label className="vy-field">City or postcode
            <span className="vy-input"><input type="search" value={query} onChange={(e) => setQuery(e.target.value)} minLength={2} maxLength={100} placeholder="Search a city" /></span>
          </label>
          <Button type="submit" icon="search" disabled={searching}>{searching ? "Searching…" : "Find forecast place"}</Button>
        </form>
      ) : null}
      {message ? <p className="vy-note" role="status">{message}</p> : null}
      {results.length ? <div className="vy-ledger">{results.map((p) => <Row key={p.id} icon="pin" title={p.label} detail={p.detail} onClick={() => {
        patch({ placeId: "here", here: { id: p.id, name: p.label, region: p.detail, lat: p.lat, lon: p.lon, zone: { tz: p.zone ?? "UTC", fallbackOffsetSec: 0 }, terrain: "city" }, scenario: null });
        close();
      }} />)}</div> : null}
      <div className="vy-pics">
        {SAVED_PLACES.map((p) => (
          <PicCard key={p.id} scene={p.coastal ? "wave-curl" : "hiker-ridge"} title={`${p.name}, ${p.region}`} detail="Request current forecast, alerts and air" on={saved.placeId === p.id} onLabel="Showing" onClick={() => pick(p.id as "canby" | "newport")} />
        ))}
      </div>
      <div className="vy-ledger">
        {host.locate ? (
          <Row icon="navigate" title="Where I am now" detail={locating ? "Asking this device for a position…" : "Uses one position fix. Coordinates are sent to the weather sources, rounded to about 10 meters."} onClick={() => { if (!locating) void goToMyLocation(); }} />
        ) : <Row icon="navigate" title="Where I am now" detail={host.noLocateReason} />}
      </div>
      {locateError ? <p className="vy-note" role="alert">{locateError}</p> : null}
      {saved.placeId === "here" && saved.here ? <p className="vy-note">Selected: {saved.here.name}. Close this sheet to see its forecast.</p> : null}
    </Sheet>
  );
}

/* ───────── Alert detail ───────── */

export function AlertBody({ alert }: { alert: OfficialAlert }) {
  const { world, place } = useStore();
  const meta = eventMeta(alert.event);
  const parts = alertParts(alert.description);
  const state = alertState(alert, world.now);
  return (
    <div className="vy-alert-body">
      <p className="vy-lead">
        <ToneTag tone={state === "active" ? (alert.severity === "Severe" || alert.severity === "Extreme" ? "danger" : "caution") : "unknown"} icon={state === "active" ? "alert" : "clock"}>
          {state === "active" ? "In effect now" : state === "upcoming" ? "Not yet in effect" : "Ended"}
        </ToneTag>{" "}
        {fmtAlertSpan(alert, world)}
      </p>
      <KeyValue
        rows={[
          { label: "Applies to", value: meta.scope },
          { label: "Area", value: alert.areaDesc || "Not stated" },
          { label: "Severity", value: `${alert.severity} · ${alert.urgency} · ${alert.certainty}` },
          { label: "Issued by", value: alert.senderName || "Not stated" },
          ...(alert.sent != null ? [{ label: "Issued", value: fmtDateTime(alert.sent, place.zone) }] : []),
        ]}
      />
      {parts.map((p) => (
        <section key={p.label + p.text.slice(0, 12)}>
          <h3>{p.label}</h3>
          <p>{p.text}</p>
        </section>
      ))}
      {alert.instruction ? (
        <section>
          <h3>What the issuer says to do</h3>
          <p>{alert.instruction}</p>
        </section>
      ) : null}
      <p className="vy-hint">The words above are the issuer&apos;s own, shown unchanged. Veyentra does not interpret, soften or add to an official warning.</p>
      {alert.url ? (
        <a className="vy-link" href={alert.url} target="_blank" rel="noreferrer noopener">
          <Icon name="external" size={14} />
          Open the official notice
        </a>
      ) : null}
    </div>
  );
}

/* ───────── Why: gear item and finding ───────── */

function ItemBody({ item }: { item: GearItem }) {
  const cls: Record<GearItem["cls"], string> = { wear: "Wear", carry: "Carry", optional: "Optional", "not-suitable": "Not suitable right now", "not-needed": "Not needed" };
  return (
    <div>
      <p className="vy-lead">
        <ToneTag tone={item.cls === "not-suitable" ? "caution" : item.cls === "not-needed" ? "unknown" : "notice"} icon={item.icon}>
          {cls[item.cls]}
        </ToneTag>
      </p>
      <p>{item.reason}</p>
      <KeyValue
        rows={[
          { label: "Basis", value: item.basis === "guidance" ? "Published guidance" : "A rule of thumb in this app (heuristic), not a medical or safety standard" },
          ...(item.critical ? [{ label: "Priority", value: "Leaving this out triggers a plan review" }] : []),
        ]}
      />
      <Sources ids={item.sourceIds} />
    </div>
  );
}

function FindingBody({ finding }: { finding: Finding }) {
  const rule = RULES[finding.ruleId as RuleId] as { title?: string; kind?: string; summary?: string } | undefined;
  return (
    <div>
      <p className="vy-lead">
        <ActionTag action={finding.action} />
      </p>
      <p>{finding.detail}</p>
      <KeyValue
        rows={[
          { label: "What set this off", value: finding.trigger },
          { label: "Applies to", value: finding.scope },
          { label: "Action", value: ACTION_LABEL[finding.action] },
          ...(finding.missing.length ? [{ label: "Not available", value: finding.missing.join(", ") }] : []),
          { label: "Rule", value: rule?.title ? `${finding.ruleId}: ${rule.title}` : finding.ruleId },
        ]}
      />
      {finding.evidence.length ? (
        <>
          <h3>Based on</h3>
          <ul className="vy-list">
            {finding.evidence.map((e) => (
              <li key={e.id + e.label}>
                {e.label} <span className="vy-muted">({e.kind === "guidance" ? "published guidance" : e.kind === "heuristic" ? "rule of thumb" : e.kind.replace("-", " ")})</span>
              </li>
            ))}
          </ul>
          <Sources ids={finding.evidence.map((e) => e.id)} />
        </>
      ) : null}
    </div>
  );
}

function EvidenceBody({ ids }: { ids: string[] }) {
  return (
    <div className="vy-evidence">
      {ids.map((id) => {
        const e = evidence(id);
        if (!e) return null;
        return (
          <article key={id}>
            <h3>
              {e.title} <span className="vy-muted">{e.id}</span>
            </h3>
            <p className="vy-muted">{e.publisher}</p>
            <p>{e.supports}</p>
            {e.limits ? <p className="vy-note">Limits: {e.limits}</p> : null}
            <p className="vy-hint">{e.checked ? `Read against the source on ${e.checked}.` : "Listed in the specification. Not yet read against the source by this build."}</p>
            <a className="vy-link" href={e.url} target="_blank" rel="noreferrer noopener">
              <Icon name="external" size={14} />
              {e.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
            </a>
          </article>
        );
      })}
    </div>
  );
}

export function Sheets() {
  const { sheet, close } = useStore();
  if (!sheet) return null;
  switch (sheet.kind) {
    case "help":
      return <HelpSheet />;
    case "place":
      return <PlaceSheet />;
    case "alert":
      return (
        <Sheet title={sheet.alert.event} onClose={close} tone={sheet.alert.severity === "Severe" || sheet.alert.severity === "Extreme" ? "danger" : "caution"}>
          <AlertBody alert={sheet.alert} />
        </Sheet>
      );
    case "item":
      return (
        <Sheet title={sheet.item.label} onClose={close}>
          <ItemBody item={sheet.item} />
        </Sheet>
      );
    case "finding":
      return (
        <Sheet title={sheet.finding.headline} onClose={close}>
          <FindingBody finding={sheet.finding} />
        </Sheet>
      );
    case "evidence":
      return (
        <Sheet title={sheet.title} onClose={close}>
          <EvidenceBody ids={sheet.ids} />
        </Sheet>
      );
    case "card": {
      const card = fieldCard(sheet.id);
      if (!card) return null;
      return (
        <Sheet title={card.title} onClose={close} tone={card.call911 ? "danger" : undefined}>
          <CardBody card={card} />
        </Sheet>
      );
    }
    default:
      return null;
  }
}

export function CardLibrary({ groups }: { groups?: FieldCard["group"][] }) {
  const { open } = useStore();
  const all = groups ? FIELD_CARDS.filter((c) => groups.includes(c.group)) : FIELD_CARDS;
  const names = [...new Set(all.map((c) => c.group))];
  return (
    <div className="vy-library">
      {names.map((g) => (
        <div key={g}>
          <h3>{g}</h3>
          <div className="vy-cardgrid">
            {all
              .filter((c) => c.group === g)
              .map((c) => (
                <button key={c.id} type="button" className="vy-cardlink" onClick={() => open({ kind: "card", id: c.id })}>
                  <Icon name={c.icon} size={22} />
                  {c.title}
                </button>
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function NotLiveNote({ children }: { children?: React.ReactNode }) {
  const { today } = useStore();
  if (!today.clockNote) return null;
  return (
    <p className="vy-strip" role="note">
      <Icon name="clock" size={17} />
      <span>
        <strong>Check data time.</strong> {today.clockNote}
        {children}
      </span>
    </p>
  );
}
