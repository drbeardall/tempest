import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { Art, Icon } from "../art";
import {
  ACTION_RANK,
  ACTIVITY_PRESETS,
  HOUR,
  OUTFIT_DARK,
  OUTFIT_LIGHT,
  POLLEN_LABELS,
  POLLEN_SPECIES,
  alertState,
  aqiCategory,
  condition,
  conditionIcon,
  eventMeta,
  fmtAlertSpan,
  fmtClock,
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
  scenePhoto,
  startOfLocalDay,
  sunTimes,
  uvBand,
} from "../core";
import type { ActivityKind, Coverage, Finding, GearItem } from "../core";
import { ACTION_TONE, ActionTag, ActionTile, Btn, Callout, Chips, Fade, IconTile, LinkBtn, Note, Piece, Row, Section, T, Tag, Tile, cardStyle } from "../kit";
import { SCENES } from "../scenes";
import type { PieceKey } from "../scenes";
import { NotLiveNote } from "../sheets";
import { useStore } from "../store";
import { FONT, tint, toneColors } from "../theme";
import { PowerMonitor } from "../power";
import { ActivityPanel } from "../ActivityPanel";
import type { Tone } from "../theme";

const sentenceCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function greetingFor(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 22) return "Good evening";
  return "Good night";
}

/** The top of Today: the painted scene that matches the sky at the hour shown, with the place and the forecast on it. */
function Hero({ topInset }: { topInset: number }) {
  const { today, place, saved, worldStatus, world, scale, open } = useStore();
  const { width, height } = useWindowDimensions();
  const heroH = Math.round(Math.min(Math.max(height * 0.5, 330), 460)) + topInset;
  const units = saved.prefs.units;
  const sky = today.sky;
  const pick = useMemo(
    () => scenePhoto({ terrain: place.terrain, elevation: sky.elevation, cloud: sky.cloud, precip: sky.precip, fog: sky.fog, thunder: sky.thunder, haze: sky.haze, waveM: sky.waveM }),
    [place.terrain, sky.elevation, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.waveM],
  );
  const h = today.hero;
  const badge = worldStatus === "loading" ? "Loading live data" : worldStatus === "live" ? null : "Data unavailable";
  const shadow = { textShadowColor: "rgba(3,9,16,0.62)", textShadowRadius: 12, textShadowOffset: { width: 0, height: 1 } };
  const wide = width >= 700;
  const greeting = `${greetingFor(localParts(world.now, place.zone).hour)}${saved.name ? `, ${saved.name}` : ""}`;
  const key = wide ? pick.wide : pick.key;
  // The walker faces the light; on a phone the picture is mirrored so the words do not cover him.
  const mirrored = !wide && key === "hiker-ridge";
  return (
    <View style={{ height: heroH, backgroundColor: "#0A1826", overflow: "hidden" }}>
      <Image source={SCENES[key]} resizeMode="cover" alt={pick.alt} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }, mirrored ? { transform: [{ scaleX: -1 }] } : null]} />
      <Fade from="rgba(4,12,20,0.34)" to="rgba(4,12,20,0)" style={{ position: "absolute", left: 0, right: 0, top: 0, height: 110 + topInset }} />
      <Fade from="rgba(4,12,20,0)" to="rgba(4,12,20,0.7)" start={0.15} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: heroH * 0.62 }} />
      <View style={{ position: "absolute", left: 20, right: 20, bottom: 26, gap: 2 }}>
        <Text style={[{ fontFamily: wide ? FONT.bold : FONT.semi, fontSize: (wide ? 34 : 16) * scale, color: "rgba(255,255,255,0.94)" }, shadow]}>{greeting}</Text>
        <Pressable onPress={() => open({ kind: "place" })} accessibilityRole="button" accessibilityLabel={`Place: ${place.name}. Change place`} style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, alignSelf: "flex-start" }}>
          <Icon name="pin" size={17} color="#FFD98A" />
          <Text style={[{ fontFamily: FONT.semi, fontSize: 19 * scale, color: "#FFFFFF" }, shadow]}>{place.name}</Text>
          {place.region ? <Text style={[{ fontFamily: FONT.ui, fontSize: 14.5 * scale, color: "rgba(255,255,255,0.86)" }, shadow]}>{place.region}</Text> : null}
          <Icon name="chevron-down" size={15} color="#FFFFFF" />
        </Pressable>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 14 }}>
          <Text accessibilityLabel={`${fmtTemp(h.tempC, units, true)}, ${h.condition.label}`} style={[{ fontFamily: FONT.head, fontSize: 84, lineHeight: 88, letterSpacing: -4, color: "#FFFFFF", fontVariant: ["tabular-nums"] }, shadow]}>
            {fmtTemp(h.tempC, units)}
          </Text>
          <View style={{ gap: 3, paddingBottom: 12, flexShrink: 1 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name={h.condition.icon} size={24} color="#FFD98A" />
              <Text style={[{ fontFamily: FONT.headSemi, fontSize: 18.5 * scale, color: "#FFFFFF", flexShrink: 1 }, shadow]}>{world.weather ? h.condition.label : "Forecast unavailable"}</Text>
            </View>
            <Text style={[{ fontFamily: FONT.semi, fontSize: 15 * scale, color: "#FFFFFF" }, shadow]}>
              High {fmtTemp(h.highC, units)}   Low {fmtTemp(h.lowC, units)}
            </Text>
          </View>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          <Text style={[{ fontFamily: FONT.ui, fontSize: 14 * scale, color: "rgba(255,255,255,0.92)" }, shadow]}>
            {h.feelsC != null ? `Feels like ${fmtTemp(h.feelsC, units)}` : "Feels-like unknown"}
            {h.gustKmh != null && h.gustKmh >= 30 ? ` · Gusts ${fmtSpeed(h.gustKmh, units)}` : ""} · {h.whenLabel}
          </Text>
          {badge ? (
            <View style={styles.badge}>
              <Icon name="clock" size={13} color="#FFFFFF" />
              <Text style={{ fontFamily: FONT.semi, fontSize: 12 * scale, color: "#FFFFFF" }}>{badge}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const AQI_TILE_TONE: Record<string, Tone | undefined> = { good: undefined, moderate: "notice", usg: "caution", unhealthy: "danger", "very-unhealthy": "danger", hazardous: "danger" };

/** Six readings at a glance. A reading that is missing says so: no data is never shown as "low" or "good". */
function Tiles() {
  const { world, today, at, place, saved, go } = useStore();
  const units = saved.prefs.units;
  const zone = place.zone;
  const aqi = world.air?.current.usAqi ?? null;
  const cat = aqi != null ? aqiCategory(aqi) : null;
  const day0 = startOfLocalDay(at, zone);
  const uvPeak = world.weather ? maxOf(hoursBetween(world.weather, day0, day0 + 24 * HOUR), (p) => p.uv) : null;
  const uv = uvPeak != null ? uvBand(uvPeak) : null;
  const pm = world.air?.current.pm25 ?? null;
  const pollen = world.pollen ? pollenAt(world.pollen, world.now) : null;
  const pollenValues = POLLEN_SPECIES.map((species) => ({ species, value: pollen?.concentrations[species] ?? null })).filter((x) => x.value != null).sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
  const highestPollen = pollenValues[0];
  const modeled = world.air?.prov.kind === "model";
  const smokeAlert = world.alerts.alerts.some((a) => /smoke|air quality/i.test(a.event) && alertState(a, world.now) !== "ended");
  const windF = today.findings.find((f) => f.dimension === "wind");
  const sun = sunTimes(day0, place.lat, place.lon);
  const next = sunTimes(day0 + 24 * HOUR, place.lat, place.lon);
  const light =
    sun.sunrise != null && at < sun.sunrise
      ? { label: "Sunrise", icon: "sunrise", t: sun.sunrise }
      : sun.sunset != null && at < sun.sunset
        ? { label: "Sunset", icon: "sunset", t: sun.sunset }
        : next.sunrise != null
          ? { label: "Sunrise", icon: "sunrise", t: next.sunrise }
          : null;
  return (
    <View style={{ gap: 9 }} accessibilityLabel="At a glance">
      <View style={styles.tileRow}>
        <Tile icon="leaf" hue="green" label="Air quality" value={cat ? cat.label : "No data"} sub={aqi != null ? `AQI ${Math.round(aqi)}${modeled ? ", modeled" : ""}` : "Unknown is not good"} tone={cat ? AQI_TILE_TONE[cat.key] : "unknown"} onPress={() => go("guard")} />
        <Tile icon="sun" hue="gold" label="UV" value={uv ? uv.label : "No data"} sub={uvPeak != null ? `Peaks at ${Math.round(uvPeak)}` : "Not reported"} tone={uv ? (uvPeak != null && uvPeak >= 8 ? "caution" : undefined) : "unknown"} />
        <Tile icon="pollen" hue="violet" label="Pollen" value={highestPollen ? POLLEN_LABELS[highestPollen.species] : "No data"} sub={highestPollen ? `${highestPollen.value?.toFixed(1)} grains/m³ · modeled` : world.pollenCoverage === "out-of-coverage" ? "Outside model coverage" : "Values unavailable"} tone={highestPollen ? undefined : "unknown"} onPress={() => go("guard")} />
      </View>
      <View style={styles.tileRow}>
        <Tile
          icon="smoke"
          hue="coral"
          label="Smoke"
          value={smokeAlert ? "Alert active" : pm != null ? `${Math.round(pm * 10) / 10}` : "No data"}
          sub={pm != null ? `PM2.5 ${smokeAlert ? `${Math.round(pm * 10) / 10} ` : ""}µg/m³${modeled ? ", modeled" : ""}` : "Not reported"}
          tone={smokeAlert ? "danger" : pm == null ? "unknown" : cat ? AQI_TILE_TONE[cat.key] : undefined}
          onPress={() => go("guard")}
        />
        <Tile
          icon="wind"
          hue="blue"
          label="Wind"
          value={today.hero.windKmh != null ? fmtSpeed(today.hero.windKmh, units) : "No data"}
          sub={today.hero.gustKmh != null ? `Gusts ${fmtSpeed(today.hero.gustKmh, units)}` : "Gusts unknown"}
          tone={windF && ACTION_RANK[windF.action] >= ACTION_RANK["extra-caution"] ? ACTION_TONE[windF.action] : today.hero.windKmh == null ? "unknown" : undefined}
        />
        <Tile icon={light?.icon ?? "today"} hue="gold" label={light?.label ?? "Daylight"} value={light ? fmtClock(light.t, zone) : "No data"} sub={light ? relativeDay(light.t, world.now, zone) : sun.polar === "day" ? "No sunset today" : "No sunrise today"} tone={light ? undefined : "unknown"} />
      </View>
    </View>
  );
}

/**
 * Today's plan, laid out as on the design boards: wear, umbrella, shoes, carry, then sun, wind and rain.
 * Every line comes from a rule that is shown in full further down, and tapping a line opens its reasons.
 */
function TodayPlan() {
  const { today, place, world, saved, open, c, dark } = useStore();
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
  const rows: { icon: string; pic: PieceKey; title: string; text: string; item?: GearItem }[] = [];
  if (wear.length) rows.push({ icon: "coat", pic: "item-wear", title: "Wear", text: names(wear, 3), item: wear[0] });
  if (groups) rows.push({ icon: "umbrella", pic: "item-umbrella", title: "Umbrella", text: umbrella ? (umbrellaOn ? `Bring it. ${umbrella.reason}` : `Leave it. ${umbrella.reason}`) : "Not needed in the hours ahead", item: umbrella });
  if (shoes) rows.push({ icon: shoes.icon, pic: "item-shoes", title: "Shoes", text: shoes.label, item: shoes });
  if (carry.length) rows.push({ icon: "bag", pic: "item-carry", title: "Carry", text: names(carry, 3), item: carry[0] });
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
        <IconTile icon="check" hue="teal" />
        <View style={{ flex: 1 }}>
          <T v="h2">Today&apos;s plan</T>
          {lead ? (
            <T v="small" color={c.caution} style={{ fontFamily: FONT.semi }}>
              Watch for: {lead.headline}
            </T>
          ) : (
            <T v="hint">From the forecast for the hours ahead.</T>
          )}
        </View>
      </View>
      {rows.length ? (
        <View style={{ gap: 8 }}>
          {rows.map((r) => (
            <Pressable key={r.title} disabled={!r.item} onPress={() => (r.item ? open({ kind: "item", item: r.item }) : undefined)} accessibilityRole="button" accessibilityLabel={`${r.title}: ${r.text}`} style={[styles.planRow, { borderColor: c.line, backgroundColor: tint(c.surface2, 0.46) }]}>
              {dark ? <Piece name={r.pic} size={52} /> : <IconTile icon={r.icon} hue="gold" size={26} box={48} />}
              <View style={{ flex: 1 }}>
                <T v="strong" style={{ fontSize: 16.5 }}>
                  {r.title}
                </T>
                <T v="small">{r.text}</T>
              </View>
              {r.item ? <Icon name="chevron-right" size={18} color={c.ink3} /> : null}
            </Pressable>
          ))}
        </View>
      ) : (
        <T v="small">No clothing advice without a forecast. Dress for the coldest and wettest conditions you could plausibly meet.</T>
      )}
      <View style={{ flexDirection: "row", paddingTop: 13, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
        {stats.map((x, i) => (
          <View key={x.label} accessible accessibilityLabel={`${x.label}: ${x.value}`} style={{ flex: 1, alignItems: "center", gap: 2, paddingHorizontal: 4, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderLeftColor: c.line }}>
            <Icon name={x.icon} size={22} color={c.gold} />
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

export default function Today({ topInset }: { topInset: number }) {
  const { today, open, refresh, worldStatus, c } = useStore();
  return (
    <>
      <Hero topInset={topInset} />
      <View style={styles.page}>
        <Brief />
        <Tiles />
        <TodayPlan />
        <QuickActions />
        <ActivityPanel compact />
        <PowerMonitor compact />
        {today.clockNote ? (
          <NotLiveNote>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
              <LinkBtn icon="pin" onPress={() => open({ kind: "place" })}>
                Choose a place
              </LinkBtn>
              <LinkBtn icon="refresh" onPress={refresh}>Try again</LinkBtn>
            </View>
          </NotLiveNote>
        ) : null}
        <AlertTray />
        <View style={[styles.card, cardStyle(c), { paddingHorizontal: 0, paddingBottom: 6, overflow: "hidden" }]} accessibilityLabel="Hour by hour">
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 17 }}>
            <IconTile icon="clock" hue="blue" />
            <View style={{ flex: 1 }}>
              <T v="h2">Hour by hour</T>
              <T v="hint">Tap an hour to see it on the picture above.</T>
            </View>
          </View>
          <Ribbon />
        </View>
        <Outfit />
        <Windows />
        <Section title="Conditions, one at a time" lead="Each line stands on its own. A good reading in one never cancels a warning in another, and there is no overall score.">
          <FindingRows findings={today.findings} />
        </Section>
        <WeekAhead />
        <Section title="What was checked">
          {today.source ? <T v="hint">{today.source.text + (today.source.state === "stale" ? " · out of date" : "")}</T> : <T v="hint">No forecast source answered.</T>}
          <SourceList />
          {worldStatus === "live" ? (
            <Btn icon="refresh" onPress={refresh}>
              Refresh
            </Btn>
          ) : null}
        </Section>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 36, gap: 14, marginTop: -14 },
  card: { gap: 12, padding: 17, borderRadius: 22, borderWidth: 1 },
  tileRow: { flexDirection: "row", gap: 9 },
  planRow: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1 },
  badge: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 2, paddingHorizontal: 9, borderRadius: 999, backgroundColor: "rgba(11,23,38,0.55)", borderWidth: StyleSheet.hairlineWidth, borderColor: "rgba(255,255,255,0.3)" },
  hour: { width: 54, alignItems: "center", gap: 5, paddingBottom: 6, borderRadius: 12, borderWidth: 1.5 },
  tray: { borderRadius: 14, borderWidth: 1, padding: 15, gap: 10 },
  trayItem: { flexDirection: "row", alignItems: "center", gap: 11, padding: 11, borderRadius: 10 },
  gear: { flexDirection: "row", gap: 12, paddingVertical: 9, alignItems: "center" },
});
