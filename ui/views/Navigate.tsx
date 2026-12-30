"use client";

/**
 * Navigate: where you are, which way you face, and what to do when you're not
 * sure. A compass needle is drawn only when the device reports a valid heading,
 * and a bearing is never presented as a route.
 */
import { useEffect, useRef, useState } from "react";
import {
  CROSSING_PROMPT,
  LOST_IF_DANGEROUS,
  LOST_SIGNALS,
  LOST_STEPS,
  LOST_TELL_RESPONDERS,
  MESSAGE_STATUS_TEXT,
  NO_TRAIN_DETECTION,
  batteryAdvice,
  compassPoint,
  fmtClock,
  fmtCoord,
  headingView,
  normalizeBearing,
  positionSummary,
  powerIsCurrent,
  speakCoord,
} from "../core.ts";
import type { CoordFormat, HeadingSample } from "../core.ts";
import { Button, Callout, Chips, Figure, KeyValue, List, Scene, Section, Sources, Toggle } from "../kit.tsx";
import { useDiagram } from "../sheets.tsx";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import MapNavigator from "../navigation/MapNavigator.tsx";
import { useNavigationClock } from "../navigation/useNavigationClock.ts";
import "../reference-panels.css";

const FORMATS: { value: CoordFormat; label: string }[] = [
  { value: "dd", label: "Decimal" },
  { value: "dmm", label: "Degrees, minutes" },
  { value: "dms", label: "Deg, min, sec" },
];

function Dial({ heading, needle }: { heading: number | null; needle: boolean }) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const displayedHeading = heading == null ? null : Math.round(normalizeBearing(heading)) % 360;
  return (
    <svg viewBox="0 0 240 240" className={`vy-dial${needle ? "" : " is-off"}`} role="img" aria-label={needle && displayedHeading != null ? `Compass: facing ${displayedHeading} degrees, ${compassPoint(displayedHeading)}` : "Compass: no valid heading"}>
      <circle cx="120" cy="120" r="112" className="vy-dial-ring" />
      <circle cx="120" cy="120" r="84" className="vy-dial-inner" />
      <g transform={`rotate(${needle && heading != null ? -heading : 0} 120 120)`} className="vy-dial-card">
        {ticks.map((d) => (
          <line key={d} x1="120" y1={d % 90 === 0 ? 14 : d % 30 === 0 ? 16 : 18} x2="120" y2={d % 30 === 0 ? 30 : 25} transform={`rotate(${d} 120 120)`} className={d % 30 === 0 ? "vy-dial-major" : "vy-dial-minor"} />
        ))}
        {(["N", "E", "S", "W"] as const).map((c, i) => (
          <text key={c} x="120" y="54" textAnchor="middle" transform={`rotate(${i * 90} 120 120)`} className={c === "N" ? "vy-dial-n" : "vy-dial-c"}>
            {c}
          </text>
        ))}
        {needle ? <path d="M120 34l9 20h-18z" className="vy-dial-north" /> : null}
      </g>
      <path d="M120 2l7 14h-14z" className="vy-dial-lubber" />
      <text x="120" y="118" textAnchor="middle" className="vy-dial-deg">
        {needle && displayedHeading != null ? `${displayedHeading}°` : "—"}
      </text>
      <text x="120" y="142" textAnchor="middle" className="vy-dial-pt">
        {needle && displayedHeading != null ? compassPoint(displayedHeading) : "no heading"}
      </text>
    </svg>
  );
}

function Compass() {
  const { host } = useStore();
  const [sample, setSample] = useState<HeadingSample | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "starting" | "on" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const stopRef = useRef<(() => void) | null>(null);
  const runRef = useRef(0);
  const lastRef = useRef(0);

  useEffect(() => () => { runRef.current++; stopRef.current?.(); }, []);
  useEffect(() => {
    if (state !== "on") return;
    const id = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [state]);

  const start = async () => {
    if (!host.watchHeading) return;
    const run = ++runRef.current;
    stopRef.current?.();
    stopRef.current = null;
    lastRef.current = 0;
    setSample(null);
    setState("starting");
    setError(null);
    try {
      const stop = await host.watchHeading((reading) => {
        if (run !== runRef.current) return;
        const now = Date.now();
        if (reading.heading != null && now - lastRef.current < 100) return;
        lastRef.current = now;
        setSample(reading);
        setClock(now);
      });
      if (run !== runRef.current) { stop(); return; }
      stopRef.current = stop;
      setStartedAt(Date.now());
      setClock(Date.now());
      setState("on");
    } catch (e) {
      if (run !== runRef.current) return;
      setError(e instanceof Error ? e.message : "The compass could not be started.");
      setState("error");
    }
  };
  const stop = () => {
    runRef.current++;
    stopRef.current?.();
    stopRef.current = null;
    setState("idle");
    setSample(null);
    setStartedAt(null);
  };

  const view = headingView(state === "on" ? sample : null, clock);
  const waiting = state === "on" && sample == null;
  const noReading = waiting && startedAt != null && clock - startedAt > 6_000;
  return (
    <section className="vr-card vr-compass-card" aria-label="Compass">
      <header><Icon name="compass" size={24} /><h1>Compass</h1><span>{view.showNeedle ? "Magnetic north" : "Device heading"}</span></header>
      <div className="vr-compass-stage">
          <Scene name="vista-river" className="vr-compass-background" alt="" />
          <Dial heading={sample?.heading ?? null} needle={view.showNeedle} />
      </div>
      <div className="vr-compass-controls">
          <p>{waiting ? noReading ? "No north-referenced heading received" : "Waiting for a device reading…" : view.text}</p>
          {host.watchHeading ? (
            state === "on" ? <Button icon="stop" onClick={stop}>Stop the compass</Button> : <Button icon="compass" kind="primary" onClick={() => void start()} disabled={state === "starting"}>{state === "starting" ? "Starting…" : "Start the compass"}</Button>
          ) : <p className="vy-note">{host.noHeadingReason}</p>}
      </div>
      {error ? <p role="alert" className="vr-compass-error">{error}</p> : null}
      {noReading ? <p className="vr-compass-error">This browser has not provided an absolute heading. Check motion permissions or use a separate compass.</p> : null}
      <details className="vr-compass-details"><summary>Heading & calibration details<Icon name="chevron-down" size={17} /></summary><p>{waiting ? "Hold the phone approximately flat, screen facing up. Allow motion access if the device asks." : view.detail}</p><p>The web compass uses magnetic north and compensates for screen rotation. A route bearing uses true north; local declination can make them differ. Keep away from steel and magnets, follow device calibration instructions, and compare with a known landmark.</p><Sources ids={["S22"]} /></details>
    </section>
  );
}

function Readiness() {
  const { saved, setPlan, power, world, go } = useStore();
  const packed = new Set(saved.plan.packed);
  const current = powerIsCurrent(power.sample, world.now);
  const level = current && power.sample.level != null ? Math.round(power.sample.level * 100) : null;
  const items = [
    { id: "phone", label: "Phone, fully charged", detail: level == null ? "Confirm on your device" : `${level}% now · device reported`, icon: "phone" },
    { id: "power", label: "Power bank & cable", detail: "Confirm both are ready", icon: "battery" },
    { id: "whistle", label: "Whistle", detail: "Three blasts · pause · repeat", icon: "whistle" },
    { id: "headlamp", label: "Headlamp", detail: "Check light & spare power", icon: "headlamp" },
  ];
  const toggle = (id: string) => setPlan({ packed: packed.has(id) ? saved.plan.packed.filter((item) => item !== id) : [...saved.plan.packed, id] });
  return <div className="vr-readiness-column">
    <button type="button" className="vr-map-shortcut" onClick={() => document.getElementById("vr-map-destination")?.scrollIntoView({ block: "start", behavior: "auto" })}><Icon name="map" size={32} /><span><strong>Map & destination</strong><small>Online map · choose your destination</small></span><Icon name="chevron-right" size={20} /></button>
    <section className="vr-card vr-readiness-card" aria-label="Readiness checklist">
      <header><Icon name="bag" size={23} /><h2>Readiness Checklist</h2></header>
      <div className="vr-ready-items">{items.map((item) => <label key={item.id}><input type="checkbox" checked={packed.has(item.id)} onChange={() => toggle(item.id)} /><span><strong>{item.label}</strong><small>{item.detail}</small></span><Icon name={item.icon} size={20} /></label>)}</div>
      <p>Checks are your confirmations.</p>
      <button type="button" className="vr-inline-link" onClick={() => go("plan")}><span>Reflective gear, trip plan & full pack list</span><Icon name="chevron-right" size={17} /></button>
    </section>
  </div>;
}

function Position() {
  const { fix, locate, locating, locateError, host, saved, patch, place } = useStore();
  const clock = useNavigationClock();
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState<{ stop: () => void } | null>(null);
  useEffect(() => () => speaking?.stop(), [speaking]);
  const format = saved.settings.coordFormat;
  const pos = positionSummary(fix, clock);
  const text = fix ? fmtCoord(fix.lat, fix.lon, format) : null;
  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Section title="Where you are">
      {fix && text ? (
        <>
          <div className="vy-coords">
            <strong>{text}</strong>
            <span>
              {pos.text}, taken {fmtClock(fix.at, place.zone)}
            </span>
            {!pos.reliable ? <span>Treat this as approximate: say what you can see around you too.</span> : null}
          </div>
          <Chips label="Coordinate format" options={FORMATS} value={format} onChange={(coordFormat) => patch({ settings: { ...saved.settings, coordFormat } })} />
          <div className="vy-callout-actions">
            <Button icon="refresh" onClick={() => void locate()} disabled={locating}>
              {locating ? "Getting position…" : "Update"}
            </Button>
            <Button icon="copy" onClick={() => void copy()}>
              {copied ? "Copied" : "Copy"}
            </Button>
            {host.speak ? (
              <Button
                icon={speaking ? "stop" : "speaker"}
                onClick={() => {
                  if (speaking) {
                    speaking.stop();
                    setSpeaking(null);
                    return;
                  }
                  const s = host.speak?.(speakCoord(fix.lat, fix.lon));
                  if (!s) return;
                  setSpeaking(s);
                  void s.done.then(() => setSpeaking((cur) => (cur === s ? null : cur)));
                }}
              >
                {speaking ? "Stop" : "Read it out"}
              </Button>
            ) : null}
          </div>
          <p className="vy-hint">When you give coordinates to a dispatcher, say the format and how old the fix is.</p>
        </>
      ) : (
        <>
          <Callout tone="unknown" icon="pin" title="No position taken">
            <p>
              {host.locate ? "Veyentra asks for your position only when you tap the button, and never in the background." : host.noLocateReason} The forecast on Today is for {place.name}, which is a saved place and may not be where you are.
            </p>
          </Callout>
          {host.locate ? (
            <Button icon="pin" kind="primary" onClick={() => void locate()} disabled={locating}>
              {locating ? "Getting position…" : "Get my position"}
            </Button>
          ) : null}
        </>
      )}
      {locateError ? <p className="vy-note">{locateError}</p> : null}
    </Section>
  );
}

function Lost() {
  const { open } = useStore();
  const [step, setStep] = useState<number | null>(null);
  const whistle = useDiagram("whistle");
  if (step == null) {
    return (
      <Section title="Lost or unsure" lead="If you're unsure where you are, stop and assess immediate hazards before choosing your next action.">
        <div className="vy-callout-actions">
          <Button icon="hand" kind="primary" onClick={() => setStep(0)}>
            Walk me through it
          </Button>
          <Button icon="help" kind="danger" onClick={() => open({ kind: "help" })}>
            Emergency help
          </Button>
        </div>
      </Section>
    );
  }
  const s = LOST_STEPS[step];
  return (
    <Section title="Lost or unsure">
      {s ? (
        <div className="vy-stepper" role="group" aria-label={`Step ${step + 1} of ${LOST_STEPS.length}: ${s.title}`}>
          <div className="vy-stepper-letters" aria-hidden="true">
            {LOST_STEPS.map((x, i) => (
              <span key={x.key} className={i === step ? "is-on" : i < step ? "is-done" : ""}>
                {x.key}
              </span>
            ))}
          </div>
          <Icon name={s.icon} size={36} />
          <h3>{s.title}</h3>
          <p>{s.text}</p>
          <div className="vy-callout-actions">
            {step > 0 ? (
              <Button icon="chevron-left" onClick={() => setStep(step - 1)}>
                Back
              </Button>
            ) : null}
            <Button kind="primary" onClick={() => setStep(step + 1)}>
              {step === LOST_STEPS.length - 1 ? "Signal for help" : "Next"}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <h3>Signal</h3>
          <List items={LOST_SIGNALS} />
          {whistle ? <Figure diagram={whistle} /> : null}
          <h3>If you reach someone, tell them</h3>
          <List items={LOST_TELL_RESPONDERS} />
          <p className="vy-note">{LOST_IF_DANGEROUS}</p>
          <div className="vy-callout-actions">
            <Button icon="help" kind="danger" onClick={() => open({ kind: "help" })}>
              Emergency help
            </Button>
            <Button icon="refresh" onClick={() => setStep(0)}>
              Start over
            </Button>
            <Button icon="close" onClick={() => setStep(null)}>
              Close
            </Button>
          </div>
        </>
      )}
      <Sources ids={["S23", "S51"]} />
    </Section>
  );
}

function CheckIn() {
  const { fix, saved, place } = useStore();
  const clock = useNavigationClock();
  const [copied, setCopied] = useState(false);
  const message = fix
    ? `Checking in at ${fmtClock(clock, place.zone)}. My last position fix was ${fmtCoord(fix.lat, fix.lon, saved.settings.coordFormat)} (${positionSummary(fix, clock).text}). `
    : `Checking in at ${fmtClock(clock, place.zone)}. I don't have a position fix. `;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${message}Please reply when you receive this. My next planned check-in is ____.`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Section title="Check in with someone" lead="Veyentra can write the message. It cannot send it, and it cannot tell you whether anyone read it.">
      <div className="vy-quote">
        <p>{message}Please reply when you receive this. My next planned check-in is ____.</p>
      </div>
      <div className="vy-callout-actions">
        <Button icon="copy" onClick={() => void copy()}>
          {copied ? "Copied. Not sent." : "Copy the message"}
        </Button>
      </div>
      <details className="vy-details">
        <summary>What message statuses really mean</summary>
        <KeyValue rows={(Object.keys(MESSAGE_STATUS_TEXT) as (keyof typeof MESSAGE_STATUS_TEXT)[]).map((k) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: MESSAGE_STATUS_TEXT[k] }))} />
        <p className="vy-hint">Only a reply means someone knows. Don&apos;t count on a message that says sent.</p>
      </details>
    </Section>
  );
}

function Battery() {
  const { saved, setPrefs, patch } = useStore();
  const advice = batteryAdvice({ usesCgm: saved.prefs.usesCgm, usesHearingDevice: saved.usesHearingDevice, levelPct: null });
  return (
    <Section title="Make the battery last">
      {advice.conflict ? (
        <Callout tone="caution" icon="alert" title="Don't trade a medical alert for battery">
          <p>{advice.conflict}</p>
        </Callout>
      ) : null}
      <List items={advice.steps} ordered />
      <Toggle label="I use a glucose sensor app on this phone" checked={saved.prefs.usesCgm} onChange={(usesCgm) => setPrefs({ usesCgm })} />
      <Toggle label="I use hearing devices connected to this phone" checked={saved.usesHearingDevice} onChange={(usesHearingDevice) => patch({ usesHearingDevice })} />
      <Sources ids={["S24"]} />
    </Section>
  );
}

export default function Navigate() {
  const { open } = useStore();
  return (
    <div className="vy-page vr-navigate">
      <div className="vr-navigation-overview"><Compass /><Readiness /></div>
      <div id="vr-map-destination"><MapNavigator /></div>
      <Lost />
      <div className="vr-editors">
      <details className="vr-disclosure"><summary><Icon name="pin" size={23} /><span><strong>My coordinates</strong><small>Position, accuracy & sharing format</small></span><Icon name="chevron-down" size={18} /></summary><Position /></details>
      <details className="vr-disclosure"><summary><Icon name="share" size={23} /><span><strong>Check in with someone</strong><small>Prepare a message with your position</small></span><Icon name="chevron-down" size={18} /></summary><CheckIn /></details>
      <details className="vr-disclosure"><summary><Icon name="battery" size={23} /><span><strong>Make the battery last</strong><small>Conserve power & protect important alerts</small></span><Icon name="chevron-down" size={18} /></summary><Battery /></details>
      <details className="vr-disclosure"><summary><Icon name="train" size={23} /><span><strong>Road & railway awareness</strong><small>Look, listen & pause your audio</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="At a railroad crossing">
        <List items={CROSSING_PROMPT} ordered />
        <p className="vy-note">{NO_TRAIN_DETECTION}</p>
        <button type="button" className="vy-link" onClick={() => open({ kind: "card", id: "crossing" })}>
          <Icon name="train" size={14} />
          Railroad crossing card
        </button>
      </Section>
      </details>
      <details className="vr-disclosure"><summary><Icon name="map" size={23} /><span><strong>Before you lose signal</strong><small>Offline maps, field cards & trip plans</small></span><Icon name="chevron-down" size={18} /></summary>
      <Section title="Before you lose signal">
        <List
          items={[
            "The OpenStreetMap panel needs an internet connection. Download a permitted offline area in your dedicated map app, and verify it works without networking before relying on it. Preserve connectivity required by medical and hearing devices.",
            "The field cards, the lost-mode steps and your packing list are part of the app and need no connection.",
            "The forecast shown is the last one fetched, with its time. It is not updated without a connection.",
            "Tell someone your route and your turn-around time before you go: Plan can save a page to leave with them.",
          ]}
        />
      </Section>
      </details>
      </div>
    </div>
  );
}
