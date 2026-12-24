"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ACTION_RANK,
  ACTIVITY_PRESETS,
  OUTFIT_DARK,
  OUTFIT_LIGHT,
  eventMeta,
  fmtAlertSpan,
  fmtHourRange,
  fmtSpeed,
  fmtTemp,
  moonPhase,
  outfitFigure,
  outfitFromPlan,
  relativeDay,
  skyScene,
} from "../core.ts";
import type { ActivityKind, Coverage, Finding, GearItem } from "../core.ts";
import { Ribbon, WeekAhead } from "../charts.tsx";
import { ActionTag, ACTION_TONE, Button, Callout, Chips, Row, Section, SourceNote, ToneTag } from "../kit.tsx";
import type { Tone } from "../kit.tsx";
import { useStore } from "../store.tsx";
import { Art, Icon } from "../svg.tsx";

const sentenceCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function seedOf(id: string): number {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 9973;
}

function useBox<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T | null>(null);
  const [box, setBox] = useState({ w: 400, h: 420 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      const w = Math.max(280, Math.round(r.width / 20) * 20);
      const h = Math.max(240, Math.round(r.height / 20) * 20);
      setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

/** The living sky: drawn from the sun's real position and the conditions at the hour shown. */
export function Hero() {
  const { today, place, at, saved, worldStatus, world } = useStore();
  const [ref, box] = useBox<HTMLDivElement>();
  const units = saved.prefs.units;
  const sky = today.sky;
  const moon = moonPhase(at).fraction;
  const scene = useMemo(
    () =>
      skyScene({
        width: box.w,
        height: box.h,
        terrain: place.terrain,
        elevation: Math.round(sky.elevation * 2) / 2,
        azimuth: Math.round(sky.azimuth),
        cloud: Math.round(sky.cloud / 5) * 5,
        precip: sky.precip,
        fog: sky.fog,
        thunder: sky.thunder,
        haze: Math.round(sky.haze * 10) / 10,
        windKmh: Math.round(sky.windKmh / 5) * 5,
        waveM: sky.waveM,
        moon: Math.round(moon * 16) / 16,
        seed: seedOf(place.id),
        id: "hero",
        scrim: true,
        figure: place.terrain === "ridge",
      }),
    [box.w, box.h, place.terrain, place.id, sky.elevation, sky.azimuth, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.windKmh, sky.waveM, moon],
  );
  const h = today.hero;
  const badge = worldStatus === "demo" ? "Demo data" : worldStatus === "recorded" ? "Saved forecast" : worldStatus === "loading" ? "Loading live data" : null;
  return (
    <div className="vy-hero" ref={ref}>
      <Art picture={scene} className="vy-hero-art" />
      <div className="vy-hero-text">
        <p className="vy-hero-when">
          {h.whenLabel}
          {badge ? (
            <span className="vy-hero-badge">
              <Icon name={worldStatus === "demo" ? "info" : "clock"} size={13} />
              {badge}
            </span>
          ) : null}
        </p>
        <p className="vy-hero-temp" aria-label={`${fmtTemp(h.tempC, units, true)}, ${h.condition.label}`}>
          {fmtTemp(h.tempC, units)}
        </p>
        <p className="vy-hero-cond">{world.weather ? h.condition.label : "Forecast unavailable"}</p>
        <p className="vy-hero-meta">
          {h.feelsC != null ? `Feels like ${fmtTemp(h.feelsC, units)}` : "Feels-like unknown"}
          <span aria-hidden="true"> · </span>
          High {fmtTemp(h.highC, units)}
          <span aria-hidden="true"> · </span>
          Low {fmtTemp(h.lowC, units)}
          {h.gustKmh != null && h.gustKmh >= 30 ? (
            <>
              <span aria-hidden="true"> · </span>Gusts {fmtSpeed(h.gustKmh, units)}
            </>
          ) : null}
        </p>
      </div>
    </div>
  );
}

const TRAY_TONE: Record<string, Tone> = { severe: "danger", warning: "caution", notice: "notice", "none-found": "neutral", unknown: "unknown" };
const TRAY_ICON: Record<string, string> = { severe: "alert", warning: "alert", notice: "info", "none-found": "check", unknown: "info" };

function AlertTray() {
  const { today, world, open, go } = useStore();
  const tray = today.tray;
  const list = [...tray.active, ...tray.upcoming];
  return (
    <section className={`vy-tray vy-tone-${TRAY_TONE[tray.level]}`} aria-label="Official alerts">
      <div className="vy-tray-head">
        <Icon name={TRAY_ICON[tray.level] ?? "info"} size={22} />
        <div>
          <h2>{tray.headline}</h2>
          <p>{tray.detail}</p>
        </div>
      </div>
      {list.length ? (
        <ul className="vy-tray-list">
          {list.map((a) => {
            const meta = eventMeta(a.event);
            return (
              <li key={a.id}>
                <button type="button" onClick={() => open({ kind: "alert", alert: a })}>
                  <Icon name={meta.icon} size={20} />
                  <span>
                    <strong>{a.event}</strong>
                    <small>
                      {fmtAlertSpan(a, world)} · {meta.scope}
                    </small>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {list.length > 1 || tray.level === "unknown" ? (
        <button type="button" className="vy-link" onClick={() => go("guard")}>
          Open Guard for every alert and source
        </button>
      ) : null}
    </section>
  );
}

function Brief() {
  const { today, host } = useStore();
  const [speaking, setSpeaking] = useState<{ stop: () => void } | null>(null);
  useEffect(() => () => speaking?.stop(), [speaking]);
  const speak = host.speak;
  const toggle = () => {
    if (speaking) {
      speaking.stop();
      setSpeaking(null);
      return;
    }
    if (!speak) return;
    const s = speak(today.brief.spoken);
    setSpeaking(s);
    s.done.then(() => setSpeaking((cur) => (cur === s ? null : cur)));
  };
  return (
    <section className="vy-brief" aria-label="Brief">
      <h1>{today.brief.headline}</h1>
      <p>{today.brief.sentences.join(" ")}</p>
      {speak ? (
        <Button icon={speaking ? "stop" : "speaker"} onClick={toggle}>
          {speaking ? "Stop" : "Listen"}
        </Button>
      ) : null}
    </section>
  );
}

const DURATIONS = [
  { value: 0.5, label: "30 min" },
  { value: 1, label: "1 hr" },
  { value: 2, label: "2 hr" },
  { value: 4, label: "4 hr" },
  { value: 8, label: "All day" },
];

function Outfit() {
  const { today, saved, patch, place, theme, open, world } = useStore();
  const plan = today.clothing;
  const groups = today.clothingGroups;
  const activities = (Object.keys(ACTIVITY_PRESETS) as ActivityKind[]).filter((a) => (a === "beach" || a === "paddle" ? Boolean(place.coastal) : true));
  const picture = useMemo(() => (plan && plan.movingFeelsC != null ? outfitFigure(outfitFromPlan(plan), theme === "dark" ? OUTFIT_DARK : OUTFIT_LIGHT) : null), [plan, theme]);
  const zone = place.zone;
  const first = today.outingHours[0];
  const last = today.outingHours[today.outingHours.length - 1];
  const span = first && last ? `${relativeDay(first.t, world.now, zone)} ${fmtHourRange(first.t, last.t + 3_600_000, zone)}` : null;
  const renderGroup = (title: string, items: GearItem[], cls: string) =>
    items.length ? (
      <div className={`vy-gear-group ${cls}`}>
        <h3>{title}</h3>
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => open({ kind: "item", item: i })}>
                <Icon name={i.icon} size={22} />
                <span>
                  <strong>{i.label}</strong>
                  <small>{i.reason}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <Section title="What to wear" aside={span ? <span className="vy-muted">{span}</span> : null}>
      <Chips label="Activity" options={activities.map((a) => ({ value: a, label: ACTIVITY_PRESETS[a].label, icon: ACTIVITY_PRESETS[a].icon }))} value={saved.outing.activity} onChange={(activity) => patch({ outing: { ...saved.outing, activity } })} />
      <Chips label="How long" options={DURATIONS} value={saved.outing.durationH} onChange={(durationH) => patch({ outing: { ...saved.outing, durationH } })} />
      {plan && groups ? (
        <div className="vy-outfit">
          {picture ? (
            <div className="vy-outfit-fig">
              <Art picture={picture} />
            </div>
          ) : null}
          <div className="vy-outfit-lists">
            {renderGroup("Wear", groups.wear, "is-wear")}
            {renderGroup("Carry", groups.carry, "is-carry")}
            {renderGroup("Optional", groups.optional, "is-optional")}
            {renderGroup("Leave behind", groups.skip, "is-skip")}
            {plan.returnNote ? <p className="vy-note">{plan.returnNote}</p> : null}
            {plan.notes.map((n) => (
              <p className="vy-note" key={n}>
                {n}
              </p>
            ))}
            <p className="vy-hint">A starting point from the forecast and general outdoor guidance. You know your own body and your own gear better than this does.</p>
          </div>
        </div>
      ) : (
        <Callout tone="unknown" icon="info" title="No clothing advice without a forecast">
          <p>Dress for the coldest and wettest conditions you could plausibly meet.</p>
        </Callout>
      )}
    </Section>
  );
}

function Windows() {
  const { today, place, world, saved } = useStore();
  if (!today.windows.length) return null;
  const preset = ACTIVITY_PRESETS[saved.outing.activity];
  return (
    <Section title={`Best times for a ${preset.label.toLowerCase()}`} aside={<span className="vy-muted">Next 36 hours</span>}>
      <ul className="vy-windows">
        {today.windows.map((w) => (
          <li key={w.start}>
            <div className="vy-window-time">
              <strong>{fmtHourRange(w.start, w.end, place.zone)}</strong>
              <span>{relativeDay(w.start, world.now, place.zone)}</span>
            </div>
            <div className="vy-window-body">
              <span>{sentenceCase(w.reasons.join(", ")) || (w.comfort === "good" ? "Comfortable" : w.comfort === "fair" ? "Workable" : "Uncomfortable")}</span>
              {w.constraints.map((c) => (
                <small key={c.text}>{c.text}</small>
              ))}
            </div>
            <ActionTag action={w.action} short={w.action === "none" ? (w.comfort === "good" ? "Good conditions" : w.comfort === "fair" ? "Fair conditions" : "Poor conditions") : undefined} />
          </li>
        ))}
      </ul>
      <p className="vy-hint">Ranked on comfort only. Anything restricting, such as an alert, bad air, lightning or darkness, is listed against the window it touches and is never averaged away.</p>
    </Section>
  );
}

const DIM_ICON: Record<Finding["dimension"], string> = {
  "official-alerts": "alert",
  comfort: "thermo-hot",
  sun: "sun",
  uv: "sunglasses",
  air: "lungs",
  "heat-cold": "thermo-cold",
  wind: "wind",
  water: "drop",
  coast: "wave",
  daylight: "today",
  data: "sliders",
};
const DIM_LABEL: Record<Finding["dimension"], string> = {
  "official-alerts": "Official alerts",
  comfort: "Comfort",
  sun: "Sunshine",
  uv: "UV",
  air: "Air",
  "heat-cold": "Heat and cold",
  wind: "Wind",
  water: "Water",
  coast: "Coast",
  daylight: "Daylight",
  data: "Data coverage",
};

export function FindingRows({ findings }: { findings: Finding[] }) {
  const { open } = useStore();
  return (
    <div className="vy-ledger">
      {findings.map((f) => (
        <Row
          key={f.id}
          icon={DIM_ICON[f.dimension]}
          tone={ACTION_RANK[f.action] >= ACTION_RANK["extra-caution"] ? ACTION_TONE[f.action] : undefined}
          title={
            <>
              <span className="vy-dim">{DIM_LABEL[f.dimension]}</span>
              {f.headline}
            </>
          }
          detail={f.detail}
          onClick={() => open({ kind: "finding", finding: f })}
        >
          <span className="vy-row-tags">
            <ActionTag action={f.action} />
          </span>
        </Row>
      ))}
    </div>
  );
}

const COVERAGE_TEXT: Record<Coverage, string> = {
  available: "Answered",
  stale: "Out of date",
  missing: "No value",
  "out-of-coverage": "Not covered here",
  "not-connected": "Not connected",
  "source-unavailable": "Did not answer",
};

export function SourceList() {
  const { today } = useStore();
  return (
    <ul className="vy-sources">
      {today.sources.map((s) => (
        <li key={s.label}>
          <span>
            <strong>{s.label}</strong>
            <small>{s.note}</small>
          </span>
          <ToneTag tone={s.coverage === "available" ? "neutral" : "unknown"} icon={s.coverage === "available" ? "check" : "minus"}>
            {COVERAGE_TEXT[s.coverage]}
          </ToneTag>
        </li>
      ))}
    </ul>
  );
}

export default function Today() {
  const { today, world, place, at, setAt, saved, refresh, worldStatus, host, open } = useStore();
  const units = saved.prefs.units;
  return (
    <div className="vy-today">
      <Hero />
      <Ribbon hours={today.ribbon} place={place} now={world.now} at={at} onPick={setAt} units={units} />
      <div className="vy-page vy-today-grid">
        <div className="vy-col-a">
          {today.clockNote ? (
            <Callout tone="unknown" icon={world.demo ? "info" : "clock"} title={world.demo ? "Demo scenario" : "Not live"}>
              <p>{today.clockNote}</p>
              <div className="vy-callout-actions">
                <Button onClick={() => open({ kind: "place" })} icon="pin">
                  Places and demos
                </Button>
                {host.fetch && !world.demo ? (
                  <Button onClick={refresh} icon="refresh">
                    Try again
                  </Button>
                ) : null}
              </div>
            </Callout>
          ) : null}
          <Brief />
          <AlertTray />
          <Outfit />
          <Windows />
        </div>
        <div className="vy-col-b">
          <Section title="Conditions, one at a time" lead="Each line stands on its own. A good reading in one never cancels a warning in another, and there is no overall score.">
            <FindingRows findings={today.findings} />
          </Section>
          {world.weather ? (
            <Section title="The days ahead">
              <WeekAhead days={world.weather.daily} zone={place.zone} now={world.now} units={units} />
            </Section>
          ) : null}
          <Section title="What was checked">
            {today.source ? <SourceNote text={today.source.text} state={today.source.state} /> : <SourceNote text="No forecast source answered." state="stale" />}
            <SourceList />
            {worldStatus === "live" ? (
              <Button onClick={refresh} icon="refresh">
                Refresh
              </Button>
            ) : null}
          </Section>
        </div>
      </div>
    </div>
  );
}
