"use client";

/**
 * Plan: one outing, end to end. How long it takes, whether the light holds,
 * what the forecast does in those hours, how much water to carry and why, and
 * what to pack. Every number shows the assumptions it rests on.
 */
import { useMemo, useState } from "react";
import {
  DAY,
  HOUR,
  REFERENCE_RATES,
  calibrateSweatRate,
  fmtClock,
  fmtDistance,
  fmtElevation,
  fmtHours,
  fmtLiterRange,
  fmtPrecip,
  fmtSpeed,
  fmtTemp,
  fmtWeekday,
  kgToLb,
  lbToKg,
  relativeDay,
} from "../core.ts";
import type { GearItem, RefillStatus } from "../core.ts";
import { DaylightArc, WaterLine } from "../charts.tsx";
import type { WaterStop } from "../charts.tsx";
import { ActionTag, Button, Callout, Chips, KeyValue, List, NumberField, Scene, Section, Sources, Toggle, ToneTag } from "../kit.tsx";
import { NotLiveNote } from "../sheets.tsx";
import { usePlanModel } from "../planModel.ts";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import "../reference-panels.css";

const KM_PER_MI = 1.609344;
const FT_PER_M = 3.28084;

/** A number field that keeps what was typed and commits only real numbers. Remount (key) to reset it. */
function Num({ label, initial, onCommit, unit, hint, min = 0, max = 100000 }: { label: string; initial: number | null; onCommit: (n: number | null) => void; unit?: string; hint?: string; min?: number; max?: number }) {
  const [text, setText] = useState(initial == null ? "" : String(initial));
  return (
    <NumberField
      label={label}
      value={text}
      unit={unit}
      hint={hint}
      min={min}
      onChange={(v) => {
        setText(v);
        if (v.trim() === "") {
          onCommit(null);
          return;
        }
        const n = Number(v);
        if (Number.isFinite(n) && n >= min && n <= max) onCommit(n);
      }}
    />
  );
}

const STATUS_OPTIONS: { value: RefillStatus; label: string }[] = [
  { value: "accepted", label: "Verified today" },
  { value: "unverified", label: "Not verified" },
  { value: "advisory", label: "Under advisory" },
  { value: "closed", label: "Closed" },
  { value: "seasonal-off", label: "Shut off for the season" },
  { value: "inaccessible", label: "Can't reach it" },
];

const r1 = (n: number) => Math.round(n * 10) / 10;

export default function Plan() {
  const { saved, setPlan, world, place, host, go } = useStore();
  const plan = saved.plan;
  const prefs = saved.prefs;
  const units = prefs.units;
  const zone = place.zone;
  const us = units === "us";

  const m = usePlanModel();
  const { route, est, startAt, finishAt, finishLate, sunrise, sunset, latest, turn, lateDark, win, cond, alerts, official, hyd, day0 } = m;

  const stops: WaterStop[] = [
    { name: "Start", at: 0, kind: "start" },
    ...hyd.accepted.map((r): WaterStop => ({ name: r.name, at: r.at, kind: "refill" })),
    ...hyd.removed.map((r): WaterStop => ({ name: r.refill.name, at: r.refill.at, kind: "removed" })),
    { name: "Finish", at: 1, kind: "finish" },
  ];
  const cuts = [0, ...hyd.accepted.map((r) => r.at), 1];
  const legs = hyd.legs.map((l, i) => ({ from: cuts[i] ?? 0, to: cuts[i + 1] ?? 1, label: hyd.status === "needs-rate" ? "no rate chosen" : fmtLiterRange(l.needL[0], l.needL[1]), hours: fmtHours(l.hours) }));

  /* ── packing ── */
  const { gear, review } = m;
  const packed = useMemo(() => new Set(plan.packed), [plan.packed]);
  const toPack = gear.filter((g) => g.cls === "wear" || g.cls === "carry" || g.cls === "optional");
  const leave = gear.filter((g) => g.cls === "not-needed" || g.cls === "not-suitable");
  const groups = [...new Set(toPack.map((g) => groupOf(g)))];
  const toggle = (id: string) => setPlan({ packed: packed.has(id) ? plan.packed.filter((x) => x !== id) : [...plan.packed, id] });

  const edit = (patch: Partial<typeof plan>) => setPlan({ ...patch, preset: "custom" });
  const dayOptions = [0, 1, 2].map((d) => ({ value: d as 0 | 1 | 2, label: d === 0 ? "Today" : d === 1 ? "Tomorrow" : fmtWeekday(day0 + d * DAY + 12 * HOUR, zone, true) }));
  const hourOptions = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((h) => ({ value: h, label: fmtClock(day0 + h * HOUR, zone).replace(":00", "") }));

  const tripText = () =>
    [
      "TRIP PLAN (leave this with someone who is not coming)",
      "",
      `Route: ${route.name}, ${fmtDistance(est.distanceKm, units)}${est.ascentM ? `, ${fmtElevation(est.ascentM, units)} of climbing` : ""}`,
      `Start: ${relativeDay(startAt, world.now, zone)} (${fmtWeekday(startAt, zone, true)}) at ${fmtClock(startAt, zone)}`,
      `Expected back: ${fmtClock(finishAt, zone)}, possibly as late as ${fmtClock(finishLate, zone)}`,
      turn != null ? `Turn-around time: ${fmtClock(turn, zone)}, wherever I am` : "",
      sunset != null ? `Sunset: ${fmtClock(sunset, zone)}` : "",
      hyd.packL ? `Water carried: ${fmtLiterRange(hyd.packL[0], hyd.packL[1], 0)}${hyd.accepted.length ? `, refill planned at ${hyd.accepted.map((r) => r.name).join(", ")}` : ", no refill counted"}` : "",
      "",
      "Trailhead and where I parked: ____________________",
      "Vehicle and plate: ____________________",
      "Who is with me: ____________________",
      "What I am wearing: ____________________",
      "Call for help if you have not heard from me by: ____________________",
      "",
      "If I am overdue: call 911, say it is a missing hiker, and read them this page.",
      "",
      "Made with Veyentra. Times are estimates from the numbers entered, not guarantees.",
    ]
      .filter((line, i, all) => line !== "" || all[i - 1] !== "")
      .join("\n");

  const reveal = (id: string) => {
    const panel = document.getElementById(id);
    if (panel instanceof HTMLDetailsElement) { panel.open = true; panel.scrollIntoView({ block: "start", behavior: "auto" }); }
  };

  return (
    <div className="vy-page vr-plan">
      <div className="vr-feature-pair">
        <section className="vr-card vr-route-overview" aria-label="This outing at a glance">
          <div className="vr-trail-header">
            <Scene name="trail-peak" alt="" />
            <div><p>Explore · {place.name}</p><h1>Trail Planner</h1></div>
          </div>
          <button type="button" className="vr-route-name" onClick={() => reveal("vr-route-details")}>
            <span className="vr-icon-badge"><Icon name="hike" size={23} /></span>
            <span><strong>{m.routeReady ? route.name : "Plan your route"}</strong><small>{m.routeReady ? `${relativeDay(startAt, world.now, zone)} · ${fmtClock(startAt, zone)} start` : "Add distance, climbing and your pace"}</small></span>
            <Icon name="chevron-right" size={20} />
          </button>
          <dl className="vr-route-stats">
            <div><dd>{m.routeReady ? fmtDistance(est.distanceKm, units) : "—"}</dd><dt>Distance</dt></div>
            <div><dd>{m.routeReady ? fmtElevation(est.ascentM, units) : "—"}</dd><dt>Elevation gain</dt></div>
            <div><dd>{m.routeReady ? `${r1(est.rangeH[0])}–${r1(est.rangeH[1])} h` : "—"}</dd><dt>Est. time</dt></div>
          </dl>
          {lateDark ? <p className="vr-route-warning"><Icon name="headlamp" size={17} /><span>Return may be after sunset. Carry a headlamp and review your turn-around time.</span></p> : null}
        </section>

        <section className="vr-card vr-water-overview" aria-label="Water to carry estimate">
          <header><Icon name="drop" size={27} /><h2>Water to Carry <small>(Estimate)</small></h2><button type="button" aria-label="Water planning details" onClick={() => reveal("vr-water-details")}><Icon name="info" size={18} /></button></header>
          <strong className="vr-water-amount">{hyd.packL ? fmtLiterRange(hyd.packL[0], hyd.packL[1], 0) : "— L"}</strong>
          <p className="vr-water-weight">{hyd.massLb && hyd.massKg ? us ? `${hyd.massLb[0]}–${hyd.massLb[1]} lb of water` : `${hyd.massKg[0]}–${hyd.massKg[1]} kg of water` : "Your route. Your planning range."}</p>
          <span className="vr-gold-note"><Icon name="info" size={15} />{hyd.packL ? "Planning range · assumptions apply" : "Add route and rate"}</span>
          <p className="vr-water-context">{hyd.packL ? `Based on ${fmtHours(est.totalH)}, your chosen rate and ${hyd.reserveL} L reserve. Carrying guidance, not a drinking target.` : "Enter the route and choose a water-planning rate to calculate what to carry."}</p>
          {prefs.fluid.mode === "clinician-plan" ? <p className="vr-water-review">Follow your clinician&apos;s fluid plan. This carrying estimate does not change your drinking limit.</p> : null}
          {hyd.status !== "needs-rate" ? hyd.flags.map((flag) => <p key={flag} className="vr-water-review" role="status">{flag}</p>) : null}
          <button type="button" className="vr-card-row" onClick={() => reveal("vr-water-details")}><Icon name="bottle" size={22} /><strong>{hyd.packL ? "Adjust water plan" : "Set up water plan"}</strong><Icon name="chevron-right" size={18} /></button>
          <button type="button" className="vr-card-row" onClick={() => reveal("vr-pack-details")}><Icon name="bag" size={22} /><strong>Full Packing List <span>({toPack.length})</span></strong><Icon name="chevron-right" size={18} /></button>
          <button type="button" className="vr-card-row" onClick={() => go("navigate")}><Icon name="map" size={22} /><strong>Map & Navigation</strong><Icon name="chevron-right" size={18} /></button>
        </section>
      </div>

      {alerts.length ? <Callout tone="caution" icon="alert" title="Notices for your outing"><p>{alerts.map((a) => a.event).join(" · ")}. Open the forecast details for the affected hours.</p></Callout> : null}
      {m.routeReady && !cond ? <Callout tone="unknown" icon="info" title="No forecast covers this outing"><p>The time and water estimates use your entries. Weather for the selected hours is unavailable.</p></Callout> : null}
      <div className="vr-editors">
      <details className="vr-disclosure" id="vr-route-details"><summary><Icon name="hike" size={22} /><span><strong>Route details</strong><small>Distance, elevation, pace & breaks</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="The route" lead="Enter the route distance and climb you have checked. The map in Navigate can help locate a destination; this planner uses your own route measurements.">
        <div className="vy-fields" key={`${plan.preset}-${units}`}>
          <Num label="Distance" unit={us ? "mi" : "km"} initial={r1(us ? plan.distanceKm / KM_PER_MI : plan.distanceKm)} min={0.1} max={200} onCommit={(n) => n != null && edit({ distanceKm: us ? n * KM_PER_MI : n })} />
          <Num label="Total climb" unit={us ? "ft" : "m"} initial={Math.round(us ? plan.ascentM * FT_PER_M : plan.ascentM)} max={30000} onCommit={(n) => edit({ ascentM: n == null ? 0 : us ? n / FT_PER_M : n })} />
          <Num label="Pace" unit={us ? "mph" : "km/h"} initial={r1(us ? plan.paceKmh / KM_PER_MI : plan.paceKmh)} min={0.3} max={25} onCommit={(n) => n != null && edit({ paceKmh: us ? n * KM_PER_MI : n })} />
          <Num label="Breaks" unit="min" initial={plan.breaksMin} max={600} onCommit={(n) => edit({ breaksMin: n ?? 0 })} />
        </div>
        <Chips
            label="What the pace means"
            wrap
            options={[
              { value: "known", label: "My pace on hikes like this (hills included)" },
              { value: "flat", label: "My flat-ground pace (add time for the climb)" },
            ]}
            value={plan.paceKind}
            onChange={(paceKind) => setPlan({ paceKind })}
          />
        {m.routeReady ? <div className="vy-stats">
          <div>
            <span>Door to door</span>
            <strong>{fmtHours(est.totalH)}</strong>
            <small>
              Plan for {fmtHours(est.rangeH[0])} to {fmtHours(est.rangeH[1])}
            </small>
          </div>
          <div>
            <span>Moving</span>
            <strong>{fmtHours(est.movingH)}</strong>
            <small>{fmtDistance(est.distanceKm, units)}</small>
          </div>
          <div>
            <span>Breaks</span>
            <strong>{fmtHours(est.breaksH)}</strong>
            <small>{est.ascentM ? `${fmtElevation(est.ascentM, units)} of climb` : "No climb entered"}</small>
          </div>
        </div>
        : null}
        <details className="vy-details">
          <summary>What this estimate assumes</summary>
          <List items={[...est.assumptions, "The range is a planning allowance (5% faster to 20% slower while moving), not a statistical interval."]} />
        </details>
      </Section></details>

      <details className="vr-disclosure"><summary><Icon name="clock" size={22} /><span><strong>Departure & daylight</strong><small>Start time, return & turn-around</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="When">
        <Chips label="Day" options={dayOptions} value={plan.startDay} onChange={(startDay) => setPlan({ startDay })} />
        <Chips label="Start time" options={hourOptions} value={plan.startHour} onChange={(startHour) => setPlan({ startHour })} />
        {m.routeReady && sunrise != null && sunset != null ? (
          <DaylightArc sunrise={sunrise} sunset={sunset} start={startAt} finish={finishAt} finishLate={finishLate} turnaround={turn} now={world.now} zone={zone} />
        ) : (
          <Callout tone="unknown" icon="info" title={m.routeReady ? "Sunrise and sunset unavailable" : "Add a route for trip times"}>
            <p>{m.routeReady ? "Without them there is no latest-start or turn-around time. Carry a light." : "The start time can be chosen now; estimated return and turn-around times need a route."}</p>
          </Callout>
        )}
        {startAt < world.now ? (
          <Callout tone="unknown" icon="clock" title="That start time has passed">
            <p>Pick a later time or another day.</p>
          </Callout>
        ) : null}
        {lateDark && sunset != null ? (
          <Callout tone="caution" icon="headlamp" title={finishAt > sunset ? "This finishes after sunset" : "At the slow end, this finishes after sunset"}>
            <p>
              Sunset is {fmtClock(sunset, zone)}.{latest != null ? ` To be back half an hour before it even at the slow end, start by ${fmtClock(latest, zone)}.` : ""} Start earlier, shorten the route, or plan on a headlamp for everyone.
            </p>
          </Callout>
        ) : null}
        {m.routeReady ? <KeyValue
          rows={[
            { label: "Expected back", value: `${fmtClock(finishAt, zone)} (as late as ${fmtClock(finishLate, zone)})` },
            ...(turn != null ? [{ label: "Turn around by", value: `${fmtClock(turn, zone)}, wherever you are` }] : []),
            ...(latest != null ? [{ label: "Latest start", value: `${fmtClock(latest, zone)} to finish 30 min before sunset at the slow end` }] : []),
          ]}
        /> : null}
      </Section></details>

      <details className="vr-disclosure"><summary><Icon name="partly" size={22} /><span><strong>Weather along your plan</strong><small>Conditions for the outing hours</small></span><Icon name="chevron-down" size={18} /></summary>
      <NotLiveNote />
      <Section title="The forecast for those hours" aside={win ? <ActionTag action={win.action} /> : <ActionTag action="cannot-assess" />}>
        {cond && win ? (
          <>
            <KeyValue
              rows={[
                { label: "Feels like", value: `${fmtTemp(cond.minFeelsC, units)} to ${fmtTemp(cond.maxFeelsC, units)}` },
                { label: "Rain", value: cond.maxPrecipProb == null ? "Unknown" : `Up to ${Math.round(cond.maxPrecipProb)}% chance${cond.totalPrecipMm ? `, about ${fmtPrecip(cond.totalPrecipMm, units)} in all` : ""}` },
                { label: "Gusts", value: cond.maxGustKmh == null ? "Unknown" : `Up to ${fmtSpeed(cond.maxGustKmh, units)}` },
                { label: "UV", value: cond.uvMax == null ? "Unknown (a gap, not a low reading)" : `Peaks at ${Math.round(cond.uvMax)}` },
                { label: "Official alerts", value: alerts.length ? alerts.map((a) => a.event).join(", ") : world.alerts.coverage === "available" ? "None found that overlap these hours" : "Could not be checked" },
              ]}
            />
            {win.constraints.length ? <List items={win.constraints.map((c) => c.text)} /> : null}
            <p className="vy-hint">This is the forecast for {place.name}, not for a trailhead or a summit. Mountains make their own weather: check the forecast for the route itself before you go.</p>
          </>
        ) : (
          <Callout tone="unknown" icon="info" title="No forecast covers those hours">
            <p>Clothing, comfort and weather hazards cannot be assessed for this start time. The route time and water plan below still stand.</p>
          </Callout>
        )}
      </Section></details>

      <details className="vr-disclosure" id="vr-water-details"><summary><Icon name="drop" size={22} /><span><strong>Water planning</strong><small>Rate, reserve & verified refills</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="Water to carry" lead="An amount to have with you, worked out leg by leg from a rate you choose. It is never an amount you are told to drink.">
        <Chips
          label="Planning rate"
          wrap
          options={[
            ...REFERENCE_RATES.map((r) => ({ value: r.id, label: `${r.label}, ${r.rate.lo}–${r.rate.hi} L/h` })),
            { value: "custom", label: "My own range" },
            { value: "none", label: "No rate" },
          ]}
          value={plan.rateId}
          onChange={(rateId) => setPlan({ rateId })}
        />
        <div className="vy-fields" key={plan.rateId}>
          {plan.rateId === "custom" ? (
            <>
              <Num label="Low" unit="L/h" initial={plan.customRate[0]} min={0.05} max={3} onCommit={(n) => n != null && setPlan({ customRate: [n, plan.customRate[1]] })} />
              <Num label="High" unit="L/h" initial={plan.customRate[1]} min={0.05} max={3} onCommit={(n) => n != null && setPlan({ customRate: [plan.customRate[0], n] })} />
            </>
          ) : null}
          <Num label="Reserve" unit="L" initial={plan.reserveL} max={5} hint="For delays. Carried once, not per leg." onCommit={(n) => setPlan({ reserveL: n ?? 0 })} />
          <Num label="My bottles hold" unit="L" initial={plan.capacityL} max={30} hint="Optional" onCommit={(n) => setPlan({ capacityL: n })} />
        </div>
        <Toggle label="There is a water source about halfway" detail="Only a source verified today is counted." checked={plan.refillOn} onChange={(refillOn) => setPlan({ refillOn })} />
        {plan.refillOn ? (
          official ? (
            <Callout tone="caution" icon="drop" title="A water-quality record covers this area">
              <p>{official.note} The source is treated as that record says, whatever is chosen here.</p>
            </Callout>
          ) : (
            <Chips label="State of the source" wrap options={STATUS_OPTIONS} value={plan.refillStatus} onChange={(refillStatus) => setPlan({ refillStatus })} />
          )
        ) : null}

        {hyd.packL && hyd.massKg && hyd.massLb ? (
          <div className="vy-figure-num">
            <span>Pack at the start</span>
            <strong>{fmtLiterRange(hyd.packL[0], hyd.packL[1], 0)}</strong>
            <small>{us ? `${hyd.massLb[0]}–${hyd.massLb[1]} lb of water` : `${hyd.massKg[0]}–${hyd.massKg[1]} kg of water`}</small>
          </div>
        ) : null}
        <WaterLine stops={stops} legs={legs} />
        {hyd.availabilityL && hyd.carryL ? (
          <KeyValue
            rows={[
              { label: "Whole outing", value: `${fmtLiterRange(hyd.availabilityL[0], hyd.availabilityL[1])} at the planning rate, over ${fmtHours(est.totalH)}` },
              { label: "Reserve", value: `${hyd.reserveL} L, carried once` },
              { label: "Most carried at once", value: `${fmtLiterRange(hyd.carryL[0], hyd.carryL[1])}, rounded up to whole liters to pack` },
            ]}
          />
        ) : null}
        {hyd.flags.map((f) => (
          <Callout key={f} tone={hyd.status === "needs-rate" ? "unknown" : "caution"} icon={hyd.status === "needs-rate" ? "info" : "alert"} title={hyd.status === "needs-rate" ? "No amount shown" : "Review the plan"}>
            <p>{f}</p>
          </Callout>
        ))}
        {hyd.alternatives.length ? <List items={hyd.alternatives} /> : null}
        <div className="vy-quote">
          {hyd.drinking.map((d) => (
            <p key={d}>{d}</p>
          ))}
        </div>
        <details className="vy-details">
          <summary>How this was worked out</summary>
          <List items={hyd.assumptions} />
          <p className="vy-hint">Rule R-HYDRATE-1: water to carry = planning rate × leg time + one reserve. Not clinically reviewed.</p>
          <Sources ids={hyd.sourceIds} />
        </details>
        <Calibration onUse={(rateLPerH) => setPlan({ rateId: "custom", customRate: [Math.round(rateLPerH * 0.85 * 100) / 100, Math.round(rateLPerH * 1.15 * 100) / 100] })} us={us} />
      </Section></details>

      <details className="vr-disclosure" id="vr-pack-details"><summary><Icon name="bag" size={22} /><span><strong>Readiness checklist</strong><small>{toPack.filter((g) => packed.has(g.id)).length} of {toPack.length} items checked</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="Pack and check" aside={<span className="vy-muted">{toPack.filter((g) => packed.has(g.id)).length} of {toPack.length} checked</span>}>
        {review.needed ? (
          <Callout tone="caution" icon="alert" title="Plan review">
            <p>{review.message}</p>
          </Callout>
        ) : (
          <Callout tone="notice" icon="check" title="Every essential item is checked">
            <p>Checked means you told the app you have it. It can&apos;t see your pack.</p>
          </Callout>
        )}
        {groups.map((group) => (
          <div className="vy-checkgroup" key={group}>
            <h3>{group}</h3>
            {toPack
              .filter((g) => groupOf(g) === group)
              .map((g) => (
                <label className="vy-checkrow" key={g.id}>
                  <input type="checkbox" checked={packed.has(g.id)} onChange={() => toggle(g.id)} />
                  <Icon name={g.icon} size={22} />
                  <span>
                    <strong>
                      {g.label}
                      {g.critical ? <ToneTag tone="caution">Essential</ToneTag> : g.cls === "optional" ? <ToneTag tone="neutral">Optional</ToneTag> : null}
                    </strong>
                    <small>{g.reason}</small>
                  </span>
                </label>
              ))}
          </div>
        ))}
        {leave.length ? (
          <div className="vy-checkgroup">
            <h3>Leave behind</h3>
            {leave.map((g) => (
              <div className="vy-checkrow" key={g.id}>
                <span className="vy-checkrow-skip" aria-hidden="true" />
                <Icon name={g.icon} size={22} />
                <span>
                  <strong>{g.label}</strong>
                  <small>{g.reason}</small>
                </span>
              </div>
            ))}
          </div>
        ) : null}
        <div className="vy-callout-actions">
          {host.save ? (
            <Button icon="download" kind="primary" disabled={!m.routeReady} onClick={() => void host.save?.("veyentra-trip-plan.txt", tripText(), "text/plain")}>
              Save a trip plan to leave behind
            </Button>
          ) : null}
          {plan.packed.length ? (
            <Button icon="refresh" onClick={() => setPlan({ packed: [] })}>
              Clear the checks
            </Button>
          ) : null}
        </div>
        <p className="vy-hint">The list follows the Ten Essentials as the National Park Service describes them, adjusted for this outing&apos;s length, light and forecast.</p>
        <Sources ids={["S13", "S51"]} />
      </Section></details>
      </div>
    </div>
  );
}

function groupOf(g: GearItem): string {
  if (!g.group || g.group === "Feet" || g.group === "Sun" || g.group === "Rain") return "Clothing";
  return g.group;
}

function Calibration({ onUse, us }: { onUse: (rate: number) => void; us: boolean }) {
  const [v, setV] = useState<{ pre: number | null; post: number | null; fluids: number | null; urine: number | null; hours: number | null }>({ pre: null, post: null, fluids: null, urine: 0, hours: null });
  const ready = v.pre != null && v.post != null && v.fluids != null && v.hours != null;
  const result = ready
    ? calibrateSweatRate({
        preMassKg: us ? lbToKg(v.pre as number) : (v.pre as number),
        postMassKg: us ? lbToKg(v.post as number) : (v.post as number),
        fluidsL: v.fluids as number,
        urineL: v.urine ?? 0,
        durationH: v.hours as number,
      })
    : null;
  return (
    <details className="vy-details">
      <summary>Measure your own rate on a real outing</summary>
      <p className="vy-lead">Weigh yourself before and after an outing like the one you are planning, in dry clothes, and note what you drank. Never dehydrate on purpose to get a number.</p>
      <div className="vy-fields">
        <Num label="Weight before" unit={us ? "lb" : "kg"} initial={null} min={20} max={700} onCommit={(pre) => setV((s) => ({ ...s, pre }))} />
        <Num label="Weight after" unit={us ? "lb" : "kg"} initial={null} min={20} max={700} onCommit={(post) => setV((s) => ({ ...s, post }))} />
        <Num label="Fluids drunk" unit="L" initial={null} max={20} onCommit={(fluids) => setV((s) => ({ ...s, fluids }))} />
        <Num label="Urine passed" unit="L" initial={0} max={10} hint="Estimate. 0 if none." onCommit={(urine) => setV((s) => ({ ...s, urine }))} />
        <Num label="Time out" unit="h" initial={null} max={48} onCommit={(hours) => setV((s) => ({ ...s, hours }))} />
      </div>
      {result ? (
        <>
          <KeyValue
            rows={[
              { label: "Sweat loss", value: `${result.sweatLossL} L (${us ? `${r1(kgToLb(result.sweatLossL))} lb` : `${result.sweatLossL} kg`})` },
              { label: "Rate", value: result.rateLPerH != null ? `${result.rateLPerH} L per hour` : "Not usable" },
              { label: "Weight change", value: `${result.massChangePct > 0 ? "+" : ""}${result.massChangePct}%` },
            ]}
          />
          <List items={result.flags} />
          <p className="vy-hint">{result.formula}. The planning range offered below is 15% either side of this one measurement: an allowance, not a statistic. Several comparable outings give a better range.</p>
          {result.usable && result.rateLPerH != null && result.rateLPerH > 0 ? (
            <Button icon="check" onClick={() => onUse(result.rateLPerH as number)}>
              Plan with {Math.round(result.rateLPerH * 0.85 * 100) / 100}–{Math.round(result.rateLPerH * 1.15 * 100) / 100} L/h
            </Button>
          ) : null}
        </>
      ) : (
        <p className="vy-hint">Fill in the weights, what you drank and the time to see a rate.</p>
      )}
      <Sources ids={["S03"]} />
    </details>
  );
}
