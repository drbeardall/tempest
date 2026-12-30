"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  OUTFIT_DARK,
  OUTFIT_LIGHT,
  outfitFigure,
  outfitFromPlan,
  ACTION_RANK,
  ACTIVITY_PRESETS,
  HOUR,
  alertState,
  aqiCategory,
  eventMeta,
  fmtAlertSpan,
  fmtClock,
  fmtHourRange,
  fmtSpeed,
  fmtTemp,
  hoursBetween,
  localParts,
  maxOf,
  moonPhase,
  relativeDay,
  scenePhoto,
  skyScene,
  startOfLocalDay,
  sunTimes,
  uvBand,
  pollenRows,
} from "../core.ts";
import type { ActivityKind, Coverage, Finding, GearItem } from "../core.ts";
import { Ribbon, WeekAhead } from "../charts.tsx";
import { ActionTag, ACTION_TONE, ActionTile, Button, Callout, Chips, IconTile, Piece, Row, Scene, Section, SourceNote, Tile, ToneTag } from "../kit.tsx";
import type { Tone } from "../kit.tsx";
import { NotLiveNote } from "../sheets.tsx";
import { useStore } from "../store.tsx";
import { Art, Icon } from "../svg.tsx";
import { PowerPanel } from "../DataPower.tsx";
import { ActivityPanel } from "../Activity.tsx";

const sentenceCase = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

function seedOf(id: string): number {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 9973;
}

function useBox<T extends HTMLElement>(): [React.RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T | null>(null);
  const [box, setBox] = useState({ w: 400, h: 420 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0]?.contentRect;
      if (!r) return;
      const w = Math.max(280, Math.round(r.width / 20) * 20);
      const h = Math.max(240, Math.round(r.height / 20) * 20);
      setBox((b) => (b.w === w && b.h === h ? b : { w, h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, box];
}

/** Rain or snow falling over the still picture. The pattern is skewed so that sliding it one tile along the fall line repeats exactly. */
function Fall({ kind }: { kind: "rain" | "snow" }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (kind === "snow") {
    return (
      <>
        <svg className="vy-fall vy-fall-snow is-far" aria-hidden="true">
          <defs>
            <pattern id={`${id}sf`} width="130" height="180" patternUnits="userSpaceOnUse" patternTransform="skewX(12.53)">
              <path d="M12 20h.01M70 8h.01M104 66h.01M40 92h.01M88 128h.01M20 150h.01M118 168h.01M56 44h.01" stroke="rgba(255,255,255,.75)" strokeWidth="2.4" strokeLinecap="round" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}sf)`} />
        </svg>
        <svg className="vy-fall vy-fall-snow" aria-hidden="true">
          <defs>
            <pattern id={`${id}sn`} width="210" height="180" patternUnits="userSpaceOnUse" patternTransform="skewX(12.53)">
              <path d="M30 30h.01M150 12h.01M96 88h.01M188 120h.01M52 150h.01" stroke="rgba(255,255,255,.9)" strokeWidth="4.6" strokeLinecap="round" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id}sn)`} />
        </svg>
      </>
    );
  }
  return (
    <>
      <svg className="vy-fall vy-fall-rain is-far" aria-hidden="true">
        <defs>
          <pattern id={`${id}rf`} width="110" height="180" patternUnits="userSpaceOnUse" patternTransform="skewX(-9.46)">
            <path d="M14 6v16M58 58v16M96 24v16M36 118v16M80 140v16M104 96v16" stroke="rgba(226,238,246,.32)" strokeWidth="1" strokeLinecap="round" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}rf)`} />
      </svg>
      <svg className="vy-fall vy-fall-rain" aria-hidden="true">
        <defs>
          <pattern id={`${id}rn`} width="190" height="180" patternUnits="userSpaceOnUse" patternTransform="skewX(-9.46)">
            <path d="M26 8v30M118 52v30M70 104v30M166 128v30M8 142v28" stroke="rgba(234,243,249,.5)" strokeWidth="1.4" strokeLinecap="round" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill={`url(#${id}rn)`} />
      </svg>
    </>
  );
}

function greetingFor(hour: number): string {
  if (hour < 5) return "Good night";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 22) return "Good evening";
  return "Good night";
}

/**
 * The top of Today: the owner's picture for this place and sky, with the place, the
 * temperature and the conditions on it. While the picture loads, its own colour stands
 * behind the words. Only if it cannot load at all does a drawn sky take its place, so
 * the screen never depends on a picture arriving.
 */
export function Hero() {
  const { today, place, at, saved, worldStatus, world, open } = useStore();
  const [ref, box] = useBox<HTMLDivElement>();
  const [failed, setFailed] = useState(false);
  const units = saved.prefs.units;
  const sky = today.sky;
  const moon = moonPhase(at).fraction;
  const pick = useMemo(
    () => scenePhoto({ terrain: place.terrain, elevation: sky.elevation, cloud: sky.cloud, precip: sky.precip, fog: sky.fog, thunder: sky.thunder, haze: sky.haze, waveM: sky.waveM }),
    [place.terrain, sky.elevation, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.waveM],
  );
  const scene = useMemo(
    () =>
      !failed
        ? null
        : skyScene({
            width: box.w,
            height: box.h,
            terrain: place.terrain,
            elevation: Math.round(sky.elevation * 2) / 2,
            azimuth: Math.round(sky.azimuth),
            cloud: Math.round(sky.cloud / 5) * 5,
            precip: sky.precip,
            fog: sky.fog,
            thunder: sky.thunder,
            haze: Math.round(sky.haze * 10) / 10,
            windKmh: Math.round(sky.windKmh / 5) * 5,
            waveM: sky.waveM,
            moon: Math.round(moon * 16) / 16,
            seed: seedOf(place.id),
            id: "hero",
            scrim: true,
            figure: false,
          }),
    [failed, box.w, box.h, place.terrain, place.id, sky.elevation, sky.azimuth, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.windKmh, sky.waveM, moon],
  );
  const h = today.hero;
  const badge = worldStatus === "loading" ? "Loading live data" : worldStatus === "unavailable" ? "Live data unavailable" : null;
  const greeting = `${greetingFor(localParts(world.now, place.zone).hour)}${saved.name ? `, ${saved.name}` : ""}`;
  return (
    <div className="vy-hero" ref={ref} data-scene={pick.key}>
      {scene ? <Art picture={scene} className="vy-hero-art" decorative /> : null}
      <Scene name={pick.key} wide={pick.wide} alt={pick.alt} className="vy-hero-img" onFail={() => setFailed(true)} />
      {pick.fall !== "none" ? <Fall kind={pick.fall} /> : null}
      {pick.flash ? <div className="vy-flash" aria-hidden="true" /> : null}
      <div className="vy-hero-scrim" />
      <div className="vy-hero-text">
        <p className="vy-hero-greet">{greeting}</p>
        <button type="button" className="vy-hero-place" onClick={() => open({ kind: "place" })} aria-label={`Place: ${place.name}. Change place`}>
          <Icon name="pin" size={17} />
          <span>
            {place.name}
            {place.region ? <small>{place.region}</small> : null}
          </span>
          <Icon name="chevron-down" size={15} />
        </button>
        <div className="vy-hero-now">
          <p className="vy-hero-temp" aria-label={`${fmtTemp(h.tempC, units, true)}, ${h.condition.label}`}>
            {fmtTemp(h.tempC, units)}
          </p>
          <div className="vy-hero-side">
            <p className="vy-hero-cond">
              <Icon name={h.condition.icon} size={24} />
              {world.weather ? h.condition.label : "Forecast unavailable"}
            </p>
            <p className="vy-hero-hl">
              <span>High {fmtTemp(h.highC, units)}</span>
              <span>Low {fmtTemp(h.lowC, units)}</span>
            </p>
          </div>
        </div>
        <p className="vy-hero-meta">
          {h.feelsC != null ? `Feels like ${fmtTemp(h.feelsC, units)}` : "Feels-like unknown"}
          {h.gustKmh != null && h.gustKmh >= 30 ? (
            <>
              <span aria-hidden="true"> · </span>Gusts {fmtSpeed(h.gustKmh, units)}
            </>
          ) : null}
          <span aria-hidden="true"> · </span>
          {h.whenLabel}
          {badge ? (
            <span className="vy-hero-badge">
              <Icon name="clock" size={13} />
              {badge}
            </span>
          ) : null}
        </p>
      </div>
    </div>
  );
}

const TRAY_TONE: Record<string, Tone> = { severe: "danger", warning: "caution", notice: "notice", "none-found": "neutral", unknown: "unknown" };
const TRAY_ICON: Record<string, string> = { severe: "alert", warning: "alert", notice: "info", "none-found": "check", unknown: "info" };

function AlertTray() {
  const { today, world, open, go } = useStore();
  const tray = today.tray;
  const list = [...tray.active, ...tray.upcoming];
  return (
    <section className={`vy-tray vy-tone-${TRAY_TONE[tray.level]}`} aria-label="Official alerts">
      <div className="vy-tray-head">
        <Icon name={TRAY_ICON[tray.level] ?? "info"} size={22} />
        <div>
          <h2>{tray.headline}</h2>
          <p>{tray.detail}</p>
        </div>
      </div>
      {list.length ? (
        <ul className="vy-tray-list">
          {list.map((a) => {
            const meta = eventMeta(a.event);
            return (
              <li key={a.id}>
                <button type="button" onClick={() => open({ kind: "alert", alert: a })}>
                  <Icon name={meta.icon} size={20} />
                  <span>
                    <strong>{a.event}</strong>
                    <small>
                      {fmtAlertSpan(a, world)} · {meta.scope}
                    </small>
                  </span>
                  <Icon name="chevron-right" size={18} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      {list.length > 1 || tray.level === "unknown" ? (
        <button type="button" className="vy-link" onClick={() => go("guard")}>
          Open Guard for every alert and source
        </button>
      ) : null}
    </section>
  );
}

function Brief() {
  const { today, host } = useStore();
  const [speaking, setSpeaking] = useState<{ stop: () => void } | null>(null);
  useEffect(() => () => speaking?.stop(), [speaking]);
  const speak = host.speak;
  const toggle = () => {
    if (speaking) {
      speaking.stop();
      setSpeaking(null);
      return;
    }
    if (!speak) return;
    const s = speak(today.brief.spoken);
    setSpeaking(s);
    s.done.then(() => setSpeaking((cur) => (cur === s ? null : cur)));
  };
  return (
    <section className="vy-card vy-brief" aria-label="Today's brief">
      <div className="vy-card-head">
        <IconTile icon="guide" hue="gold" />
        <div>
          <p className="vy-card-kicker">Today&apos;s brief</p>
          <h1>{today.brief.headline}</h1>
        </div>
      </div>
      <p>{today.brief.sentences.join(" ")}</p>
      {speak ? (
        <Button icon={speaking ? "stop" : "speaker"} onClick={toggle}>
          {speaking ? "Stop" : "Listen"}
        </Button>
      ) : null}
    </section>
  );
}

const AQI_TILE_TONE: Record<string, Tone | undefined> = { good: undefined, moderate: "notice", usg: "caution", unhealthy: "danger", "very-unhealthy": "danger", hazardous: "danger" };

/** Four readings at a glance. A reading that is missing says so: no data is never shown as "low" or "good". */
function Tiles() {
  const { world, today, at, place, saved, go } = useStore();
  const units = saved.prefs.units;
  const zone = place.zone;
  const aqi = world.air?.current.usAqi ?? null;
  const cat = aqi != null ? aqiCategory(aqi) : null;
  const pollen = pollenRows(world.pollen, at).filter((r) => r.value != null);
  const day0 = startOfLocalDay(at, zone);
  const uvPeak = world.weather ? maxOf(hoursBetween(world.weather, day0, day0 + 24 * HOUR), (p) => p.uv) : null;
  const uv = uvPeak != null ? uvBand(uvPeak) : null;
  const pm = world.air?.current.pm25 ?? null;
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
    <div className="vy-tiles" role="group" aria-label="At a glance">
      <Tile
        icon="leaf"
        hue="green"
        label="Air quality"
        value={cat ? cat.label : "No data"}
        sub={aqi != null ? `AQI ${Math.round(aqi)}${world.air?.prov.kind === "model" ? ", modeled" : ""}` : "Unknown is not good"}
        tone={cat ? AQI_TILE_TONE[cat.key] : "unknown"}
        onClick={() => go("guard")}
      />
      <Tile icon="sun" hue="gold" label="UV" value={uv ? uv.label : "No data"} sub={uvPeak != null ? `Peaks at ${Math.round(uvPeak)}` : "Not reported"} tone={uv ? (uvPeak != null && uvPeak >= 8 ? "caution" : undefined) : "unknown"} />
      <Tile icon="pollen" hue="violet" label="Pollen" value={pollen.length ? `${pollen.length} species` : "Unavailable"} sub={pollen.length ? "Modeled · view counts" : world.pollenCoverage === "out-of-coverage" ? "Not covered here" : "Check source coverage"} tone={pollen.length ? "notice" : "unknown"} onClick={() => go("guard")} />
      <Tile
        icon="smoke"
        hue="coral"
        label="Smoke"
        value={smokeAlert ? "Alert active" : pm != null ? `${Math.round(pm * 10) / 10}` : "No data"}
        sub={pm != null ? `PM2.5 ${smokeAlert ? `${Math.round(pm * 10) / 10} ` : ""}µg/m³${world.air?.prov.kind === "model" ? ", modeled" : ""}` : "Not reported"}
        tone={smokeAlert ? "danger" : pm == null ? "unknown" : cat ? AQI_TILE_TONE[cat.key] : undefined}
        onClick={() => go("guard")}
      />
      <Tile
        icon="wind"
        hue="blue"
        label="Wind"
        value={today.hero.windKmh != null ? fmtSpeed(today.hero.windKmh, units) : "No data"}
        sub={today.hero.gustKmh != null ? `Gusts ${fmtSpeed(today.hero.gustKmh, units)}` : "Gusts unknown"}
        tone={windF && ACTION_RANK[windF.action] >= ACTION_RANK["extra-caution"] ? ACTION_TONE[windF.action] : today.hero.windKmh == null ? "unknown" : undefined}
      />
      <Tile icon={light?.icon ?? "today"} hue="gold" label={light?.label ?? "Daylight"} value={light ? fmtClock(light.t, zone) : "No data"} sub={light ? relativeDay(light.t, world.now, zone) : sun.polar === "day" ? "The sun does not set today" : "The sun does not rise today"} tone={light ? undefined : "unknown"} />
    </div>
  );
}

/**
 * Today's plan, laid out as on the design boards: wear, umbrella, shoes, carry, then sun, wind and rain.
 * Every line comes from a rule that is shown in full further down, and tapping a line opens its reasons.
 */
function TodayPlan() {
  const { today, place, world, saved, open, theme } = useStore();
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
  const rows: { icon: string; pic: string; title: string; text: string; item?: GearItem }[] = [];
  if (wear.length) rows.push({ icon: "coat", pic: "item-wear", title: "Wear", text: names(wear, 3), item: wear[0] });
  if (groups) rows.push({ icon: "umbrella", pic: "item-umbrella", title: "Umbrella", text: umbrella ? (umbrellaOn ? `Bring it. ${umbrella.reason}` : `Leave it. ${umbrella.reason}`) : "Not needed in the hours ahead", item: umbrella });
  if (shoes) rows.push({ icon: shoes.icon, pic: "item-shoes", title: "Shoes", text: shoes.label, item: shoes });
  if (carry.length) rows.push({ icon: "bag", pic: "item-carry", title: "Carry", text: names(carry, 3), item: carry[0] });
  const sun = today.sunToday?.windows[0] ?? today.sunTomorrow?.windows[0] ?? null;
  const rain = today.ribbon[0]?.precipProb ?? null;
  return (
    <section className="vy-card" aria-label="Today's plan">
      <div className="vy-card-head">
        <IconTile icon="check" hue="teal" />
        <div>
          <h2>Today&apos;s plan</h2>
          {lead ? <p className="vy-card-sub vy-plan-watch">Watch for: {lead.headline}</p> : <p className="vy-card-sub">From the forecast for the hours ahead.</p>}
        </div>
      </div>
      {rows.length ? (
        <ul className="vy-planrows">
          {rows.map((r) => (
            <li key={r.title}>
              <button type="button" onClick={() => (r.item ? open({ kind: "item", item: r.item }) : undefined)} disabled={!r.item}>
                {theme === "dark" ? (
                  <span className="vy-rowpic" aria-hidden="true">
                    <Piece name={r.pic} size={46} fallback={<IconTile icon={r.icon} hue="gold" size={26} />} />
                  </span>
                ) : (
                  <IconTile icon={r.icon} hue="gold" size={26} />
                )}
                <span className="vy-rowtext">
                  <strong>{r.title}</strong>
                  <small>{r.text}</small>
                </span>
                {r.item ? <Icon name="chevron-right" size={18} /> : null}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="vy-muted">No clothing advice without a forecast. Dress for the coldest and wettest conditions you could plausibly meet.</p>
      )}
      <dl className="vy-stats3">
        <div>
          <Icon name="sun" size={22} />
          <dt>Sun window</dt>
          <dd>{sun ? `${relativeDay(sun.start, world.now, place.zone) === "Today" ? "" : `${relativeDay(sun.start, world.now, place.zone)} `}${fmtHourRange(sun.start, sun.end, place.zone)}` : !today.sunToday || today.sunToday.missing ? "No data" : "None expected"}</dd>
        </div>
        <div>
          <Icon name="wind" size={22} />
          <dt>Wind</dt>
          <dd>{today.hero.windKmh != null ? `${fmtSpeed(today.hero.windKmh, units)}${today.hero.gustKmh != null ? `, gusts ${Math.round(Number(fmtSpeed(today.hero.gustKmh, units).split(" ")[0]))}` : ""}` : "No data"}</dd>
        </div>
        <div>
          <Icon name="drop" size={22} />
          <dt>Rain chance</dt>
          <dd>{rain != null ? `${Math.round(rain)}% this hour` : "No data"}</dd>
        </div>
      </dl>
    </section>
  );
}

function QuickActions() {
  const { go, open } = useStore();
  return (
    <div className="vy-acts" role="group" aria-label="Go to">
      <ActionTile icon="plan" badge="badge-plan" hue="green" label="Plan a route" sub="Time, water, packing" onClick={() => go("plan")} />
      <ActionTile icon="heart" badge="badge-health" hue="coral" label={"Health check\u2011in"} sub="How you feel today" onClick={() => go("health")} />
      <ActionTile icon="guard" badge="badge-guard" hue="teal" label="Alerts and air" sub="Coast, water, smoke" onClick={() => go("guard")} />
      <ActionTile icon="compass" badge="badge-navigate" hue="gold" label="Navigate" sub="Compass, lost mode" onClick={() => go("navigate")} />
      <ActionTile icon="guide" badge="badge-guide" hue="blue" label="Ask the Guide" sub="Answers with sources" onClick={() => go("guide")} />
      <ActionTile icon="phone" badge="badge-help" hue="coral" label="Emergency" sub="911 and first steps" onClick={() => open({ kind: "help" })} />
    </div>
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
  const { today, saved, patch, place, theme, open, world } = useStore();
  const plan = today.clothing;
  const groups = today.clothingGroups;
  const activities = (Object.keys(ACTIVITY_PRESETS) as ActivityKind[]).filter((a) => (a === "beach" || a === "paddle" ? Boolean(place.coastal) : true));
  const picture = useMemo(() => (plan && plan.movingFeelsC != null ? outfitFigure(outfitFromPlan(plan), theme === "dark" ? OUTFIT_DARK : OUTFIT_LIGHT) : null), [plan, theme]);
  const zone = place.zone;
  const first = today.outingHours[0];
  const last = today.outingHours[today.outingHours.length - 1];
  const span = first && last ? `${relativeDay(first.t, world.now, zone)} ${fmtHourRange(first.t, last.t + 3_600_000, zone)}` : null;
  const renderGroup = (title: string, items: GearItem[], cls: string) =>
    items.length ? (
      <div className={`vy-gear-group ${cls}`}>
        <h3>{title}</h3>
        <ul>
          {items.map((i) => (
            <li key={i.id}>
              <button type="button" onClick={() => open({ kind: "item", item: i })}>
                <IconTile icon={i.icon} hue="gold" off={cls === "is-skip"} />
                <span>
                  <strong>{i.label}</strong>
                  <small>{i.reason}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    ) : null;
  return (
    <Section title="What to wear" aside={span ? <span className="vy-muted">{span}</span> : null}>
      <Chips label="Activity" options={activities.map((a) => ({ value: a, label: ACTIVITY_PRESETS[a].label, icon: ACTIVITY_PRESETS[a].icon }))} value={saved.outing.activity} onChange={(activity) => patch({ outing: { ...saved.outing, activity } })} />
      <Chips label="How long" options={DURATIONS} value={saved.outing.durationH} onChange={(durationH) => patch({ outing: { ...saved.outing, durationH } })} />
      {plan && groups ? (
        <div className="vy-outfit">
          {picture ? (
            <div className="vy-outfit-fig">
              <Art picture={picture} />
            </div>
          ) : null}
          <div className="vy-outfit-lists">
            {renderGroup("Wear", groups.wear, "is-wear")}
            {renderGroup("Carry", groups.carry, "is-carry")}
            {renderGroup("Optional", groups.optional, "is-optional")}
            {renderGroup("Leave behind", groups.skip, "is-skip")}
            {plan.returnNote ? <p className="vy-note">{plan.returnNote}</p> : null}
            {plan.notes.map((n) => (
              <p className="vy-note" key={n}>
                {n}
              </p>
            ))}
            <p className="vy-hint">A starting point from the forecast and general outdoor guidance. You know your own body and your own gear better than this does.</p>
          </div>
        </div>
      ) : (
        <Callout tone="unknown" icon="info" title="No clothing advice without a forecast">
          <p>Dress for the coldest and wettest conditions you could plausibly meet.</p>
        </Callout>
      )}
    </Section>
  );
}

function Windows() {
  const { today, place, world, saved } = useStore();
  if (!today.windows.length) return <></>;
  const preset = ACTIVITY_PRESETS[saved.outing.activity];
  return (
    <Section title={`Best times for a ${preset.label.toLowerCase()}`} aside={<span className="vy-muted">Next 36 hours</span>}>
      <ul className="vy-windows">
        {today.windows.map((w) => (
          <li key={w.start}>
            <div className="vy-window-time">
              <strong>{fmtHourRange(w.start, w.end, place.zone)}</strong>
              <span>{relativeDay(w.start, world.now, place.zone)}</span>
            </div>
            <div className="vy-window-body">
              <span>{sentenceCase(w.reasons.join(", ")) || (w.comfort === "good" ? "Comfortable" : w.comfort === "fair" ? "Workable" : "Uncomfortable")}</span>
              {w.constraints.map((c) => (
                <small key={c.text}>{c.text}</small>
              ))}
            </div>
            <ActionTag action={w.action} short={w.action === "none" ? (w.comfort === "good" ? "Good conditions" : w.comfort === "fair" ? "Fair conditions" : "Poor conditions") : undefined} />
          </li>
        ))}
      </ul>
      <p className="vy-hint">Ranked on comfort only. Anything restricting, such as an alert, bad air, lightning or darkness, is listed against the window it touches and is never averaged away.</p>
    </Section>
  );
}

const DIM_ICON: Record<Finding["dimension"], string> = {
  "official-alerts": "alert",
  comfort: "thermo-hot",
  sun: "sun",
  uv: "sunglasses",
  air: "lungs",
  "heat-cold": "thermo-cold",
  wind: "wind",
  water: "drop",
  coast: "wave",
  daylight: "today",
  data: "sliders",
};
const DIM_LABEL: Record<Finding["dimension"], string> = {
  "official-alerts": "Official alerts",
  comfort: "Comfort",
  sun: "Sunshine",
  uv: "UV",
  air: "Air",
  "heat-cold": "Heat and cold",
  wind: "Wind",
  water: "Water",
  coast: "Coast",
  daylight: "Daylight",
  data: "Data coverage",
};

export function FindingRows({ findings }: { findings: Finding[] }) {
  const { open } = useStore();
  return (
    <div className="vy-ledger">
      {findings.map((f) => (
        <Row
          key={f.id}
          icon={DIM_ICON[f.dimension]}
          tone={ACTION_RANK[f.action] >= ACTION_RANK["extra-caution"] ? ACTION_TONE[f.action] : undefined}
          title={
            <>
              <span className="vy-dim">{DIM_LABEL[f.dimension]}</span>
              {f.headline}
            </>
          }
          detail={f.detail}
          onClick={() => open({ kind: "finding", finding: f })}
        >
          <span className="vy-row-tags">
            <ActionTag action={f.action} />
          </span>
        </Row>
      ))}
    </div>
  );
}

const COVERAGE_TEXT: Record<Coverage, string> = {
  available: "Answered",
  stale: "Out of date",
  missing: "No value",
  "out-of-coverage": "Not covered here",
  "not-connected": "Not connected",
  "source-unavailable": "Did not answer",
};

export function SourceList() {
  const { today } = useStore();
  return (
    <ul className="vy-sources">
      {today.sources.map((s) => (
        <li key={s.label}>
          <span>
            <strong>{s.label}</strong>
            <small>{s.note}</small>
          </span>
          <ToneTag tone={s.coverage === "available" ? "neutral" : "unknown"} icon={s.coverage === "available" ? "check" : "minus"}>
            {COVERAGE_TEXT[s.coverage]}
          </ToneTag>
        </li>
      ))}
    </ul>
  );
}

/** One block of the Today page. `n` is its place when the two columns fold into one on a phone. */
function Slot({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <div className="vy-slot" style={{ order: n }}>
      {children}
    </div>
  );
}

export default function Today() {
  const { today, world, place, at, setAt, saved, refresh, worldStatus, host, open } = useStore();
  const units = saved.prefs.units;
  return (
    <div className="vy-today">
      <Hero />
      <div className="vy-page vy-today-grid">
        <div className="vy-col-a">
          <Slot n={1}>
            <Brief />
          </Slot>
          <Slot n={2}>
            <Tiles />
          </Slot>
          {today.clockNote ? (
            <Slot n={5}>
              <NotLiveNote>
                {" "}
                <button type="button" className="vy-link" onClick={() => open({ kind: "place" })}>
                  Choose a place
                </button>
                {host.fetch ? (
                  <>
                    {" "}
                    <button type="button" className="vy-link" onClick={refresh}>
                      Try again
                    </button>
                  </>
                ) : null}
              </NotLiveNote>
            </Slot>
          ) : null}
          <Slot n={6}>
            <AlertTray />
          </Slot>
          <Slot n={7}>
            <section className="vy-card vy-card-flush" aria-label="Hour by hour">
              <div className="vy-card-head">
                <IconTile icon="clock" hue="blue" />
                <div>
                  <h2>Hour by hour</h2>
                  <p className="vy-card-sub">Tap an hour to see it on the picture above.</p>
                </div>
              </div>
              <Ribbon hours={today.ribbon} place={place} now={world.now} at={at} onPick={setAt} units={units} />
            </section>
          </Slot>
          <Slot n={8}>
            <Outfit />
          </Slot>
          <Slot n={9}>
            <Windows />
          </Slot>
        </div>
        <div className="vy-col-b">
          <Slot n={3}>
            <TodayPlan />
          </Slot>
          <Slot n={4}>
            <QuickActions />
            <PowerPanel compact />
            <ActivityPanel compact />
          </Slot>
          <Slot n={10}>
            <Section title="Conditions, one at a time" lead="Each line stands on its own. A good reading in one never cancels a warning in another, and there is no overall score.">
              <FindingRows findings={today.findings} />
            </Section>
          </Slot>
          {world.weather ? (
            <Slot n={11}>
              <Section title="The days ahead">
                <WeekAhead days={world.weather.daily} zone={place.zone} now={world.now} units={units} />
              </Section>
            </Slot>
          ) : null}
          <Slot n={12}>
            <Section title="What was checked">
              {today.source ? <SourceNote text={today.source.text} state={today.source.state} /> : <SourceNote text="No forecast source answered." state="stale" />}
              <SourceList />
              {worldStatus === "live" ? (
                <Button onClick={refresh} icon="refresh">
                  Refresh
                </Button>
              ) : null}
            </Section>
          </Slot>
        </div>
      </div>
    </div>
  );
}
