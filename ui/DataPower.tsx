"use client";

import { useState } from "react";
import { LIVE_SOURCES, LIVE_SOURCE_LABELS, POWER_GUIDANCE, PROVIDER_REGISTRY, REFRESH_FLOORS, REFRESH_PRESETS, fmtDateTime, normalizeRefreshSettings, pollenRows, powerIsCurrent, sourceLine, worldSnapshotManifest, worldSourceManifest } from "./core.ts";
import type { RefreshPreset } from "./core.ts";
import { Button, Callout, Chips, KeyValue, Section, SourceNote, Toggle, ToneTag } from "./kit.tsx";
import { useStore } from "./store.tsx";
import { Icon } from "./svg.tsx";

export function PowerPanel({ compact = false }: { compact?: boolean }) {
  const { power, world, saved, patch, go } = useStore();
  const sample = power.sample;
  const current = powerIsCurrent(sample, world.now);
  const value = current && sample.level != null ? Math.round(sample.level * 100) : null;
  if (compact) return <button type="button" className="vy-power-compact" onClick={() => go("more")} aria-label="Open phone power and data settings"><Icon name="battery" size={24} /><span><strong>Phone power</strong><small>{value != null ? `${value}% · ${sample.charging == null ? "Charge state unknown" : sample.charging ? "Charging" : "On battery"}` : "Check device support"}</small></span><Icon name="chevron-right" size={18} /></button>;
  return <Section title="Phone power" lead="A real device reading, when this platform exposes it. Battery history stays in this session.">
    <div className="vy-power-monitor">
      <div className={`vy-power-ring${value != null && value <= 20 ? " is-low" : ""}`} style={{ "--power-progress": `${value ?? 0}%` } as React.CSSProperties}>
        <div><Icon name="battery" size={25} /><strong>{value == null ? "—" : `${value}%`}</strong><span>{value == null ? "Unavailable" : sample.charging == null ? "Charge state unknown" : sample.charging ? "Charging" : "On battery"}</span></div>
      </div>
      <div><ToneTag tone={current ? value != null && value <= 20 ? "caution" : "notice" : "unknown"}>{current ? "Device reported" : "No current battery reading"}</ToneTag>
        <p>{power.error ?? (current ? "This is the whole phone or computer's battery, not an estimate of Veyentra's individual energy use." : "Some browsers, including many iPhone browser configurations, do not expose battery readings. The native phone app uses its supported OS battery interface.")}</p>
        <p className="vy-hint">{power.trend.text}</p>
      </div>
    </div>
    <KeyValue rows={[
      { label: "Reading time", value: sample.supported ? fmtDateTime(sample.at, world.place.zone) : "Unavailable" },
      { label: "Low-power mode", value: sample.lowPowerMode == null ? "Not exposed by this platform" : sample.lowPowerMode ? "Enabled by the device" : "Off" },
      { label: "Power bank", value: "Confirm its charge yourself; no connected battery-pack sensor" },
      { label: "Remaining runtime", value: "Not estimated" },
    ]} />
    <div className="vy-callout-actions"><Button icon="battery" onClick={() => patch({ refresh: { ...REFRESH_PRESETS.saver, intervalMinutes: { ...REFRESH_PRESETS.saver.intervalMinutes, alerts: normalizeRefreshSettings(saved.refresh).intervalMinutes.alerts } }, settings: { ...saved.settings, motion: "reduce" } })}>Conserve within Veyentra</Button></div>
    <p className="vy-hint">Reduces this app’s optional refreshes and animation. It does not change the phone’s OS settings.</p>
    <Callout tone={saved.prefs.usesCgm || saved.usesHearingDevice ? "caution" : "neutral"} icon="info" title="Keep essential connections">{POWER_GUIDANCE}</Callout>
  </Section>;
}

export function PollenPanel() {
  const { world, place, at } = useStore();
  const rows = pollenRows(world.pollen, at);
  const any = rows.some((r) => r.value != null);
  const retained = any && world.pollenCoverage !== "available";
  const provenance = world.pollen ? sourceLine(world.pollen.prov, world.now, place.zone) : null;
  return <Section title="Pollen" aside={<ToneTag tone={any && !retained ? "notice" : "unknown"}>{retained ? "Retained · check source" : any ? "Species forecast" : "Coverage unavailable"}</ToneTag>}>
    {retained ? <Callout tone="caution" icon="clock" title="These pollen values could not be confirmed as current"><p>{world.pollenReason ?? "The latest check failed or the source has aged. Retained values keep their original source and download times; they are not a new reading."}</p></Callout> : null}
    {any ? <>
      <p>Modeled concentrations for {place.name}, {fmtDateTime(at, place.zone)}. These are not station observations or a personal allergy assessment.</p>
      <div className="vy-pollen-grid">{rows.map((r) => <div key={r.species}><Icon name="pollen" size={20} /><span>{r.label}</span><strong>{r.value == null ? "—" : Number(r.value.toFixed(1)).toLocaleString()}</strong><small>{r.value == null ? "Not available" : r.unit}</small></div>)}</div>
      <p className="vy-hint">Model: {world.pollen?.model}. A zero model value for one species does not rule out other allergens or local exposure.</p>
    </> : <Callout tone="unknown" icon="pollen" title="No supported pollen value for this place and time"><p>{world.pollenReason ?? "The connected provider did not supply pollen measurements or forecasts here."}</p></Callout>}
    {provenance ? <SourceNote text={provenance.text} state={provenance.state} /> : null}
    <details className="vy-details"><summary>Pollen sources and geographic coverage</summary><p>The connected CAMS regional forecast covers parts of Europe. Current US station counts are not supplied by that model. The National Allergy Bureau offers station reports subject to its access and reuse terms; CDC’s historical pollen dataset is historical context, not today’s count.</p>
      <div className="vy-source-links"><a href="https://open-meteo.com/en/docs/air-quality-api" target="_blank" rel="noreferrer">CAMS / Open-Meteo documentation</a><a href="https://pollen.aaaai.org/" target="_blank" rel="noreferrer">US station reports</a><a href="https://data.cdc.gov/National-Center-for-Environmental-Health/Historical-Averages-of-Pollen-Season-Timing-and-Co/7xz4-qgju" target="_blank" rel="noreferrer">CDC historical pollen dataset</a></div>
    </details>
  </Section>;
}

const PRESETS: { value: RefreshPreset; label: string }[] = [{ value: "balanced", label: "Balanced" }, { value: "active", label: "Frequent" }, { value: "saver", label: "Conserve" }, { value: "manual", label: "Manual" }];
const intervalLabel = (minutes: number) => minutes >= 60 && minutes % 60 === 0 ? `${minutes / 60} h` : `${minutes} min`;

export function DataControls() {
  const { saved, patch, refresh, refreshBusy, refreshMessage, refreshPlan, world, online, host } = useStore();
  const settings = normalizeRefreshSettings(saved.refresh);
  const rows = worldSourceManifest(world);
  const [exported, setExported] = useState<string | null>(null);
  const stamp = (t: number | null | undefined) => t != null && Number.isFinite(t) ? fmtDateTime(t, world.place.zone) : "Not available";
  const download = async (registryOnly: boolean) => {
    if (!host.save) { setExported("File download is unavailable in this host."); return; }
    const data = registryOnly ? { schema: "veyentra.provider-registry.v1", exportedAt: new Date().toISOString(), providers: PROVIDER_REGISTRY } : worldSnapshotManifest(world);
    try { const ok = await host.save(registryOnly ? "Veyentra_Provider_Registry.json" : "Veyentra_Current_Public_Data.json", JSON.stringify(data, null, 2), "application/json"); setExported(ok ? "Download requested. This file contains public environmental data and source dates, not your health log." : "This host could not save the file."); } catch { setExported("Download failed. Please try again."); }
  };
  return <>
    <Section title="Data refresh" lead="Choose how often Veyentra checks each source while you use the app. Provider updates can be less frequent.">
      <Chips label="Refresh schedule" wrap options={PRESETS} value={settings.preset} onChange={(preset) => patch({ refresh: { ...REFRESH_PRESETS[preset], intervalMinutes: { ...REFRESH_PRESETS[preset].intervalMinutes } } })} />
      <Toggle label="Adapt optional updates to low battery" detail="At 20% or lower, or reported low-power mode, optional intervals become longer. Your selected official-alert interval stays unchanged." checked={settings.adaptiveBattery} onChange={(adaptiveBattery) => patch({ refresh: { ...settings, adaptiveBattery } })} />
      <div className="vy-refresh-grid">{LIVE_SOURCES.map((source) => {
        const options = [...new Set([REFRESH_FLOORS[source], settings.intervalMinutes[source], 5, 10, 15, 30, 60, 120, 240, 360, 720, 1440])].filter((n) => n >= REFRESH_FLOORS[source]).sort((a, b) => a - b);
        return <label key={source}><span>{LIVE_SOURCE_LABELS[source]}</span><select aria-label={`${LIVE_SOURCE_LABELS[source]} refresh interval`} disabled={settings.preset === "manual"} value={settings.intervalMinutes[source]} onChange={(e) => patch({ refresh: { ...settings, intervalMinutes: { ...settings.intervalMinutes, [source]: Number(e.target.value) } } })}>{options.map((n) => <option key={n} value={n}>{intervalLabel(n)}</option>)}</select><small>{settings.preset === "manual" ? "On request" : `Effective: ${intervalLabel(refreshPlan.effectiveMinutes[source])}`}</small></label>;
      })}</div>
      <div className="vy-callout-actions"><Button icon="refresh" disabled={refreshBusy || !online} onClick={refresh}>{refreshBusy ? "Checking sources…" : "Refresh now"}</Button><ToneTag tone={online ? "notice" : "unknown"}>{online ? "Device online" : "Offline"}</ToneTag></div>
      {refreshPlan.pausedReason ? <p className="vy-note">{refreshPlan.pausedReason}</p> : null}
      {refreshPlan.conserving ? <p className="vy-note">Battery conservation is extending optional refresh intervals.</p> : null}
      {refreshMessage ? <p className="vy-note" role="status">{refreshMessage}</p> : null}
      <p className="vy-hint">Checks pause while the app is hidden or offline. Frequent polling does not guarantee continuous warnings. Manual refresh also respects minimum request intervals. Keep your official emergency-alert channels enabled.</p>
    </Section>
    <Section title="Live source ledger" lead="Source time and download time are separate. A new download does not turn an old measurement into current information.">
      <div className="vy-data-ledger">{rows.map((r) => <details key={r.channel} className="vy-data-source"><summary><Icon name={r.channel === "pollen" ? "pollen" : r.channel === "alerts" ? "alert" : "clock"} size={21} /><span><strong>{LIVE_SOURCE_LABELS[r.channel]}</strong><small>{r.coverage.replaceAll("-", " ")} · {r.freshness}</small></span><Icon name="chevron-down" size={18} /></summary>
        <KeyValue rows={[{ label: "Source", value: r.sourceId }, { label: "Information type", value: r.sourceKind ?? "Unavailable" }, { label: "Source valid at", value: stamp(r.validAt) }, { label: "Valid until", value: stamp(r.validUntil) }, { label: "Downloaded", value: stamp(r.retrievedAt) }, { label: "Last attempt", value: stamp(r.lastAttemptAt) }, { label: "Last successful check", value: stamp(r.lastSuccessfulAt) }, { label: "Next eligible check", value: settings.preset === "manual" || refreshPlan.pausedReason ? "Paused / on request" : stamp(refreshPlan.nextDueAt[r.channel]) }]} />
        {r.lastError ? <p className="vy-note">{r.lastError}</p> : null}{r.sourceUrl ? <a href={r.sourceUrl} target="_blank" rel="noreferrer">Source documentation</a> : null}
      </details>)}</div>
      <div className="vy-callout-actions"><Button icon="download" onClick={() => void download(false)}>Download current data</Button><Button icon="download" onClick={() => void download(true)}>Download provider registry</Button></div>
      {exported ? <p role="status" className="vy-note">{exported}</p> : null}
      <p className="vy-hint">The current-data file is a timestamped snapshot, not a database that keeps updating after download. No prerecorded readings are used by the app.</p>
    </Section>
    <Section title="Source coverage and access" lead="Connected adapters, required access, historical datasets and official links are identified separately.">
      <div className="vy-data-ledger">{PROVIDER_REGISTRY.map((p) => <details className="vy-data-source" key={p.id}><summary><span><strong>{p.label}</strong><small>{p.integration.replaceAll("-", " ")} · {p.access.replaceAll("-", " ")}</small></span><Icon name="chevron-down" size={18} /></summary><p>{p.coverage}</p><p>{p.notes}</p><p className="vy-hint">{p.attribution} · documentation checked {p.checkedOn}</p><div className="vy-source-links"><a href={p.documentationUrl} target="_blank" rel="noreferrer">Documentation</a><a href={p.termsUrl} target="_blank" rel="noreferrer">Access and terms</a></div></details>)}</div>
    </Section>
  </>;
}
