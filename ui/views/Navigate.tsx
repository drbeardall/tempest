"use client";

/**
 * Navigate: where you are, which way you face, and what to do when you're not
 * sure. A compass needle is drawn only when the device reports a valid heading,
 * and a bearing is never presented as a route.
 */
import { useEffect, useRef, useState } from "react";
import {
  BEARING_CAVEAT,
  CROSSING_PROMPT,
  LOST_IF_DANGEROUS,
  LOST_SIGNALS,
  LOST_STEPS,
  LOST_TELL_RESPONDERS,
  MESSAGE_STATUS_TEXT,
  NO_TRAIN_DETECTION,
  SAVED_PLACES,
  batteryAdvice,
  compassPoint,
  fmtClock,
  fmtCoord,
  fmtDistance,
  haversineKm,
  headingView,
  initialBearing,
  positionSummary,
  speakCoord,
} from "../core.ts";
import type { CoordFormat, HeadingSample } from "../core.ts";
import { Button, Callout, Chips, Figure, KeyValue, List, Scene, Section, Sources, Toggle } from "../kit.tsx";
import { useDiagram } from "../sheets.tsx";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";

const FORMATS: { value: CoordFormat; label: string }[] = [
  { value: "dd", label: "Decimal" },
  { value: "dmm", label: "Degrees, minutes" },
  { value: "dms", label: "Deg, min, sec" },
];

function Dial({ heading, needle }: { heading: number | null; needle: boolean }) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  return (
    <svg viewBox="0 0 240 240" className={`vy-dial${needle ? "" : " is-off"}`} role="img" aria-label={needle && heading != null ? `Compass: facing ${Math.round(heading)} degrees, ${compassPoint(heading)}` : "Compass: no valid heading"}>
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
        {needle && heading != null ? `${Math.round(heading)}°` : "—"}
      </text>
      <text x="120" y="142" textAnchor="middle" className="vy-dial-pt">
        {needle && heading != null ? compassPoint(heading) : "no heading"}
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
  const [demo, setDemo] = useState(false);
  const stopRef = useRef<(() => void) | null>(null);
  const lastRef = useRef(0);

  useEffect(() => () => stopRef.current?.(), []);
  useEffect(() => {
    if (state !== "on" && !demo) return;
    const id = window.setInterval(() => {
      setClock(Date.now());
      if (demo) setSample({ heading: (Date.now() / 90) % 360, accuracy: 8, reference: "magnetic", at: Date.now() });
    }, demo ? 120 : 1000);
    return () => window.clearInterval(id);
  }, [state, demo]);

  const start = async () => {
    if (!host.watchHeading) return;
    setState("starting");
    setError(null);
    try {
      stopRef.current = await host.watchHeading((s) => {
        if (s.at - lastRef.current < 100) return;
        lastRef.current = s.at;
        setSample(s);
      });
      setState("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The compass could not be started.");
      setState("error");
    }
  };
  const stop = () => {
    stopRef.current?.();
    stopRef.current = null;
    setState("idle");
    setSample(null);
  };

  const view = headingView(state === "on" || demo ? sample : null, clock);
  return (
    <Section title="Compass">
      <div className="vy-compass">
        <div className="vy-dial-stage">
          <Scene name="vista-river" className="vy-dial-bg" alt="" />
          <Dial heading={sample?.heading ?? null} needle={view.showNeedle} />
        </div>
        <div className="vy-compass-side">
          <p className="vy-panel-head">{demo ? "Demo heading, not a sensor reading" : view.text}</p>
          <p className="vy-lead">{demo ? "This shows how the dial behaves. It is spinning on a timer and says nothing about which way you face." : view.detail}</p>
          {host.watchHeading ? (
            state === "on" ? (
              <Button icon="stop" onClick={stop}>
                Stop the compass
              </Button>
            ) : (
              <Button icon="compass" kind="primary" onClick={() => void start()} disabled={state === "starting" || demo}>
                {state === "starting" ? "Starting…" : "Start the compass"}
              </Button>
            )
          ) : (
            <p className="vy-note">{host.noHeadingReason}</p>
          )}
          {error ? <p className="vy-note">{error}</p> : null}
          {state !== "on" ? <Toggle label="Show a demo heading" detail="Spins the dial so you can see it work. Not a sensor." checked={demo} onChange={(v) => { setDemo(v); if (!v) setSample(null); }} /> : null}
        </div>
      </div>
      <p className="vy-hint">A phone compass points to magnetic north and drifts near cars, steel, power lines and magnets in cases. Move the phone in a figure-eight to recalibrate, and check it against a real landmark before you trust it.</p>
      <Sources ids={["S22"]} />
    </Section>
  );
}

function Position() {
  const { fix, locate, locating, locateError, host, world, saved, patch, place } = useStore();
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState<{ stop: () => void } | null>(null);
  useEffect(() => () => speaking?.stop(), [speaking]);
  const format = saved.settings.coordFormat;
  const pos = positionSummary(fix, world.now);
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

function Bearing() {
  const { fix, place, saved } = useStore();
  const diagram = useDiagram("bearing");
  const from = fix ? { lat: fix.lat, lon: fix.lon, name: "your last position fix" } : { lat: place.lat, lon: place.lon, name: `${place.name} (the saved place, not your position)` };
  const targets = SAVED_PLACES.filter((p) => haversineKm(from.lat, from.lon, p.lat, p.lon) > 0.5);
  const [targetId, setTargetId] = useState(targets[0]?.id ?? "");
  const target = targets.find((t) => t.id === targetId) ?? targets[0];
  if (!target) return null;
  const km = haversineKm(from.lat, from.lon, target.lat, target.lon);
  const brg = initialBearing(from.lat, from.lon, target.lat, target.lon);
  return (
    <Section title="Direction to a place">
      {targets.length > 1 ? <Chips label="Destination" options={targets.map((t) => ({ value: t.id, label: t.name }))} value={target.id} onChange={setTargetId} /> : null}
      <KeyValue
        rows={[
          { label: "From", value: from.name },
          { label: "To", value: `${target.name}, ${target.region ?? ""}` },
          { label: "Straight-line distance", value: fmtDistance(km, saved.prefs.units, km < 20 ? 1 : 0) },
          { label: "Initial bearing", value: `${Math.round(brg)}° true (${compassPoint(brg)})` },
        ]}
      />
      <Callout tone="caution" icon="alert" title="A direction, not a route">
        <p>{BEARING_CAVEAT}</p>
        <p>The bearing is measured from true north. A phone or magnetic compass points to magnetic north, and the two can differ by many degrees depending on where you are: look up the declination for your area before you navigate by bearing.</p>
      </Callout>
      {diagram ? <Figure diagram={diagram} /> : null}
    </Section>
  );
}

function Lost() {
  const { open } = useStore();
  const [step, setStep] = useState<number | null>(null);
  const whistle = useDiagram("whistle");
  if (step == null) {
    return (
      <Section title="Lost or unsure" lead="If you're not sure where you are, stop first. Most people who stay put are found.">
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
  const { fix, saved, place, world } = useStore();
  const [copied, setCopied] = useState(false);
  const message = fix
    ? `Checking in at ${fmtClock(world.now, place.zone)}. I'm at ${fmtCoord(fix.lat, fix.lon, saved.settings.coordFormat)} (${positionSummary(fix, world.now).text}). `
    : `Checking in at ${fmtClock(world.now, place.zone)}. I don't have a position fix. `;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${message}I'm OK. I'll check in again at ____.`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <Section title="Check in with someone" lead="Veyentra can write the message. It cannot send it, and it cannot tell you whether anyone read it.">
      <div className="vy-quote">
        <p>{message}I&apos;m OK. I&apos;ll check in again at ____.</p>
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
    <div className="vy-page">
      <Lost />
      <Position />
      <Compass />
      <Bearing />
      <CheckIn />
      <Battery />
      <Section title="At a railroad crossing">
        <List items={CROSSING_PROMPT} ordered />
        <p className="vy-note">{NO_TRAIN_DETECTION}</p>
        <button type="button" className="vy-link" onClick={() => open({ kind: "card", id: "crossing" })}>
          <Icon name="train" size={14} />
          Railroad crossing card
        </button>
      </Section>
      <Section title="Before you lose signal">
        <List
          items={[
            "This build has no maps. Download the area in your map app and open it in airplane mode to prove it works.",
            "The field cards, the lost-mode steps and your packing list are part of the app and need no connection.",
            "The forecast shown is the last one fetched, with its time. It is not updated without a connection.",
            "Tell someone your route and your turn-around time before you go: Plan can save a page to leave with them.",
          ]}
        />
      </Section>
    </div>
  );
}
