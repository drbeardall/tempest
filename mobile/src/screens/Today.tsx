import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Art, Icon } from "../art";
import {
  ACTION_RANK,
  ACTIVITY_PRESETS,
  HOUR,
  OUTFIT_DARK,
  OUTFIT_LIGHT,
  POLLEN_SPECIES,
  aqiCategory,
  condition,
  conditionIcon,
  eventMeta,
  fmtAlertSpan,
  fmtHour,
  fmtHourRange,
  fmtPrecip,
  fmtSpeed,
  fmtTemp,
  fmtWeekday,
  hoursBetween,
  isDaylightAt,
  localParts,
  maxOf,
  outfitFigure,
  outfitFromPlan,
  pollenAt,
  relativeDay,
  startOfLocalDay,
  uvBand,
} from "../core";
import type { ActivityKind, Coverage, Finding, GearItem } from "../core";
import { ACTION_TONE, ActionTag, ActionTile, Btn, Callout, Chips, Fade, IconTile, LinkBtn, Note, Piece, Row, Section, T, Tag, cardStyle } from "../kit";
import { SceneArtwork } from "../SceneArtwork";
import type { PieceKey } from "../scenes";
import { NotLiveNote } from "../sheets";
import { useStore } from "../store";
import { FONT, tint, toneColors } from "../theme";
import { Disclosure } from "../Reference";
import { PowerMonitor } from "../power";
import { ActivityPanel } from "../ActivityPanel";
import type { Tone } from "../theme";

const sentenceCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Compact scenic weather header composed like the supplied Today phone screen. */
function Hero() {
  const { today, place, saved, worldStatus, world, open, scale } = useStore();
  const h = today.hero, units = saved.prefs.units;
  return <View style={{ minHeight: 182 * Math.max(1, scale * 0.9), backgroundColor: "#09212C", overflow: "hidden", justifyContent: "flex-end" }}>
    <SceneArtwork scene="sunset-hood" />
    <Fade from="rgba(4,18,27,0.02)" to="rgba(4,18,27,0.94)" start={0.15} />
    <View style={{ paddingHorizontal: 17, paddingTop: 35, paddingBottom: 12 }}>
      <Pressable onPress={() => open({ kind: "place" })} accessibilityRole="button" accessibilityLabel={`Place: ${place.name}. Change place`} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 44, alignSelf: "flex-start" }}>
        <T v="strong" color="#FFFFFF">{place.name}{place.region ? `, ${place.region === "Oregon" ? "OR" : place.region}` : ""}</T><Icon name="pin" size={15} color="#F2B760" />
      </Pressable>
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 9, alignItems: "flex-end" }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
          <Text accessibilityLabel={`${fmtTemp(h.tempC, units, true)}, ${h.condition.label}`} style={{ fontFamily: FONT.bold, fontSize: 70, lineHeight: 73, color: "#FFFFFF", letterSpacing: -3, fontVariant: ["tabular-nums"] }}>{fmtTemp(h.tempC, units)}</Text>
          <View style={{ paddingBottom: 8, gap: 3 }}><Icon name={h.condition.icon} size={25} color="#F6C762" /><T v="small" color="#FFFFFF">{world.weather ? h.condition.label : "No forecast"}</T></View>
        </View>
        <View style={{ alignItems: "flex-end", gap: 4, paddingBottom: 8 }}><T v="small" color="#FFFFFF">H {fmtTemp(h.highC, units)}  L {fmtTemp(h.lowC, units)}</T><T v="hint" color="#E2ECE9">{h.feelsC != null ? `Feels ${fmtTemp(h.feelsC, units)}` : "Feels-like unknown"}</T></View>
      </View>
      <T v="hint" color="#D8E7E6" style={{ fontSize: 12, lineHeight: 16 }}>{world.weather ? h.whenLabel : worldStatus === "loading" ? "Checking live weather…" : "Weather unavailable · choose a place or refresh"}</T>
    </View>
  </View>;
}

const AQI_TILE_TONE: Record<string, Tone | undefined> = { good: undefined, moderate: "notice", usg: "caution", unhealthy: "danger", "very-unhealthy": "danger", hazardous: "danger" };

/** The four compact environmental indicators in the everyday reference. */
function Tiles() {
  const { world, at, place, go, c } = useStore();
  const aqi = world.air?.current.usAqi ?? null, cat = aqi != null ? aqiCategory(aqi) : null;
  const day0 = startOfLocalDay(at, place.zone);
  const uvPeak = world.weather ? maxOf(hoursBetween(world.weather, day0, day0 + 24 * HOUR), p => p.uv) : null;
  const uv = uvPeak != null ? uvBand(uvPeak) : null;
  const pollen = world.pollen ? pollenAt(world.pollen, world.now) : null;
  const counts = POLLEN_SPECIES.map(species => pollen?.concentrations[species] ?? null).filter((n): n is number => n != null);
  const pm = world.air?.current.pm25;
  const entries = [
    { icon: "leaf", label: "Air quality", value: cat ? cat.label : "No data", sub: aqi != null ? `AQI ${Math.round(aqi)}` : "Unavailable", color: cat && AQI_TILE_TONE[cat.key] === "danger" ? c.danger : c.accent },
    { icon: "sun", label: "UV", value: uv ? uv.label : "No data", sub: uvPeak != null ? `Peak ${Math.round(uvPeak)}` : "Unavailable", color: c.gold },
    { icon: "pollen", label: "Pollen", value: counts.length ? "View counts" : "No data", sub: counts.length ? "By species" : "Not covered", color: c.hue.violet },
    { icon: "smoke", label: "Smoke", value: pm != null ? String(Math.round(pm * 10) / 10) : "No data", sub: pm != null ? "PM2.5 µg/m³" : "Unavailable", color: c.hue.blue },
  ];
  return <View style={{ flexDirection: "row", gap: 7 }} accessibilityLabel="At a glance">{entries.map(x => <Pressable key={x.label} onPress={() => go("guard")} accessibilityRole="button" accessibilityLabel={`${x.label}: ${x.value}, ${x.sub}`} style={{ flex: 1, minHeight: 98, alignItems: "center", justifyContent: "center", padding: 5, gap: 3, borderRadius: 11, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card }}>
    <Icon name={x.icon} size={24} color={x.color} /><T v="small" color={c.ink} style={{ fontSize: 12, lineHeight: 16 }}>{x.label}</T><T v="strong" color={x.color} style={{ fontSize: 13, lineHeight: 17, textAlign: "center" }}>{x.value}</T><T v="hint" style={{ fontSize: 11, lineHeight: 14, textAlign: "center" }}>{x.sub}</T>
  </Pressable>)}</View>;
}

/**
 * Today's plan, laid out as on the design boards: wear, umbrella, shoes, carry, then sun, wind and rain.
 * Every line comes from a rule that is shown in full further down, and tapping a line opens its reasons.
 */
function TodayPlan() {
  const { today, place, world, saved, open, go, c } = useStore();
  const units = saved.prefs.units;
  const groups = today.clothingGroups;
  const lead = today.lead && ACTION_RANK[today.lead.action] >= ACTION_RANK["extra-caution"] ? today.lead : null;
  const names = (items: GearItem[], n: number) => items.slice(0, n).map((i, k) => (k === 0 ? i.label : i.label.charAt(0).toLowerCase() + i.label.slice(1))).join(", ");
  const every = groups ? [...groups.wear, ...groups.carry, ...groups.optional, ...groups.skip] : [];
  const umbrella = every.find((i) => i.icon === "umbrella");
  const umbrellaOn = Boolean(umbrella && groups && !groups.skip.includes(umbrella));
  const shoes = groups?.wear.find((i) => i.icon === "shoe" || i.icon === "boot");
  const wear = groups?.wear.filter((i) => i !== shoes && i !== umbrella) ?? [];
  const carry = groups?.carry.filter((i) => i !== umbrella) ?? [];
  // each row wears the picture the design boards give it; the light theme, where those would wash out, keeps the drawn icon
  const rows: { icon: string; pic: PieceKey; title: string; text: string; item?: GearItem }[] = [
    { icon: "coat", pic: "item-wear", title: "Wear", text: wear.length ? names(wear, 2) : "Forecast needed for layers", item: wear[0] },
    { icon: "umbrella", pic: "item-umbrella", title: "Umbrella", text: umbrella ? umbrellaOn ? "Bring an umbrella" : "Not suggested for this outing" : "Check rain and wind first", item: umbrella },
    { icon: "shoe", pic: "item-shoes", title: "Shoes", text: shoes?.label ?? "Choose for your terrain", item: shoes },
    { icon: "bag", pic: "item-carry", title: "Carry", text: carry.length ? names(carry, 2) : "Build your packing list", item: carry[0] },
  ];
  const sun = today.sunToday?.windows[0] ?? today.sunTomorrow?.windows[0] ?? null;
  const rain = today.ribbon[0]?.precipProb ?? null;
  const day = sun ? relativeDay(sun.start, world.now, place.zone) : "";
  const stats = [
    { icon: "sun", label: "Sun window", value: sun ? `${day === "Today" ? "" : `${day} `}${fmtHourRange(sun.start, sun.end, place.zone)}` : !today.sunToday || today.sunToday.missing ? "No data" : "None expected" },
    { icon: "wind", label: "Wind", value: today.hero.windKmh != null ? `${fmtSpeed(today.hero.windKmh, units)}${today.hero.gustKmh != null ? `, gusts ${fmtSpeed(today.hero.gustKmh, units).split(" ")[0]}` : ""}` : "No data" },
    { icon: "drop", label: "Rain chance", value: rain != null ? `${Math.round(rain)}% this hour` : "No data" },
  ];
  return (
    <View style={[styles.card, cardStyle(c)]} accessibilityLabel="Today's plan">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Icon name="bag" size={21} color={c.accent} />
        <View style={{ flex: 1 }}>
          <T v="h2">Today’s Plan</T>
          {lead ? (
            <T v="small" color={c.caution} style={{ fontFamily: FONT.semi }}>
              Watch for: {lead.headline}
            </T>
          ) : (
            <T v="hint" style={{ fontSize: 12, lineHeight: 15 }}>Wear & carry for your outing</T>
          )}
        </View>
      </View>
      {rows.length ? (
        <View style={{ gap: 4 }}>
          {rows.map((r) => (
            <Pressable key={r.title} onPress={() => r.item ? open({ kind: "item", item: r.item }) : go("plan")} accessibilityRole="button" accessibilityLabel={`${r.title}: ${r.text}`} style={[styles.planRow, { borderColor: c.line, backgroundColor: tint(c.surface2, 0.46) }]}>
              <Piece name={r.pic} size={34} />
              <View style={{ flex: 1 }}>
                <T v="strong" style={{ fontSize: 16.5 }}>
                  {r.title}
                </T>
                <T v="small" numberOfLines={1} style={{ fontSize: 13, lineHeight: 17 }}>{r.text}</T>
              </View>
              <Icon name="chevron-right" size={16} color={c.ink2} />
            </Pressable>
          ))}
        </View>
      ) : (
        <T v="small">No clothing advice without a forecast. Dress for the coldest and wettest conditions you could plausibly meet.</T>
      )}
      <View style={{ flexDirection: "row", paddingTop: 9, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
        {stats.map((x, i) => (
          <View key={x.label} accessible accessibilityLabel={`${x.label}: ${x.value}`} style={{ flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderLeftColor: c.line }}>
            <Icon name={x.icon} size={19} color={c.gold} />
            <T v="small" color={c.ink} style={{ fontFamily: FONT.semi, fontSize: 12.5 }}>
              {x.label}
            </T>
            <T v="hint" color={c.ink2} style={{ textAlign: "center" }}>
              {x.value}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

function QuickActions() {
  const { go, open } = useStore();
  return (
    <View style={{ gap: 9 }} accessibilityLabel="Go to">
      <View style={styles.tileRow}>
        <ActionTile icon="plan" badge="badge-plan" hue="green" label="Plan a route" sub="Time, water, packing" onPress={() => go("plan")} />
        <ActionTile icon="heart" badge="badge-health" hue="coral" label={"Health check\u2011in"} sub="How you feel today" onPress={() => go("health")} />
        <ActionTile icon="guard" badge="badge-guard" hue="teal" label="Alerts and air" sub="Coast, water, smoke" onPress={() => go("guard")} />
      </View>
      <View style={styles.tileRow}>
        <ActionTile icon="compass" badge="badge-navigate" hue="gold" label="Navigate" sub="Compass, lost mode" onPress={() => go("navigate")} />
        <ActionTile icon="guide" badge="badge-guide" hue="blue" label="Ask the Guide" sub="Answers with sources" onPress={() => go("guide")} />
        <ActionTile icon="phone" badge="badge-help" hue="coral" label="Emergency" sub="911 and first steps" onPress={() => open({ kind: "help" })} />
      </View>
    </View>
  );
}

/** The next 48 hours. Choosing an hour moves the whole screen to that hour. */
function Ribbon() {
  const { today, place, world, at, setAt, saved, c, scale } = useStore();
  const hours = today.ribbon;
  const units = saved.prefs.units;
  const zone = place.zone;
  if (!hours.length) return null;
  const selected = Math.max(
    0,
    hours.findIndex((p) => at >= p.t && at < p.t + HOUR),
  );
  const sel = hours[selected];
  const readout = sel
    ? [
        selected === 0 ? "Now" : `${relativeDay(sel.t, world.now, zone)} ${fmtHour(sel.t, zone)}`,
        condition(sel.code).label,
        fmtTemp(sel.tempC, units),
        sel.precipProb != null ? `${Math.round(sel.precipProb)}% chance of rain${sel.precipMm ? ` (${fmtPrecip(sel.precipMm, units)})` : ""}` : "rain chance unknown",
        sel.gustKmh != null ? `gusts ${fmtSpeed(sel.gustKmh, units)}` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";
  return (
    <View style={{ borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.line }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8 }} accessibilityRole="radiogroup" accessibilityLabel="Hour to look at, next 48 hours">
        {hours.map((p, i) => {
          const lp = localParts(p.t, zone);
          const day = isDaylightAt(p.t + HOUR / 2, place);
          const on = i === selected;
          const prob = p.precipProb ?? 0;
          return (
            <Pressable
              key={p.t}
              onPress={() => setAt(i === 0 ? null : p.t)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${i === 0 ? "Now" : `${relativeDay(p.t, world.now, zone)} ${fmtHour(p.t, zone)}`}: ${condition(p.code).label}, ${fmtTemp(p.tempC, units)}, ${Math.round(prob)} percent chance of rain`}
              style={[styles.hour, { backgroundColor: on ? c.surface2 : "transparent", borderColor: on ? c.accent : "transparent" }]}
            >
              <View style={{ height: 2, alignSelf: "stretch", marginHorizontal: 2, borderRadius: 2, backgroundColor: day ? c.sun : c.line, opacity: day ? 0.75 : 1 }} />
              <Text style={{ fontFamily: FONT.semi, fontSize: 12 * scale, color: lp.hour === 0 && i > 0 ? c.accent : on ? c.ink : c.ink2 }}>{i === 0 ? "Now" : lp.hour === 0 ? fmtWeekday(p.t, zone) : fmtHour(p.t, zone)}</Text>
              <Icon name={conditionIcon(p.code, day)} size={20} color={on ? c.ink : c.ink2} />
              <Text style={{ fontFamily: FONT.semi, fontSize: 14 * scale, color: c.ink }}>{fmtTemp(p.tempC, units)}</Text>
              <View style={{ height: 18, justifyContent: "flex-end" }}>
                <View style={{ width: 6, height: Math.round((prob / 100) * 18), borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: c.rain }} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingVertical: 10, gap: 4 }}>
        <T v="small">{readout}</T>
        {selected !== 0 ? (
          <LinkBtn icon="clock" onPress={() => setAt(null)}>
            Back to now
          </LinkBtn>
        ) : null}
      </View>
    </View>
  );
}

const TRAY_TONE: Record<string, Tone> = { severe: "danger", warning: "caution", notice: "notice", "none-found": "neutral", unknown: "unknown" };
const TRAY_ICON: Record<string, string> = { severe: "alert", warning: "alert", notice: "info", "none-found": "check", unknown: "info" };

function AlertTray() {
  const { today, world, open, go, c } = useStore();
  const tray = today.tray;
  const list = [...tray.active, ...tray.upcoming];
  const tone = TRAY_TONE[tray.level] ?? "unknown";
  const t = toneColors(c, tone);
  return (
    <View style={[styles.tray, { backgroundColor: t.bg, borderColor: tone === "neutral" ? c.line : t.fg + "66" }]} accessibilityLabel="Official alerts">
      <View style={{ flexDirection: "row", gap: 12 }}>
        <Icon name={TRAY_ICON[tray.level] ?? "info"} size={22} color={t.fg} />
        <View style={{ flex: 1, gap: 3 }}>
          <T v="strong">{tray.headline}</T>
          <T v="small">{tray.detail}</T>
        </View>
      </View>
      {list.map((a) => {
        const meta = eventMeta(a.event);
        return (
          <Pressable key={a.id} onPress={() => open({ kind: "alert", alert: a })} accessibilityRole="button" style={[styles.trayItem, { backgroundColor: c.surface }]}>
            <Icon name={meta.icon} size={20} color={t.fg} />
            <View style={{ flex: 1 }}>
              <T v="strong">{a.event}</T>
              <T v="hint">
                {fmtAlertSpan(a, world)} · {meta.scope}
              </T>
            </View>
            <Icon name="chevron-right" size={18} color={c.ink3} />
          </Pressable>
        );
      })}
      {list.length > 1 || tray.level === "unknown" ? (
        <LinkBtn icon="guard" onPress={() => go("guard")}>
          Open Guard for every alert and source
        </LinkBtn>
      ) : null}
    </View>
  );
}

function Brief() {
  const { today, speak, stopSpeaking, c } = useStore();
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => () => stopSpeaking(), [stopSpeaking]);
  return (
    <View style={[styles.card, cardStyle(c)]} accessibilityLabel="Today's brief">
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <IconTile icon="guide" hue="gold" />
        <View style={{ flex: 1 }}>
          <T v="small" color={c.gold} style={{ fontFamily: FONT.semi }}>
            Today&apos;s brief
          </T>
          <T v="title">{today.brief.headline}</T>
        </View>
      </View>
      <T v="body" color={c.ink2} style={{ fontSize: 16, lineHeight: 25 }}>
        {today.brief.sentences.join(" ")}
      </T>
      <Btn
        icon={speaking ? "stop" : "speaker"}
        onPress={() => {
          if (speaking) {
            stopSpeaking();
            setSpeaking(false);
            return;
          }
          setSpeaking(true);
          speak(today.brief.spoken, () => setSpeaking(false));
        }}
      >
        {speaking ? "Stop" : "Listen"}
      </Btn>
    </View>
  );
}

const DURATIONS = [
  { value: 0.5, label: "30 min" },
  { value: 1, label: "1 hr" },
  { value: 2, label: "2 hr" },
  { value: 4, label: "4 hr" },
  { value: 8, label: "All day" },
];

function Outfit() {
  const { today, saved, patch, place, dark, open, world, c } = useStore();
  const plan = today.clothing;
  const groups = today.clothingGroups;
  const activities = (Object.keys(ACTIVITY_PRESETS) as ActivityKind[]).filter((a) => (a === "beach" || a === "paddle" ? Boolean(place.coastal) : true));
  const picture = useMemo(() => (plan && plan.movingFeelsC != null ? outfitFigure(outfitFromPlan(plan), dark ? OUTFIT_DARK : OUTFIT_LIGHT) : null), [plan, dark]);
  const first = today.outingHours[0];
  const last = today.outingHours[today.outingHours.length - 1];
  const span = first && last ? `${relativeDay(first.t, world.now, place.zone)} ${fmtHourRange(first.t, last.t + HOUR, place.zone)}` : null;
  const group = (title: string, items: GearItem[], off = false) =>
    items.length ? (
      <View style={{ gap: 2 }}>
        <T v="label">{title}</T>
        {items.map((i, n) => (
          <Pressable key={i.id} onPress={() => open({ kind: "item", item: i })} accessibilityRole="button" style={[styles.gear, { borderTopColor: c.line, borderTopWidth: n ? StyleSheet.hairlineWidth : 0 }]}>
            <IconTile icon={i.icon} hue="gold" box={40} off={off} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="strong">{i.label}</T>
              <T v="small">{i.reason}</T>
            </View>
          </Pressable>
        ))}
      </View>
    ) : null;
  return (
    <Section title="What to wear" aside={span ? <T v="hint">{span}</T> : undefined}>
      <Chips label="Activity" options={activities.map((a) => ({ value: a, label: ACTIVITY_PRESETS[a].label, icon: ACTIVITY_PRESETS[a].icon }))} value={saved.outing.activity} onChange={(activity) => patch({ outing: { ...saved.outing, activity } })} />
      <Chips label="How long" options={DURATIONS} value={saved.outing.durationH} onChange={(durationH) => patch({ outing: { ...saved.outing, durationH } })} />
      {plan && groups ? (
        <View style={{ gap: 14 }}>
          {picture ? (
            <View style={{ alignSelf: "center", width: 190, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line, backgroundColor: c.surface }}>
              <Art picture={picture} style={{ width: "100%", aspectRatio: picture.width / picture.height }} />
            </View>
          ) : null}
          {group("Wear", groups.wear)}
          {group("Carry", groups.carry)}
          {group("Optional", groups.optional)}
          {group("Leave behind", groups.skip, true)}
          {plan.returnNote ? <Note>{plan.returnNote}</Note> : null}
          {plan.notes.map((n) => (
            <Note key={n}>{n}</Note>
          ))}
          <T v="hint">A starting point from the forecast and general outdoor guidance. You know your own body and your own gear better than this does.</T>
        </View>
      ) : (
        <Callout tone="unknown" icon="info" title="No clothing advice without a forecast">
          <T v="small">Dress for the coldest and wettest conditions you could plausibly meet.</T>
        </Callout>
      )}
    </Section>
  );
}

function Windows() {
  const { today, place, world, saved, c } = useStore();
  if (!today.windows.length) return null;
  const preset = ACTIVITY_PRESETS[saved.outing.activity];
  return (
    <Section title={`Best times for a ${preset.label.toLowerCase()}`} aside={<T v="hint">Next 36 hours</T>}>
      <View>
        {today.windows.map((w, i) => (
          <View key={w.start} style={{ flexDirection: "row", gap: 14, paddingVertical: 12, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: c.line }}>
            <View style={{ width: 104 }}>
              <T v="strong">{fmtHourRange(w.start, w.end, place.zone)}</T>
              <T v="hint">{relativeDay(w.start, world.now, place.zone)}</T>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="small">{sentenceCase(w.reasons.join(", ")) || (w.comfort === "good" ? "Comfortable" : w.comfort === "fair" ? "Workable" : "Uncomfortable")}</T>
              {w.constraints.map((k) => (
                <T key={k.text} v="small" color={c.caution}>
                  {k.text}
                </T>
              ))}
              <ActionTag action={w.action} short={w.action === "none" ? (w.comfort === "good" ? "Good conditions" : w.comfort === "fair" ? "Fair conditions" : "Poor conditions") : undefined} />
            </View>
          </View>
        ))}
      </View>
      <T v="hint">Ranked on comfort only. Anything restricting, such as an alert, bad air, lightning or darkness, is listed against the window it touches and is never averaged away.</T>
    </Section>
  );
}

const DIM_ICON: Record<Finding["dimension"], string> = { "official-alerts": "alert", comfort: "thermo-hot", sun: "sun", uv: "sunglasses", air: "lungs", "heat-cold": "thermo-cold", wind: "wind", water: "drop", coast: "wave", daylight: "today", data: "sliders" };
const DIM_LABEL: Record<Finding["dimension"], string> = { "official-alerts": "Official alerts", comfort: "Comfort", sun: "Sunshine", uv: "UV", air: "Air", "heat-cold": "Heat and cold", wind: "Wind", water: "Water", coast: "Coast", daylight: "Daylight", data: "Data coverage" };

export function FindingRows({ findings }: { findings: Finding[] }) {
  const { open } = useStore();
  return (
    <View>
      {findings.map((f, i) => (
        <Row key={f.id} first={i === 0} icon={DIM_ICON[f.dimension]} tone={ACTION_RANK[f.action] >= ACTION_RANK["extra-caution"] ? ACTION_TONE[f.action] : undefined} label={DIM_LABEL[f.dimension]} title={f.headline} detail={f.detail} onPress={() => open({ kind: "finding", finding: f })}>
          <ActionTag action={f.action} />
        </Row>
      ))}
    </View>
  );
}

const COVERAGE_TEXT: Record<Coverage, string> = { available: "Answered", stale: "Out of date", missing: "No value", "out-of-coverage": "Not covered here", "not-connected": "Not connected", "source-unavailable": "Did not answer" };

export function SourceList() {
  const { today, c } = useStore();
  return (
    <View>
      {today.sources.map((s, i) => (
        <View key={s.label} style={{ flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 10, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: c.line }}>
          <View style={{ flex: 1 }}>
            <T v="strong">{s.label}</T>
            <T v="hint">{s.note}</T>
          </View>
          <Tag tone={s.coverage === "available" ? "neutral" : "unknown"} icon={s.coverage === "available" ? "check" : "minus"}>
            {COVERAGE_TEXT[s.coverage]}
          </Tag>
        </View>
      ))}
    </View>
  );
}

function WeekAhead() {
  const { world, place, saved, c, scale } = useStore();
  const days = (world.weather?.daily ?? []).filter((d) => d.tMaxC != null && d.tMinC != null);
  if (!days.length) return null;
  const units = saved.prefs.units;
  const lo = Math.min(...days.map((d) => d.tMinC as number));
  const hi = Math.max(...days.map((d) => d.tMaxC as number));
  const span = Math.max(1, hi - lo);
  return (
    <Section title="The days ahead">
      <View>
        {days.map((d, i) => {
          const left = (((d.tMinC as number) - lo) / span) * 100;
          const width = Math.max(4, (((d.tMaxC as number) - (d.tMinC as number)) / span) * 100);
          const rain = d.precipProbMax;
          const name = relativeDay(d.t + 12 * HOUR, world.now, place.zone) === "Today" ? "Today" : fmtWeekday(d.t + 12 * HOUR, place.zone);
          return (
            <View
              key={d.t}
              accessible
              accessibilityLabel={`${name}: ${condition(d.code).label}, ${rain == null ? "rain chance unknown" : `${Math.round(rain)} percent chance of rain`}, low ${fmtTemp(d.tMinC, units)}, high ${fmtTemp(d.tMaxC, units)}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 10, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: c.line }}
            >
              <T v="strong" style={{ width: 54 }}>
                {name}
              </T>
              <Icon name={conditionIcon(d.code, true)} size={20} color={c.ink2} />
              <Text style={{ width: 42, fontFamily: FONT.semi, fontSize: 13 * scale, color: c.rain }}>{rain == null ? "—" : rain >= 15 ? `${Math.round(rain)}%` : ""}</Text>
              <Text style={{ width: 36, textAlign: "right", fontFamily: FONT.ui, fontSize: 15 * scale, color: c.ink3 }}>{fmtTemp(d.tMinC, units)}</Text>
              <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: c.surface2 }}>
                <View style={{ position: "absolute", top: 0, bottom: 0, left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, borderRadius: 3, backgroundColor: c.sun }} />
              </View>
              <Text style={{ width: 36, fontFamily: FONT.semi, fontSize: 15 * scale, color: c.ink }}>{fmtTemp(d.tMaxC, units)}</Text>
            </View>
          );
        })}
      </View>
    </Section>
  );
}

export default function Today() {
  const { today, open, go, refresh, worldStatus, c } = useStore();
  const urgent = today.lead && ACTION_RANK[today.lead.action] >= ACTION_RANK["extra-caution"] ? today.lead : null;
  return <>
    <Hero />
    <View style={styles.page}>
      {urgent ? <Callout tone={ACTION_TONE[urgent.action]} icon="alert" title={urgent.headline}><T v="small">{urgent.detail}</T><LinkBtn icon="chevron-right" onPress={() => open({ kind: "finding", finding: urgent })}>View guidance</LinkBtn></Callout> : null}
      <TodayPlan /><Tiles />
      <Pressable onPress={() => go("guide")} accessibilityRole="button" style={[cardStyle(c), { padding: 12, gap: 4, borderRadius: 12, borderWidth: 1 }]}>
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}><Icon name="guide" size={23} color={c.gold} /><T v="strong">Daily insight</T><View style={{ flex: 1 }} /><Icon name="chevron-right" size={16} color={c.ink2} /></View>
        <T v="small" numberOfLines={2}>{today.brief.sentences.join(" ")}</T>
      </Pressable>
      <ActivityPanel compact /><PowerMonitor compact /><AlertTray />
      <Disclosure title="Hour by hour & days ahead" icon="today"><Ribbon /><WeekAhead /></Disclosure>
      <Disclosure title="Wear, carry & timing details" icon="coat"><Outfit /><Windows /></Disclosure>
      <Disclosure title="Listen to your daily brief" icon="speaker"><Brief /></Disclosure>
      <Disclosure title="More tools" icon="sliders"><QuickActions /></Disclosure>
      <Disclosure title="Conditions & data sources" icon="info">
        {today.clockNote ? <NotLiveNote><LinkBtn icon="pin" onPress={() => open({ kind: "place" })}>Choose a place</LinkBtn></NotLiveNote> : null}
        <FindingRows findings={today.findings} />
        {today.source ? <T v="hint">{today.source.text}</T> : null}<SourceList />
        <Btn icon="refresh" onPress={refresh}>{worldStatus === "live" ? "Refresh" : "Try live sources"}</Btn>
      </Disclosure>
    </View>
  </>;
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 12, paddingBottom: 18, gap: 10, marginTop: 8 },
  card: { gap: 9, padding: 10, borderRadius: 12, borderWidth: 1 },
  tileRow: { flexDirection: "row", gap: 9 },
  planRow: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 5, paddingHorizontal: 8, borderRadius: 8, borderWidth: 1 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 2, paddingHorizontal: 9, borderRadius: 999, backgroundColor: "rgba(11,23,38,0.55)", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.3)" },
  hour: { width: 54, alignItems: "center", gap: 5, paddingBottom: 6, borderRadius: 12, borderWidth: 1.5 },
  tray: { borderRadius: 14, borderWidth: 1, padding: 15, gap: 10 },
  trayItem: { flexDirection: "row", alignItems: "center", gap: 11, padding: 11, borderRadius: 10 },
  gear: { flexDirection: "row", gap: 12, paddingVertical: 9, alignItems: "center" },
});
