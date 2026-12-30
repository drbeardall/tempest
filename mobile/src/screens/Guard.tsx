import { useMemo, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "../art";
import {
  AQI_CATEGORIES,
  ACTION_RANK,
  HOUR,
  RESPIRATOR_LIMITS,
  RUNOFF_NOTE,
  SENSITIVE_GROUPS,
  SMOKE_CONTEXT,
  alertState,
  alertTray,
  aqiCategory,
  coastPanels,
  effectiveRecords,
  eventMeta,
  fmtAlertSpan,
  fmtClock,
  homeReadiness,
  hoursBetween,
  relativeDay,
  sortAlerts,
  sourceLine,
  sumOf,
  waterCard,
  waterFinding,
} from "../core";
import type { AqiCategory } from "../core";
import { ACTION_TONE, ActionTag, BigNumber, Bullets, Callout, Details, Figure, KeyValue, LinkBtn, Note, Section, Sources, T, Tag, Toggle } from "../kit";
import { AlertBody, CardLibrary, NotLiveNote, useDiagram } from "../sheets";
import { useStore } from "../store";
import { toneColors } from "../theme";
import type { Tone } from "../theme";
import { PollenPanel } from "../pollen";
import { Disclosure, PhotoHeading } from "../Reference";

const AQI_TONE: Record<AqiCategory["tone"], Tone> = { ok: "neutral", notice: "notice", caution: "caution", warning: "danger", danger: "danger" };
const AQI_COLORS: Record<string, string> = { good: "#4CAF6D", moderate: "#E8C33A", usg: "#F08A3C", unhealthy: "#DA4B43", "very-unhealthy": "#8F5AA8", hazardous: "#7B2B3A" };

function Alerts() {
  const { world, place, c } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const tray = alertTray(world.alerts, world.now);
  const list = sortAlerts(world.alerts.alerts, world.now).filter((a) => alertState(a, world.now) !== "ended");
  const prov = world.alerts.prov;
  const src = prov ? sourceLine(prov, world.now, place.zone) : null;
  return (
    <Section title="Official alerts">
      {list.length === 0 ? (
        <Callout tone={tray.level === "unknown" ? "unknown" : "neutral"} icon={tray.level === "unknown" ? "info" : "check"} title={tray.headline}>
          <T v="small">{tray.detail}</T>
        </Callout>
      ) : (
        list.map((a, i) => {
          const meta = eventMeta(a.event);
          const tone: Tone = a.severity === "Severe" || a.severity === "Extreme" ? "danger" : "caution";
          const t = toneColors(c, tone);
          const open = openId === a.id || (openId == null && i === 0);
          return (
            <View key={a.id} style={{ borderRadius: 14, borderWidth: 1, borderColor: t.fg + "66", backgroundColor: t.bg, overflow: "hidden" }}>
              <Pressable onPress={() => setOpenId(open ? "none" : a.id)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={{ flexDirection: "row", alignItems: "center", gap: 12, padding: 14 }}>
                <Icon name={meta.icon} size={22} color={t.fg} />
                <View style={{ flex: 1 }}>
                  <T v="strong">{a.event}</T>
                  <T v="small">{fmtAlertSpan(a, world)}</T>
                </View>
                <Icon name={open ? "chevron-up" : "chevron-down"} size={18} color={c.ink3} />
              </Pressable>
              {open ? (
                <View style={{ padding: 14, gap: 12, backgroundColor: c.bg }}>
                  <AlertBody alert={a} />
                </View>
              ) : null}
            </View>
          );
        })
      )}
      {list.length && tray.stale ? <Note>{tray.detail}</Note> : null}
      <T v="hint">{src ? `${src.text} · ${world.alerts.scope}${src.state === "stale" ? " · out of date" : ""}` : (world.alerts.reason ?? "No alert source answered.")}</T>
      <T v="hint">Alerts are checked for one point. A warning for the next county, the pass you are driving over or the beach you are heading to may not appear here.</T>
    </Section>
  );
}

function AqiScale({ aqi }: { aqi: number }) {
  const { c } = useStore();
  const max = 350;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`AQI ${Math.round(aqi)}, ${aqiCategory(aqi).label}, on a scale from 0 to over 300`} style={{ paddingTop: 8 }}>
      <View style={{ flexDirection: "row", gap: 2, height: 8 }}>
        {AQI_CATEGORIES.map((k) => (
          <View key={k.key} style={{ flex: Math.min(k.max, max) - k.min + 1, borderRadius: 4, backgroundColor: AQI_COLORS[k.key] }} />
        ))}
      </View>
      <View style={{ position: "absolute", top: 2, left: `${Math.min(100, (aqi / max) * 100)}%`, marginLeft: -10, width: 20, height: 20, borderRadius: 10, backgroundColor: c.ink, borderWidth: 3, borderColor: c.bg }} />
    </View>
  );
}

function Air() {
  const { world, place, saved, setPrefs, open } = useStore();
  const air = world.air;
  const aqi = air?.current.usAqi ?? null;
  const cat = aqi != null ? aqiCategory(aqi) : null;
  const sensitive = saved.prefs.airSensitive;
  const peak = (air?.hourly ?? []).filter((p) => p.t >= world.now - HOUR && p.t <= world.now + 48 * HOUR).reduce<{ t: number; v: number } | null>((best, p) => (p.usAqi != null && (!best || p.usAqi > best.v) ? { t: p.t, v: p.usAqi } : best), null);
  const src = air ? sourceLine(air.prov, world.now, place.zone) : null;
  return (
    <Section title="Air" banner={(aqi != null && aqi > 100) || world.alerts.alerts.some((a) => /smoke/i.test(a.event)) ? "smoke-forest" : undefined} aside={<ActionTag action={cat ? (sensitive ? cat.sensitiveAction : cat.generalAction) : "cannot-assess"} />}>
      {air && aqi != null && cat ? (
        <>
          <BigNumber label={`US AQI now${air.prov.kind === "model" ? ", modeled" : ""}`} value={String(Math.round(aqi))} sub={<Tag tone={AQI_TONE[cat.tone]}>{cat.label}</Tag>} />
          <AqiScale aqi={aqi} />
          <T v="body">{sensitive ? cat.sensitive : cat.general}</T>
          <KeyValue
            rows={[
              { label: "Fine particles", value: air.current.pm25 != null ? `PM2.5 ${air.current.pm25} µg/m³` : "Not reported" },
              ...(peak && peak.v > aqi + 10 ? [{ label: "Peak ahead", value: `AQI ${Math.round(peak.v)} (${aqiCategory(peak.v).label}), ${relativeDay(peak.t, world.now, place.zone).toLowerCase()} around ${fmtClock(peak.t, place.zone)}` }] : []),
              { label: "What this is", value: air.prov.kind === "model" ? "A model estimate for the area. It is not a reading from a monitor near you, and it can miss local smoke." : "Reported by the source." },
            ]}
          />
        </>
      ) : (
        <Callout tone="unknown" icon="info" title="Air quality unavailable">
          <T v="small">{world.airCoverage === "missing" ? "The source did not supply an air-quality value for this place." : "The air-quality source did not answer."} Unknown is not good air. If you can see or smell smoke, treat the air as poor.</T>
        </Callout>
      )}
      <Toggle label="I am in a sensitive group" detail={SENSITIVE_GROUPS} value={sensitive} onChange={(airSensitive) => setPrefs({ airSensitive })} />
      {aqi != null && aqi > 100 ? (
        <>
          <T v="h3">If you wear a mask</T>
          <Bullets items={RESPIRATOR_LIMITS} />
        </>
      ) : null}
      <Note>{SMOKE_CONTEXT}</Note>
      {src ? <T v="hint">{src.text}</T> : null}
      <LinkBtn icon="smoke" onPress={() => open({ kind: "card", id: "smoke" })}>
        Wildfire smoke card
      </LinkBtn>
      <Sources ids={["S47", "S55", "S14", "S15"]} />
    </Section>
  );
}

function Coast() {
  const { world, place, saved, c } = useStore();
  const panels = useMemo(() => coastPanels(world, saved.prefs), [world, saved.prefs]);
  const sneaker = useDiagram("sneaker-wave");
  const rip = useDiagram("rip-current");
  const cold = useDiagram("cold-water");
  // the rougher picture when the sea is up or an official surf or wind statement is out
  const rough = (world.marine?.current.waveHeightM ?? 0) >= 2.5 || world.alerts.alerts.some((a) => /surf|wind|flood|gale|storm/i.test(a.event));
  if (!place.coastal) return null;
  return (
    <Section title="Coast" banner={rough ? "wave-rocks" : "wave-curl"} lead="Six separate things: official statements, offshore waves, tides, cold water, rip currents and sneaker waves. A calm reading in one says nothing about the others.">
      {panels.map((p) => (
        <View key={p.id} style={{ gap: 8, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
          <T v="h2" style={{ fontSize: 19, lineHeight: 24 }}>
            {p.title}
          </T>
          <T v="hint">{p.basis}</T>
          <ActionTag action={p.action} />
          <T v="strong">{p.headline}</T>
          {p.lines.length ? <Bullets items={p.lines} color={c.ink2} /> : null}
          {p.missing.length ? <Note>Not available: {p.missing.join(", ")}.</Note> : null}
          <Sources ids={p.sourceIds} />
          {p.id === "tides" ? <T v="hint">Astronomical predictions for the station. Wind, surf and river flow push real water higher. A falling tide can still strand you.</T> : null}
          {p.id === "sneaker" && sneaker ? <Figure diagram={sneaker} /> : null}
          {p.id === "rip" && rip ? <Figure diagram={rip} /> : null}
          {p.id === "cold-water" && cold ? <Figure diagram={cold} /> : null}
        </View>
      ))}
    </Section>
  );
}

function Water() {
  const { world, place, c } = useStore();
  const records = effectiveRecords(world.water.records);
  const finding = waterFinding(world.water, "water-contact");
  const rainMm = world.weather ? sumOf(hoursBetween(world.weather, world.now - 6 * HOUR, world.now + 24 * HOUR), (h) => h.precipMm) : null;
  return (
    <Section title="Water quality" aside={<ActionTag action={finding.action} />}>
      {records.length ? (
        records.map((a) => {
          const card = waterCard(a, world.now, place.zone, a.hazardType === "recreational-bacteria" || a.hazardType === "harmful-algal-bloom" ? "A source under this record is not counted as a refill in Plan." : null);
          const tone: Tone = card.tone === "neutral" ? "neutral" : card.tone;
          const t = toneColors(c, tone);
          return (
            <View key={card.id} style={{ gap: 10, padding: 15, borderRadius: 14, borderWidth: 1, borderColor: tone === "neutral" ? c.line : t.fg + "66", backgroundColor: t.bg }}>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <Icon name={card.tone === "danger" || card.tone === "caution" ? "alert" : "info"} size={22} color={t.fg} />
                <T v="strong" style={{ flex: 1 }}>
                  {card.headline}
                </T>
              </View>
              {card.unverified ? <Tag tone="unknown" icon="user">Your own report, not verified</Tag> : null}
              <KeyValue rows={card.rows} />
              {card.treatment ? <Note>{card.treatment}</Note> : null}
              {card.sourceLink && card.sourceLink.startsWith("https://") ? (
                <LinkBtn icon="external" onPress={() => void Linking.openURL(card.sourceLink as string).catch(() => undefined)}>
                  Open the source
                </LinkBtn>
              ) : null}
            </View>
          );
        })
      ) : (
        <Callout tone={ACTION_TONE[finding.action]} icon="drop" title={finding.headline}>
          <T v="small">{finding.detail}</T>
        </Callout>
      )}
      <KeyValue rows={[{ label: "Checked", value: world.water.scope }, ...(world.water.reason ? [{ label: "Why", value: world.water.reason }] : [])]} />
      {rainMm != null && rainMm >= 10 ? <Note>{RUNOFF_NOTE}</Note> : null}
      <T v="hint">No record is not a clean bill of health: most water is not tested most days. Swimming, drinking, pets and shellfish each have their own advisories from different agencies.</T>
      <Sources ids={["S32", "S33", "S34", "S36"]} />
    </Section>
  );
}

function Home() {
  const { world, saved } = useStore();
  const tasks = useMemo(() => homeReadiness(world, saved.prefs), [world, saved.prefs]);
  return (
    <Section title="At home" lead="Things the forecast suggests doing around the house before the weather arrives.">
      {tasks.length ? (
        tasks.map((t) => (
          <Details key={t.id} summary={`${t.title} · ${t.when}`}>
            <T v="hint">{t.trigger}</T>
            <Bullets items={t.steps} />
            <Sources ids={t.sourceIds} />
          </Details>
        ))
      ) : (
        <T v="small">{world.weather ? "Nothing in the next two days calls for preparation at home." : "No forecast, so nothing can be suggested."}</T>
      )}
    </Section>
  );
}

function GuardOverview() {
  const { world, place, saved, c, open } = useStore();
  const aqi = world.air?.current.usAqi ?? null;
  const cat = aqi == null ? null : aqiCategory(aqi);
  const panels = coastPanels(world, saved.prefs);
  const coast = [...panels].sort((a, b) => ACTION_RANK[b.action] - ACTION_RANK[a.action])[0];
  const water = waterFinding(world.water, "water-contact");
  const source = world.air ? sourceLine(world.air.prov, world.now, place.zone) : null;
  return <>
    <View style={{ borderRadius: 13, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card, overflow: "hidden" }}>
      <PhotoHeading scene="smoke-forest" title="Air Quality & Smoke" height={108} />
      <View style={{ padding: 13, gap: 9 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 14 }}>
          <View style={{ width: 94, height: 94, borderRadius: 47, borderWidth: 5, borderColor: cat ? AQI_COLORS[cat.key] : c.line2, alignItems: "center", justifyContent: "center" }}><T v="hint">US AQI</T><T v="title" style={{ fontSize: 36, lineHeight: 40 }}>{aqi == null ? "—" : Math.round(aqi)}</T></View>
          <View style={{ flex: 1, gap: 4 }}><T v="h3">{cat?.label ?? "Not available"}</T><T v="small">{world.air?.prov.kind === "model" ? "Modeled for this area" : world.air ? "Source-reported air quality" : "No current source reading"}</T></View>
        </View>
        <T v="small">{cat ? (saved.prefs.airSensitive ? cat.sensitive : cat.general) : "Unknown is not good air. If you can see or smell smoke, treat the air as poor."}</T>
        {source ? <T v="hint">{source.text}</T> : null}
      </View>
    </View>
    <View style={{ borderRadius: 13, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card, overflow: "hidden" }}>
      <PhotoHeading scene="wave-curl" title="Coast & Water Safety" height={112} />
      <View style={{ padding: 12, gap: 10 }}>
        <Pressable onPress={() => open({ kind: "place" })} accessibilityRole="button" accessibilityLabel="Choose a place for coastal conditions" style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Icon name="wave" size={28} color={c.gold} />
          <View style={{ flex: 1, gap: 2 }}><T v="strong">{place.coastal ? coast?.headline ?? "Coastal data unavailable" : "Plan for the coast"}</T><T v="small">{place.coastal ? `${place.name} · See separate surf, tide and water checks below.` : "Choose a coastal place for local surf and water conditions."}</T></View><Icon name="chevron-right" size={17} color={c.ink2} />
        </Pressable>
        <View style={{ borderTopWidth: 1, borderTopColor: c.line, paddingTop: 10, flexDirection: "row", gap: 10 }}><Icon name="drop" size={27} color={c.hue.blue} /><View style={{ flex: 1, gap: 3 }}><T v="strong">Water Quality</T><T v="small">{water.headline}</T></View></View>
      </View>
    </View>
  </>;
}

export default function Guard() {
  const { world, place } = useStore();
  const activeAlerts = sortAlerts(world.alerts.alerts, world.now).filter((a) => alertState(a, world.now) !== "ended");
  const water = waterFinding(world.water, "water-contact");
  return <View style={{ padding: 12, paddingBottom: 24, gap: 10 }}>
    {activeAlerts.length ? <Alerts /> : null}
    <GuardOverview />
    <Disclosure title="Air quality details & protection" icon="smoke"><Air /></Disclosure>
    <Disclosure title="Pollen forecast" icon="pollen"><PollenPanel /></Disclosure>
    <Disclosure title="Surf, tides & coastal hazards" icon="wave">{place.coastal ? <Coast /> : <T v="small">Choose a coastal place above to see separate surf, tide and coastal-hazard checks.</T>}</Disclosure>
    {ACTION_RANK[water.action] >= ACTION_RANK["extra-caution"] ? <Water /> : <Disclosure title="Water quality advisories" icon="drop"><Water /></Disclosure>}
    {!activeAlerts.length ? <Disclosure title="Official alert status" icon="bell"><Alerts /></Disclosure> : null}
    <Disclosure title="Home readiness" icon="home"><Home /></Disclosure>
    <Disclosure title="Safety field cards" icon="help"><CardLibrary /></Disclosure>
    <Disclosure title="Live data status" icon="info"><NotLiveNote /></Disclosure>
  </View>;
}
