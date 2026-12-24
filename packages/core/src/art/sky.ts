/**
 * The living sky: a landscape drawn from the data.
 *
 * The sun sits where the sun actually is for the place and time (elevation and
 * azimuth), the sky takes its color from the sun's height, cloud cover thickens
 * the deck, rain and snow fall with the wind, and smoke turns the light amber.
 * Scrubbing the forecast moves the sun and changes the weather in the picture.
 *
 * It is decoration that tells the truth about the forecast, not evidence: every
 * number it reflects is also shown as text.
 *
 * Original procedural art. Deterministic for a given input and seed.
 */
import { mix, noise1, ramp, rng, smoothstep } from "./color.ts";
import { dot, h, r1 } from "./vnode.ts";
import type { VNode } from "./vnode.ts";

export interface SceneParams {
  width?: number;
  height?: number;
  terrain: "valley" | "ridge" | "coast" | "city";
  /** Sun elevation in degrees above the horizon. */
  elevation: number;
  /** Sun azimuth, degrees clockwise from north. */
  azimuth: number;
  /** Cloud cover, 0–100. */
  cloud: number;
  precip: "none" | "drizzle" | "rain" | "heavy" | "snow";
  fog: boolean;
  thunder: boolean;
  /** 0–1 smoke or haze. */
  haze: number;
  windKmh: number;
  waveM?: number | null;
  /** Moon phase fraction (0 new, 0.5 full). */
  moon?: number;
  seed?: number;
  /** Prefix for gradient ids, unique per scene on a page. */
  id?: string;
  /** Darken the bottom so text can sit on it. */
  scrim?: boolean;
  /** Draw the small hiker on the foreground rock (ridge terrain). */
  figure?: boolean;
}

export interface Scene {
  width: number;
  height: number;
  nodes: VNode[];
  alt: string;
  /** Sky color at the top, for matching the status bar or page background. */
  zenith: string;
  ground: string;
}

const NIGHT = "#0B1726";

const ZENITH: [number, string][] = [[-18, "#071224"], [-12, "#0A1830"], [-6, "#0F2443"], [-2, "#183660"], [0, "#1F4674"], [4, "#2A5C8F"], [10, "#2E6DA6"], [25, "#2569AE"], [60, "#1C5DAA"]];
const MID: [number, string][] = [[-18, "#10233C"], [-12, "#162C48"], [-6, "#2A3D66"], [-2, "#56608F"], [0, "#7C86AC"], [4, "#93AFCB"], [10, "#8CBADC"], [25, "#7DB5E1"], [60, "#6BADE3"]];
const HORIZON: [number, string][] = [[-18, "#22405F"], [-12, "#2A4A6C"], [-6, "#8B5E72"], [-2, "#EE9F5E"], [0, "#F7B968"], [4, "#F9D593"], [10, "#DDE9EE"], [25, "#CFE4F1"], [60, "#C2DEF2"]];
const SUN_COLOR: [number, string][] = [[-4, "#FF8A4A"], [0, "#FFA656"], [6, "#FFD27E"], [20, "#FFF1C4"], [60, "#FFFBE8"]];

function overcast(elev: number): [string, string, string] {
  const d = smoothstep(-8, 6, elev);
  return [mix("#111D2F", "#6E7E8B", d), mix("#1D3049", "#93A1AB", d), mix("#364D66", "#B7C1C7", d)];
}

interface Pt {
  x: number;
  y: number;
}

function ridgePoints(seed: number, w: number, baseY: number, amp: number, freq: number, peak?: { at: number; height: number; width: number }): Pt[] {
  const n = noise1(seed);
  const pts: Pt[] = [];
  const step = Math.max(6, w / 64);
  for (let x = -step; x <= w + step; x += step) {
    let y = baseY - n((x / w) * freq + seed * 0.13) * amp;
    if (peak) {
      const d = (x / w - peak.at) / peak.width;
      y -= peak.height * Math.exp(-d * d * 2.2) * (0.86 + 0.14 * n(x * 0.09));
    }
    pts.push({ x, y });
  }
  return pts;
}

function smoothPath(pts: Pt[], closeToY: number): string {
  const first = pts[0] as Pt;
  let d = `M${r1(first.x)} ${r1(closeToY)}L${r1(first.x)} ${r1(first.y)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i] as Pt;
    const q = pts[i + 1] as Pt;
    d += `Q${r1(p.x)} ${r1(p.y)} ${r1((p.x + q.x) / 2)} ${r1((p.y + q.y) / 2)}`;
  }
  const last = pts[pts.length - 1] as Pt;
  d += `L${r1(last.x)} ${r1(last.y)}L${r1(last.x)} ${r1(closeToY)}Z`;
  return d;
}

function yAt(pts: Pt[], x: number): number {
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1] as Pt;
    const b = pts[i] as Pt;
    if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1);
  }
  return (pts[pts.length - 1] as Pt).y;
}

/** A fir silhouette: stacked tiers, slightly irregular. */
function conifer(x: number, y: number, height: number, r: () => number): string {
  const tiers = 4 + Math.floor(r() * 2);
  const half = height * (0.2 + r() * 0.06);
  let d = `M${r1(x)} ${r1(y - height)}`;
  const left: string[] = [];
  for (let i = 1; i <= tiers; i++) {
    const f = i / tiers;
    const wOut = half * (0.25 + 0.75 * f) * (0.9 + r() * 0.2);
    const yy = y - height * (1 - f * 0.92);
    d += `L${r1(x + wOut)} ${r1(yy)}L${r1(x + wOut * 0.45)} ${r1(yy - height * 0.03)}`;
    left.push(`L${r1(x - wOut * 0.45)} ${r1(yy - height * 0.03)}L${r1(x - wOut)} ${r1(yy)}`);
  }
  d += `L${r1(x + half * 0.12)} ${r1(y)}L${r1(x - half * 0.12)} ${r1(y)}`;
  for (let i = left.length - 1; i >= 0; i--) {
    const parts = (left[i] as string).split("L").filter(Boolean);
    d += `L${parts[1]}L${parts[0]}`;
  }
  return `${d}Z`;
}

function treeLine(pts: Pt[], w: number, seed: number, density: number, minH: number, maxH: number, sink = 0): string {
  const r = rng(seed);
  let d = "";
  const count = Math.round((w / 400) * density);
  for (let i = 0; i < count; i++) {
    const x = r() * (w + 20) - 10;
    const height = minH + r() * (maxH - minH);
    d += conifer(x, yAt(pts, x) + sink + height * 0.08, height, r);
  }
  return d;
}

/** A cloud outline: a flat base and a scalloped top built from arcs. */
function cumulus(cx: number, cy: number, w: number, tall: number, r: () => number): string {
  const n = 5 + Math.floor(r() * 3);
  const left = cx - w / 2;
  let d = `M${r1(left)} ${r1(cy)}`;
  let px = left;
  let py = cy;
  for (let i = 1; i <= n; i++) {
    const f = i / n;
    const x = left + w * f;
    const env = Math.sin(Math.PI * Math.min(1, f * 0.98 + 0.01)) ** 0.75;
    const y = i === n ? cy : cy - tall * env * (0.72 + r() * 0.42);
    const rad = Math.hypot(x - px, y - py) * (0.56 + r() * 0.16);
    d += `A${r1(rad)} ${r1(rad)} 0 0 1 ${r1(x)} ${r1(y)}`;
    px = x;
    py = y;
  }
  return `${d}Z`;
}

function wavyBand(w: number, y: number, thickness: number, seed: number): string {
  const n = noise1(seed);
  const step = w / 24;
  let d = `M-10 ${r1(y - thickness)}L${r1(w + 10)} ${r1(y - thickness)}L${r1(w + 10)} ${r1(y)}`;
  for (let x = w + 10; x >= -10 - step; x -= step) {
    d += `Q${r1(x - step / 2)} ${r1(y + (n(x * 0.02 + seed) - 0.5) * thickness * 0.9)} ${r1(x - step)} ${r1(y + (n((x - step) * 0.02 + seed + 3) - 0.5) * thickness * 0.5)}`;
  }
  return `${d}Z`;
}

export function skyScene(p: SceneParams): Scene {
  const W = p.width ?? 400;
  const H = p.height ?? 300;
  const id = p.id ?? "sky";
  const seed = p.seed ?? 7;
  const r = rng(seed * 101 + 3);
  const nodes: VNode[] = [];
  const defs: VNode[] = [];
  const el = p.elevation;
  const cloudF = smoothstep(0.3, 0.95, p.cloud / 100) * (p.precip !== "none" ? 1 : 0.92);
  const wet = p.precip === "rain" || p.precip === "heavy" || p.precip === "drizzle";
  const dayness = smoothstep(-8, 8, el);
  const horizonY = p.terrain === "coast" ? H * 0.52 : H * 0.6;

  /* ── sky colors ── */
  let zenith = ramp(ZENITH, el);
  let mid = ramp(MID, el);
  let horizon = ramp(HORIZON, el);
  const [oz, om, oh] = overcast(el);
  const dim = p.precip === "heavy" ? 0.72 : wet ? 0.84 : 1;
  const k = cloudF * 0.94;
  zenith = mix(zenith, mix(oz, "#000000", 1 - dim), k);
  mid = mix(mid, mix(om, "#000000", 1 - dim), k);
  horizon = mix(horizon, mix(oh, "#000000", 1 - dim), k * 0.9);
  if (p.haze > 0) {
    const smoke = mix("#3A2A22", "#C0895A", dayness);
    zenith = mix(zenith, mix(smoke, "#6B7480", 0.45), p.haze * 0.7);
    mid = mix(mid, smoke, p.haze * 0.8);
    horizon = mix(horizon, mix(smoke, "#E3A66A", dayness * 0.6), p.haze * 0.85);
  }

  defs.push(
    h("linearGradient", { id: `${id}-sky`, x1: 0, y1: 0, x2: 0, y2: 1 }, [
      h("stop", { offset: 0, stopColor: zenith }),
      h("stop", { offset: r1((horizonY / H) * 0.62), stopColor: mid }),
      h("stop", { offset: r1(horizonY / H), stopColor: horizon }),
      h("stop", { offset: 1, stopColor: horizon }),
    ]),
  );
  nodes.push(h("rect", { x: 0, y: 0, width: W, height: H, fill: `url(#${id}-sky)` }));

  /* ── stars ── */
  if (el < -4 && cloudF < 0.75) {
    let d = "";
    const count = Math.round((W / 400) * 46);
    for (let i = 0; i < count; i++) d += dot(r() * W, r() * horizonY * 0.9, 0.35 + r() * r() * 0.9);
    nodes.push(h("path", { d, fill: "#EAF2FF", opacity: r1((1 - cloudF) * smoothstep(-4, -12, el) * 0.9), class: "v-stars" }));
  }

  /* ── after dark, the lights of the valley glow on the horizon and on the cloud base ── */
  if (el < -3 && (p.terrain === "valley" || p.terrain === "city")) {
    const strength = smoothstep(-3, -9, el) * (0.16 + 0.1 * cloudF) * (p.fog ? 0.6 : 1);
    defs.push(
      h("radialGradient", { id: `${id}-town`, cx: "50%", cy: "50%", r: "50%" }, [
        h("stop", { offset: 0, stopColor: "#F2B760", stopOpacity: Math.round(Math.min(1, strength * 1.4) * 100) / 100 }),
        h("stop", { offset: 0.5, stopColor: "#D99A62", stopOpacity: Math.round(strength * 45) / 100 }),
        h("stop", { offset: 1, stopColor: "#D99A62", stopOpacity: 0 }),
      ]),
    );
    nodes.push(h("ellipse", { cx: r1(W * 0.42), cy: r1(horizonY + 10), rx: r1(W * 0.62), ry: r1(H * (0.2 + 0.1 * cloudF)), fill: `url(#${id}-town)` }));
  }

  /* ── sun or moon ── */
  const azRel = (((p.azimuth - 180) % 360) + 540) % 360 - 180;
  const sunX = W * Math.max(0.08, Math.min(0.92, 0.5 + azRel / 150));
  const sunY = horizonY - (Math.max(-6, el) / 62) * (horizonY - H * 0.09);
  const sunColor = p.haze > 0.3 ? mix(ramp(SUN_COLOR, el), "#F0582A", Math.min(1, p.haze)) : ramp(SUN_COLOR, el);
  const sunVisible = el > -1.2;
  const glowStrength = (1 - cloudF * 0.9) * (el > -8 ? 1 : 0) * (0.5 + 0.5 * smoothstep(-8, 4, el));
  if (el > -8 && glowStrength > 0.04) {
    const glowR = (el < 8 ? 170 : 120) * (W > 600 ? 1.5 : 1);
    defs.push(
      h("radialGradient", { id: `${id}-glow`, cx: "50%", cy: "50%", r: "50%" }, [
        h("stop", { offset: 0, stopColor: sunColor, stopOpacity: r1(0.75 * glowStrength) }),
        h("stop", { offset: 0.35, stopColor: sunColor, stopOpacity: r1(0.28 * glowStrength) }),
        h("stop", { offset: 1, stopColor: sunColor, stopOpacity: 0 }),
      ]),
    );
    nodes.push(h("ellipse", { cx: r1(sunX), cy: r1(Math.min(sunY, horizonY)), rx: glowR, ry: r1(glowR * (el < 8 ? 0.62 : 0.9)), fill: `url(#${id}-glow)` }));
  }
  if (sunVisible && cloudF < 0.9) {
    const rad = el < 6 ? 15 : 11;
    nodes.push(h("circle", { cx: r1(sunX), cy: r1(sunY), r: rad, fill: sunColor, opacity: r1(1 - cloudF * 0.75), class: "v-sun" }));
  }
  if (el < -6 && cloudF < 0.85) {
    const mx = W * 0.74;
    const my = H * 0.2;
    const phase = p.moon ?? 0.5;
    const lit = (1 - Math.cos(phase * 2 * Math.PI)) / 2;
    defs.push(
      h("radialGradient", { id: `${id}-moon`, cx: "50%", cy: "50%", r: "50%" }, [
        h("stop", { offset: 0, stopColor: "#DCE8F7", stopOpacity: r1(0.34 * lit * (1 - cloudF)) }),
        h("stop", { offset: 1, stopColor: "#DCE8F7", stopOpacity: 0 }),
      ]),
    );
    nodes.push(h("circle", { cx: r1(mx), cy: r1(my), r: 62, fill: `url(#${id}-moon)` }));
    nodes.push(h("circle", { cx: r1(mx), cy: r1(my), r: 10.5, fill: "#E8EEF6", opacity: r1(0.96 - cloudF * 0.5) }));
    if (lit < 0.97) {
      // The unlit part: a sky-colored disc slid across the moon.
      const shift = (phase < 0.5 ? -1 : 1) * 21 * lit;
      defs.push(h("clipPath", { id: `${id}-moonclip` }, [h("circle", { cx: r1(mx), cy: r1(my), r: 10.8 })]));
      nodes.push(h("circle", { cx: r1(mx + shift), cy: r1(my), r: 10.8, fill: mid, opacity: 0.94, clipPath: `url(#${id}-moonclip)` }));
    }
  }

  /* ── clouds ── */
  const cloudLit = mix(mix("#22324A", "#F6F8FB", dayness), "#FBD3A6", el > -4 && el < 7 ? 0.55 : 0);
  const cloudShade = mix(mix("#131E2E", "#BFCDD9", dayness), "#B98590", el > -4 && el < 7 ? 0.45 : 0);
  defs.push(h("linearGradient", { id: `${id}-cloud`, x1: 0, y1: 0, x2: 0, y2: 1 }, [h("stop", { offset: 0, stopColor: cloudLit }), h("stop", { offset: 1, stopColor: cloudShade })]));
  if (p.cloud > 10 && p.cloud < 78) {
    const count = Math.max(2, Math.round((p.cloud / 100) * 9 * (W / 400)));
    const kids: VNode[] = [];
    for (let i = 0; i < count; i++) {
      const row = i % 3;
      const cx = ((i + 0.5 + (r() - 0.5) * 0.9) / count) * W;
      const cy = H * (0.18 + row * 0.1 + r() * 0.05);
      const w = (64 + r() * 70) * (1 - row * 0.16);
      kids.push(h("path", { d: cumulus(cx, cy, w, w * (0.2 + r() * 0.08), rng(seed * 31 + i * 7)), fill: `url(#${id}-cloud)`, opacity: r1(0.96 - row * 0.12) }));
    }
    nodes.push(h("g", { class: "v-clouds" }, kids));
  } else if (p.cloud >= 78) {
    const kids: VNode[] = [];
    for (let i = 0; i < 5; i++) {
      const y = H * (0.1 + i * 0.105) + r() * 6;
      const tone = mix(zenith, horizon, 0.2 + i * 0.15);
      kids.push(h("path", { d: wavyBand(W, y, 24 + r() * 10, seed + i * 9), fill: mix(tone, dayness > 0.5 ? "#FFFFFF" : "#6C84A3", i % 2 ? (dayness > 0.5 ? 0.14 : 0.2) : 0.05), opacity: r1(0.42 + 0.16 * (1 - dayness)) }));
    }
    // Low scud under the deck when it is raining.
    if (wet || p.precip === "snow") {
      for (let i = 0; i < Math.round(3 * (W / 400)); i++) {
        const w = 90 + r() * 90;
        kids.push(h("path", { d: cumulus(((i + 0.5) / Math.round(3 * (W / 400))) * W + (r() - 0.5) * 40, H * (0.3 + r() * 0.12), w, w * 0.13, rng(seed * 17 + i)), fill: mix(mid, "#000000", 0.22), opacity: 0.5 }));
      }
    }
    nodes.push(h("g", { class: "v-clouds" }, kids));
  }
  if (p.thunder) {
    const bx = W * 0.2;
    const by = H * 0.3;
    nodes.push(h("path", { d: `M${r1(bx)} ${r1(by)}l-7 26h6l-10 30h7l-14 34l27 -44h-7l12 -28h-7l5 -18z`, fill: "#FFF6C9", opacity: 0.95, class: "v-bolt" }));
    nodes.push(h("ellipse", { cx: r1(bx), cy: r1(by), rx: 70, ry: 26, fill: "#FFF6C9", opacity: 0.12 }));
  }

  /* ── land or sea ── */
  const hazeTint = mix("#6F6258", "#C89A6C", dayness);
  const nearBase = mix("#060F17", mix("#12313A", "#1B3A36", smoothstep(8, 30, el)), dayness);
  const farBlend = (depth: number) => {
    let c = mix(nearBase, horizon, 0.06 + 0.7 * depth ** 1.15);
    if (el > -5 && el < 8 && cloudF < 0.6) c = mix(c, "#6B4E7A", 0.22 * depth);
    if (p.haze > 0) c = mix(c, hazeTint, p.haze * (0.25 + 0.55 * depth));
    if (p.fog || wet) c = mix(c, horizon, 0.18 * depth + (p.fog ? 0.12 : 0));
    return c;
  };
  const snowy = p.precip === "snow";
  const groundTint = snowy ? "#C9D6E2" : nearBase;

  if (p.terrain === "coast") {
    const wave = Math.max(0.6, Math.min(6, p.waveM ?? 1.2));
    const sea = mix(mix("#081A24", "#0F4450", dayness), horizon, 0.16);
    const seaFar = mix(sea, horizon, 0.55);
    const foam = mix("#9DB2C2", "#F5F9FB", 0.25 + dayness * 0.75);
    const sandY = H * 0.865;
    defs.push(h("linearGradient", { id: `${id}-sea`, x1: 0, y1: 0, x2: 0, y2: 1 }, [h("stop", { offset: 0, stopColor: seaFar }), h("stop", { offset: 0.5, stopColor: sea }), h("stop", { offset: 1, stopColor: mix(sea, "#1C7C80", 0.35 * dayness + 0.05) })]));

    // Headland with a lighthouse on the right, and a sea stack offshore.
    const head = ridgePoints(seed + 40, W, horizonY + 4, 10, 3.2, { at: 0.9, height: 42, width: 0.15 });
    const cut = W * 0.58;
    const headPts = head.filter((q) => q.x >= cut - 20).map((q) => ({ x: q.x, y: q.x < cut + 26 ? horizonY + 2 + (1 - smoothstep(cut - 20, cut + 26, q.x)) * 6 - smoothstep(cut - 20, cut + 26, q.x) * (horizonY + 8 - q.y) : q.y }));
    const headCol = farBlend(0.42);
    nodes.push(h("path", { d: smoothPath(headPts, H), fill: headCol }));
    const lx = W * 0.84;
    const ly = yAt(head, lx) + 1;
    nodes.push(h("path", { d: `M${r1(lx - 2.4)} ${r1(ly)}l0.9 -17h3l0.9 17zM${r1(lx - 2.2)} ${r1(ly - 17)}h4.4v-3.6h-4.4zM${r1(lx - 2.9)} ${r1(ly - 20.6)}l2.9 -3.2l2.9 3.2z`, fill: mix(headCol, dayness > 0.5 ? "#FFFFFF" : "#000000", dayness > 0.5 ? 0.55 : 0.2) }));
    if (el < 3) {
      defs.push(h("radialGradient", { id: `${id}-beacon`, cx: "50%", cy: "50%", r: "50%" }, [h("stop", { offset: 0, stopColor: "#FFE9A8", stopOpacity: 0.7 }), h("stop", { offset: 1, stopColor: "#FFE9A8", stopOpacity: 0 })]));
      nodes.push(h("circle", { cx: r1(lx), cy: r1(ly - 18.8), r: 16, fill: `url(#${id}-beacon)`, class: "v-beacon" }));
      nodes.push(h("circle", { cx: r1(lx), cy: r1(ly - 18.8), r: 1.9, fill: "#FFF3C9" }));
    }
    nodes.push(h("rect", { x: 0, y: r1(horizonY), width: W, height: r1(H - horizonY), fill: `url(#${id}-sea)` }));
    const stackX = W * 0.2;
    nodes.push(h("path", { d: `M${r1(stackX - 15)} ${r1(horizonY + 13)}l3 -13l5 -9l7 -4l6 5l4 10l3 11z`, fill: farBlend(0.3) }));
    nodes.push(h("path", { d: `M${r1(stackX + 20)} ${r1(horizonY + 13)}l2 -7l4 -3l4 4l2 6z`, fill: farBlend(0.3) }));

    // Light on the water under the sun.
    if (sunVisible && cloudF < 0.7) {
      let glit = "";
      for (let i = 0; i < 12; i++) {
        const gy = horizonY + 3 + i * 3.6;
        const gw = 5 + i * 2.4 + r() * 8;
        glit += `M${r1(sunX - gw + (r() - 0.5) * 8)} ${r1(gy)}h${r1(gw * 2)}`;
      }
      nodes.push(h("path", { d: glit, stroke: sunColor, strokeWidth: 1.3, strokeLinecap: "round", opacity: r1(0.5 * (1 - cloudF)), fill: "none" }));
    }

    // Rows of breakers. Each row is a dark face with foam along its crest; rows grow toward the beach and with wave height.
    const rows = 4;
    const nz = noise1(seed + 55);
    for (let k = 0; k < rows; k++) {
      const f = (k + 1) / rows;
      const y = horizonY + 12 + f * f * (sandY - horizonY - 26);
      const tall = (2.2 + f * 7) * (0.55 + wave * 0.3);
      const step = W / 22;
      const crest: Pt[] = [];
      for (let x = -step; x <= W + step; x += step) crest.push({ x, y: y - tall * (0.35 + 0.65 * nz(x * 0.011 + k * 9.7)) });
      // Face of the wave.
      let face = `M${r1(-step)} ${r1(y + tall * 0.9)}`;
      for (const q of crest) face += `L${r1(q.x)} ${r1(q.y)}`;
      face += `L${r1(W + step)} ${r1(y + tall * 0.9)}Z`;
      nodes.push(h("path", { d: face, fill: mix(sea, mix("#052029", "#17666B", dayness), 0.4 + f * 0.4), opacity: 0.9 }));
      // Foam: ragged above the crest, scalloped below it.
      let top = "";
      let bottom = "";
      crest.forEach((q, i) => {
        const up = (0.3 + r() * 1.4) * (0.3 + f) * (0.6 + wave * 0.2);
        top += `${i === 0 ? "M" : "L"}${r1(q.x)} ${r1(q.y - up)}`;
      });
      for (let i = crest.length - 1; i >= 0; i--) {
        const q = crest[i] as Pt;
        // Foam comes in broken stretches, not a continuous stripe.
        const patch = smoothstep(0.34, 0.62, nz(q.x * 0.017 + k * 4.1 + 2));
        const thick = (0.5 + f * 5.2) * (0.6 + wave * 0.22) * (0.25 + nz(q.x * 0.03 + k)) * (0.18 + 0.82 * patch);
        bottom += `Q${r1(q.x + step / 2)} ${r1(q.y + thick * 1.6)} ${r1(q.x)} ${r1(q.y + thick)}`;
      }
      const last = crest[crest.length - 1] as Pt;
      nodes.push(h("path", { d: `${top}L${r1(last.x)} ${r1(last.y + 2)}${bottom}Z`, fill: foam, opacity: r1(0.3 + f * 0.62), class: k === rows - 1 ? "v-surf" : undefined }));
      if (k >= rows - 2 && wave > 1.6) {
        let spray = "";
        for (let i = 0; i < 16; i++) {
          const q = crest[Math.floor(r() * crest.length)] as Pt;
          spray += dot(q.x + (r() - 0.5) * step, q.y - 2 - r() * tall * 0.9, 0.5 + r() * 1.1);
        }
        nodes.push(h("path", { d: spray, fill: foam, opacity: 0.75, class: "v-spray" }));
      }
    }

    // Wash line, wet sand and a drift log. The log is there on purpose: stay off it.
    const sand = mix(mix("#0C141B", "#BBA37F", dayness), horizon, 0.16);
    nodes.push(h("path", { d: wavyBand(W, sandY + 4, 11, seed + 71), fill: foam, opacity: 0.7 }));
    nodes.push(h("path", { d: `M-10 ${r1(sandY + 2)}Q${r1(W * 0.3)} ${r1(sandY - 7)} ${r1(W * 0.62)} ${r1(sandY)}T${r1(W + 10)} ${r1(sandY - 4)}V${H + 10}H-10Z`, fill: sand }));
    nodes.push(h("path", { d: `M-10 ${r1(sandY + 8)}Q${r1(W * 0.3)} ${r1(sandY - 1)} ${r1(W * 0.62)} ${r1(sandY + 6)}T${r1(W + 10)} ${r1(sandY + 2)}`, stroke: mix(sand, horizon, 0.6), strokeWidth: 3, fill: "none", opacity: 0.45 }));
    const logX = W * 0.56;
    const logY = H * 0.93;
    const wood = mix("#0A0F14", "#6E5642", dayness);
    nodes.push(h("path", { d: `M${r1(logX)} ${r1(logY)}l${r1(W * 0.22)} -6a4 4 0 0 1 2 7.8l${r1(-W * 0.22)} 6a4 4 0 0 1 -2 -7.8z`, fill: wood }));
    nodes.push(h("ellipse", { cx: r1(logX + 0.4), cy: r1(logY + 3.9), rx: 2.4, ry: 4, fill: mix(wood, "#E0CBA8", 0.5), transform: `rotate(-16 ${r1(logX + 0.4)} ${r1(logY + 3.9)})` }));
  } else {
    const ridgeTerrain = p.terrain === "ridge";
    // The far peak: a snow-capped volcano in two planes, lit on the sun's side.
    const px = W * (ridgeTerrain ? 0.56 : 0.69);
    const pw = W * (ridgeTerrain ? 0.3 : 0.2) * (W > 600 ? 0.62 : 1);
    const ph = H * (ridgeTerrain ? 0.37 : 0.22);
    const py = horizonY + 6;
    // Under a thick deck, rain or fog the far peak fades into the cloud, as it does in life.
    const peakVis = Math.max(0.1, Math.min(1, 1 - cloudF * (wet || snowy ? 0.95 : 0.72) - (p.fog ? 0.45 : 0)));
    const behind = mix(mid, horizon, 0.62);
    const peakCol = mix(behind, farBlend(0.9), 0.25 + 0.75 * peakVis);
    const snow = mix(peakCol, mix(mix("#8FA3BC", "#FFFFFF", dayness), horizon, 0.2 + p.haze * 0.4), (0.2 + 0.8 * peakVis) * (0.5 + 0.5 * dayness));
    const sunLeft = sunX < px;
    const P = (fx: number, fy: number) => `${r1(px + pw * fx)} ${r1(py - ph * fy)}`;
    // Silhouette, left base to right base.
    const sil: [number, number][] = [[-1, 0], [-0.62, 0.2], [-0.4, 0.44], [-0.24, 0.63], [-0.1, 0.9], [-0.02, 1], [0.05, 0.96], [0.17, 0.72], [0.3, 0.55], [0.52, 0.3], [0.78, 0.1], [1, 0]];
    nodes.push(h("path", { d: `M${sil.map(([x, y]) => P(x, y)).join("L")}Z`, fill: peakCol }));
    // The spine from summit to base splits the lit plane from the shaded one.
    const spine: [number, number][] = [[-0.02, 1], [0.03, 0.74], [-0.03, 0.5], [0.06, 0.26], [0.02, 0]];
    const shadeHalf = sunLeft ? sil.slice(5) : sil.slice(0, 6).reverse();
    nodes.push(h("path", { d: `M${[...spine, ...[...shadeHalf].reverse()].map(([x, y]) => P(x, y)).join("L")}Z`, fill: mix(peakCol, "#040C14", 0.6), opacity: r1((0.14 + 0.2 * dayness) * peakVis) }));
    // Snow: everything above a ragged line, with tongues down the gullies.
    const snowLine: [number, number][] = [[0.3, 0.55], [0.21, 0.58], [0.2, 0.43], [0.12, 0.57], [0.07, 0.36], [0.03, 0.55], [-0.05, 0.4], [-0.1, 0.58], [-0.16, 0.47], [-0.2, 0.62], [-0.24, 0.63]];
    nodes.push(h("path", { d: `M${[...sil.slice(3, 9), ...snowLine].map(([x, y]) => P(x, y)).join("L")}Z`, fill: snow }));
    const snowShade: [number, number][] = sunLeft ? [[-0.02, 1], [0.05, 0.96], [0.17, 0.72], [0.3, 0.55], [0.21, 0.58], [0.2, 0.43], [0.12, 0.57], [0.07, 0.36], [0.03, 0.55], [0.03, 0.74]] : [[-0.02, 1], [-0.1, 0.9], [-0.24, 0.63], [-0.2, 0.62], [-0.16, 0.47], [-0.1, 0.58], [-0.05, 0.4], [0.03, 0.55], [0.03, 0.74]];
    nodes.push(h("path", { d: `M${snowShade.map(([x, y]) => P(x, y)).join("L")}Z`, fill: mix(snow, mix("#3E5571", "#8FA8C6", dayness), 0.6), opacity: r1(0.75 * peakVis) }));

    const layers = ridgeTerrain
      ? [
          { base: horizonY + 4, amp: 26, freq: 3.4, depth: 0.78, trees: 0 },
          { base: horizonY + 22, amp: 30, freq: 2.7, depth: 0.52, trees: 0 },
          { base: horizonY + 44, amp: 26, freq: 3.1, depth: 0.3, trees: 38 },
          { base: horizonY + 70, amp: 24, freq: 2.2, depth: 0.14, trees: 30 },
        ]
      : [
          { base: horizonY + 2, amp: 16, freq: 3.0, depth: 0.8, trees: 0 },
          { base: horizonY + 14, amp: 14, freq: 2.4, depth: 0.55, trees: 0 },
          { base: horizonY + 28, amp: 12, freq: 3.3, depth: 0.34, trees: 44 },
        ];
    const fogTone = mix(horizon, dayness > 0.5 ? "#FFFFFF" : "#8EA0B4", 0.35);
    defs.push(h("linearGradient", { id: `${id}-fog`, x1: 0, y1: 0, x2: 0, y2: 1 }, [h("stop", { offset: 0, stopColor: fogTone, stopOpacity: 0 }), h("stop", { offset: 0.5, stopColor: fogTone, stopOpacity: p.fog ? 0.8 : 0.36 }), h("stop", { offset: 1, stopColor: fogTone, stopOpacity: 0 })]));
    const mist = p.fog || wet || (el > -3 && el < 9 && p.cloud < 70);
    layers.forEach((L, i) => {
      const pts = ridgePoints(seed + i * 13, W, L.base, L.amp, L.freq);
      const col = farBlend(L.depth);
      nodes.push(h("path", { d: smoothPath(pts, H + 4), fill: col }));
      if (L.trees) nodes.push(h("path", { d: treeLine(pts, W, seed + i * 5, L.trees, 7 + (1 - L.depth) * 9, 12 + (1 - L.depth) * 16), fill: mix(col, "#04090E", 0.12) }));
      if (mist && i < layers.length - 1) nodes.push(h("rect", { x: -10, y: r1(L.base - 4), width: W + 20, height: 30, fill: `url(#${id}-fog)`, class: "v-fog" }));
    });

    if (!ridgeTerrain) {
      // Valley floor: fields in long bands and a river that carries the sky's color.
      const fy = horizonY + 44;
      const field = (t: number) => mix(snowy ? groundTint : mix(nearBase, dayness > 0.5 ? "#2E5A3E" : "#0E2530", 0.5), horizon, t);
      nodes.push(h("path", { d: `M-10 ${r1(fy)}Q${r1(W * 0.4)} ${r1(fy - 9)} ${r1(W + 10)} ${r1(fy + 3)}V${H + 10}H-10Z`, fill: field(0.2) }));
      nodes.push(h("path", { d: `M-10 ${r1(fy + 16)}Q${r1(W * 0.55)} ${r1(fy + 4)} ${r1(W + 10)} ${r1(fy + 20)}V${H + 10}H-10Z`, fill: field(0.11) }));
      const river = mix(mid, horizon, 0.5);
      nodes.push(
        h("path", {
          d: `M${r1(W * 0.6)} ${r1(fy + 1)}C${r1(W * 0.45)} ${r1(fy + 10)} ${r1(W * 0.78)} ${r1(fy + 18)} ${r1(W * 0.52)} ${r1(fy + 34)}C${r1(W * 0.3)} ${r1(fy + 48)} ${r1(W * 0.5)} ${r1(fy + 58)} ${r1(W * 0.2)} ${r1(H + 8)}L${r1(W * 0.52)} ${r1(H + 8)}C${r1(W * 0.66)} ${r1(fy + 60)} ${r1(W * 0.46)} ${r1(fy + 50)} ${r1(W * 0.62)} ${r1(fy + 36)}C${r1(W * 0.84)} ${r1(fy + 20)} ${r1(W * 0.56)} ${r1(fy + 11)} ${r1(W * 0.64)} ${r1(fy + 1)}Z`,
          fill: river,
          opacity: r1(0.5 + 0.3 * dayness),
        }),
      );
      const tl = ridgePoints(seed + 77, W, fy + 6, 5, 5);
      nodes.push(h("path", { d: treeLine(tl, W, seed + 21, 26, 8, 15), fill: mix(nearBase, "#04090E", 0.2) }));
      if (el < 1) {
        // A few lit windows in the valley after dark.
        const rl = rng(seed + 808);
        let lights = "";
        for (let i = 0; i < Math.round(18 * (W / 400)); i++) lights += dot(W * (0.14 + rl() * 0.72), fy + 1 + rl() * 22, 0.8 + rl() * 0.9);
        nodes.push(h("path", { d: lights, fill: "#FFD98F", opacity: r1(0.85 * smoothstep(1, -6, el)), class: "v-lights" }));
      }
    }

    // Foreground slope with framing firs at the edges.
    const fg = ridgePoints(seed + 91, W, H * (ridgeTerrain ? 0.99 : 1.02), ridgeTerrain ? 34 : 18, 1.6);
    const fgCol = mix(snowy ? "#9FB1C2" : nearBase, "#03080D", snowy ? 0.1 : 0.38);
    nodes.push(h("path", { d: smoothPath(fg, H + 6), fill: fgCol }));
    const rf = rng(seed + 300);
    let framing = "";
    const edge = Math.min(W * 0.2, 96);
    for (let i = 0; i < 9; i++) {
      const left = i % 2 === 0;
      const x = left ? rf() * edge - 6 : W - rf() * edge + 6;
      const tall = 46 + rf() * 58;
      framing += conifer(x, yAt(fg, x) + 6, tall, rf);
    }
    nodes.push(h("path", { d: framing, fill: mix(fgCol, "#02060A", 0.35) }));

    if (ridgeTerrain && p.figure !== false) {
      // A rock outcrop and a small hiker with a pack and a pole, looking out.
      const rx = W * 0.3;
      const ry = yAt(fg, rx) - 2;
      const ink = mix(fgCol, "#02060A", 0.5);
      nodes.push(h("path", { d: `M${r1(rx - 34)} ${r1(ry + 16)}l8 -15l14 -6l16 2l12 9l9 12z`, fill: ink }));
      const fx = rx + 2;
      const fyy = ry - 4;
      nodes.push(
        h("g", { fill: ink }, [
          h("circle", { cx: r1(fx), cy: r1(fyy - 23), r: 2.5 }),
          h("path", { d: `M${r1(fx - 2.6)} ${r1(fyy - 20)}h5.2l1 9.5l-1.4 0.2l1.2 10.3h-2.3l-1.3 -8.6l-1.3 8.6h-2.3l1 -10.3z` }),
          h("path", { d: `M${r1(fx - 6)} ${r1(fyy - 19.6)}h3.4v9.4h-3.4a1.2 1.2 0 0 1 -1.2 -1.2v-7a1.2 1.2 0 0 1 1.2 -1.2z` }),
          h("path", { d: `M${r1(fx + 3.4)} ${r1(fyy - 17)}l3.6 5.6l-0.9 0.6l-3.6 -5.2z` }),
        ]),
      );
      nodes.push(h("path", { d: `M${r1(fx + 6.8)} ${r1(fyy - 13)}l1.2 13.2`, stroke: ink, strokeWidth: 0.8, fill: "none" }));
    }
  }

  /* ── precipitation, drawn over everything ── */
  if (wet) {
    const count = Math.round((W / 400) * (p.precip === "heavy" ? 130 : p.precip === "rain" ? 90 : 46));
    const len = p.precip === "heavy" ? 17 : p.precip === "rain" ? 13 : 8;
    const slant = Math.max(0.08, Math.min(0.75, p.windKmh / 55));
    let d = "";
    for (let i = 0; i < count; i++) {
      const x = r() * (W + 60) - 20;
      const y = r() * (H + 20) - 20;
      d += `M${r1(x)} ${r1(y)}l${r1(-len * slant)} ${r1(len)}`;
    }
    nodes.push(h("path", { d, stroke: mix("#9FB6C8", "#EAF3FA", dayness), strokeWidth: p.precip === "drizzle" ? 0.7 : 0.95, strokeLinecap: "round", opacity: p.precip === "drizzle" ? 0.34 : 0.46, fill: "none", class: "v-rain" }));
  } else if (p.precip === "snow") {
    let d = "";
    const count = Math.round((W / 400) * 90);
    for (let i = 0; i < count; i++) d += dot(r() * W, r() * H, 0.7 + r() * 1.5);
    nodes.push(h("path", { d, fill: "#FFFFFF", opacity: 0.85, class: "v-snow" }));
  }
  if (p.haze > 0.15) {
    nodes.push(h("rect", { x: 0, y: 0, width: W, height: H, fill: mix("#5A4334", "#C99862", dayness), opacity: r1(Math.min(0.42, p.haze * 0.42)) }));
  }

  if (p.scrim !== false) {
    defs.push(h("linearGradient", { id: `${id}-scrim`, x1: 0, y1: 0, x2: 0, y2: 1 }, [h("stop", { offset: 0, stopColor: NIGHT, stopOpacity: 0 }), h("stop", { offset: 0.42, stopColor: NIGHT, stopOpacity: 0 }), h("stop", { offset: 1, stopColor: NIGHT, stopOpacity: 0.86 })]));
    nodes.push(h("rect", { x: 0, y: 0, width: W, height: H, fill: `url(#${id}-scrim)` }));
  }

  const where = p.terrain === "coast" ? "surf breaking on a beach below a headland with a lighthouse" : p.terrain === "ridge" ? "forested ridges below a snow-capped peak" : "a river valley below forested hills and a distant snow-capped peak";
  const light = el > 25 ? "midday light" : el > 8 ? "daylight" : el > 0 ? "a low golden sun" : el > -6 ? "twilight" : "night";
  const sky = p.haze > 0.3 ? "a smoky, amber sky" : p.cloud >= 78 ? "an overcast sky" : p.cloud > 30 ? "scattered clouds" : "a clear sky";
  const falling = p.precip === "snow" ? ", with snow falling" : wet ? ", with rain falling" : p.fog ? ", in fog" : "";
  return {
    width: W,
    height: H,
    nodes: [h("defs", {}, defs), ...nodes],
    alt: `Illustration: ${where} in ${light} under ${sky}${falling}.`,
    zenith,
    ground: groundTint,
  };
}
