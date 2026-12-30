"use client";

/** Detailed controls opened from the compact reference dashboard. */
import { useMemo } from "react";
import { OUTFIT_DARK, OUTFIT_LIGHT, outfitFigure, outfitFromPlan, ACTION_RANK, ACTIVITY_PRESETS, fmtHourRange, relativeDay } from "../core.ts";
import type { ActivityKind, Coverage, Finding, GearItem } from "../core.ts";
import { ActionTag, ACTION_TONE, Callout, Chips, IconTile, Row, Section, ToneTag } from "../kit.tsx";
import { useStore } from "../store.tsx";
import { Art } from "../svg.tsx";
const sentenceCase = (s: string): string => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

const DURATIONS = [
  { value: 0.5, label: "30 min" },
  { value: 1, label: "1 hr" },
  { value: 2, label: "2 hr" },
  { value: 4, label: "4 hr" },
  { value: 8, label: "All day" },
];

export function Outfit() {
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
                <IconTile icon={i.icon} hue="gold" off={cls === "is-skip"} />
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

export function Windows() {
  const { today, place, world, saved } = useStore();
  if (!today.windows.length) return <></>;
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

