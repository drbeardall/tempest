import { useMemo, useState } from "react";
import { Pressable, Share, StyleSheet, View } from "react-native";
import { Icon } from "../art";
import { DAY, HOUR, REFERENCE_RATES, calibrateSweatRate, fmtClock, fmtDistance, fmtElevation, fmtHours, fmtLiterRange, fmtPrecip, fmtSpeed, fmtTemp, fmtWeekday, kgToLb, lbToKg, relativeDay } from "../core";
import type { GearItem, PlanState, RefillStatus } from "../core";
import { ActionTag, BigNumber, Btn, Bullets, Callout, Chips, Details, KeyValue, Note, Num, Section, Sources, T, Tag, Toggle, Wrap, cardStyle } from "../kit";
import { NotLiveNote } from "../sheets";
import { Disclosure, PhotoHeading } from "../Reference";
import { useStore } from "../store";

const KM_PER_MI = 1.609344;
const FT_PER_M = 3.28084;
const r1 = (n: number) => Math.round(n * 10) / 10;
const r2 = (n: number) => Math.round(n * 100) / 100;

const STATUS_OPTIONS: { value: RefillStatus; label: string }[] = [
  { value: "accepted", label: "Verified today" },
  { value: "unverified", label: "Not verified" },
  { value: "advisory", label: "Under advisory" },
  { value: "closed", label: "Closed" },
  { value: "seasonal-off", label: "Shut off for the season" },
  { value: "inaccessible", label: "Can't reach it" },
];

function groupOf(g: GearItem): string {
  if (!g.group || g.group === "Feet" || g.group === "Sun" || g.group === "Rain") return "Clothing";
  return g.group;
}

function Calibration({ onUse, us }: { onUse: (rate: number) => void; us: boolean }) {
  const [v, setV] = useState<{ pre: number | null; post: number | null; fluids: number | null; urine: number | null; hours: number | null }>({ pre: null, post: null, fluids: null, urine: 0, hours: null });
  const ready = v.pre != null && v.post != null && v.fluids != null && v.hours != null;
  const result = ready ? calibrateSweatRate({ preMassKg: us ? lbToKg(v.pre as number) : (v.pre as number), postMassKg: us ? lbToKg(v.post as number) : (v.post as number), fluidsL: v.fluids as number, urineL: v.urine ?? 0, durationH: v.hours as number }) : null;
  return (
    <Details summary="Measure your own rate on a real outing">
      <T v="lead">Weigh yourself before and after an outing like the one you are planning, in dry clothes, and note what you drank. Never dehydrate on purpose to get a number.</T>
      <Wrap>
        <Num label="Weight before" unit={us ? "lb" : "kg"} initial={null} min={20} max={700} onCommit={(pre) => setV((s) => ({ ...s, pre }))} />
        <Num label="Weight after" unit={us ? "lb" : "kg"} initial={null} min={20} max={700} onCommit={(post) => setV((s) => ({ ...s, post }))} />
        <Num label="Fluids drunk" unit="L" initial={null} max={20} onCommit={(fluids) => setV((s) => ({ ...s, fluids }))} />
        <Num label="Urine passed" unit="L" initial={0} max={10} hint="Estimate. 0 if none." onCommit={(urine) => setV((s) => ({ ...s, urine }))} />
        <Num label="Time out" unit="h" initial={null} max={48} onCommit={(hours) => setV((s) => ({ ...s, hours }))} />
      </Wrap>
      {result ? (
        <>
          <KeyValue
            rows={[
              { label: "Sweat loss", value: `${result.sweatLossL} L (${us ? `${r1(kgToLb(result.sweatLossL))} lb` : `${result.sweatLossL} kg`})` },
              { label: "Rate", value: result.rateLPerH != null ? `${result.rateLPerH} L per hour` : "Not usable" },
              { label: "Weight change", value: `${result.massChangePct > 0 ? "+" : ""}${result.massChangePct}%` },
            ]}
          />
          <Bullets items={result.flags} />
          <T v="hint">{result.formula}. The planning range offered below is 15% either side of this one measurement: an allowance, not a statistic. Several comparable outings give a better range.</T>
          {result.usable && result.rateLPerH != null && result.rateLPerH > 0 ? (
            <Btn icon="check" onPress={() => onUse(result.rateLPerH as number)}>
              Plan with {r2(result.rateLPerH * 0.85)}–{r2(result.rateLPerH * 1.15)} L/h
            </Btn>
          ) : null}
        </>
      ) : (
        <T v="hint">Fill in the weights, what you drank and the time to see a rate.</T>
      )}
      <Sources ids={["S03"]} />
    </Details>
  );
}

export default function Plan() {
  const { saved, setPlan, world, place, plan: m, c } = useStore();
  const plan = saved.plan;
  const units = saved.prefs.units;
  const zone = place.zone;
  const us = units === "us";
  const { routeReady, route, est, startAt, finishAt, finishLate, sunrise, sunset, latest, turn, lateDark, win, cond, alerts, official, hyd, day0, gear, review } = m;

  const packed = useMemo(() => new Set(plan.packed), [plan.packed]);
  const toPack = gear.filter((g) => g.cls === "wear" || g.cls === "carry" || g.cls === "optional");
  const leave = gear.filter((g) => g.cls === "not-needed" || g.cls === "not-suitable");
  const groups = [...new Set(toPack.map((g) => groupOf(g)))];
  const toggle = (id: string) => setPlan({ packed: packed.has(id) ? plan.packed.filter((x) => x !== id) : [...plan.packed, id] });
  const edit = (patch: Partial<PlanState>) => setPlan({ ...patch, preset: "custom" });
  const dayOptions = [0, 1, 2].map((d) => ({ value: d as 0 | 1 | 2, label: d === 0 ? "Today" : d === 1 ? "Tomorrow" : fmtWeekday(day0 + d * DAY + 12 * HOUR, zone, true) }));
  const hourOptions = [5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16].map((h) => ({ value: h, label: fmtClock(day0 + h * HOUR, zone).replace(":00", "") }));

  const tripText = () => !routeReady ? "Complete the route distance and pace before sharing a trip plan." : [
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
    <View style={styles.page}>
      <View style={[{ gap: 10, padding: 0, borderRadius: 13, borderWidth: 1, overflow: "hidden" }, cardStyle(c)]}>
        <PhotoHeading scene="trail-peak" title="Trail Planner" subtitle={routeReady ? route.name : "Your next outing starts here"} height={166} />
        <View style={{ flexDirection: "row", paddingHorizontal: 8, paddingBottom: 12 }}>
          {[
            { label: "Distance", value: routeReady ? fmtDistance(est.distanceKm, units) : "—" },
            { label: "Gain", value: routeReady ? fmtElevation(est.ascentM, units) : "—" },
            { label: "Est. time", value: routeReady ? `${est.rangeH[0].toFixed(1)}–${est.rangeH[1].toFixed(1)} h` : "—" },
          ].map((x, i) => <View key={x.label} accessible accessibilityLabel={`${x.label}: ${x.value}`} style={{ flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderLeftColor: c.line }}>
            <T v="strong" style={{ fontSize: 18, lineHeight: 23, textAlign: "center" }}>{x.value}</T><T v="hint">{x.label}</T>
          </View>)}
        </View>
      </View>
      <View style={[{ padding: 14, gap: 8, borderRadius: 13, borderWidth: 1 }, cardStyle(c)]} accessibilityLabel="Water to carry estimate">
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}><Icon name="drop" size={27} color={c.hue.blue} /><T v="strong">Water to Carry</T><T v="hint">Estimate</T></View>
        <T v="title" style={{ fontSize: 40, lineHeight: 48, textAlign: "center" }}>{hyd.packL ? fmtLiterRange(hyd.packL[0], hyd.packL[1], 0) : "— L"}</T>
        {hyd.massKg && hyd.massLb ? <T v="small" style={{ textAlign: "center" }}>{us ? `${hyd.massLb[0]}–${hyd.massLb[1]} lb` : `${hyd.massKg[0]}–${hyd.massKg[1]} kg`} of water</T> : null}
        <View style={{ alignSelf: "center", paddingVertical: 4, paddingHorizontal: 10, borderRadius: 7, backgroundColor: "#F2B760" }}><T v="small" color="#1C1305" style={{ fontSize: 12.5 }}>{hyd.packL ? "Planning range · not an amount to drink" : routeReady ? "Choose a planning rate below" : "Add your route & planning rate"}</T></View>
        <T v="small">{hyd.packL ? `Based on your entered route, pace, rate and reserve.${hyd.accepted.length ? " Includes verified refills." : " No refill counted."}` : "Enter distance, climb and pace, then choose a water-planning rate to see your carrying estimate."}</T>
        {hyd.flags.length && hyd.status !== "needs-rate" ? <Bullets items={hyd.flags} /> : null}
      </View>
      {lateDark && sunset != null ? <Callout tone="caution" icon="headlamp" title="This plan may finish after sunset"><T v="small">Sunset is {fmtClock(sunset, zone)}. Review your start time and carry a headlamp for everyone.</T></Callout> : null}
      {alerts.length ? <Callout tone="caution" icon="alert" title="Alerts overlap your outing"><T v="small">{alerts.map((a) => a.event).join(", ")}</T></Callout> : null}

      <Disclosure title="Route details" icon="hike">
      <Section title="The route" lead="Enter the distance and climb for your actual outing. Confirm them with your map or route provider; Veyentra has not surveyed the trail.">
        <View key={`${plan.preset}-${units}`}>
          <Wrap>
            <Num label="Distance" unit={us ? "mi" : "km"} initial={r1(us ? plan.distanceKm / KM_PER_MI : plan.distanceKm)} min={0.1} max={200} onCommit={(n) => n != null && edit({ distanceKm: us ? n * KM_PER_MI : n })} />
            <Num label="Total climb" unit={us ? "ft" : "m"} initial={Math.round(us ? plan.ascentM * FT_PER_M : plan.ascentM)} max={30000} onCommit={(n) => edit({ ascentM: n == null ? 0 : us ? n / FT_PER_M : n })} />
            <Num label="Pace" unit={us ? "mph" : "km/h"} initial={r1(us ? plan.paceKmh / KM_PER_MI : plan.paceKmh)} min={0.3} max={25} onCommit={(n) => n != null && edit({ paceKmh: us ? n * KM_PER_MI : n })} />
            <Num label="Breaks" unit="min" initial={plan.breaksMin} max={600} onCommit={(n) => edit({ breaksMin: n ?? 0 })} />
          </Wrap>
        </View>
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
        {routeReady ? <>
        <BigNumber label="Door to door" value={fmtHours(est.totalH)} sub={`Plan for ${fmtHours(est.rangeH[0])} to ${fmtHours(est.rangeH[1])}`} />
        <KeyValue
          rows={[
            { label: "Moving", value: `${fmtHours(est.movingH)} over ${fmtDistance(est.distanceKm, units)}` },
            { label: "Breaks", value: fmtHours(est.breaksH) },
            { label: "Climb", value: est.ascentM ? fmtElevation(est.ascentM, units) : "None entered" },
          ]}
        />
        <Details summary="What this estimate assumes">
          <Bullets items={[...est.assumptions, "The range is a planning allowance (5% faster to 20% slower while moving), not a statistical interval."]} />
        </Details>
        </> : <Callout tone="unknown" icon="info" title="Add your route"><T v="small">A positive distance and a valid pace, climb and break time are needed before an outing duration can be calculated.</T></Callout>}
      </Section>
      </Disclosure>

      <Disclosure title="Start time & daylight" icon="clock">
      <Section title="When">
        <Chips label="Day" options={dayOptions} value={plan.startDay} onChange={(startDay) => setPlan({ startDay })} />
        <Chips label="Start time" options={hourOptions} value={plan.startHour} onChange={(startHour) => setPlan({ startHour })} />
        {startAt < world.now ? (
          <Callout tone="unknown" icon="clock" title="That start time has passed">
            <T v="small">Pick a later time or another day.</T>
          </Callout>
        ) : null}
        {lateDark && sunset != null ? (
          <Callout tone="caution" icon="headlamp" title={finishAt > sunset ? "This finishes after sunset" : "At the slow end, this finishes after sunset"}>
            <T v="small">
              Sunset is {fmtClock(sunset, zone)}.{latest != null ? ` To be back half an hour before it even at the slow end, start by ${fmtClock(latest, zone)}.` : ""} Start earlier, shorten the route, or plan on a headlamp for everyone.
            </T>
          </Callout>
        ) : null}
        <KeyValue
          rows={[
            ...(sunrise != null && sunset != null ? [{ label: "Daylight", value: `${fmtClock(sunrise, zone)} to ${fmtClock(sunset, zone)}` }] : [{ label: "Daylight", value: "Sunrise and sunset unavailable. Carry a light." }]),
            { label: "Start", value: `${relativeDay(startAt, world.now, zone)} ${fmtClock(startAt, zone)}` },
            { label: "Expected back", value: routeReady ? `${fmtClock(finishAt, zone)} (as late as ${fmtClock(finishLate, zone)})` : "Enter route distance and pace first" },
            ...(turn != null ? [{ label: "Turn around by", value: `${fmtClock(turn, zone)}, wherever you are` }] : []),
            ...(latest != null ? [{ label: "Latest start", value: `${fmtClock(latest, zone)} to finish 30 min before sunset at the slow end` }] : []),
          ]}
        />
      </Section>
      </Disclosure>

      <Disclosure title="Weather along your plan" icon="sun">
      <Section title="The forecast for those hours" aside={<ActionTag action={win ? win.action : "cannot-assess"} />}>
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
            {win.constraints.length ? <Bullets items={win.constraints.map((k) => k.text)} /> : null}
            <T v="hint">This is the forecast for {place.name}, not for a trailhead or a summit. Mountains make their own weather: check the forecast for the route itself before you go.</T>
          </>
        ) : (
          <Callout tone="unknown" icon="info" title={routeReady ? "No forecast covers those hours" : "Enter a route first"}>
            <T v="small">{routeReady ? "Clothing, comfort and weather hazards cannot be assessed for this start time. Your entered route information remains available below." : "A valid distance and pace are needed to determine which forecast hours the outing covers."}</T>
          </Callout>
        )}
      </Section>
      </Disclosure>

      <Disclosure title="Water planning & refills" icon="drop">
      <Section title="Water to carry" lead="An amount to have with you, worked out leg by leg from a rate you choose. It is never an amount you are told to drink.">
        <Chips
          label="Planning rate"
          wrap
          options={[...REFERENCE_RATES.map((r) => ({ value: r.id, label: `${r.label}, ${r.rate.lo}–${r.rate.hi} L/h` })), { value: "custom", label: "My own range" }, { value: "none", label: "No rate" }]}
          value={plan.rateId}
          onChange={(rateId) => setPlan({ rateId })}
        />
        <View key={plan.rateId}>
          <Wrap>
            {plan.rateId === "custom" ? (
              <>
                <Num label="Low" unit="L/h" initial={plan.customRate[0]} min={0.05} max={3} onCommit={(n) => n != null && setPlan({ customRate: [n, plan.customRate[1]] })} />
                <Num label="High" unit="L/h" initial={plan.customRate[1]} min={0.05} max={3} onCommit={(n) => n != null && setPlan({ customRate: [plan.customRate[0], n] })} />
              </>
            ) : null}
            <Num label="Reserve" unit="L" initial={plan.reserveL} max={5} hint="For delays. Carried once, not per leg." onCommit={(n) => setPlan({ reserveL: n ?? 0 })} />
            <Num label="My bottles hold" unit="L" initial={plan.capacityL} max={30} hint="Optional" onCommit={(n) => setPlan({ capacityL: n })} />
          </Wrap>
        </View>
        <Toggle label="There is a water source about halfway" detail="Only a source verified today is counted." value={plan.refillOn} onChange={(refillOn) => setPlan({ refillOn })} />
        {plan.refillOn ? (
          official ? (
            <Callout tone="caution" icon="drop" title="A water-quality record covers this area">
              <T v="small">{official.note} The source is treated as that record says, whatever is chosen here.</T>
            </Callout>
          ) : (
            <Chips label="State of the source" wrap options={STATUS_OPTIONS} value={plan.refillStatus} onChange={(refillStatus) => setPlan({ refillStatus })} />
          )
        ) : null}
        {hyd.packL && hyd.massKg && hyd.massLb ? <BigNumber label="Pack at the start" value={fmtLiterRange(hyd.packL[0], hyd.packL[1], 0)} sub={us ? `${hyd.massLb[0]}–${hyd.massLb[1]} lb of water` : `${hyd.massKg[0]}–${hyd.massKg[1]} kg of water`} /> : null}
        {routeReady ? <KeyValue
          rows={[
            ...hyd.legs.map((l) => ({ label: `${l.from} to ${l.to}`, value: hyd.status === "needs-rate" ? `${fmtHours(l.hours)}, no rate chosen` : `${fmtLiterRange(l.needL[0], l.needL[1])} over ${fmtHours(l.hours)}` })),
            ...(hyd.availabilityL && hyd.carryL
              ? [
                  { label: "Whole outing", value: `${fmtLiterRange(hyd.availabilityL[0], hyd.availabilityL[1])} at the planning rate` },
                  { label: "Reserve", value: `${hyd.reserveL} L, carried once` },
                  { label: "Most carried at once", value: `${fmtLiterRange(hyd.carryL[0], hyd.carryL[1])}, rounded up to whole liters to pack` },
                ]
              : []),
          ]}
        /> : null}
        {hyd.flags.map((f) => (
          <Callout key={f} tone={hyd.status === "needs-rate" ? "unknown" : "caution"} icon={hyd.status === "needs-rate" ? "info" : "alert"} title={hyd.status === "needs-rate" ? "No amount shown" : "Review the plan"}>
            <T v="small">{f}</T>
          </Callout>
        ))}
        {hyd.alternatives.length ? <Bullets items={hyd.alternatives} /> : null}
        <View style={{ gap: 6, padding: 14, borderRadius: 14, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
          {hyd.drinking.map((d) => (
            <T key={d} v="strong">
              {d}
            </T>
          ))}
        </View>
        <Details summary="How this was worked out">
          <Bullets items={hyd.assumptions} />
          <T v="hint">Rule R-HYDRATE-1: water to carry = planning rate × leg time + one reserve. Not clinically reviewed.</T>
          <Sources ids={hyd.sourceIds} />
        </Details>
        <Calibration us={us} onUse={(rate) => setPlan({ rateId: "custom", customRate: [r2(rate * 0.85), r2(rate * 1.15)] })} />
      </Section>
      </Disclosure>

      <Disclosure title="Packing list & trip sharing" icon="bag">
      <Section title="Pack and check" aside={<T v="hint">{`${toPack.filter((g) => packed.has(g.id)).length} of ${toPack.length} checked`}</T>}>
        {!routeReady ? <Note>These are preparation basics. Enter your route, timing and water-planning inputs before reviewing the complete outing list.</Note> : null}
        {review.needed ? (
          <Callout tone="caution" icon="alert" title="Plan review">
            <T v="small">{review.message}</T>
          </Callout>
        ) : (
          <Callout tone="notice" icon="check" title="Every essential item is checked">
            <T v="small">Checked means you told the app you have it. It can&apos;t see your pack.</T>
          </Callout>
        )}
        {groups.map((group) => (
          <View key={group}>
            <T v="label">{group}</T>
            {toPack
              .filter((g) => groupOf(g) === group)
              .map((g, i) => {
                const on = packed.has(g.id);
                return (
                  <Pressable key={g.id} onPress={() => toggle(g.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={`${g.label}${g.critical ? ", essential" : ""}`} style={[styles.check, { borderTopColor: c.line, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
                    <View style={[styles.box, { borderColor: on ? c.accentBg : c.line2, backgroundColor: on ? c.accentBg : c.surface }]}>{on ? <Icon name="check" size={16} color="#FFFFFF" /> : null}</View>
                    <Icon name={g.icon} size={22} color={c.ink3} />
                    <View style={{ flex: 1, gap: 3 }}>
                      <T v="strong" color={on ? c.ink2 : c.ink}>
                        {g.label}
                      </T>
                      {g.critical ? <Tag tone="caution">Essential</Tag> : g.cls === "optional" ? <Tag tone="neutral">Optional</Tag> : null}
                      <T v="small">{g.reason}</T>
                    </View>
                  </Pressable>
                );
              })}
          </View>
        ))}
        {leave.length ? (
          <View>
            <T v="label">Leave behind</T>
            {leave.map((g) => (
              <View key={g.id} style={styles.check}>
                <View style={[styles.box, { borderColor: c.line2, borderStyle: "dashed" }]} />
                <Icon name={g.icon} size={22} color={c.ink3} />
                <View style={{ flex: 1, gap: 3 }}>
                  <T v="strong">{g.label}</T>
                  <T v="small">{g.reason}</T>
                </View>
              </View>
            ))}
          </View>
        ) : null}
        <Wrap>
          <Btn kind="primary" icon="share" disabled={!routeReady} onPress={() => void Share.share({ message: tripText() }).catch(() => undefined)}>
            Share a trip plan to leave behind
          </Btn>
          {plan.packed.length ? (
            <Btn icon="refresh" onPress={() => setPlan({ packed: [] })}>
              Clear the checks
            </Btn>
          ) : null}
        </Wrap>
        <T v="hint">The list follows the Ten Essentials as the National Park Service describes them, adjusted for this outing&apos;s length, light and forecast. Sharing opens your phone&apos;s share sheet: the app can&apos;t tell whether anyone received it.</T>
        <Note>Tell someone before you go. A plan on your phone helps nobody if the phone is with you.</Note>
        <Sources ids={["S13", "S51"]} />
      </Section>
      </Disclosure>
      <Disclosure title="Live data status" icon="info"><NotLiveNote /></Disclosure>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { padding: 12, paddingBottom: 24, gap: 10 },
  check: { flexDirection: "row", gap: 12, paddingVertical: 11, alignItems: "flex-start" },
  box: { width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
