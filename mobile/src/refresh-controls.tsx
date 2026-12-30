import { View } from "react-native";
import { LIVE_SOURCES, LIVE_SOURCE_LABELS, REFRESH_FLOORS, REFRESH_PRESETS, fmtClock, normalizeRefreshSettings } from "./core";
import type { RefreshPreset } from "./core";
import { Btn, Chips, Details, KeyValue, Num, Section, T, Toggle } from "./kit";
import { useStore } from "./store";

export function RefreshControls() {
  const { saved, patch, refresh, refreshing, refreshNote, refreshSchedule, lastAttemptAt, place, world } = useStore();
  const settings = normalizeRefreshSettings(saved.refresh);
  return (
    <Section title="Live data refresh" lead="Choose how often each source is requested while Veyentra is open. This does not change how often the provider publishes new data.">
      <Chips label="Refresh preset" wrap value={settings.preset} options={[
        { value: "balanced", label: "Balanced" }, { value: "active", label: "Active outing" }, { value: "saver", label: "Conserve power" }, { value: "manual", label: "Manual" },
      ]} onChange={(preset: RefreshPreset) => patch({ refresh: normalizeRefreshSettings({ ...REFRESH_PRESETS[preset], intervalMinutes: { ...REFRESH_PRESETS[preset].intervalMinutes, alerts: settings.intervalMinutes.alerts } }) })} />
      <Toggle label="Slow optional refreshes on low battery" detail="Uses a current device reading. Official-alert polling keeps your chosen interval. No system, medical-device or hearing-device settings are changed." value={settings.adaptiveBattery} onChange={(adaptiveBattery) => patch({ refresh: { ...settings, adaptiveBattery } })} />
      <T v="small">{refreshSchedule.pausedReason || (refreshSchedule.conserving ? "Battery-aware intervals are active for optional feeds." : "Foreground updates are active.")}</T>
      <Details summary="Set each source's interval">
        <T v="hint">Intervals are in minutes, with a minimum to avoid repeated requests that do not improve the provider&apos;s data. Manual mode disables scheduled requests.</T>
        {LIVE_SOURCES.map((source) => <View key={source} style={{ gap: 4, paddingVertical: 6 }}>
          <Num label={LIVE_SOURCE_LABELS[source]} unit="min" initial={settings.intervalMinutes[source]} min={REFRESH_FLOORS[source]} max={1440} onCommit={(value) => {
            if (value != null) patch({ refresh: normalizeRefreshSettings({ ...settings, intervalMinutes: { ...settings.intervalMinutes, [source]: value } }) });
          }} />
          <T v="hint">Effective interval: {refreshSchedule.effectiveMinutes[source]} minutes. {refreshSchedule.nextDueAt[source] != null ? `Next eligible request: ${fmtClock(refreshSchedule.nextDueAt[source]!, place.zone)}.` : "No scheduled request."}</T>
        </View>)}
      </Details>
      <Details summary="Last requests and successful responses">
        {LIVE_SOURCES.map((source) => {
          const check = world.sourceChecks?.[source];
          return <View key={source} style={{ paddingVertical: 5 }}><T v="strong">{LIVE_SOURCE_LABELS[source]}</T><KeyValue rows={[
            { label: "Last attempt", value: lastAttemptAt[source] != null ? fmtClock(lastAttemptAt[source]!, place.zone) : "Not requested" },
            { label: "Last success", value: check?.lastSuccessfulAt != null ? fmtClock(check.lastSuccessfulAt, place.zone) : "None in this session" },
            { label: "Source status", value: check?.status.replaceAll("-", " ") ?? "Waiting" },
          ]} />{check?.error ? <T v="hint">{check.error}</T> : null}</View>;
        })}
      </Details>
      <Btn icon="refresh" onPress={refresh} disabled={refreshing}>{refreshing ? "Requesting sources…" : "Refresh eligible sources now"}</Btn>
      {refreshNote ? <T v="small">{refreshNote}</T> : null}
      <T v="hint">Requests pause when the app is in the background. Closing Veyentra does not start a background warning service. Provider failures remain visible, and old or missing values are never replaced with invented readings.</T>
    </Section>
  );
}
