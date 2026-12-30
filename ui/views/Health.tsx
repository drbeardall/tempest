"use client";

/**
 * Health: a check-in that puts red flags first, and three plain logs (blood
 * pressure, glucose, fluids). It describes published guidance and what a number
 * falls under. It never diagnoses, never doses, and never says a reading is fine.
 */
import { useMemo, useState } from "react";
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
} from "../core.ts";
import type { BpReading, FluidEntry, GlucoseReading, RedFlagId, SymptomId, Triage, UserPrefs } from "../core.ts";
import { Button, Callout, Chips, Figure, List, NumberField, Section, Sources, Toggle, ToneTag } from "../kit.tsx";
import type { Tone } from "../kit.tsx";
import { CardLibrary, useDiagram } from "../sheets.tsx";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import { MeasurementMethods, PulseLog } from "../MeasurementMethods.tsx";
import { ActivityPanel } from "../Activity.tsx";

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/** An id and a timestamp for a new log entry. Called from event handlers only. */
const stamp = (): { id: string; t: number } => ({ id: uid(), t: Date.now() });

const LEVEL_TONE: Record<Triage["level"], Tone> = { emergency: "danger", urgent: "danger", caution: "caution", info: "neutral" };

function TriageResult({ result }: { result: Triage }) {
  return (
    <div className={`vy-triage vy-tone-${LEVEL_TONE[result.level]}`} role={result.level === "emergency" ? "alert" : "status"}>
      <h3>
        <Icon name={result.level === "emergency" || result.level === "urgent" ? "alert" : "info"} size={22} />
        {result.title}
      </h3>
      {result.level === "emergency" ? (
        <a className="vy-btn vy-btn-danger vy-btn-full vy-btn-xl" href="tel:911">
          <Icon name="phone" size={22} />
          Call 911
        </a>
      ) : null}
      <List items={result.actions} ordered />
      {result.contacts.length ? (
        <div className="vy-contacts">
          {result.contacts.map((c) => (
            <a key={c.number} className="vy-btn vy-btn-quiet" href={`tel:${c.number.replace(/[^0-9]/g, "")}`}>
              <Icon name="phone" size={18} />
              {c.label}: {c.number}
            </a>
          ))}
        </div>
      ) : null}
      {result.considerations.length ? (
        <div className="vy-considerations">
          <h3>What this can be associated with</h3>
          {result.considerations.map((c) => (
            <article key={c.title}>
              <strong>{c.title}</strong>
              <p>{c.text}</p>
              <Sources ids={c.sourceIds} />
            </article>
          ))}
        </div>
      ) : null}
      {result.asks.length ? (
        <>
          <h3>It would help to know</h3>
          <List items={result.asks} />
        </>
      ) : null}
      {result.notes.map((n) => (
        <p className="vy-hint" key={n}>
          {n}
        </p>
      ))}
    </div>
  );
}

function CheckIn() {
  const { today, world, saved } = useStore();
  const [flags, setFlags] = useState<RedFlagId[]>([]);
  const [symptoms, setSymptoms] = useState<SymptomId[]>([]);
  const [exerting, setExerting] = useState(false);
  const latest = saved.health.glucose[0];
  const currentGlucose = latest && world.now - latest.sampleAt < GLUCOSE_CURRENT_MIN * 60_000 ? latest.mgdl : null;
  const feelsC = today.hero.feelsC;
  const aqi = world.air?.current.usAqi ?? null;
  const prefs = saved.prefs;
  const result = useMemo(() => (flags.length || symptoms.length ? triage(symptoms, flags, { feelsC, aqi, exerting, prefs, glucoseMgdl: currentGlucose }) : null), [flags, symptoms, exerting, feelsC, aqi, prefs, currentGlucose]);
  const flip = <T extends string>(list: T[], id: T): T[] => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  return (
    <Section title="How are you feeling?" lead="Start with the first list. If anything on it is true, that comes before everything else.">
      <fieldset className="vy-fieldset">
        <legend>Any of these, for you or someone with you?</legend>
        <div className="vy-flags">
          {RED_FLAGS.map((f) => (
            <button key={f.id} type="button" className="vy-flag" aria-pressed={flags.includes(f.id)} onClick={() => setFlags(flip(flags, f.id))}>
              <span className="vy-flag-box" aria-hidden="true" />
              {f.ask}
            </button>
          ))}
        </div>
      </fieldset>
      {result && flags.length ? <TriageResult result={result} /> : null}
      <fieldset className="vy-fieldset">
        <legend>Anything else you&apos;re noticing?</legend>
        <div className="vy-chips vy-chips-wrap">
          {SYMPTOMS.map((s) => (
            <button key={s.id} type="button" className="vy-chip" aria-pressed={symptoms.includes(s.id)} onClick={() => setSymptoms(flip(symptoms, s.id))}>
              <Icon name={s.icon} size={18} />
              {s.label}
            </button>
          ))}
        </div>
      </fieldset>
      <Toggle label="I've been working or exercising hard" checked={exerting} onChange={setExerting} />
      {result && !flags.length ? <TriageResult result={result} /> : null}
      {flags.length || symptoms.length ? (
        <Button
          icon="refresh"
          onClick={() => {
            setFlags([]);
            setSymptoms([]);
            setExerting(false);
          }}
        >
          Clear the check-in
        </Button>
      ) : null}
      <p className="vy-hint">This compares what you tap with published first-aid and public-health guidance. It is not a diagnosis, it has not been reviewed by a clinician, and it can&apos;t examine you. If you think it is an emergency, it is: call 911.</p>
    </Section>
  );
}

/* ───────── blood pressure ───────── */

const BP_TONE: Record<string, Tone> = { neutral: "neutral", notice: "notice", caution: "caution", warning: "danger", danger: "danger" };

function BpChart({ readings }: { readings: BpReading[] }) {
  const rows = [...readings].reverse().slice(-12);
  const W = 320;
  const H = 150;
  const pad = { l: 30, r: 12, t: 12, b: 22 };
  const vals = rows.flatMap((r) => [r.systolic, r.diastolic]);
  const lo = Math.min(60, ...vals) - 5;
  const hi = Math.max(140, ...vals) + 8;
  const x = (i: number) => pad.l + (rows.length === 1 ? 0.5 : i / (rows.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - lo) / (hi - lo)) * (H - pad.t - pad.b);
  return (
    <figure className="vy-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: "26rem" }} role="img" aria-label={`Blood pressure, last ${rows.length} readings. The table below lists every value.`}>
        {[80, 120].map((v) => (
          <g key={v}>
            <line className="vy-ref" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
            <text className="vy-tick" x={pad.l - 5} y={y(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {rows.map((r, i) => (
          <g key={r.id}>
            <line className="vy-bp-range" x1={x(i)} x2={x(i)} y1={y(r.systolic)} y2={y(r.diastolic)} />
            <circle className="vy-dot" cx={x(i)} cy={y(r.systolic)} r={4.5} />
            <circle className="vy-dot vy-dot-hollow" cx={x(i)} cy={y(r.diastolic)} r={4.5} />
          </g>
        ))}
        <text className="vy-tick" x={pad.l} y={H - 5}>
          Older
        </text>
        <text className="vy-tick" x={W - pad.r} y={H - 5} textAnchor="end">
          Latest
        </text>
      </svg>
      <figcaption className="vy-legend">
        <span>
          <i className="vy-key vy-key-fill" /> Systolic (top number)
        </span>
        <span>
          <i className="vy-key vy-key-hollow" /> Diastolic (bottom number)
        </span>
        <span>Dashed lines: 120 and 80</span>
      </figcaption>
    </figure>
  );
}

function BloodPressure() {
  const { saved, setHealth, world, place } = useStore();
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
      <form
        className="vy-fields vy-fields-form"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <NumberField label="Top (systolic)" unit="mm Hg" value={sys} onChange={setSys} step="1" />
        <NumberField label="Bottom (diastolic)" unit="mm Hg" value={dia} onChange={setDia} step="1" />
        <Button type="submit" kind="primary" icon="plus">
          Add reading
        </Button>
      </form>
      {error ? (
        <p className="vy-note" role="alert">
          {error}
        </p>
      ) : null}
      {latest && view ? (
        <>
          <div className="vy-figure-num">
            <span>
              Latest, {relativeDay(latest.takenAt, world.now, place.zone).toLowerCase()} {fmtClock(latest.takenAt, place.zone)}
            </span>
            <strong>
              {latest.systolic}/{latest.diastolic}
            </strong>
            <small>
              <ToneTag tone={BP_TONE[view.tone] ?? "neutral"}>{view.label}</ToneTag>
            </small>
          </div>
          <p>{view.meaning}</p>
          {view.urgent ? (
            <Callout tone="danger" icon="alert" title="Above 180 and/or 120">
              <p>
                <strong>With any of these symptoms, call 911:</strong> {view.urgent.symptoms.join(", ")}.
              </p>
              <p>{view.urgent.withSymptoms}</p>
              <p>{view.urgent.withoutSymptoms}</p>
              <a className="vy-btn vy-btn-danger" href="tel:911">
                <Icon name="phone" size={18} />
                Call 911
              </a>
            </Callout>
          ) : null}
          <List items={view.caveats} />
          {readings.length >= 2 ? <BpChart readings={readings} /> : null}
          <table className="vy-table">
            <caption className="vy-sr">Blood pressure readings, newest first</caption>
            <thead>
              <tr>
                <th scope="col">When</th>
                <th scope="col">Reading</th>
                <th scope="col">Category</th>
                <th scope="col">
                  <span className="vy-sr">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {readings.slice(0, 12).map((r) => (
                <tr key={r.id}>
                  <td>
                    {relativeDay(r.takenAt, world.now, place.zone)} {fmtClock(r.takenAt, place.zone)}
                  </td>
                  <td>
                    <strong>
                      {r.systolic}/{r.diastolic}
                    </strong>
                  </td>
                  <td>{bpView(r).label}</td>
                  <td>
                    <button type="button" className="vy-iconbtn" aria-label={`Remove the reading ${r.systolic} over ${r.diastolic}`} onClick={() => setHealth({ bp: readings.filter((x) => x.id !== r.id) })}>
                      <Icon name="trash" size={18} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="vy-muted">No readings yet. Measure the way the instructions with your cuff describe, and the way your clinician showed you.</p>
      )}
      <Sources ids={["S45"]} />
    </Section>
  );
}

/* ───────── glucose ───────── */

function Glucose() {
  const { saved, setHealth, setPrefs, world } = useStore();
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
    const n = Number(value);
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
      <Toggle label="I manage diabetes and have a care plan" detail="Adds your supplies to packing lists and shows low-reading steps." checked={prefs.hasGlucosePlan} onChange={(hasGlucosePlan) => setPrefs({ hasGlucosePlan })} />
      {prefs.hasGlucosePlan ? (
        <>
          <Chips
            label="Unit"
            options={[
              { value: "mg/dL", label: "mg/dL" },
              { value: "mmol/L", label: "mmol/L" },
            ]}
            value={prefs.glucoseUnit}
            onChange={(glucoseUnit: UserPrefs["glucoseUnit"]) => setPrefs({ glucoseUnit })}
          />
          <form
            className="vy-fields vy-fields-form"
            onSubmit={(e) => {
              e.preventDefault();
              add();
            }}
          >
            <NumberField label="Reading, taken just now" unit={prefs.glucoseUnit} value={value} onChange={setValue} />
            <Button type="submit" kind="primary" icon="plus">
              Add reading
            </Button>
          </form>
          <Chips
            label="How it was measured"
            options={[
              { value: "fingerstick", label: "Fingerstick" },
              { value: "cgm", label: "Read off my sensor" },
              { value: "manual", label: "Other" },
            ]}
            value={source}
            onChange={setSource}
          />
          {error ? (
            <p className="vy-note" role="alert">
              {error}
            </p>
          ) : null}
          {latest && view && guide ? (
            <>
              <div className="vy-figure-num">
                <span>
                  {view.sourceText}, {view.ageText}
                </span>
                <strong>{view.valueText}</strong>
                <small>
                  <ToneTag tone={view.band === "not-low" ? "neutral" : "danger"}>{view.band === "severe-low" ? "Severely low" : view.band === "low" ? `Below ${fmtGlucose(70, prefs.glucoseUnit)}` : `Not below ${fmtGlucose(70, prefs.glucoseUnit)}`}</ToneTag>{" "}
                  {!view.current ? <ToneTag tone="unknown" icon="clock">Not current</ToneTag> : null}
                </small>
              </div>
              {view.notes.map((n) => (
                <p className="vy-note" key={n}>
                  {n}
                </p>
              ))}
              {view.band !== "not-low" || !awake || !canSwallow ? (
                <>
                  <Toggle label="The person is awake" checked={awake} onChange={setAwake} />
                  <Toggle label="They can swallow" checked={canSwallow} onChange={setCanSwallow} />
                </>
              ) : null}
              {guide.level !== "none" ? (
                <Callout tone="danger" icon={guide.level === "emergency" ? "phone" : "glucose"} title={guide.title}>
                  {guide.level === "emergency" ? (
                    <a className="vy-btn vy-btn-danger vy-btn-full" href="tel:911">
                      <Icon name="phone" size={18} />
                      Call 911
                    </a>
                  ) : null}
                  <List items={guide.steps} ordered={guide.level === "treat"} />
                  {guide.footnotes.map((f) => (
                    <p key={f}>{f}</p>
                  ))}
                  <Sources ids={guide.sourceIds} />
                </Callout>
              ) : (
                <p className="vy-muted">{guide.steps[0]}</p>
              )}
              {guide.level === "treat" && fifteen ? <Figure diagram={fifteen} /> : null}
              <details className="vy-details">
                <summary>Earlier readings ({readings.length})</summary>
                <table className="vy-table">
                  <caption className="vy-sr">Glucose readings, newest first</caption>
                  <tbody>
                    {readings.slice(0, 12).map((r) => {
                      const v = glucoseView(r, world.now, prefs.glucoseUnit);
                      return (
                        <tr key={r.id}>
                          <td>{v.ageText}</td>
                          <td>
                            <strong>{v.valueText}</strong>
                          </td>
                          <td>{v.sourceText}</td>
                          <td>
                            <button type="button" className="vy-iconbtn" aria-label={`Remove the reading ${v.valueText}`} onClick={() => setHealth({ glucose: readings.filter((x) => x.id !== r.id) })}>
                              <Icon name="trash" size={18} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </details>
            </>
          ) : (
            <p className="vy-muted">No readings yet. The app never guesses a glucose level from how you feel or what you ate.</p>
          )}
          <details className="vy-details">
            <summary>Supplies in heat and cold</summary>
            <List items={GLUCOSE_SUPPLY_NOTES} />
            <Sources ids={["S18", "S24"]} />
          </details>
          <p className="vy-hint">No insulin, medication or carbohydrate amounts are calculated here beyond the CDC&apos;s published 15-15 steps. Your care plan and your clinician decide those.</p>
        </>
      ) : null}
    </Section>
  );
}

/* ───────── fluids ───────── */

const FLUID_MODES: { value: UserPrefs["fluid"]["mode"]; label: string }[] = [
  { value: "none", label: "Off" },
  { value: "track-only", label: "Just keep a log" },
  { value: "user-goal", label: "My own goal" },
  { value: "clinician-plan", label: "A plan from my clinician" },
];

function Fluids() {
  const { saved, setHealth, setPrefs, world, place } = useStore();
  const fluid = saved.prefs.fluid;
  const us = saved.prefs.units === "us";
  const day0 = startOfLocalDay(world.now, place.zone);
  const todays = saved.health.fluids.filter((e) => e.t >= day0);
  const summary = fluidSummary(saved.health.fluids, world.now, place.zone, fluid);
  const add = (liters: number, what: FluidEntry["kind"]) => setHealth({ fluids: [{ ...stamp(), liters, kind: what }, ...saved.health.fluids].slice(0, 400) });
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
  const [kind, setKind] = useState<FluidEntry["kind"]>("water");
  return (
    <Section title="Fluids" lead="A log, if you want one. There is no daily quota here: needs vary with your size, the weather, what you eat and your health.">
      <Chips label="Fluid tracking" wrap options={FLUID_MODES} value={fluid.mode} onChange={(mode) => setPrefs({ fluid: { ...fluid, mode } })} />
      {fluid.mode === "user-goal" ? (
        <div className="vy-fields" key="goal">
          <FluidNumber label="My goal for the day" initial={fluid.goalL} onCommit={(goalL) => setPrefs({ fluid: { ...fluid, goalL } })} />
        </div>
      ) : null}
      {fluid.mode === "clinician-plan" ? (
        <>
          <div className="vy-fields" key="limit">
            <FluidNumber label="Daily limit from my clinician" initial={fluid.maxL} onCommit={(maxL) => setPrefs({ fluid: { ...fluid, maxL } })} />
          </div>
          <Callout tone="notice" icon="lock" title="Your clinician's plan decides">
            <p>With this on, Veyentra never suggests drinking more, anywhere in the app. If an outing and your plan don&apos;t fit, it suggests changing the outing.</p>
          </Callout>
        </>
      ) : null}
      {fluid.mode !== "none" ? (
        <>
          <div className={`vy-figure-num${summary.over ? " vy-tone-danger" : ""}`}>
            <span>Logged today</span>
            <strong>{us ? `${Math.round(summary.totalL * 33.814)} oz` : `${summary.totalL.toFixed(2)} L`}</strong>
            <small>{summary.headline}</small>
          </div>
          <p>{summary.detail}</p>
          {summary.over ? (
            <Callout tone="danger" icon="alert" title="Over the limit you entered">
              <p>Follow what your care team told you to do when this happens, and call them if you feel unwell. Trouble breathing or chest pain is an emergency: call 911.</p>
            </Callout>
          ) : null}
          <Chips
            label="What it was"
            options={[
              { value: "water", label: "Water" },
              { value: "other", label: "Something else" },
            ]}
            value={kind}
            onChange={setKind}
          />
          <div className="vy-callout-actions">
            {amounts.map((a) => (
              <Button key={a.label} icon="plus" onClick={() => add(a.l, kind)}>
                {a.label}
              </Button>
            ))}
          </div>
          {todays.length ? (
            <table className="vy-table">
              <caption className="vy-sr">Fluids logged today, newest first</caption>
              <tbody>
                {todays.slice(0, 12).map((e) => (
                  <tr key={e.id}>
                    <td>{fmtClock(e.t, place.zone)}</td>
                    <td>
                      <strong>{us ? `${Math.round(e.liters * 33.814)} oz` : `${Math.round(e.liters * 1000)} mL`}</strong>
                    </td>
                    <td>{e.kind === "water" ? "Water" : "Other"}</td>
                    <td>
                      <button type="button" className="vy-iconbtn" aria-label="Remove this entry" onClick={() => setHealth({ fluids: saved.health.fluids.filter((x) => x.id !== e.id) })}>
                        <Icon name="trash" size={18} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </>
      ) : null}
      <Sources ids={["S07", "S19", "S06"]} />
    </Section>
  );
}

function FluidNumber({ label, initial, onCommit }: { label: string; initial: number | null; onCommit: (n: number | null) => void }) {
  const [text, setText] = useState(initial == null ? "" : String(initial));
  return (
    <NumberField
      label={label}
      unit="L"
      value={text}
      onChange={(v) => {
        setText(v);
        const n = Number(v);
        onCommit(v.trim() !== "" && Number.isFinite(n) && n > 0 && n < 20 ? n : null);
      }}
    />
  );
}

export default function Health() {
  return (
    <div className="vy-page">
      <CheckIn />
      <ActivityPanel />
      <BloodPressure />
      <PulseLog />
      <MeasurementMethods />
      <Glucose />
      <Fluids />
      <Section title="Field cards">
        <CardLibrary groups={["Emergencies", "Heat and cold"]} />
      </Section>
      <Callout tone="neutral" icon="lock" title="Kept on this device">
        <p>
          Readings and check-ins stay in this browser&apos;s storage. They are not sent to a server, to the weather sources or to a language model. Export or delete them in Settings. Status: {CLINICAL_REVIEW_STATE}.
        </p>
      </Callout>
    </div>
  );
}
