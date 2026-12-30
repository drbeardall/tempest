"use client";

import { useState } from "react";
import { fmtDateTime } from "./core.ts";
import type { PulseReading } from "./core.ts";
import { Button, Callout, NumberField, Section, ToneTag } from "./kit.tsx";
import { useStore } from "./store.tsx";
import { Icon } from "./svg.tsx";

const METHODS: Record<PulseReading["method"], string> = {
  counted: "Counted pulse",
  monitor: "Monitor / ECG / pulse oximeter",
  wearable: "Watch, ring or chest strap",
  "camera-estimate": "Camera estimate from another app",
};

export function PulseLog() {
  const { saved, setHealth, world, place } = useStore();
  const [bpm, setBpm] = useState("");
  const [method, setMethod] = useState<PulseReading["method"]>("counted");
  const [source, setSource] = useState("");
  const [minutesAgo, setMinutesAgo] = useState("0");
  const [message, setMessage] = useState<string | null>(null);
  const readings = saved.health.pulse;
  const latest = readings[0];
  const add = () => {
    const value = Number(bpm), age = Number(minutesAgo);
    if (!bpm.trim() || !Number.isFinite(value) || value <= 0 || value > 300) { setMessage("Enter a pulse from 1 to 300 bpm. This is an input check, not a normal range."); return; }
    if (!minutesAgo.trim() || !Number.isFinite(age) || age < 0 || age > 10080) { setMessage("Enter when the reading was taken, from 0 to 10,080 minutes ago (one week)."); return; }
    if (method !== "counted" && !source.trim()) { setMessage("Name the device or app that supplied the reading."); return; }
    const t = Date.now();
    setHealth({ pulse: [{ id: `pulse-${t}-${Math.random().toString(36).slice(2, 7)}`, t, sampleAt: t - age * 60_000, bpm: value, method, source: source.trim().slice(0, 100) || "Counted by the user" }, ...readings].slice(0, 500) });
    setBpm(""); setMessage("Reading saved locally with its measurement method and sample time.");
  };
  return <Section title="Pulse / heart rate" lead="Record an actual reading and where it came from. There is no connected heart-rate sensor or camera measurement in this build.">
    <form className="vy-pulse-form" onSubmit={(event) => { event.preventDefault(); add(); }}>
      <NumberField label="Pulse reading" unit="bpm" value={bpm} onChange={setBpm} />
      <NumberField label="Taken how many minutes ago?" unit="min" value={minutesAgo} onChange={setMinutesAgo} />
      <label className="vy-field"><span>Measurement method</span><select aria-label="Measurement method" value={method} onChange={(e) => setMethod(e.target.value as PulseReading["method"])}>{Object.entries(METHODS).map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select></label>
      <label className="vy-field"><span>Device or app name</span><span className="vy-input"><input aria-label="Device or app name" value={source} maxLength={100} onChange={(e) => setSource(e.target.value)} placeholder={method === "counted" ? "Optional note" : "Name the source"} /></span></label>
      <Button type="submit" kind="primary" icon="plus">Save pulse reading</Button>
    </form>
    {message ? <p className="vy-note" role="status">{message}</p> : null}
    {latest ? <div className="vy-figure-num"><span>Latest recorded pulse · {METHODS[latest.method]}</span><strong>{latest.bpm}<small> bpm</small></strong><small>{fmtDateTime(latest.sampleAt, place.zone)} · {latest.source}</small><ToneTag tone="unknown">{world.now - latest.sampleAt > 5 * 60_000 ? "Past reading" : "Entered by you"}</ToneTag></div> : <p className="vy-muted">No pulse readings yet.</p>}
    {readings.length ? <details className="vy-details"><summary>Pulse history ({readings.length})</summary><div className="vy-ledger">{readings.slice(0, 20).map((r) => <div className="vy-row" key={r.id}><span className="vy-row-body"><strong>{r.bpm} bpm · {METHODS[r.method]}</strong><small>{fmtDateTime(r.sampleAt, place.zone)} · {r.source}</small></span><button type="button" className="vy-iconbtn" aria-label={`Remove pulse ${r.bpm} bpm`} onClick={() => setHealth({ pulse: readings.filter((x) => x.id !== r.id) })}><Icon name="trash" size={18} /></button></div>)}</div></details> : null}
    <p className="vy-hint">Pulse and electrical heart rate can differ, especially with irregular rhythms. A number cannot rule out an emergency. Chest pain, fainting, severe breathing trouble or sudden neurologic symptoms need urgent assessment.</p>
  </Section>;
}

export function MeasurementMethods() {
  return <Section title="Ways to measure" lead="The method, device, signal quality and time are part of a reading—not optional details.">
    <div className="vy-method-table" role="region" aria-label="Measurement methods comparison" tabIndex={0}><table className="vy-table"><caption className="vy-sr">Measurement options and support in this build</caption><thead><tr><th scope="col">Method</th><th scope="col">What it can provide</th><th scope="col">Veyentra support</th></tr></thead><tbody>
      <tr><td>Validated arm cuff</td><td>Blood pressure; many cuffs also report pulse.</td><td>Enter readings manually. No Bluetooth pairing is connected.</td></tr>
      <tr><td>Wearable, ECG or chest strap</td><td>Electrical heart rate or optical pulse, depending on the device.</td><td>Log the value and device name; automated imports are not connected.</td></tr>
      <tr><td>Finger over a phone camera</td><td>Contact photoplethysmography (PPG) can estimate pulse in suitable conditions.</td><td>Log an external app’s estimate as a camera estimate.</td></tr>
      <tr><td>Facial video</td><td>Remote PPG estimates pulse from subtle skin-color changes over time. Identifying a person is not needed.</td><td>Documented for a future validated module; no camera capture runs here.</td></tr>
      <tr><td>Cuffless blood-pressure device</td><td>Some device-specific technologies estimate BP, often using calibration.</td><td>No generic face-to-BP conversion. Integration needs device-specific authorization, validation and review.</td></tr>
    </tbody></table></div>
    <Callout tone="notice" icon="heart" title="Heart rate does not determine blood pressure"><p>Camera pulse research is promising. Its evidence does not establish a blood-pressure algorithm for this app. Lighting, movement, skin tone, signal quality and device differences must be tested for the actual method used.</p></Callout>
    <div className="vy-source-links"><a href="https://pubmed.ncbi.nlm.nih.gov/42225933/" target="_blank" rel="noreferrer">Facial-video pulse research</a><a href="https://professional.heart.org/en/science-news/cuffless-devices-for-the-measurement-of-blood-pressure/top-things-to-know" target="_blank" rel="noreferrer">AHA cuffless BP statement</a><a href="https://www.fda.gov/medical-devices/safety-communications/do-not-use-unauthorized-devices-measuring-blood-pressure-fda-safety-communication" target="_blank" rel="noreferrer">FDA device guidance</a></div>
  </Section>;
}
