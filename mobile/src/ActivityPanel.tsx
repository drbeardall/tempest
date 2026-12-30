import { Linking, Platform, Pressable, View } from "react-native";
import { Icon } from "./art";
import { fmtClock, powerShouldConserve } from "./core";
import { Btn, Callout, Details, KeyValue, Section, T, Wrap } from "./kit";
import { useStore } from "./store";

export function ActivityPanel({ compact = false }: { compact?: boolean }) {
  const { activity, saved, world, place, power, go, c } = useStore();
  const { snapshot: s } = activity;
  const us = saved.prefs.units === "us";
  const miles = s.distance.distanceM == null ? null : s.distance.distanceM / 1609.344;
  const km = s.distance.distanceM == null ? null : s.distance.distanceM / 1000;
  const stepsRunning = s.stepsStatus === "active" || s.stepsStatus === "starting";
  const gpsRunning = s.gpsStatus === "active" || s.gpsStatus === "starting";
  const active = stepsRunning || gpsRunning;
  const distance = (us ? miles : km)?.toFixed(2) ?? "—";
  if (compact) return <Pressable onPress={() => go("health")} accessibilityRole="button" accessibilityLabel={`Activity tracking. Session steps ${s.steps.total ?? "unavailable"}. GPS distance ${distance} ${us ? "miles" : "kilometers"}. Open Health.`} style={{ padding: 12, gap: 7, borderRadius: 12, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card }}>
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Icon name="hike" size={22} color={c.gold} /><T v="strong" style={{ flex: 1 }}>Steps & miles traveled</T><Icon name="chevron-right" size={16} color={c.ink2} /></View>
    <View style={{ flexDirection: "row", gap: 12 }}><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 24, lineHeight: 29 }}>{s.steps.total == null ? "—" : s.steps.total.toLocaleString()}</T><T v="hint">Session steps · {s.stepsStatus.replaceAll("-", " ")}</T></View><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 24, lineHeight: 29 }}>{distance} {us ? "mi" : "km"}</T><T v="hint">GPS distance · {s.distance.distanceM == null ? "not measured" : "approximate"}</T></View></View>
  </Pressable>;
  return (
    <Section title="Steps and distance" lead="Real device readings for this session. Session steps are separate from GPS distance; neither is a daily total.">
      <View style={{ flexDirection: "row", gap: 16 }}>
        <View style={{ flex: 1, gap: 3 }}><T v="hint">Session steps</T><T v="title" color={c.gold}>{s.steps.total == null ? "—" : s.steps.total.toLocaleString()}</T><T v="hint">{s.stepsStatus === "active" ? "Counting while open" : s.stepsStatus.replaceAll("-", " ")}</T></View>
        <View style={{ flex: 1, gap: 3 }}><T v="hint">{us ? "Miles traveled · GPS" : "Kilometers traveled · GPS"}</T><T v="title" color={c.accent}>{distance}</T><T v="hint">{s.distance.distanceM != null ? `${(us ? km : miles)!.toFixed(2)} ${us ? "km" : "mi"} · approximate` : "No distance measured yet"}</T></View>
      </View>
      {s.startedAt != null ? <T v="hint">Session began {fmtClock(s.startedAt, place.zone)}. {active ? "Sensors are active in the foreground." : "Sensors are stopped."}</T> : null}
      {compact ? <Btn icon="hike" onPress={() => go("health")}>Open activity tracking</Btn> : <>
        <T v="small">{s.stepsNote}</T>
        <T v="small">{s.gpsNote}</T>
        <Wrap>
          <Btn kind="primary" icon="hike" disabled={stepsRunning || Platform.OS === "web"} onPress={() => void activity.startSteps()}>{s.stepsStatus === "starting" ? "Starting steps…" : s.steps.total != null ? "Resume step counter" : "Start step counter"}</Btn>
          <Btn icon="pin" disabled={gpsRunning} onPress={() => void activity.startGps()}>{s.gpsStatus === "starting" ? "Starting GPS…" : s.startedAt != null && s.gpsStatus !== "idle" ? "Resume GPS distance" : "Start GPS distance"}</Btn>
          <Btn icon="hand" disabled={!active} onPress={() => activity.pause()}>Pause session</Btn>
          <Btn icon="refresh" onPress={activity.reset}>Reset activity session</Btn>
        </Wrap>
        {s.stepsStatus === "denied" || s.gpsStatus === "denied" ? <Btn icon="sliders" onPress={() => void Linking.openSettings().catch(() => undefined)}>Open app permissions</Btn> : null}
        {powerShouldConserve(power, world.now) ? <Callout tone="caution" icon="battery" title="GPS uses phone power"><T v="small">This phone reports low battery or a power-saving mode. Consider pausing optional GPS tracking and preserve essential medical-device, hearing-device and emergency connections.</T></Callout> : null}
        <KeyValue rows={[
          { label: "Last step reading", value: s.steps.measuredAt == null ? "Not received" : fmtClock(s.steps.measuredAt, place.zone) },
          { label: "Last usable GPS fix", value: s.distance.lastAcceptedAt == null ? "Not received" : fmtClock(s.distance.lastAcceptedAt, place.zone) },
          { label: "Skipped GPS fixes", value: String(s.distance.skippedFixes) },
          { label: "Track gaps", value: String(s.distance.gapCount) },
        ]} />
        <Details summary="How steps and miles are measured">
          <T v="small">Steps come from the phone&apos;s pedometer. Carry the phone with you; the sensor may miss movement or count other motion. GPS distance adds filtered position changes and is not inferred from height, stride length or the step count.</T>
          <T v="small">For walking and running, the GPS filter skips stale, inaccurate or implausibly fast fixes and reduces stationary drift. It may undercount turns and missing segments. This is not surveyed trail mileage, driving distance or an emergency-navigation guarantee.</T>
          <T v="small">Both sensors stop when Veyentra goes into the background or the session is paused. Resume is manual. Gaps are not filled in. No all-day or background activity, HealthKit or Health Connect history is imported.</T>
          <T v="small">This session stays in memory. Resetting it or restarting the app clears it; there is no saved route history and no upload of these activity readings. GPS can use more battery, especially with weak reception.</T>
          <T v="hint">Android Pedometer requires a development or standalone build with Activity Recognition permission. It does not work in Android Expo Go. The browser does not provide this native step counter.</T>
        </Details>
      </>}
    </Section>
  );
}
