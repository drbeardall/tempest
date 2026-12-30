"use client";

/**
 * Guard: hazards, each on its own terms. Official alerts in the issuer's words,
 * air, coast, water quality and the home. Nothing here is combined into a score
 * and a missing source is always shown as missing.
 */
import { useMemo } from "react";
import {
  HOUR,
  RESPIRATOR_LIMITS,
  RUNOFF_NOTE,
  SENSITIVE_GROUPS,
  SMOKE_CONTEXT,
  alertState,
  alertTray,
  aqiCategory,
  coastPanels,
  coastalAlerts,
  effectiveRecords,
  eventMeta,
  fmtAlertSpan,
  fmtClock,
  homeReadiness,
  relativeDay,
  sortAlerts,
  sourceLine,
  sumOf,
  waterCard,
  waterFinding,
  hoursBetween,
} from "../core.ts";
import type { AqiCategory, CoastPanel } from "../core.ts";
import { AqiScale, LineChart, tideCurve } from "../charts.tsx";
import { ACTION_TONE, ActionTag, Callout, KeyValue, List, Scene, Section, SourceNote, Sources, Toggle, ToneTag } from "../kit.tsx";
import type { Tone } from "../kit.tsx";
import { AlertBody, CardLibrary, NotLiveNote, useDiagram } from "../sheets.tsx";
import { useStore } from "../store.tsx";
import { Figure } from "../kit.tsx";
import { Icon } from "../svg.tsx";
import { PollenPanel } from "../DataPower.tsx";
import "../reference-panels.css";

const AQI_TONE: Record<AqiCategory["tone"], Tone> = { ok: "neutral", notice: "notice", caution: "caution", warning: "danger", danger: "danger" };

function Alerts() {
  const { world, place } = useStore();
  const tray = alertTray(world.alerts, world.now);
  const list = sortAlerts(world.alerts.alerts, world.now).filter((a) => alertState(a, world.now) !== "ended");
  const prov = world.alerts.prov;
  return (
    <Section title="Official alerts">
      {list.length === 0 ? (
        <Callout tone={tray.level === "unknown" ? "unknown" : "neutral"} icon={tray.level === "unknown" ? "info" : "check"} title={tray.headline}>
          <p>{tray.detail}</p>
        </Callout>
      ) : (
        <div className="vy-alerts">
          {list.map((a, i) => {
            const meta = eventMeta(a.event);
            const severe = a.severity === "Severe" || a.severity === "Extreme";
            return (
              <details key={a.id} className={`vy-alert vy-tone-${severe ? "danger" : "caution"}`} open={i === 0}>
                <summary>
                  <Icon name={meta.icon} size={22} />
                  <span>
                    <strong>{a.event}</strong>
                    <small>{fmtAlertSpan(a, world)}</small>
                  </span>
                  <Icon name="chevron-down" size={18} className="vy-alert-chev" />
                </summary>
                <AlertBody alert={a} />
              </details>
            );
          })}
          {tray.stale ? <p className="vy-note">{tray.detail}</p> : null}
        </div>
      )}
      {prov ? <SourceNote text={`${sourceLine(prov, world.now, place.zone).text} · ${world.alerts.scope}`} state={sourceLine(prov, world.now, place.zone).state} /> : <SourceNote text={world.alerts.reason ?? "No alert source answered."} state="stale" />}
      <p className="vy-hint">Alerts are checked for one point. A warning for the next county, the pass you are driving over or the beach you are heading to may not appear here.</p>
    </Section>
  );
}

function Air() {
  const { world, place, saved, setPrefs, open } = useStore();
  const air = world.air;
  const aqi = air?.current.usAqi ?? null;
  const cat = aqi != null ? aqiCategory(aqi) : null;
  const sensitive = saved.prefs.airSensitive;
  const points = useMemo(() => (air ? air.hourly.filter((p) => p.t >= world.now - HOUR && p.t <= world.now + 48 * HOUR).map((p) => ({ t: p.t, v: p.usAqi })) : []), [air, world.now]);
  const peak = points.reduce<{ t: number; v: number } | null>((best, p) => (p.v != null && (!best || p.v > best.v) ? { t: p.t, v: p.v } : best), null);
  const src = air ? sourceLine(air.prov, world.now, place.zone) : null;
  const smoky = world.alerts.alerts.some((a) => /smoke/i.test(a.event));
  return (
    <Section title="Air" banner={(aqi != null && aqi > 100) || smoky ? "smoke-forest" : undefined} aside={cat ? <ActionTag action={sensitive ? cat.sensitiveAction : cat.generalAction} /> : <ActionTag action="cannot-assess" />}>
      {air && aqi != null && cat ? (
        <>
          <div className="vy-figure-num">
            <span>US AQI now{air.prov.kind === "model" ? ", modeled" : ""}</span>
            <strong>{Math.round(aqi)}</strong>
            <small>
              <ToneTag tone={AQI_TONE[cat.tone]}>{cat.label}</ToneTag>
            </small>
          </div>
          <AqiScale aqi={aqi} />
          <p>{sensitive ? cat.sensitive : cat.general}</p>
          <KeyValue
            rows={[
              { label: "Fine particles", value: air.current.pm25 != null ? `PM2.5 ${air.current.pm25} µg/m³` : "Not reported" },
              ...(peak && peak.v > aqi + 10 ? [{ label: "Peak ahead", value: `AQI ${Math.round(peak.v)} (${aqiCategory(peak.v).label}), ${relativeDay(peak.t, world.now, place.zone).toLowerCase()} around ${fmtClock(peak.t, place.zone)}` }] : []),
              { label: "What this is", value: air.prov.kind === "model" ? "A model estimate for the area. It is not a reading from a monitor near you, and it can miss local smoke." : "Reported by the source." },
            ]}
          />
          {points.filter((p) => p.v != null).length > 3 ? <LineChart points={points} zone={place.zone} now={world.now} label="US AQI, next 48 hours" unit="AQI" format={(v) => String(Math.round(v))} yMin={0} refs={peak && peak.v > 80 ? [{ v: 100, label: "Above 100: unhealthy for sensitive groups" }] : []} /> : null}
        </>
      ) : (
        <Callout tone="unknown" icon="info" title="Air quality unavailable">
          <p>{world.airCoverage === "missing" ? "No air-quality data was recorded for this place." : "The air-quality source did not answer."} Unknown is not good air. If you can see or smell smoke, treat the air as poor.</p>
        </Callout>
      )}
      <Toggle label="I am in a sensitive group" detail={SENSITIVE_GROUPS} checked={sensitive} onChange={(airSensitive) => setPrefs({ airSensitive })} />
      {aqi != null && aqi > 100 ? (
        <>
          <h3>If you wear a mask</h3>
          <List items={RESPIRATOR_LIMITS} />
        </>
      ) : null}
      <p className="vy-note">{SMOKE_CONTEXT}</p>
      {src ? <SourceNote text={src.text} state={src.state} /> : null}
      <div className="vy-callout-actions">
        <button type="button" className="vy-link" onClick={() => open({ kind: "card", id: "smoke" })}>
          <Icon name="smoke" size={14} />
          Wildfire smoke card
        </button>
        <Sources ids={["S47", "S55", "S14", "S15"]} />
      </div>
    </Section>
  );
}

function Panel({ panel }: { panel: CoastPanel }) {
  return (
    <article className="vy-panel">
      <header>
        <div>
          <h3>{panel.title}</h3>
          <p className="vy-hint">{panel.basis}</p>
        </div>
        <ActionTag action={panel.action} />
      </header>
      <p className="vy-panel-head">{panel.headline}</p>
      {panel.lines.length ? <List items={panel.lines} /> : null}
      {panel.missing.length ? <p className="vy-note">Not available: {panel.missing.join(", ")}.</p> : null}
      <Sources ids={panel.sourceIds} />
    </article>
  );
}

function Coast() {
  const { world, place, saved } = useStore();
  const panels = useMemo(() => coastPanels(world, saved.prefs), [world, saved.prefs]);
  const sneaker = useDiagram("sneaker-wave");
  const rip = useDiagram("rip-current");
  const cold = useDiagram("cold-water");
  const tides = world.tides;
  // the grey surf picture when the sea is up or an official surf or wind statement is out
  const rough = (world.marine?.current.waveHeightM ?? 0) >= 2.5 || world.alerts.alerts.some((a) => /surf|wind|flood|gale|storm/i.test(a.event));
  const from = world.now - 2 * HOUR;
  const to = world.now + 46 * HOUR;
  const curve = useMemo(() => (tides ? tideCurve(tides, from, to) : []), [tides, from, to]);
  const marks = tides ? tides.events.filter((e) => e.t > from + HOUR && e.t < to - HOUR).map((e) => ({ t: e.t, v: e.heightFt, label: `${e.type === "H" ? "High" : "Low"} ${e.heightFt.toFixed(1)}` })) : [];
  const flood = coastalAlerts(world.alerts.alerts).find((a) => eventMeta(a.event).domain === "flood" && a.onset != null && a.ends != null);
  if (!place.coastal) return null;
  return (
    <Section title="Coast" banner={rough ? "wave-rocks" : "wave-curl"} lead="Six separate things: official statements, offshore waves, tides, cold water, rip currents and sneaker waves. A calm reading in one says nothing about the others.">
      {panels.map((p) => (
        <div key={p.id}>
          <Panel panel={p} />
          {p.id === "tides" && tides && curve.filter((c) => c.v != null).length > 4 ? (
            <>
              <LineChart
                points={curve}
                zone={place.zone}
                now={world.now}
                label={`Predicted tide at ${tides.stationName}`}
                unit={`ft above ${tides.datum}`}
                format={(v) => v.toFixed(1)}
                marks={marks}
                height={190}
                band={flood && flood.onset != null && flood.ends != null ? { from: flood.onset, to: flood.ends, label: `${flood.event} window` } : null}
              />
              <p className="vy-hint">Astronomical prediction for the station, drawn between its published highs and lows. Wind, surf and river flow push real water higher. A falling tide can still strand you.</p>
            </>
          ) : null}
          {p.id === "sneaker" && sneaker ? <Figure diagram={sneaker} /> : null}
          {p.id === "rip" && rip ? <Figure diagram={rip} /> : null}
          {p.id === "cold-water" && cold ? <Figure diagram={cold} /> : null}
        </div>
      ))}
    </Section>
  );
}

function Water() {
  const { world, place } = useStore();
  const records = effectiveRecords(world.water.records);
  const finding = waterFinding(world.water, "water-contact");
  const rainMm = world.weather ? sumOf(hoursBetween(world.weather, world.now - 6 * HOUR, world.now + 24 * HOUR), (h) => h.precipMm) : null;
  return (
    <Section title="Water quality" aside={<ActionTag action={finding.action} />}>
      {records.length ? (
        records.map((a) => {
          const card = waterCard(a, world.now, place.zone, a.hazardType === "recreational-bacteria" || a.hazardType === "harmful-algal-bloom" ? "A source under this record is not counted as a refill in Plan." : null);
          const tone: Tone = card.tone === "neutral" ? "neutral" : card.tone;
          return (
            <article key={card.id} className={`vy-watercard vy-tone-${tone}`}>
              <header>
                <Icon name={card.tone === "danger" || card.tone === "caution" ? "alert" : "info"} size={22} />
                <h3>{card.headline}</h3>
              </header>
              <div className="vy-watercard-tags">

                {card.unverified ? <ToneTag tone="unknown" icon="user">Your own report, not verified</ToneTag> : null}
              </div>
              <KeyValue rows={card.rows} />
              {card.treatment ? <p className="vy-note">{card.treatment}</p> : null}
              {card.sourceLink ? (
                <a className="vy-link" href={card.sourceLink} target="_blank" rel="noreferrer noopener">
                  <Icon name="external" size={14} />
                  Open the source
                </a>
              ) : null}
            </article>
          );
        })
      ) : (
        <Callout tone={ACTION_TONE[finding.action]} icon="drop" title={finding.headline}>
          <p>{finding.detail}</p>
        </Callout>
      )}
      <KeyValue rows={[{ label: "Checked", value: world.water.scope }, ...(world.water.reason ? [{ label: "Why", value: world.water.reason }] : [])]} />
      {rainMm != null && rainMm >= 10 ? <p className="vy-note">{RUNOFF_NOTE}</p> : null}
      <p className="vy-hint">No record is not a clean bill of health: most water is not tested most days. Swimming, drinking, pets and shellfish each have their own advisories from different agencies.</p>
      <Sources ids={["S32", "S33", "S34", "S36"]} />
    </Section>
  );
}

function Home() {
  const { world, saved } = useStore();
  const tasks = useMemo(() => homeReadiness(world, saved.prefs), [world, saved.prefs]);
  return (
    <Section title="At home" lead="Things the forecast suggests doing around the house before the weather arrives.">
      {tasks.length ? (
        <div className="vy-ledger">
          {tasks.map((t) => (
            <details key={t.id} className="vy-task">
              <summary>
                <span className="vy-row-icon">
                  <Icon name={t.icon} size={22} />
                </span>
                <span className="vy-row-body">
                  <span className="vy-row-title">{t.title}</span>
                  <span className="vy-row-detail">
                    {t.when} · {t.trigger}
                  </span>
                </span>
                <Icon name="chevron-down" size={18} className="vy-alert-chev" />
              </summary>
              <List items={t.steps} />
              <Sources ids={t.sourceIds} />
            </details>
          ))}
        </div>
      ) : (
        <p className="vy-muted">{world.weather ? "Nothing in the next two days calls for preparation at home." : "No forecast, so nothing can be suggested."}</p>
      )}
    </Section>
  );
}

function LocalAwareness() {
  const { place } = useStore();
  return <Section title="Traffic & situational awareness" lead={`Check the sources that apply to ${place.name} and to the whole journey.`}>
    <div className="vy-awareness-grid">
      <article className="vy-panel"><header><h3><Icon name="car" size={22} /> Traffic & closures</h3><ToneTag tone="unknown">Official link</ToneTag></header><p>Use the road authority for current incidents and closures. The TripCheck data API requires an access key; this build does not report live congestion or delay estimates.</p><a className="vy-link" href="https://www.tripcheck.com/" target="_blank" rel="noreferrer">Open Oregon TripCheck</a></article>
      <article className="vy-panel"><header><h3><Icon name="shield" size={22} /> Public safety context</h3><ToneTag tone="unknown">Historical</ToneTag></header><p>Portland’s reported-crime dashboard describes recorded incidents within Portland. Reporting delays, geography and missing reports prevent a reliable personal-danger prediction for your route.</p><a className="vy-link" href="https://www.portland.gov/police/open-data/reported-crime-data" target="_blank" rel="noreferrer">Open Portland historical reports</a></article>
    </div>
    <Callout tone="notice" icon="headphones" title="Keep your attention available"><p>Pause audio before crossing roads or railways. Veyentra does not detect trains, vehicles or threats from microphone recordings or phone vibrations. Reflective gear, a light and visibility help; confirm that drivers have seen you.</p></Callout>
    <p className="vy-hint">These links open external sources. No live crime feed, incident routing score or emergency monitoring service is connected. Source coverage is listed in Data & Power.</p>
  </Section>;
}

function GuardOverview() {
  const { world, place, saved, open } = useStore();
  const aqi = world.air?.current.usAqi ?? null;
  const cat = aqi == null ? null : aqiCategory(aqi);
  const src = world.air ? sourceLine(world.air.prov, world.now, place.zone) : null;
  const retained = world.air != null && world.airCoverage !== "available";
  const wave = world.marine?.current.waveHeightM ?? null;
  const marineRetained = world.marine != null && world.marineCoverage !== "available";
  const notices = place.coastal ? coastalAlerts(world.alerts.alerts).filter((a) => alertState(a, world.now) !== "ended") : [];
  const water = waterFinding(world.water, "water-contact");
  const ring = cat?.tone === "ok" ? "#76d998" : cat?.tone === "notice" ? "#f1cf63" : cat?.tone === "caution" ? "#ffad61" : cat ? "#fa7665" : "#739a9c";
  const reveal = (id: string) => {
    const panel = document.getElementById(id);
    if (panel instanceof HTMLDetailsElement) { panel.open = true; panel.scrollIntoView({ block: "start", behavior: "auto" }); }
  };
  return <div className="vr-feature-pair vr-guard-overview">
    <section className="vr-card vr-air-overview" aria-label="Air quality and smoke overview">
      <div className="vr-air-art"><Scene name="smoke-forest" alt="" /></div>
      <header><Icon name="lungs" size={23} /><h2>Air Quality & Smoke</h2></header>
      <div className="vr-aqi-reading">
        <div className="vr-aqi-dial" style={{ borderColor: ring }}><span>US AQI</span><strong>{aqi == null ? "—" : Math.round(aqi)}</strong></div>
        <div><strong>{cat?.label ?? "Unavailable"}</strong><span>{retained ? "Retained · check source" : world.air?.prov.kind === "model" ? "Regional model estimate" : aqi == null ? `No current value for ${place.name}` : "Reported by the source"}</span></div>
      </div>
      <div className="vr-air-advice"><Icon name={cat && cat.generalAction !== "none" ? "alert" : "info"} size={21} /><p>{cat ? saved.prefs.airSensitive ? cat.sensitive : cat.general : "Current air quality is unknown. Check local conditions before prolonged outdoor activity."}</p></div>
      <button type="button" className="vr-inline-link" onClick={() => reveal("vr-air-details")}><span>{src ? src.text : "Source details & smoke guidance"}</span><Icon name="chevron-right" size={17} /></button>
    </section>
    <section className="vr-card vr-coast-overview" aria-label="Coast and water safety overview">
      <div className={`vr-coast-title${notices.length ? " has-advisory" : ""}`}><Icon name={notices.length ? "alert" : "wave"} size={24} /><h2>{notices.length ? "Beach & Surf Advisory" : "Coast & Water Safety"}</h2></div>
      <div className="vr-coast-photo"><Scene name="wave-curl" alt="" /><span>{place.coastal ? `${place.name}${place.region ? ` · ${place.region}` : ""}` : "Ocean & freshwater preparation"}</span></div>
      <button type="button" className="vr-coast-row" onClick={() => place.coastal ? reveal("vr-coast-details") : open({ kind: "place" })}>
        <Icon name="wave" size={30} /><span><strong>{notices[0]?.event ?? "Beach & surf"}</strong><small>{place.coastal ? wave == null ? "Wave data unavailable · review local notices" : `${marineRetained ? "Retained · " : ""}Offshore model waves ${saved.prefs.units === "us" ? `${Math.round(wave * 3.28084)} ft` : `${wave.toFixed(1)} m`} · not surf height` : "Choose a coastal place for local conditions"}</small></span><Icon name="chevron-right" size={18} />
      </button>
      <button type="button" className="vr-coast-row" onClick={() => reveal("vr-water-quality-details")}>
        <Icon name="drop" size={29} /><span><strong>Water Quality</strong><small>{water.headline}</small></span><Icon name="chevron-right" size={18} />
      </button>
      <p className="vr-coast-caption">Stay back from surf and logs. No advisory is not a safety clearance.</p>
    </section>
  </div>;
}

export default function Guard() {
  const { world, place } = useStore();
  const tray = alertTray(world.alerts, world.now);
  const hasNotices = tray.active.length + tray.upcoming.length > 0;
  return (
    <div className="vy-page vr-guard">
      <div className="vr-screen-title"><h1>Safety & Environment</h1><span><Icon name="pin" size={15} />{place.name}</span></div>
      {hasNotices ? <Alerts /> : null}
      <GuardOverview />
      {!hasNotices ? <details className="vr-disclosure vr-alert-summary"><summary><Icon name="shield" size={24} /><span><strong>{tray.headline}</strong><small>{world.alerts.coverage === "available" ? "Official notices · scope and last check" : "Current official status could not be confirmed"}</small></span><Icon name="chevron-down" size={18} /></summary><Alerts /></details> : null}
      <PollenPanel />
      <div className="vr-editors">
        <details className="vr-disclosure" id="vr-air-details"><summary><Icon name="lungs" size={23} /><span><strong>Air & smoke details</strong><small>Forecast, sensitivity & protection</small></span><Icon name="chevron-down" size={18} /></summary><Air /></details>
        <details className="vr-disclosure" id="vr-coast-details"><summary><Icon name="wave" size={23} /><span><strong>Ocean conditions</strong><small>Surf, tides, cold water & sneaker waves</small></span><Icon name="chevron-down" size={18} /></summary>{place.coastal ? <Coast /> : <Callout tone="unknown" icon="wave" title="Choose a coastal place"><p>Local marine data is not connected for {place.name}. Choose a coastal forecast place to check its available wave, tide and official-notice data.</p></Callout>}</details>
        <details className="vr-disclosure" id="vr-water-quality-details"><summary><Icon name="drop" size={23} /><span><strong>Water advisories</strong><small>Pollution, sources & affected activities</small></span><Icon name="chevron-down" size={18} /></summary><Water /></details>
        <details className="vr-disclosure"><summary><Icon name="car" size={23} /><span><strong>Traffic & local awareness</strong><small>Official road and public-safety sources</small></span><Icon name="chevron-down" size={18} /></summary><LocalAwareness /></details>
        <details className="vr-disclosure"><summary><Icon name="home" size={23} /><span><strong>Home preparedness</strong><small>Practical actions for changing conditions</small></span><Icon name="chevron-down" size={18} /></summary><Home /></details>
        <details className="vr-disclosure"><summary><Icon name="first-aid" size={23} /><span><strong>First aid & field cards</strong><small>Short instructions when you need them</small></span><Icon name="chevron-down" size={18} /></summary><Section title="Field cards"><CardLibrary /></Section></details>
        <details className="vr-disclosure"><summary><Icon name="info" size={23} /><span><strong>Live source status</strong><small>Availability, coverage & timing</small></span><Icon name="chevron-down" size={18} /></summary><NotLiveNote /><p className="vr-small-note">Each card retains its source time. Missing information is never shown as a good reading.</p></details>
      </div>
    </div>
  );
}
