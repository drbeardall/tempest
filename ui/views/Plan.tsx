"use client";

/**
 * Plan: one outing, end to end. How long it takes, whether the light holds,
 * what the forecast does in those hours, how much water to carry and why, and
 * what to pack. Every number shows the assumptions it rests on.
 */
import { useMemo, useState } from "react";
import {
  DAY,
  FIXTURE_10_7,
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
import { DaylightArc, Profile, WaterLine } from "../charts.tsx";
import type { WaterStop } from "../charts.tsx";
import { ActionTag, Button, Callout, Chips, IconTile, KeyValue, List, NumberField, Section, Sources, Toggle, ToneTag } from "../kit.tsx";
import { NotLiveNote } from "../sheets.tsx";
import { usePlanModel } from "../planModel.ts";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";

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
  const { saved, setPlan, world, place, host } = useStore();
  const plan = saved.plan;
  const prefs = saved.prefs;
  const units = prefs.units;
  const zone = place.zone;
  const us = units === "us";

  const m = usePlanModel();
  const { fixture, route, est, startAt, finishAt, finishLate, sunrise, sunset, latest, turn, lateDark, win, cond, alerts, official, hyd, day0 } = m;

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

  const profile = fixture
    ? FIXTURE_10_7.route.segments.reduce<{ km: number; m: number }[]>(
        (acc, seg) => {
          const last = acc[acc.length - 1] as { km: number; m: number };
          acc.push({ km: last.km + seg.km, m: last.m + seg.ascentM - seg.descentM });
          return acc;
        },
        [{ km: 0, m: 0 }],
      )
    : null;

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

  return (
    <div className="vy-page">
      <NotLiveNote />

      <section className="vy-card" aria-label="This outing at a glance">
        <div className="vy-card-head">
          <IconTile icon="hike" hue="gold" />
          <div>
            <h2>{route.name}</h2>
            <p className="vy-card-sub">
              {relativeDay(startAt, world.now, zone)} {fmtClock(startAt, zone)} start. Change anything below.
            </p>
          </div>
        </div>
        <dl className="vy-stats3 vy-stats3-big">
          <div>
            <dd>{fmtDistance(est.distanceKm, units)}</dd>
            <dt>Distance</dt>
          </div>
          <div>
            <dd>{est.ascentM ? fmtElevation(est.ascentM, units) : "None"}</dd>
            <dt>Climb</dt>
          </div>
          <div>
            <dd aria-label={`${fmtHours(est.rangeH[0])} to ${fmtHours(est.rangeH[1])}`}>
              {(Math.round(est.rangeH[0] * 10) / 10).toFixed(1)}–{(Math.round(est.rangeH[1] * 10) / 10).toFixed(1)} h
            </dd>
            <dt>Estimated time</dt>
          </div>
        </dl>
        {hyd.packL ? (
          <div className="vy-carry">
            <Icon name="drop" size={26} />
            <div>
              <span>Water to carry (estimate)</span>
              <strong>{fmtLiterRange(hyd.packL[0], hyd.packL[1], 0)}</strong>
            </div>
            <span className="vy-pill-gold">A planning range, not an amount to drink</span>
          </div>
        ) : null}
      </section>

      <Section title="The route" lead="Start with the example from the specification, or put in your own numbers. This build has no map: distance and climb are what you enter.">
        <Chips
          label="Route"
          wrap
          options={[
            { value: "fixture", label: "Example: 10.7 mi loop", icon: "hike" },
            { value: "custom", label: "My own numbers", icon: "edit" },
          ]}
          value={plan.preset}
          onChange={(preset) => setPlan(preset === "fixture" ? { preset, distanceKm: 10.7 * KM_PER_MI, ascentM: 740, paceKmh: 2 * KM_PER_MI, paceKind: "known", breaksMin: 39 } : { preset })}
        />
        <div className="vy-fields" key={`${plan.preset}-${units}`}>
          <Num label="Distance" unit={us ? "mi" : "km"} initial={r1(us ? plan.distanceKm / KM_PER_MI : plan.distanceKm)} min={0.1} max={200} onCommit={(n) => n != null && edit({ distanceKm: us ? n * KM_PER_MI : n })} />
          <Num label="Total climb" unit={us ? "ft" : "m"} initial={Math.round(us ? plan.ascentM * FT_PER_M : plan.ascentM)} max={30000} onCommit={(n) => edit({ ascentM: n == null ? 0 : us ? n / FT_PER_M : n })} />
          <Num label="Pace" unit={us ? "mph" : "km/h"} initial={r1(us ? plan.paceKmh / KM_PER_MI : plan.paceKmh)} min={0.3} max={25} onCommit={(n) => n != null && edit({ paceKmh: us ? n * KM_PER_MI : n })} />
          <Num label="Breaks" unit="min" initial={plan.breaksMin} max={600} onCommit={(n) => edit({ breaksMin: n ?? 0 })} />
        </div>
        {!fixture ? (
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
        ) : null}
        <div className="vy-stats">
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
        {profile ? <Profile points={profile} units={units} /> : null}
        <details className="vy-details">
          <summary>What this estimate assumes</summary>
          <List items={[...est.assumptions, "The range is a planning allowance (5% faster to 20% slower while moving), not a statistical interval."]} />
        </details>
      </Section>

      <Section title="When">
        <Chips label="Day" options={dayOptions} value={plan.startDay} onChange={(startDay) => setPlan({ startDay })} />
        <Chips label="Start time" options={hourOptions} value={plan.startHour} onChange={(startHour) => setPlan({ startHour })} />
        {sunrise != null && sunset != null ? (
          <DaylightArc sunrise={sunrise} sunset={sunset} start={startAt} finish={finishAt} finishLate={finishLate} turnaround={turn} now={world.now} zone={zone} />
        ) : (
          <Callout tone="unknown" icon="info" title="Sunrise and sunset unavailable">
            <p>Without them there is no latest-start or turn-around time. Carry a light.</p>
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
        <KeyValue
          rows={[
            { label: "Expected back", value: `${fmtClock(finishAt, zone)} (as late as ${fmtClock(finishLate, zone)})` },
            ...(turn != null ? [{ label: "Turn around by", value: `${fmtClock(turn, zone)}, wherever you are` }] : []),
            ...(latest != null ? [{ label: "Latest start", value: `${fmtClock(latest, zone)} to finish 30 min before sunset at the slow end` }] : []),
          ]}
        />
      </Section>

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
      </Section>

      <Section title="Water to carry" lead="An amount to have with you, worked out leg by leg from a rate you choose. It is never an amount you are told to drink.">
        <Chips
          label="Planning rate"
          wrap
          options={[
            { value: "fixture", label: "Example hiker, 0.5–0.7 L/h" },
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
      </Section>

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
            <Button icon="download" kind="primary" onClick={() => void host.save?.("veyentra-trip-plan.txt", tripText(), "text/plain")}>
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
      </Section>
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
