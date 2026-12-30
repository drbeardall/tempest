import * as Battery from "expo-battery";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Platform, Pressable, View } from "react-native";
import { Icon } from "./art";
import type { PowerSample } from "./core";
import { batteryAdvice, fmtClock, summarizePower } from "./core";
import { nativePowerLabel, nativePowerSample } from "./power-reading";
import { Btn, Bullets, Callout, KeyValue, Section, Sources, T, Toggle } from "./kit";
import { useStore } from "./store";

const unknown = (): PowerSample => ({ level: null, charging: null, lowPowerMode: null, at: Date.now(), source: "unavailable", supported: false });

/** Physical-device readings only. No simulated web fallback, background timer or runtime prediction. */
export function useNativePower() {
  const [sample, setSample] = useState<PowerSample>(unknown);
  const [label, setLabel] = useState("Checking this device");
  const [history, setHistory] = useState<PowerSample[]>([]);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  const pending = useRef(false);
  const update = useCallback(async () => {
    if (pending.current || AppState.currentState === "background" || AppState.currentState === "inactive") return;
    pending.current = true;
    try {
      // SDK 57's web battery fallback can return 1; do not display that as a real 100% reading.
      if (Platform.OS === "web" || !(await Battery.isAvailableAsync())) {
        if (alive.current) {
          setSample(unknown());
          setLabel("Battery readings unavailable on this device");
        }
        return;
      }
      const raw = await Battery.getPowerStateAsync();
      if (!alive.current) return;
      const next = nativePowerSample(raw, Date.now());
      setSample(next);
      setLabel(nativePowerLabel(raw.batteryState));
      setError(null);
      setHistory((old) => [...old.filter((x) => x.at > next.at - 6 * 60 * 60_000), next].slice(-360));
    } catch {
      if (alive.current) {
        setSample(unknown());
        setLabel("Battery reading unavailable");
        setError("This device did not return a battery reading. Check the phone's status bar or system settings.");
      }
    } finally {
      pending.current = false;
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    const initial = setTimeout(() => void update(), 0);
    const timer = setInterval(() => void update(), 60_000);
    const app = AppState.addEventListener("change", (state) => { if (state === "active") void update(); });
    const subscriptions = Platform.OS === "web" ? [] : [
      Battery.addBatteryLevelListener(() => void update()),
      Battery.addBatteryStateListener(() => void update()),
      Battery.addLowPowerModeListener(() => void update()),
    ];
    return () => {
      alive.current = false;
      clearTimeout(initial);
      clearInterval(timer);
      app.remove();
      subscriptions.forEach((s) => s.remove());
    };
  }, [update]);
  return { sample, label, history, error, update };
}

export function PowerMonitor({ compact = false }: { compact?: boolean }) {
  const { power, powerLabel, powerError, powerHistory, refreshPower, saved, setPrefs, patch, c, world, place, go } = useStore();
  const pct = power.level == null ? null : Math.round(power.level * 100);
  const stale = world.now - power.at > 2 * 60_000;
  const advice = batteryAdvice({ usesCgm: saved.prefs.usesCgm, usesHearingDevice: saved.usesHearingDevice, levelPct: pct });
  const trend = summarizePower(powerHistory, world.now);
  if (compact) return <View style={{ gap: 8 }}>
    <Pressable onPress={() => go("more")} accessibilityRole="button" accessibilityLabel={`Phone power monitor. ${pct == null ? "Battery unavailable" : `${pct}% battery`}. Open power settings.`} style={{ minHeight: 72, padding: 12, flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 12, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card }}>
      <Icon name="battery" size={28} color={pct != null && pct <= 20 ? c.caution : c.accent} /><View style={{ flex: 1, gap: 2 }}><T v="strong">Phone power</T><T v="hint">{pct == null ? "Reading unavailable on this device" : `${stale ? "Last reading" : "Read"} ${fmtClock(power.at, place.zone)} · Saver ${power.lowPowerMode == null ? "unknown" : power.lowPowerMode ? "on" : "off"}`}</T></View><T v="strong" style={{ fontSize: 26, lineHeight: 31 }}>{pct == null ? "—" : `${pct}%`}</T><Icon name="chevron-right" size={16} color={c.ink2} />
    </Pressable>
    {pct != null && pct <= 20 ? <Callout tone="caution" icon="battery" title="Battery is low"><T v="small">Connect a charged power bank when possible. Keep essential communication and medical-device connections working.</T></Callout> : null}
    {advice.conflict ? <Callout tone="caution" icon="alert" title="Keep essential connections"><T v="small">{advice.conflict}</T></Callout> : null}
  </View>;
  return (
    <Section title="Phone power monitor" lead="Readings from this phone, refreshed while Veyentra is open.">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
        <T v="title" color={pct != null && pct <= 20 ? c.caution : c.gold} style={{ fontSize: 42, lineHeight: 49 }}>{pct == null ? "—" : `${pct}%`}</T>
        <View style={{ flex: 1 }}><T v="strong">{powerLabel}</T><T v="hint">{power.supported ? `${stale ? "Last reading" : "Read"} ${fmtClock(power.at, place.zone)}${stale ? " · refresh needed" : ""}` : "No reading substituted"}</T></View>
      </View>
      {pct != null ? <View accessible accessibilityRole="progressbar" accessibilityLabel="Phone battery remaining" accessibilityValue={{ min: 0, max: 100, now: pct }} style={{ height: 9, borderRadius: 5, backgroundColor: c.surface2, overflow: "hidden" }}><View style={{ height: 9, width: `${pct}%`, backgroundColor: pct <= 20 ? c.caution : c.accent }} /></View> : null}
      <KeyValue rows={[
        { label: "Low Power / Battery Saver", value: power.lowPowerMode == null ? "Not reported" : power.lowPowerMode ? "On" : "Off" },
        { label: "Observed battery change", value: trend.state === "observed" && trend.percentagePointsUsed != null && trend.elapsedMinutes != null ? `${trend.percentagePointsUsed.toFixed(1)} percentage points in ${Math.round(trend.elapsedMinutes)} minutes` : trend.state === "charging" ? "No discharge trend while charging" : trend.state === "unavailable" ? "Unavailable without current device readings" : "Collecting comparable readings" },
      ]} />
      {powerError ? <T v="small">{powerError}</T> : null}
      {pct != null && pct <= 20 ? <Callout tone="caution" icon="battery" title="Battery is low"><T v="small">Connect a charged power bank when possible. Keep essential communication and medical-device connections working.</T></Callout> : null}
      {advice.conflict ? <Callout tone="caution" icon="alert" title="Keep essential connections"><T v="small">{advice.conflict}</T></Callout> : null}
      <T v="hint">Observed change is not a prediction of remaining runtime. A power bank&apos;s charge must be checked on the power bank. Veyentra cannot turn system battery settings on or off.</T>
      <Btn icon="refresh" onPress={() => void refreshPower()}>Read battery now</Btn>
      {compact ? <Btn icon="sliders" onPress={() => go("more")}>Power and refresh settings</Btn> : <>
        <Bullets items={advice.steps} />
        <Toggle label="I use a glucose sensor app on this phone" value={saved.prefs.usesCgm} onChange={(usesCgm) => setPrefs({ usesCgm })} />
        <Toggle label="I use hearing devices connected to this phone" value={saved.usesHearingDevice} onChange={(usesHearingDevice) => patch({ usesHearingDevice })} />
        <Sources ids={["S24"]} />
      </>}
    </Section>
  );
}
