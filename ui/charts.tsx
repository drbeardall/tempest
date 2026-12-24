"use client";

/**
 * Charts. Thin marks, one axis each, values in text tokens, a readout that is
 * reachable by keyboard and never the only way to get a number.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import {
  AQI_CATEGORIES,
  HOUR,
  aqiCategory,
  condition,
  conditionIcon,
  fmtClock,
  fmtHour,
  fmtPrecip,
  fmtSpeed,
  fmtTemp,
  fmtWeekday,
  isDaylightAt,
  localParts,
  relativeDay,
} from "./core.ts";
import type { DayPoint, HourPoint, PlaceRef, TideSet, UnitSystem, Zone } from "./core.ts";
import { Icon } from "./svg.tsx";

/** Charts draw at the width they are given, so type stays at its real size on a phone. */
function useWidth(initial = 360): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const cw = Math.round(entries[0]?.contentRect.width ?? 0);
      if (cw > 0) setW((cur) => (cur === cw ? cur : cw));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/* ─────────────── hour ribbon ─────────────── */

/**
 * The next 48 hours as a row of hours. Choosing an hour moves the whole Today
 * screen (sky, clothing, findings) to that hour.
 */
export function Ribbon({ hours, place, now, at, onPick, units }: { hours: HourPoint[]; place: PlaceRef; now: number; at: number; onPick: (t: number | null) => void; units: UnitSystem }) {
  const zone = place.zone;
  const listRef = useRef<HTMLDivElement>(null);
  const temps = hours.map((p) => p.tempC).filter((v): v is number => v != null);
  const lo = temps.length ? Math.min(...temps) : 0;
  const hi = temps.length ? Math.max(...temps) : 1;
  const span = Math.max(1, hi - lo);
  const selected = Math.max(
    0,
    hours.findIndex((p) => at >= p.t && at < p.t + HOUR),
  );
  /** Vertical position of a temperature inside an hour's 44px band. */
  const yOf = (t: number): number => 24 + (1 - (t - lo) / span) * 16;
  const segments = useMemo(
    () =>
      hours.map((p, i) => {
        if (p.tempC == null) return "";
        const y = 24 + (1 - (p.tempC - lo) / span) * 16;
        const prev = hours[i - 1]?.tempC;
        const next = hours[i + 1]?.tempC;
        const yPrev = prev == null ? null : (y + 24 + (1 - (prev - lo) / span) * 16) / 2;
        const yNext = next == null ? null : (y + 24 + (1 - (next - lo) / span) * 16) / 2;
        return `${yPrev == null ? `M26 ${y.toFixed(1)}` : `M0 ${yPrev.toFixed(1)}L26 ${y.toFixed(1)}`}${yNext == null ? "" : `L52 ${yNext.toFixed(1)}`}`;
      }),
    [hours, lo, span],
  );

  const pick = (i: number) => {
    const p = hours[i];
    if (!p) return;
    onPick(i === 0 ? null : p.t);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    let next = selected;
    if (e.key === "ArrowRight") next = Math.min(hours.length - 1, selected + 1);
    else if (e.key === "ArrowLeft") next = Math.max(0, selected - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = hours.length - 1;
    else return;
    e.preventDefault();
    pick(next);
    const el = listRef.current?.querySelector<HTMLElement>(`[data-i="${next}"]`);
    el?.focus();
    el?.scrollIntoView({ block: "nearest", inline: "center" });
  };

  // Keep the chosen hour in view when it was chosen somewhere else (a deep link, the Guide).
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector<HTMLElement>(`[data-i="${selected}"]`);
    if (!list || !el) return;
    const left = el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2;
    if (el.offsetLeft < list.scrollLeft || el.offsetLeft + el.clientWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = Math.max(0, left);
  }, [selected]);

  if (!hours.length) return null;
  const sel = hours[selected] as HourPoint;
  const selCond = condition(sel.code);
  const readout = [
    selected === 0 ? "Now" : `${relativeDay(sel.t, now, zone)} ${fmtHour(sel.t, zone)}`,
    selCond.label,
    `${fmtTemp(sel.tempC, units)}${sel.apparentC != null && sel.tempC != null && Math.abs(sel.apparentC - sel.tempC) >= 2 ? `, feels ${fmtTemp(sel.apparentC, units)}` : ""}`,
    sel.precipProb != null ? `${Math.round(sel.precipProb)}% chance of rain${sel.precipMm ? ` (${fmtPrecip(sel.precipMm, units)})` : ""}` : "rain chance unknown",
    sel.gustKmh != null ? `gusts ${fmtSpeed(sel.gustKmh, units)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="vy-ribbon">
      <div className="vy-ribbon-scroll" ref={listRef} role="radiogroup" aria-label="Hour to look at, next 48 hours" onKeyDown={onKey}>
        <div className="vy-ribbon-track" style={{ width: `${hours.length * 3.25}rem` }}>
          {hours.map((p, i) => {
            const lp = localParts(p.t, zone);
            const day = isDaylightAt(p.t + HOUR / 2, place);
            const prob = p.precipProb ?? 0;
            return (
              <button
                key={p.t}
                type="button"
                role="radio"
                data-i={i}
                aria-checked={i === selected}
                tabIndex={i === selected ? 0 : -1}
                className={`vy-hour${day ? " is-day" : ""}${lp.hour === 0 && i > 0 ? " is-newday" : ""}`}
                onClick={() => pick(i)}
                aria-label={`${i === 0 ? "Now" : `${relativeDay(p.t, now, zone)} ${fmtHour(p.t, zone)}`}: ${condition(p.code).label}, ${fmtTemp(p.tempC, units)}, ${Math.round(prob)} percent chance of rain`}
              >
                <span className="vy-hour-label">{i === 0 ? "Now" : lp.hour === 0 ? fmtWeekday(p.t, zone) : fmtHour(p.t, zone)}</span>
                <Icon name={conditionIcon(p.code, day)} size={20} />
                <span className="vy-hour-band">
                  {segments[i] ? (
                    <svg viewBox="0 0 52 44" preserveAspectRatio="none" aria-hidden="true">
                      <path d={segments[i]} />
                    </svg>
                  ) : null}
                  <span className="vy-hour-temp" style={{ top: `${(p.tempC == null ? 12 : yOf(p.tempC) - 21).toFixed(1)}px` }}>
                    {fmtTemp(p.tempC, units)}
                  </span>
                </span>
                <span className="vy-hour-rain" aria-hidden="true">
                  <i style={{ height: `${Math.round((prob / 100) * 18)}px` }} />
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="vy-ribbon-readout" aria-live="polite">
        {readout}
        {selected !== 0 ? (
          <button type="button" className="vy-link" onClick={() => onPick(null)}>
            Back to now
          </button>
        ) : null}
      </p>
    </div>
  );
}

/* ─────────────── the days ahead ─────────────── */

export function WeekAhead({ days, zone, now, units }: { days: DayPoint[]; zone: Zone; now: number; units: UnitSystem }) {
  const usable = days.filter((d) => d.tMaxC != null && d.tMinC != null);
  if (!usable.length) return null;
  const lo = Math.min(...usable.map((d) => d.tMinC as number));
  const hi = Math.max(...usable.map((d) => d.tMaxC as number));
  const span = Math.max(1, hi - lo);
  return (
    <table className="vy-week">
      <caption className="vy-sr">Daily forecast: conditions, chance of rain, low and high temperature</caption>
      <thead className="vy-sr">
        <tr>
          <th scope="col">Day</th>
          <th scope="col">Conditions</th>
          <th scope="col">Rain</th>
          <th scope="col">Low</th>
          <th scope="col">Range</th>
          <th scope="col">High</th>
        </tr>
      </thead>
      <tbody>
        {usable.map((d) => {
          const left = (((d.tMinC as number) - lo) / span) * 100;
          const width = Math.max(4, (((d.tMaxC as number) - (d.tMinC as number)) / span) * 100);
          const rain = d.precipProbMax ?? null;
          return (
            <tr key={d.t}>
              <th scope="row">{relativeDay(d.t + 12 * HOUR, now, zone) === "Today" ? "Today" : fmtWeekday(d.t + 12 * HOUR, zone)}</th>
              <td className="vy-week-icon">
                <Icon name={conditionIcon(d.code, true)} size={20} title={condition(d.code).label} />
              </td>
              <td className="vy-week-rain">{rain == null ? "—" : rain >= 15 ? `${Math.round(rain)}%` : ""}</td>
              <td className="vy-week-lo">{fmtTemp(d.tMinC, units)}</td>
              <td className="vy-week-bar" aria-hidden="true">
                <span>
                  <i style={{ left: `${left}%`, width: `${Math.min(width, 100 - left)}%` }} />
                </span>
              </td>
              <td className="vy-week-hi">{fmtTemp(d.tMaxC, units)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ─────────────── a line chart with a crosshair ─────────────── */

export interface LinePoint {
  t: number;
  v: number | null;
}

/**
 * A single-series line over time: 2px line, a light wash, hairline grid, and a
 * crosshair that snaps to the nearest point. Arrow keys move the crosshair.
 */
export function LineChart({
  points,
  zone,
  now,
  label,
  unit,
  format,
  height = 150,
  refs = [],
  marks = [],
  yMin,
  yMax,
  band,
}: {
  points: LinePoint[];
  zone: Zone;
  now: number;
  label: string;
  unit: string;
  format: (v: number) => string;
  height?: number;
  /** Named reference lines (limits, thresholds). */
  refs?: { v: number; label: string }[];
  /** Labeled points (extremes), in addition to the line. */
  marks?: { t: number; v: number; label: string }[];
  yMin?: number;
  yMax?: number;
  /** A shaded time span (e.g. an advisory window). */
  band?: { from: number; to: number; label: string } | null;
}) {
  const [boxRef, W] = useWidth();
  const H = height;
  const pad = { l: 34, r: 12, t: 20, b: 26 };
  const data = points.filter((p): p is { t: number; v: number } => p.v != null);
  const [hover, setHover] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  if (data.length < 2)
    return (
      <div ref={boxRef}>
        <p className="vy-hint">Not enough data to draw {label.toLowerCase()}.</p>
      </div>
    );
  const t0 = (data[0] as { t: number }).t;
  const t1 = (data[data.length - 1] as { t: number }).t;
  const vs = [...data.map((p) => p.v), ...refs.map((r) => r.v), ...marks.map((m) => m.v)];
  const lo = yMin ?? Math.min(...vs);
  const hi = yMax ?? Math.max(...vs);
  const padV = (hi - lo || 1) * 0.12;
  const a = yMin ?? lo - padV;
  const b = yMax ?? hi + padV;
  const x = (t: number) => pad.l + ((t - t0) / (t1 - t0)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - (v - a) / (b - a)) * (H - pad.t - pad.b);
  const line = data.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join("");
  const area = `${line}L${x(t1).toFixed(1)} ${H - pad.b}L${x(t0).toFixed(1)} ${H - pad.b}Z`;

  // y ticks: three clean values
  const ticks = niceTicks(a, b, 3);
  // x ticks: every 6 or 12 hours on the local clock
  const stepH = (t1 - t0) / HOUR / Math.max(1, (W - pad.l - pad.r) / 58) > 6 ? 12 : 6;
  const xt: number[] = [];
  for (let t = Math.ceil(t0 / HOUR) * HOUR; t <= t1; t += HOUR) {
    if (localParts(t, zone).hour % stepH === 0) xt.push(t);
  }

  const nearest = (clientX: number): number => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return 0;
    const tx = t0 + (((clientX - r.left) / r.width) * W - pad.l) / (W - pad.l - pad.r) * (t1 - t0);
    let best = 0;
    let bd = Infinity;
    data.forEach((p, i) => {
      const d = Math.abs(p.t - tx);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  };
  const onMove = (e: ReactPointerEvent<SVGSVGElement>) => setHover(nearest(e.clientX));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = hover ?? Math.max(0, data.findIndex((p) => p.t >= now));
    setHover(Math.max(0, Math.min(data.length - 1, cur + (e.key === "ArrowRight" ? 1 : -1))));
  };
  const hp = hover != null ? data[hover] : null;
  const nowIn = now >= t0 && now <= t1;

  return (
    <div className="vy-chart" ref={boxRef}>
      <svg
        ref={svgRef}
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`${label}, ${fmtWeekday(t0, zone)} ${fmtHour(t0, zone)} to ${fmtWeekday(t1, zone)} ${fmtHour(t1, zone)}. Use the arrow keys to read values.`}
        tabIndex={0}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
        onBlur={() => setHover(null)}
      >
        {ticks.map((v) => (
          <g key={v}>
            <line className="vy-grid" x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} />
            <text className="vy-tick" x={pad.l - 6} y={y(v) + 4} textAnchor="end">
              {format(v)}
            </text>
          </g>
        ))}
        {xt.map((t) => (
          <text key={t} className="vy-tick" x={x(t)} y={H - 8} textAnchor="middle">
            {localParts(t, zone).hour === 0 ? fmtWeekday(t, zone) : fmtHour(t, zone)}
          </text>
        ))}
        {band && band.to > t0 && band.from < t1 ? <rect className="vy-band" x={x(Math.max(band.from, t0))} width={Math.max(2, x(Math.min(band.to, t1)) - x(Math.max(band.from, t0)))} y={pad.t} height={H - pad.t - pad.b} /> : null}
        <path className="vy-area" d={area} />
        {refs.map((r) => (
          <g key={r.label}>
            <line className="vy-ref" x1={pad.l} x2={W - pad.r} y1={y(r.v)} y2={y(r.v)} />
            <text className="vy-tick" x={W - pad.r} y={y(r.v) - 5} textAnchor="end">
              {W < 420 ? r.label.split(":")[0] : r.label}
            </text>
          </g>
        ))}
        <path className="vy-line" d={line} />
        {nowIn ? (
          <g>
            <line className="vy-now" x1={x(now)} x2={x(now)} y1={pad.t - 4} y2={H - pad.b} />
            <text className="vy-tick vy-tick-strong" x={x(now)} y={pad.t - 6} textAnchor="middle">
              Now
            </text>
          </g>
        ) : null}
        {marks.map((m) => (
          <g key={`${m.t}-${m.label}`}>
            <circle className="vy-dot" cx={x(m.t)} cy={y(m.v)} r={4.5} />
            <text className="vy-tick vy-tick-strong" x={Math.min(W - pad.r - 4, Math.max(pad.l + 4, x(m.t)))} y={y(m.v) + (y(m.v) < pad.t + 22 ? 18 : -9)} textAnchor="middle">
              {m.label}
            </text>
          </g>
        ))}
        {hp ? (
          <g>
            <line className="vy-cross" x1={x(hp.t)} x2={x(hp.t)} y1={pad.t} y2={H - pad.b} />
            <circle className="vy-dot" cx={x(hp.t)} cy={y(hp.v)} r={5} />
          </g>
        ) : null}
      </svg>
      <p className="vy-chart-readout" aria-live="polite">
        {hp ? (
          <>
            <strong>
              {format(hp.v)} {unit}
            </strong>{" "}
            {relativeDay(hp.t, now, zone)} {fmtClock(hp.t, zone)}
          </>
        ) : (
          <span className="vy-muted">
            {band ? `Shaded: ${band.label}. ` : ""}Hover, touch or use the arrow keys to read a value.
          </span>
        )}
      </p>
    </div>
  );
}

function niceTicks(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? mag * 10;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v * 1000) / 1000);
  return out;
}

/* ─────────────── tides ─────────────── */

/** Tide height between predicted highs and lows, using the standard cosine interpolation. */
export function tideCurve(tides: TideSet, from: number, to: number, stepMin = 20): LinePoint[] {
  const ev = tides.events;
  const out: LinePoint[] = [];
  for (let t = from; t <= to; t += stepMin * 60_000) {
    const i = ev.findIndex((e) => e.t > t);
    if (i <= 0) {
      out.push({ t, v: null });
      continue;
    }
    const a = ev[i - 1];
    const b = ev[i];
    if (!a || !b) {
      out.push({ t, v: null });
      continue;
    }
    const f = (t - a.t) / (b.t - a.t);
    out.push({ t, v: a.heightFt + (b.heightFt - a.heightFt) * (1 - Math.cos(Math.PI * f)) * 0.5 });
  }
  return out;
}

/* ─────────────── AQI scale ─────────────── */

const AQI_COLORS: Record<string, string> = { good: "#4CAF6D", moderate: "#E8C33A", usg: "#F08A3C", unhealthy: "#DA4B43", "very-unhealthy": "#8F5AA8", hazardous: "#7B2B3A" };

/** The US AQI scale with a marker. The category name is always printed beside it. */
export function AqiScale({ aqi }: { aqi: number | null }) {
  const max = 350;
  const pos = aqi == null ? null : Math.min(100, (aqi / max) * 100);
  return (
    <div className="vy-aqi" role="img" aria-label={aqi == null ? "AQI unknown" : `AQI ${Math.round(aqi)}, ${aqiCategory(aqi).label}, on a scale from 0 to over 300`}>
      <div className="vy-aqi-bar">
        {AQI_CATEGORIES.map((c) => {
          const w = ((Math.min(c.max, max) - c.min + 1) / max) * 100;
          return <i key={c.key} style={{ width: `${w}%`, background: AQI_COLORS[c.key] }} />;
        })}
        {pos != null ? <b style={{ left: `${pos}%` }} /> : null}
      </div>
      <div className="vy-aqi-ticks" aria-hidden="true">
        {[0, 50, 100, 150, 200, 300].map((v) => (
          <span key={v} style={{ left: `${(v / max) * 100}%` }}>
            {v}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ─────────────── daylight and the outing ─────────────── */

/** The day's light as an arc, with the outing laid along the time axis under it. */
export function DaylightArc({
  sunrise,
  sunset,
  start,
  finish,
  finishLate,
  turnaround,
  now,
  zone,
}: {
  sunrise: number;
  sunset: number;
  start: number;
  finish: number;
  finishLate: number;
  turnaround: number | null;
  now: number;
  zone: Zone;
}) {
  const [boxRef, W] = useWidth();
  const padX = 14;
  const t0 = Math.min(sunrise, start) - 1.25 * HOUR;
  const t1 = Math.max(sunset, finishLate) + 1.25 * HOUR;
  const x = (t: number) => padX + ((t - t0) / (t1 - t0)) * (W - 2 * padX);
  const xr = x(sunrise);
  const xs = x(sunset);
  const rx = (xs - xr) / 2;
  const ry = Math.min(78, rx * 0.62);
  const base = ry + 26;
  const H = base + 62;
  const clampX = (v: number, half: number) => Math.max(half + 2, Math.min(W - half - 2, v));
  const sunAt = (t: number) => {
    const f = (t - sunrise) / (sunset - sunrise);
    return { x: xr + (xs - xr) * f, y: base - Math.sin(Math.PI * f) * ry };
  };
  const nowUp = now > sunrise && now < sunset;
  const lateDark = finishLate > sunset;
  const label = `Daylight from ${fmtClock(sunrise, zone)} to ${fmtClock(sunset, zone)}. Outing from ${fmtClock(start, zone)} to about ${fmtClock(finish, zone)}, ${fmtClock(finishLate, zone)} at the slow end${lateDark ? ", which is after sunset" : ""}.`;
  return (
    <div className="vy-chart" ref={boxRef}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
        <path className="vy-arc-fill" d={`M${xr} ${base}A${rx} ${ry} 0 0 1 ${xs} ${base}Z`} />
        <path className="vy-arc" d={`M${xr} ${base}A${rx} ${ry} 0 0 1 ${xs} ${base}`} />
        <line className="vy-axis" x1={2} x2={W - 2} y1={base} y2={base} />
        {nowUp ? <circle className="vy-sun-dot" cx={sunAt(now).x} cy={sunAt(now).y} r={7} /> : null}
        <text className="vy-tick" x={clampX(xr, 44)} y={base - 8} textAnchor="middle">
          Sunrise {fmtClock(sunrise, zone)}
        </text>
        <text className="vy-tick" x={clampX(xs, 42)} y={base - 8} textAnchor="middle">
          Sunset {fmtClock(sunset, zone)}
        </text>
        {/* the outing: planned time solid, the slow-end allowance lighter */}
        <line className="vy-outing-late" x1={x(start)} x2={x(finishLate)} y1={base + 22} y2={base + 22} />
        <line className="vy-outing" x1={x(start)} x2={x(finish)} y1={base + 22} y2={base + 22} />
        {lateDark ? <line className="vy-outing-dark" x1={x(Math.max(sunset, start))} x2={x(finishLate)} y1={base + 22} y2={base + 22} /> : null}
        {turnaround != null && turnaround > start && turnaround < finish ? <line className="vy-turn" x1={x(turnaround)} x2={x(turnaround)} y1={base + 12} y2={base + 32} /> : null}
        <text className="vy-tick vy-tick-strong" x={clampX(x(start), 30)} y={base + 48} textAnchor="middle">
          {fmtClock(start, zone)}
        </text>
        <text className="vy-tick vy-tick-strong" x={clampX(x(finishLate), 30)} y={base + 48} textAnchor="middle">
          {fmtClock(finishLate, zone)}
        </text>
      </svg>
    </div>
  );
}

/* ─────────────── route profile (schematic) ─────────────── */

export function Profile({ points, units }: { points: { km: number; m: number }[]; units: UnitSystem }) {
  const [boxRef, W] = useWidth();
  const H = 150;
  const pad = { l: 10, r: 10, t: 30, b: 26 };
  const [hover, setHover] = useState<number | null>(null);
  if (points.length < 2) return <div ref={boxRef} />;
  const total = (points[points.length - 1] as { km: number }).km;
  const lo = Math.min(...points.map((p) => p.m));
  const hi = Math.max(...points.map((p) => p.m));
  const x = (km: number) => pad.l + (km / total) * (W - pad.l - pad.r);
  const y = (m: number) => pad.t + (1 - (m - lo) / Math.max(1, hi - lo)) * (H - pad.t - pad.b);
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(p.km).toFixed(1)} ${y(p.m).toFixed(1)}`).join("");
  const top = points.reduce((a, b) => (b.m > a.m ? b : a));
  const dist = (km: number) => (units === "us" ? `${(km * 0.621371).toFixed(1)} mi` : `${km.toFixed(1)} km`);
  const elev = (m: number) => (units === "us" ? `${Math.round((m * 3.28084) / 10) * 10} ft` : `${Math.round(m)} m`);
  const hp = hover != null ? points[hover] : null;
  return (
    <div className="vy-chart" ref={boxRef}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Schematic elevation profile over ${dist(total)}. High point about ${elev(top.m - (points[0] as { m: number }).m)} above the start, at ${dist(top.km)}.`}>
        <path className="vy-area" d={`${line}L${x(total)} ${H - pad.b}L${x(0)} ${H - pad.b}Z`} />
        <line className="vy-axis" x1={pad.l} x2={W - pad.r} y1={H - pad.b} y2={H - pad.b} />
        <path className="vy-line" d={line} />
        {points.map((p, i) => (
          <g key={p.km}>
            <circle className="vy-dot" cx={x(p.km)} cy={y(p.m)} r={hover === i ? 6 : 4.5} />
            <circle cx={x(p.km)} cy={y(p.m)} r={16} fill="transparent" tabIndex={0} role="button" aria-label={`${dist(p.km)}: ${elev(p.m - (points[0] as { m: number }).m)} above the start`} onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} />
            <text className="vy-tick" x={x(p.km)} y={H - 8} textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>
              {i === 0 ? "Start" : dist(p.km)}
            </text>
          </g>
        ))}
        <text className="vy-tick vy-tick-strong" x={x(top.km)} y={y(top.m) - 11} textAnchor="middle">
          +{elev(top.m - (points[0] as { m: number }).m)}
        </text>
      </svg>
      <p className="vy-chart-readout">
        {hp ? (
          <>
            <strong>{elev(hp.m - (points[0] as { m: number }).m)}</strong> above the start at {dist(hp.km)}
          </>
        ) : (
          <span className="vy-muted">A schematic drawn from segment totals, not a surveyed trail profile.</span>
        )}
      </p>
    </div>
  );
}

/* ─────────────── water along the route ─────────────── */

export interface WaterStop {
  name: string;
  /** Fraction of the outing's time, 0 to 1. */
  at: number;
  kind: "start" | "finish" | "refill" | "removed";
}

export function WaterLine({ stops, legs }: { stops: WaterStop[]; legs: { from: number; to: number; label: string; hours: string }[] }) {
  const [boxRef, W] = useWidth();
  const H = 118;
  const padX = 40;
  const yLine = 62;
  const x = (f: number) => padX + f * (W - 2 * padX);
  const desc = `${legs.map((l) => `${l.label} for ${l.hours}`).join("; ")}. ${stops.filter((s) => s.kind === "removed").map((s) => `${s.name} is not counted.`).join(" ")}`;
  return (
    <div className="vy-chart" ref={boxRef}>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Water by leg: ${desc}`}>
        <line className="vy-axis vy-axis-strong" x1={x(0)} x2={x(1)} y1={yLine} y2={yLine} />
        {legs.map((l) => (
          <g key={`${l.from}-${l.to}`}>
            <text className="vy-tick vy-tick-strong vy-tick-lg" x={x((l.from + l.to) / 2)} y={yLine - 22} textAnchor="middle">
              {l.label}
            </text>
            <text className="vy-tick" x={x((l.from + l.to) / 2)} y={yLine - 8} textAnchor="middle">
              {l.hours}
            </text>
          </g>
        ))}
        {stops.map((s) => (
          <g key={s.name + s.at}>
            {s.kind === "removed" ? (
              <>
                <circle className="vy-stop vy-stop-removed" cx={x(s.at)} cy={yLine} r={9} />
                <path className="vy-stop-x" d={`M${x(s.at) - 4} ${yLine - 4}l8 8M${x(s.at) + 4} ${yLine - 4}l-8 8`} />
              </>
            ) : (
              <circle className={`vy-stop${s.kind === "refill" ? " vy-stop-refill" : ""}`} cx={x(s.at)} cy={yLine} r={s.kind === "refill" ? 9 : 6} />
            )}
            <text className="vy-tick vy-tick-strong" x={x(s.at)} y={yLine + 28} textAnchor={s.at === 0 ? "start" : s.at === 1 ? "end" : "middle"} dx={s.at === 0 ? -padX + 6 : s.at === 1 ? padX - 6 : 0}>
              {s.name}
            </text>
            {s.kind === "removed" ? (
              <text className="vy-tick" x={x(s.at)} y={yLine + 42} textAnchor="middle">
                not counted
              </text>
            ) : s.kind === "refill" ? (
              <text className="vy-tick" x={x(s.at)} y={yLine + 42} textAnchor="middle">
                refill
              </text>
            ) : null}
          </g>
        ))}
      </svg>
    </div>
  );
}
