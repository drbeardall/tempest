/**
 * Health: a check-in that puts red flags first, and three plain logs (blood
 * pressure, glucose, fluids). It describes published guidance and what a number
 * falls under. It never diagnoses, never doses, and never says a reading is fine.
 */
import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Icon } from "../art";
import { ActivityPanel } from "../ActivityPanel";
import {
  CLINICAL_REVIEW_STATE,
  GLUCOSE_CURRENT_MIN,
  GLUCOSE_SUPPLY_NOTES,
  RED_FLAGS,
  SYMPTOMS,
  bpView,
  fluidSummary,
  fmtClock,
  fmtGlucose,
  glucoseFromInput,
  glucoseView,
  lowGlucoseGuide,
  relativeDay,
  startOfLocalDay,
  triage,
  validateBp,
  validateGlucose,
} from "../core";
import type { FluidEntry, GlucoseReading, PulseReading, RedFlagId, SymptomId, Triage, UserPrefs } from "../core";
import { BigNumber, Btn, Bullets, Callout, Chips, Details, Figure, Note, Num, NumberField, Section, Sources, T, Tag, Toggle, Wrap } from "../kit";
import { CallButton, CardLibrary, useDiagram } from "../sheets";
import { useStore } from "../store";
import { FONT, tint } from "../theme";
import type { Tone } from "../theme";
import { Disclosure, PhotoHeading } from "../Reference";

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/** An id and a timestamp for a new log entry. Called from event handlers only. */
const stamp = (): { id: string; t: number } => ({ id: uid(), t: Date.now() });

const LEVEL_TONE: Record<Triage["level"], Tone> = { emergency: "danger", urgent: "danger", caution: "caution", info: "neutral" };

export function TriageResult({ result }: { result: Triage }) {
  const { c } = useStore();
  const tone = LEVEL_TONE[result.level];
  const edge = tone === "danger" ? c.danger : tone === "caution" ? c.caution : c.line2;
  return (
    <View accessibilityRole={result.level === "emergency" ? "alert" : undefined} style={{ gap: 11, padding: 15, borderRadius: 18, borderWidth: 1, borderColor: edge.startsWith("#") ? tint(edge, 0.6) : edge, backgroundColor: tone === "danger" ? c.dangerBg : tone === "caution" ? c.cautionBg : c.surface }}>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <Icon name={result.level === "emergency" || result.level === "urgent" ? "alert" : "info"} size={22} color={tone === "neutral" ? c.ink2 : edge} />
        <T v="h2" style={{ flex: 1 }}>
          {result.title}
        </T>
      </View>
      {result.level === "emergency" ? <CallButton number="911" label="Call 911" big /> : null}
      <Bullets items={result.actions} ordered />
      {result.contacts.map((k) => (
        <CallButton key={k.number} number={k.number} label={`${k.label}: ${k.number}`} quiet />
      ))}
      {result.considerations.length ? (
        <View style={{ gap: 9 }}>
          <T v="h3">What this can be associated with</T>
          {result.considerations.map((k) => (
            <View key={k.title} style={{ gap: 3 }}>
              <T v="strong">{k.title}</T>
              <T v="small">{k.text}</T>
              <Sources ids={k.sourceIds} />
            </View>
          ))}
        </View>
      ) : null}
      {result.asks.length ? (
        <>
          <T v="h3">It would help to know</T>
          <Bullets items={result.asks} />
        </>
      ) : null}
      {result.notes.map((n) => (
        <T v="hint" key={n}>
          {n}
        </T>
      ))}
    </View>
  );
}

function CheckIn({ bloodPressure }: { bloodPressure: ReactNode }) {
  const { today, world, saved, c, dark } = useStore();
  const [flags, setFlags] = useState<RedFlagId[]>([]);
  const [symptoms, setSymptoms] = useState<SymptomId[]>([]);
  const [exerting, setExerting] = useState(false);
  const [showFlags, setShowFlags] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [moreSymptoms, setMoreSymptoms] = useState(false);
  const latest = saved.health.glucose[0];
  const currentGlucose = latest && world.now - latest.sampleAt < GLUCOSE_CURRENT_MIN * 60_000 ? latest.mgdl : null;
  const feelsC = today.hero.feelsC;
  const aqi = world.air?.current.usAqi ?? null;
  const prefs = saved.prefs;
  const result = useMemo(() => (flags.length || symptoms.length ? triage(symptoms, flags, { feelsC, aqi, exerting, prefs, glucoseMgdl: currentGlucose }) : null), [flags, symptoms, exerting, feelsC, aqi, prefs, currentGlucose]);
  const flip = <X extends string>(list: X[], id: X): X[] => list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
  const primary = SYMPTOMS.slice(0, 5);
  const flagPanel = showFlags || (symptoms.length > 0 && !reviewed) || flags.length > 0;
  return <View style={{ gap: 10 }}>
    <PhotoHeading scene="trail-peak" title="Wellness Check-In" subtitle="How are you feeling right now?" icon="heart" height={94} />
    <Pressable onPress={() => setShowFlags(!showFlags)} accessibilityRole="button" accessibilityState={{ expanded: !!flagPanel }} accessibilityLabel="Review emergency warning signs" style={{ padding: 10, minHeight: 52, flexDirection: "row", gap: 9, alignItems: "center", borderRadius: 10, borderWidth: 1, borderColor: tint(c.danger, 0.6), backgroundColor: c.dangerBg }}>
      <Icon name="alert" size={23} color={c.danger} /><View style={{ flex: 1 }}><T v="strong">Emergency signs come first</T><T v="small">Chest pain, trouble breathing, fainting or sudden balance change.</T></View><Icon name={flagPanel ? "chevron-up" : "chevron-down"} size={16} color={c.danger} />
    </Pressable>
    {flagPanel ? <View style={{ gap: 8 }}>
      <T v="strong">Any of these, for you or someone with you?</T>
      {RED_FLAGS.map((f) => {
        const on = flags.includes(f.id);
        return <Pressable key={f.id} onPress={() => setFlags(flip(flags, f.id))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={f.ask} style={[styles.flag, { borderColor: on ? c.danger : c.line2, backgroundColor: on ? c.dangerBg : tint(c.surface2, 0.35) }]}><View style={[styles.box, { borderColor: on ? c.danger : c.line2, backgroundColor: on ? c.dangerSolid : "transparent" }]}>{on ? <Icon name="check" size={15} color="#FFFFFF" /> : null}</View><T v="body" style={{ flex: 1 }}>{f.ask}</T></Pressable>;
      })}
      {!flags.length ? <Btn icon="check" onPress={() => { setReviewed(true); setShowFlags(false); }}>None of these warning signs</Btn> : null}
    </View> : null}
    {result && flags.length ? <TriageResult result={result} /> : null}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {primary.map((s) => {
        const on = symptoms.includes(s.id);
        const label = s.id === "balance" ? "Balance issues" : s.id === "fatigue" ? "Fatigue" : s.label;
        return <Pressable key={s.id} onPress={() => setSymptoms(flip(symptoms, s.id))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.label} style={{ width: "31.6%", minHeight: 90, alignItems: "center", justifyContent: "center", gap: 5, padding: 8, borderRadius: 12, borderWidth: 1.2, borderColor: on ? c.accent : c.cardLine, backgroundColor: on ? tint(c.accent, 0.2) : c.card }}><Icon name={s.icon} size={32} color={on ? c.accent : c.ink2} /><T v="small" color={on ? c.ink : c.ink2} style={{ fontSize: 14, lineHeight: 18, textAlign: "center" }}>{label}</T></Pressable>;
      })}
      <Pressable onPress={() => setMoreSymptoms(!moreSymptoms)} accessibilityRole="button" accessibilityState={{ expanded: moreSymptoms }} style={{ width: "31.6%", minHeight: 90, alignItems: "center", justifyContent: "center", gap: 5, padding: 8, borderRadius: 12, borderWidth: 1.2, borderColor: c.cardLine, backgroundColor: c.card }}><Icon name="more" size={32} color={c.ink2} /><T v="small" style={{ fontSize: 14, lineHeight: 18, textAlign: "center" }}>Other symptoms</T></Pressable>
    </View>
    {moreSymptoms ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>{SYMPTOMS.slice(5).map((s) => {
      const on = symptoms.includes(s.id);
      return <Pressable key={s.id} onPress={() => setSymptoms(flip(symptoms, s.id))} accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={s.label} style={[styles.chip, { minHeight: 44, borderColor: on ? tint(c.gold, 0.62) : c.line2, backgroundColor: on ? tint(c.gold, 0.2) : tint(c.surface2, 0.4) }]}><Icon name={s.icon} size={18} color={on ? c.gold2 : c.ink2} /><T v="small" color={on ? (dark ? c.gold2 : c.ink) : c.ink2}>{s.label}</T></Pressable>;
    })}</View> : null}
    {bloodPressure}
    {flags.length || symptoms.length ? <>
      <Toggle label="I've been working or exercising hard" value={exerting} onChange={setExerting} />
      {result && !flags.length && reviewed ? <TriageResult result={result} /> : null}
      <Btn icon="refresh" onPress={() => { setFlags([]); setSymptoms([]); setExerting(false); setReviewed(false); setShowFlags(false); }}>Clear the check-in</Btn>
    </> : null}
    <Details summary="About this check-in"><T v="hint">This compares what you tap with published first-aid and public-health guidance. It is not a diagnosis, it has not been reviewed by a clinician, and it can&apos;t examine you. If you think it is an emergency, it is: call 911.</T></Details>
  </View>;
}

const BP_TONE: Record<string, Tone> = { neutral: "neutral", notice: "notice", caution: "caution", warning: "danger", danger: "danger" };

function Remove({ label, onPress }: { label: string; onPress: () => void }) {
  const { c } = useStore();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={8} style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
      <Icon name="trash" size={18} color={c.ink3} />
    </Pressable>
  );
}

function BloodPressure() {
  const { saved, setHealth, world, place, c } = useStore();
  const [sys, setSys] = useState("");
  const [dia, setDia] = useState("");
  const [error, setError] = useState<string | null>(null);
  const readings = saved.health.bp;
  const latest = readings[0];
  const view = latest ? bpView(latest) : null;
  const add = () => {
    const s = Number(sys);
    const d = Number(dia);
    const problem = sys === "" || dia === "" ? "Enter both numbers." : validateBp(s, d);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const at = stamp();
    setHealth({ bp: [{ id: at.id, systolic: s, diastolic: d, takenAt: at.t, source: "manual" as const }, ...readings].slice(0, 200) });
    setSys("");
    setDia("");
  };
  return (
    <Section title="Blood pressure" lead="A log for readings you take with your own cuff. Categories follow the American Heart Association chart.">
      <Wrap>
        <NumberField label="Top (systolic)" unit="mm Hg" value={sys} onChangeText={setSys} />
        <NumberField label="Bottom (diastolic)" unit="mm Hg" value={dia} onChangeText={setDia} />
      </Wrap>
      <Btn kind="primary" icon="plus" onPress={add}>
        Add reading
      </Btn>
      {error ? <Note>{error}</Note> : null}
      {latest && view ? (
        <>
          <BigNumber label={`Latest, ${relativeDay(latest.takenAt, world.now, place.zone).toLowerCase()} ${fmtClock(latest.takenAt, place.zone)}`} value={`${latest.systolic}/${latest.diastolic}`} sub={<Tag tone={BP_TONE[view.tone] ?? "neutral"}>{view.label}</Tag>} />
          <T v="body">{view.meaning}</T>
          {view.urgent ? (
            <Callout tone="danger" icon="alert" title="Above 180 and/or 120">
              <T v="small">With any of these symptoms, call 911: {view.urgent.symptoms.join(", ")}.</T>
              <T v="small">{view.urgent.withSymptoms}</T>
              <T v="small">{view.urgent.withoutSymptoms}</T>
              <CallButton number="911" label="Call 911" />
            </Callout>
          ) : null}
          <Bullets items={view.caveats} />
          <View>
            {readings.slice(0, 12).map((r, i) => (
              <View key={r.id} style={[styles.logRow, { borderTopColor: c.line, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
                <T v="small" style={{ flex: 1.2 }}>
                  {relativeDay(r.takenAt, world.now, place.zone)} {fmtClock(r.takenAt, place.zone)}
                </T>
                <T v="strong" style={{ flex: 0.8 }}>
                  {r.systolic}/{r.diastolic}
                </T>
                <T v="small" style={{ flex: 1.3 }}>
                  {bpView(r).label}
                </T>
                <Remove label={`Remove the reading ${r.systolic} over ${r.diastolic}`} onPress={() => setHealth({ bp: readings.filter((x) => x.id !== r.id) })} />
              </View>
            ))}
          </View>
        </>
      ) : (
        <T v="small">No readings yet. Measure the way the instructions with your cuff describe, and the way your clinician showed you.</T>
      )}
      <Sources ids={["S45"]} />
    </Section>
  );
}

const PULSE_METHODS: { value: PulseReading["method"]; label: string }[] = [
  { value: "counted", label: "Counted pulse" },
  { value: "monitor", label: "Monitor / cuff" },
  { value: "wearable", label: "Wearable" },
  { value: "camera-estimate", label: "Separate camera app estimate" },
];

function Pulse() {
  const { saved, setHealth, c, scale, place, world } = useStore();
  const [value, setValue] = useState("");
  const [age, setAge] = useState("0");
  const [method, setMethod] = useState<PulseReading["method"]>("counted");
  const [source, setSource] = useState("");
  const [error, setError] = useState<string | null>(null);
  const add = () => {
    const bpm = Number(value);
    const minutes = Number(age);
    if (!value.trim() || !Number.isFinite(bpm) || bpm <= 0 || bpm > 300 || !age.trim() || !Number.isFinite(minutes) || minutes < 0 || minutes > 10080) {
      setError("Enter a measured pulse above 0 and at most 300 bpm, and a measurement age from 0 to 10,080 minutes. These are input limits, not normal ranges.");
      return;
    }
    const at = stamp();
    setHealth({ pulse: [{ id: at.id, t: at.t, sampleAt: at.t - minutes * 60_000, bpm, method, source: source.trim() || PULSE_METHODS.find((x) => x.value === method)?.label || "Manual entry" }, ...saved.health.pulse].slice(0, 500) });
    setValue("");
    setError(null);
  };
  return (
    <Section title="Heart rate / pulse" lead="Log a reading you actually measured. This screen does not measure your pulse or blood pressure through the camera.">
      <Wrap>
        <NumberField label="Measured pulse" unit="bpm" value={value} onChangeText={setValue} />
        <NumberField label="Minutes since measurement" unit="min" value={age} onChangeText={setAge} />
      </Wrap>
      <Chips label="Measurement method" wrap options={PULSE_METHODS} value={method} onChange={setMethod} />
      <TextInput value={source} onChangeText={setSource} maxLength={80} placeholder="Device or app name (optional)" placeholderTextColor={c.ink3} accessibilityLabel="Pulse device or app name, optional" style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.line2, backgroundColor: c.surface, color: c.ink, fontSize: 16 * scale, fontFamily: FONT.ui }} />
      <Btn kind="primary" icon="plus" onPress={add}>Save measured pulse</Btn>
      {error ? <Note>{error}</Note> : null}
      {method === "camera-estimate" ? <Callout tone="caution" icon="info" title="An estimate from another app"><T v="small">Record the source and when it was measured. This entry does not validate that camera method or turn it into a blood-pressure measurement.</T></Callout> : null}
      {saved.health.pulse.length ? saved.health.pulse.slice(0, 12).map((reading) => <View key={reading.id} style={[styles.logRow, { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }]}>
        <View style={{ flex: 1 }}><T v="strong">{reading.bpm} bpm</T><T v="hint">{relativeDay(reading.sampleAt, world.now, place.zone)} {fmtClock(reading.sampleAt, place.zone)} · {reading.source}</T><T v="hint">{PULSE_METHODS.find((x) => x.value === reading.method)?.label}</T></View>
        <Remove label={`Remove pulse ${reading.bpm} beats per minute`} onPress={() => setHealth({ pulse: saved.health.pulse.filter((x) => x.id !== reading.id) })} />
      </View>) : <T v="small">No pulse readings entered.</T>}
      <Details summary="Cuffs, wearables and camera methods">
        <Bullets items={[
          "Blood pressure: enter a reading from a validated device used according to its instructions. This app does not derive BP from a photograph or pulse value.",
          "Pulse: counted measurements and readings from a monitor or wearable can be logged with their measurement time and source. No wearable connection is enabled by entering its name.",
          "Camera PPG/rPPG estimates a pulse signal; facial identity recognition is a different capability. No camera scanning or facial identification runs in this build.",
          "A future cuffless BP or camera integration needs a specific validated device or method, its intended use, authorization where required, and device testing. It must not invent clinical numbers.",
          "Chest pain, trouble breathing, fainting or sudden neurological symptoms need prompt attention regardless of a number in this log. A reading does not clear you for an activity.",
        ]} />
      </Details>
    </Section>
  );
}

function Glucose() {
  const { saved, setHealth, setPrefs, world, c } = useStore();
  const prefs = saved.prefs;
  const [value, setValue] = useState("");
  const [source, setSource] = useState<GlucoseReading["source"]>("fingerstick");
  const [error, setError] = useState<string | null>(null);
  const [awake, setAwake] = useState(true);
  const [canSwallow, setCanSwallow] = useState(true);
  const fifteen = useDiagram("fifteen");
  const readings = saved.health.glucose;
  const latest = readings[0];
  const view = latest ? glucoseView(latest, world.now, prefs.glucoseUnit) : null;
  const guide = latest ? lowGlucoseGuide(latest, world.now, { awake, canSwallow }, prefs) : null;
  const add = () => {
    const n = Number(value.replace(",", "."));
    const problem = value === "" ? "Enter a reading." : validateGlucose(n, prefs.glucoseUnit);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    const at = stamp();
    setHealth({ glucose: [{ id: at.id, mgdl: glucoseFromInput(n, prefs.glucoseUnit), sampleAt: at.t, receivedAt: at.t, source }, ...readings].slice(0, 200) });
    setValue("");
  };
  return (
    <Section title="Glucose" lead="For people who manage diabetes. Readings are ones you type in: this build does not connect to a meter or sensor.">
      <Toggle label="I manage diabetes and have a care plan" detail="Adds your supplies to packing lists and shows low-reading steps." value={prefs.hasGlucosePlan} onChange={(hasGlucosePlan) => setPrefs({ hasGlucosePlan })} />
      {prefs.hasGlucosePlan ? (
        <>
          <Chips
            label="Unit"
            wrap
            options={[
              { value: "mg/dL", label: "mg/dL" },
              { value: "mmol/L", label: "mmol/L" },
            ]}
            value={prefs.glucoseUnit}
            onChange={(glucoseUnit: UserPrefs["glucoseUnit"]) => setPrefs({ glucoseUnit })}
          />
          <NumberField label="Reading, taken just now" unit={prefs.glucoseUnit} value={value} onChangeText={setValue} />
          <Chips
            label="How it was measured"
            wrap
            options={[
              { value: "fingerstick", label: "Fingerstick" },
              { value: "cgm", label: "Read off my sensor" },
              { value: "manual", label: "Other" },
            ]}
            value={source}
            onChange={setSource}
          />
          <Btn kind="primary" icon="plus" onPress={add}>
            Add reading
          </Btn>
          {error ? <Note>{error}</Note> : null}
          {latest && view && guide ? (
            <>
              <BigNumber
                label={`${view.sourceText}, ${view.ageText}`}
                value={view.valueText}
                sub={
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Tag tone={view.band === "not-low" ? "neutral" : "danger"}>{view.band === "severe-low" ? "Severely low" : view.band === "low" ? `Below ${fmtGlucose(70, prefs.glucoseUnit)}` : `Not below ${fmtGlucose(70, prefs.glucoseUnit)}`}</Tag>
                    {!view.current ? (
                      <Tag tone="unknown" icon="clock">
                        Not current
                      </Tag>
                    ) : null}
                  </View>
                }
              />
              {view.notes.map((n) => (
                <Note key={n}>{n}</Note>
              ))}
              {view.band !== "not-low" || !awake || !canSwallow ? (
                <>
                  <Toggle label="The person is awake" value={awake} onChange={setAwake} />
                  <Toggle label="They can swallow" value={canSwallow} onChange={setCanSwallow} />
                </>
              ) : null}
              {guide.level !== "none" ? (
                <Callout tone="danger" icon={guide.level === "emergency" ? "phone" : "glucose"} title={guide.title}>
                  {guide.level === "emergency" ? <CallButton number="911" label="Call 911" /> : null}
                  <Bullets items={guide.steps} ordered={guide.level === "treat"} />
                  {guide.footnotes.map((f) => (
                    <T v="small" key={f}>
                      {f}
                    </T>
                  ))}
                  <Sources ids={guide.sourceIds} />
                </Callout>
              ) : (
                <T v="small">{guide.steps[0]}</T>
              )}
              {guide.level === "treat" && fifteen ? <Figure diagram={fifteen} /> : null}
              <Details summary={`Earlier readings (${readings.length})`}>
                {readings.slice(0, 12).map((r, i) => {
                  const v = glucoseView(r, world.now, prefs.glucoseUnit);
                  return (
                    <View key={r.id} style={[styles.logRow, { borderTopColor: c.line, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
                      <T v="small" style={{ flex: 1 }}>
                        {v.ageText}
                      </T>
                      <T v="strong" style={{ flex: 1 }}>
                        {v.valueText}
                      </T>
                      <T v="small" style={{ flex: 1 }}>
                        {v.sourceText}
                      </T>
                      <Remove label={`Remove the reading ${v.valueText}`} onPress={() => setHealth({ glucose: readings.filter((x) => x.id !== r.id) })} />
                    </View>
                  );
                })}
              </Details>
            </>
          ) : (
            <T v="small">No readings yet. The app never guesses a glucose level from how you feel or what you ate.</T>
          )}
          <Details summary="Supplies in heat and cold">
            <Bullets items={GLUCOSE_SUPPLY_NOTES} />
            <Sources ids={["S18", "S24"]} />
          </Details>
          <T v="hint">No insulin, medication or carbohydrate amounts are calculated here beyond the CDC&apos;s published 15-15 steps. Your care plan and your clinician decide those.</T>
        </>
      ) : null}
    </Section>
  );
}

const FLUID_MODES: { value: UserPrefs["fluid"]["mode"]; label: string }[] = [
  { value: "none", label: "Off" },
  { value: "track-only", label: "Just keep a log" },
  { value: "user-goal", label: "My own goal" },
  { value: "clinician-plan", label: "A plan from my clinician" },
];

function Fluids() {
  const { saved, setHealth, setPrefs, world, place, c } = useStore();
  const fluid = saved.prefs.fluid;
  const us = saved.prefs.units === "us";
  const day0 = startOfLocalDay(world.now, place.zone);
  const todays = saved.health.fluids.filter((e) => e.t >= day0);
  const summary = fluidSummary(saved.health.fluids, world.now, place.zone, fluid);
  const [kind, setKind] = useState<FluidEntry["kind"]>("water");
  const add = (liters: number) => setHealth({ fluids: [{ ...stamp(), liters, kind }, ...saved.health.fluids].slice(0, 400) });
  const amounts = us
    ? [
        { l: 0.2366, label: "8 oz" },
        { l: 0.3549, label: "12 oz" },
        { l: 0.4732, label: "16 oz" },
        { l: 0.7098, label: "24 oz" },
      ]
    : [
        { l: 0.25, label: "250 mL" },
        { l: 0.33, label: "330 mL" },
        { l: 0.5, label: "500 mL" },
        { l: 0.75, label: "750 mL" },
      ];
  return (
    <Section title="Fluids" lead="A log, if you want one. There is no daily quota here: needs vary with your size, the weather, what you eat and your health.">
      <Chips label="Fluid tracking" wrap options={FLUID_MODES} value={fluid.mode} onChange={(mode) => setPrefs({ fluid: { ...fluid, mode } })} />
      {fluid.mode === "user-goal" ? <Num key="goal" label="My goal for the day" unit="L" initial={fluid.goalL} min={0.1} max={20} onCommit={(goalL) => setPrefs({ fluid: { ...fluid, goalL } })} /> : null}
      {fluid.mode === "clinician-plan" ? (
        <>
          <Num key="limit" label="Daily limit from my clinician" unit="L" initial={fluid.maxL} min={0.1} max={20} onCommit={(maxL) => setPrefs({ fluid: { ...fluid, maxL } })} />
          <Callout tone="notice" icon="lock" title="Your clinician's plan decides">
            <T v="small">With this on, Veyentra never suggests drinking more, anywhere in the app. If an outing and your plan don&apos;t fit, it suggests changing the outing.</T>
          </Callout>
        </>
      ) : null}
      {fluid.mode !== "none" ? (
        <>
          <BigNumber label="Logged today" value={us ? `${Math.round(summary.totalL * 33.814)} oz` : `${summary.totalL.toFixed(2)} L`} sub={<T v="small">{summary.headline}</T>} />
          <T v="body">{summary.detail}</T>
          {summary.over ? (
            <Callout tone="danger" icon="alert" title="Over the limit you entered">
              <T v="small">Follow what your care team told you to do when this happens, and call them if you feel unwell. Trouble breathing or chest pain is an emergency: call 911.</T>
            </Callout>
          ) : null}
          <Chips
            label="What it was"
            wrap
            options={[
              { value: "water", label: "Water" },
              { value: "other", label: "Something else" },
            ]}
            value={kind}
            onChange={setKind}
          />
          <Wrap>
            {amounts.map((a) => (
              <Btn key={a.label} icon="plus" onPress={() => add(a.l)}>
                {a.label}
              </Btn>
            ))}
          </Wrap>
          {todays.slice(0, 12).map((e, i) => (
            <View key={e.id} style={[styles.logRow, { borderTopColor: c.line, borderTopWidth: i ? StyleSheet.hairlineWidth : 0 }]}>
              <T v="small" style={{ flex: 1 }}>
                {fmtClock(e.t, place.zone)}
              </T>
              <T v="strong" style={{ flex: 1 }}>
                {us ? `${Math.round(e.liters * 33.814)} oz` : `${Math.round(e.liters * 1000)} mL`}
              </T>
              <T v="small" style={{ flex: 1 }}>
                {e.kind === "water" ? "Water" : "Other"}
              </T>
              <Remove label="Remove this entry" onPress={() => setHealth({ fluids: saved.health.fluids.filter((x) => x.id !== e.id) })} />
            </View>
          ))}
        </>
      ) : null}
      <Sources ids={["S07", "S19", "S06"]} />
    </Section>
  );
}

export default function Health() {
  const { saved, world, place, c } = useStore();
  const [panel, setPanel] = useState<"bp" | "pulse" | "glucose" | "fluids" | null>(null);
  const bp = saved.health.bp[0];
  const pulse = saved.health.pulse[0];
  const glucose = saved.health.glucose[0];
  const bpSummary = bp ? bpView(bp) : null;
  const glucoseSummary = glucose ? glucoseView(glucose, world.now, saved.prefs.glucoseUnit) : null;
  const fluids = fluidSummary(saved.health.fluids, world.now, place.zone, saved.prefs.fluid);
  const readings = [
    { id: "pulse" as const, icon: "heart", label: "Heart rate", value: pulse ? `${pulse.bpm} bpm` : "— bpm", sub: pulse ? relativeDay(pulse.sampleAt, world.now, place.zone) : "Log a measured pulse" },
    { id: "glucose" as const, icon: "glucose", label: "Blood glucose", value: glucoseSummary?.valueText ?? "—", sub: glucoseSummary ? glucoseSummary.ageText : "Add your meter reading" },
    { id: "fluids" as const, icon: "drop", label: "Fluids logged", value: saved.prefs.fluid.mode === "none" ? "—" : `${fluids.totalL.toFixed(2)} L`, sub: saved.prefs.fluid.mode === "none" ? "Tracking off" : "Today · entered by you" },
  ];
  const bpCard = <Pressable onPress={() => setPanel(panel === "bp" ? null : "bp")} accessibilityRole="button" accessibilityLabel={`Blood pressure: ${bp ? `${bp.systolic} over ${bp.diastolic}` : "no reading"}. Open cuff reading log.`} accessibilityState={{ expanded: panel === "bp" }} style={{ padding: 13, gap: 7, borderRadius: 12, borderWidth: 1, borderColor: panel === "bp" ? c.gold : c.cardLine, backgroundColor: c.card }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}><Icon name="heart" size={27} color={c.hue.coral} /><T v="strong" style={{ flex: 1 }}>Blood Pressure <T v="small">(optional)</T></T><Icon name="chevron-right" size={17} color={c.ink2} /></View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", gap: 9 }}><T v="title" style={{ fontSize: 34, lineHeight: 41 }}>{bp ? `${bp.systolic} / ${bp.diastolic}` : "— / —"}</T><T v="small">mm Hg</T>{bpSummary ? <Tag tone={BP_TONE[bpSummary.tone] ?? "neutral"}>{bpSummary.label}</Tag> : null}</View>
    <T v="hint">{bp ? `Entered by you · ${relativeDay(bp.takenAt, world.now, place.zone)} ${fmtClock(bp.takenAt, place.zone)}` : "Add a reading from your own cuff"}</T>
  </Pressable>;
  return <View style={styles.page}>
    <CheckIn bloodPressure={bpCard} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{readings.map((r) => <Pressable key={r.id} onPress={() => setPanel(panel === r.id ? null : r.id)} accessibilityRole="button" accessibilityLabel={`${r.label}: ${r.value}. ${r.sub}. Open log.`} accessibilityState={{ expanded: panel === r.id }} style={{ width: "31.6%", minHeight: 112, padding: 11, gap: 4, borderRadius: 12, borderWidth: 1, borderColor: panel === r.id ? c.gold : c.cardLine, backgroundColor: c.card }}><View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}><Icon name={r.icon} size={21} color={r.id === "pulse" ? c.hue.coral : c.accent} /><T v="small" style={{ flex: 1, fontSize: 13 }}>{r.label}</T></View><T v="strong" style={{ fontSize: 20, lineHeight: 27 }}>{r.value}</T><T v="hint">{r.sub}</T></Pressable>)}</View>
    {panel === "bp" || bpSummary?.urgent ? <BloodPressure /> : null}
    {panel === "pulse" ? <Pulse /> : null}
    {panel === "glucose" || (glucoseSummary && glucoseSummary.band !== "not-low") ? <Glucose /> : null}
    {panel === "fluids" || fluids.over ? <Fluids /> : null}
    <Disclosure title="Steps & miles traveled" icon="hike"><ActivityPanel /></Disclosure>
    <Disclosure title="Health & first-aid field cards" icon="first-aid"><CardLibrary groups={["Emergencies", "Heat and cold"]} /></Disclosure>
    <View style={{ padding: 12, flexDirection: "row", gap: 9, borderRadius: 12, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card }}><Icon name="lock" size={23} color={c.accent} /><View style={{ flex: 1, gap: 4 }}><T v="strong">Your privacy matters</T><T v="small">Readings stay in this app&apos;s storage on this phone. They are not sent to a server, weather sources or a language model.</T></View></View>
    <Details summary="Clinical status & stored data"><T v="hint">Delete readings in Settings. Status: {CLINICAL_REVIEW_STATE}. Logs describe entered measurements; a normal number does not rule out an emergency.</T></Details>
  </View>;
}

const styles = StyleSheet.create({
  page: { padding: 12, paddingBottom: 24, gap: 10 },
  flag: { flexDirection: "row", gap: 12, alignItems: "center", padding: 13, borderRadius: 14, borderWidth: 1 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1 },
  logRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 46 },
});
