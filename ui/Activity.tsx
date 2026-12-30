"use client";

import { Button, Callout, KeyValue, Section, ToneTag } from "./kit.tsx";
import { useStore } from "./store.tsx";
import { Icon } from "./svg.tsx";

export function ActivityPanel({ compact = false }: { compact?: boolean }) {
  const { activity, saved, go, power } = useStore();
  const miles = saved.prefs.units === "us";
  const unit = miles ? "mi" : "km";
  const distance = activity.track.distanceM;
  const value = distance == null ? "—" : (distance / (miles ? 1609.344 : 1000)).toFixed(2);
  if (compact) return <button type="button" className="vy-power-compact vy-activity-compact" onClick={() => go("health")} aria-label="Open steps and distance"><Icon name="walk" size={24} /><span><strong>Steps & distance</strong><small>{distance == null ? "Start a walking session" : `${value} ${unit} recorded · ${activity.status}`}</small></span><Icon name="chevron-right" size={18} /></button>;
  const active = activity.status === "active" || activity.status === "starting";
  return <Section title="Steps & distance" lead="Your current walking or running session. Distance comes from accepted device-location segments; steps require a supported native phone sensor.">
    <div className="vy-activity-stats"><div><Icon name="walk" size={25} /><span>Session steps</span><strong>—</strong><small>Not available in this browser</small></div><div><Icon name="route" size={25} /><span>{miles ? "Miles traveled" : "Kilometers traveled"}</span><strong aria-label={`Session distance ${value} ${unit}`}>{value}<small> {unit}</small></strong><small>Device location · approximate</small></div></div>
    <ToneTag tone={active ? "notice" : "unknown"}>{activity.status === "starting" ? "Waiting for a fix" : activity.status === "active" ? "Tracking while visible" : activity.status === "paused" ? "Paused" : activity.status === "unavailable" ? "Unavailable" : "Ready when you are"}</ToneTag>
    <div className="vy-callout-actions">{active ? <Button icon="pause" onClick={() => activity.pause()}>Pause distance</Button> : <Button kind="primary" icon="pin" onClick={() => void activity.start()}>Start distance tracking</Button>}<Button icon="refresh" onClick={activity.reset}>Reset activity session</Button></div>
    {activity.message ? <p role="status" className="vy-note">{activity.message}</p> : null}
    <p className="vy-hint">{activity.track.lastReason}</p>
    <KeyValue rows={[{ label: "Usable positions", value: String(activity.track.acceptedFixes) }, { label: "Skipped positions", value: String(activity.track.skippedFixes) }, { label: "Gaps not counted", value: String(activity.track.gapCount) }, { label: "Last position accuracy", value: activity.track.lastFix?.accuracyM != null ? `Device reported ±${Math.round(activity.track.lastFix.accuracyM)} m` : "Unknown" }]} />
    {power.sample.level != null && power.sample.level <= .2 ? <Callout tone="caution" icon="battery" title="Low battery"><p>Location tracking can use more power. Consider pausing it while preserving essential communications and medical-device connections.</p></Callout> : null}
    <details className="vy-details"><summary>How steps and distance are measured</summary><p>The native iPhone and Android app uses the OS step counter after motion permission. This browser does not expose that sensor, so no step total is guessed. A step count is not a blood-pressure or health assessment.</p><p>Location can use GPS, Wi-Fi or other device positioning. This walking/running tracker rejects poor accuracy, old fixes and implausible jumps, and does not join points across a pause or a long gap. It may undercount bends or movement indoors; small GPS drift may still affect results. It is not a surveying or navigation instrument.</p><p>Tracking pauses when this app is hidden or the screen locks. Resume explicitly. These are session totals, not all-day totals. The current session and location points remain in memory and clear when the app reloads; nothing is uploaded by the tracker.</p><p>More accurate location requests can use more battery. Stop tracking when you finish. GPS availability and background behavior must be checked on your actual phone.</p></details>
  </Section>;
}
