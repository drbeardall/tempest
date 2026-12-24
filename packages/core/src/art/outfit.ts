/**
 * The outfit figure: the clothing plan drawn on a person, so "what do I wear"
 * can be answered at a glance. The picture shows only what the plan says; the
 * list beside it stays the source of truth and the alt text repeats it in words.
 *
 * The figure is deliberately neutral: no face, no skin tone, no body type cues.
 */
import type { ClothingPlan } from "../clothing.ts";
import { h } from "./vnode.ts";
import type { Picture, VNode } from "./vnode.ts";

export interface OutfitSpec {
  /** Outermost layer worn on the torso. */
  top: "tee" | "long" | "fleece" | "coat" | "shell";
  /** A warm layer showing at the collar under a shell. */
  under: "fleece" | "coat" | null;
  hoodUp: boolean;
  head: "none" | "beanie" | "brim";
  sunglasses: boolean;
  gloves: boolean;
  legs: "shorts" | "pants";
  feet: "shoe" | "boot";
  umbrella: "carry" | "not-suitable" | "none";
  rain: boolean;
  snow: boolean;
  wind: boolean;
  pack: boolean;
  alt: string;
}

export function outfitFromPlan(plan: ClothingPlan): OutfitSpec {
  const cls = (id: string) => plan.items.find((i) => i.id === id)?.cls ?? null;
  const worn = (id: string) => cls(id) === "wear";
  const shell = worn("shell") || worn("wind");
  const warm = plan.movingFeelsC != null && plan.movingFeelsC >= 18;
  const base = plan.items.find((i) => i.id === "base");
  const top: OutfitSpec["top"] = shell ? "shell" : worn("coat") ? "coat" : worn("mid") ? "fleece" : warm ? "tee" : "long";
  const wornLabels = plan.items.filter((i) => i.cls === "wear" && i.id !== "sunscreen").map((i) => i.label.toLowerCase());
  const carried = plan.items.filter((i) => i.cls === "carry" && i.id !== "umbrella");
  const alt =
    plan.movingFeelsC == null
      ? "No outfit can be drawn without a temperature forecast."
      : `Figure dressed for these hours: ${wornLabels.join(", ") || (base ? base.label.toLowerCase() : "light clothing")}. ${plan.umbrella.headline}.${carried.length ? ` Carrying: ${carried.map((i) => i.label.toLowerCase()).join(", ")}.` : ""}`;
  return {
    top,
    under: shell ? (worn("coat") ? "coat" : worn("mid") ? "fleece" : null) : null,
    hoodUp: worn("shell") && plan.conditions.rainAtDeparture,
    head: worn("warm-hat") ? "beanie" : worn("brim-hat") ? "brim" : "none",
    sunglasses: worn("sunglasses"),
    gloves: worn("gloves"),
    legs: warm && !plan.conditions.rainAtDeparture ? "shorts" : "pants",
    feet: plan.items.find((i) => i.id === "shoes")?.icon === "boot" ? "boot" : "shoe",
    umbrella: plan.umbrella.cls === "carry" || plan.umbrella.cls === "wear" ? "carry" : plan.umbrella.cls === "not-suitable" ? "not-suitable" : "none",
    rain: plan.conditions.rainAtDeparture && !plan.conditions.snow,
    snow: plan.conditions.snow,
    wind: (plan.conditions.maxGustKmh ?? 0) >= 40,
    pack: carried.length >= 2,
    alt,
  };
}

export interface OutfitPalette {
  body: string; // the neutral figure
  base: string;
  fleece: string;
  coat: string;
  shell: string;
  shellDark: string;
  pants: string;
  shoe: string;
  accent: string;
  ink: string;
  soft: string;
  paper: string;
  stop: string;
  rain: string;
}

export const OUTFIT_DARK: OutfitPalette = { body: "#C9DCE5", base: "#8FB4C9", fleece: "#F2B760", coat: "#3D8FA8", shell: "#2FA39A", shellDark: "#1D7A76", pants: "#31475C", shoe: "#0B1726", accent: "#F2B760", ink: "#F2EFE6", soft: "#5E7488", paper: "#12283A", stop: "#F07D6B", rain: "#8CC6E8" };
export const OUTFIT_LIGHT: OutfitPalette = { body: "#B9C6CF", base: "#9DBFD3", fleece: "#E9A63E", coat: "#2D7791", shell: "#1F8A84", shellDark: "#176B6A", pants: "#3B4F63", shoe: "#0B1726", accent: "#C9811A", ink: "#0B1726", soft: "#9AA7B3", paper: "#FFFFFF", stop: "#B53730", rain: "#4C8FB8" };

const W = 240;
const H = 280;
const CX = 108;

export function outfitFigure(s: OutfitSpec, p: OutfitPalette): Picture {
  const topColor = s.top === "shell" ? p.shell : s.top === "coat" ? p.coat : s.top === "fleece" ? p.fleece : p.base;
  const limb = (d: string, color: string, width: number): VNode => h("path", { d, stroke: color, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" });
  const nodes: VNode[] = [];

  // weather behind the figure
  if (s.rain) {
    const drops: string[] = [];
    for (let i = 0; i < 16; i++) {
      const x = 14 + ((i * 53) % 212);
      const y = 18 + ((i * 97) % 214);
      drops.push(`M${x} ${y}l-5 14`);
    }
    nodes.push(h("path", { d: drops.join(""), stroke: p.rain, strokeWidth: 2, strokeLinecap: "round", opacity: 0.55, class: "v-rain" }));
  }
  if (s.snow) {
    const flakes: VNode[] = [];
    for (let i = 0; i < 18; i++) flakes.push(h("circle", { cx: 12 + ((i * 59) % 216), cy: 14 + ((i * 83) % 232), r: i % 3 === 0 ? 2.6 : 1.8, fill: p.ink, opacity: 0.5 }));
    nodes.push(h("g", { class: "v-snow" }, flakes));
  }
  if (s.wind) {
    nodes.push(h("path", { d: "M6 96h34a8 8 0 1 0-8-8M4 132h22M10 168h30a7 7 0 1 1-7 7", stroke: p.soft, strokeWidth: 2.4, strokeLinecap: "round", fill: "none" }));
  }

  // ground shadow
  nodes.push(h("ellipse", { cx: CX, cy: 262, rx: 54, ry: 7, fill: p.ink, opacity: 0.1 }));

  // hood down, behind the neck
  if (s.top === "shell" && !s.hoodUp) nodes.push(h("path", { d: `M${CX - 26} 92c0-20 12-28 26-28s26 8 26 28z`, fill: p.shellDark }));
  if (s.pack) nodes.push(h("path", { d: `M${CX - 34} 96h68v62a10 10 0 0 1-10 10h-48a10 10 0 0 1-10-10z`, fill: p.soft, opacity: 0.9 }));

  // legs and feet
  const legTop = 168;
  const legBottom = s.legs === "shorts" ? 204 : 240;
  if (s.legs === "shorts") {
    nodes.push(limb(`M${CX - 15} ${legTop}V240M${CX + 15} ${legTop}V240`, p.body, 20));
  }
  nodes.push(limb(`M${CX - 15} ${legTop}V${legBottom}M${CX + 15} ${legTop}V${legBottom}`, p.pants, 24));
  if (s.feet === "boot") {
    nodes.push(h("path", { d: `M${CX - 28} 226h26v24a6 6 0 0 1-6 6h-24a6 6 0 0 1-6-6v-4a8 8 0 0 1 8-8h2zM${CX + 2} 226h26v12h2a8 8 0 0 1 8 8v4a6 6 0 0 1-6 6h-24a6 6 0 0 1-6-6z`, fill: p.shoe }));
    nodes.push(h("path", { d: `M${CX - 28} 236h26M${CX + 2} 236h26`, stroke: p.accent, strokeWidth: 2 }));
  } else {
    nodes.push(h("path", { d: `M${CX - 34} 256v-4a10 10 0 0 1 10-10h18a4 4 0 0 1 4 4v10zM${CX + 2} 256v-10a4 4 0 0 1 4-4h18a10 10 0 0 1 10 10v4z`, fill: p.shoe }));
  }

  // arms. The right arm lifts when holding an umbrella.
  const sleeve = s.top === "tee" ? 0.42 : 1;
  const leftHand = { x: CX - 50, y: 164 };
  const rightHand = s.umbrella === "carry" ? { x: CX + 56, y: 132 } : { x: CX + 50, y: 164 };
  const armWidth = s.top === "coat" ? 23 : 19;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  if (sleeve < 1) {
    nodes.push(limb(`M${CX - 36} 98L${leftHand.x} ${leftHand.y}M${CX + 36} 98L${rightHand.x} ${rightHand.y}`, p.body, 15));
  }
  nodes.push(limb(`M${CX - 36} 98L${lerp(CX - 36, leftHand.x, sleeve)} ${lerp(98, leftHand.y, sleeve)}M${CX + 36} 98L${lerp(CX + 36, rightHand.x, sleeve)} ${lerp(98, rightHand.y, sleeve)}`, topColor, armWidth));
  const hand = (x: number, y: number): VNode => (s.gloves ? h("circle", { cx: x, cy: y + 2, r: 10.5, fill: p.accent }) : h("circle", { cx: x, cy: y + 2, r: 8, fill: p.body }));
  nodes.push(hand(leftHand.x, leftHand.y), hand(rightHand.x, rightHand.y));

  // torso
  const hem = s.top === "shell" || s.top === "coat" ? 182 : 172;
  const half = s.top === "coat" ? 41 : 37;
  nodes.push(h("path", { d: `M${CX - half} 100a14 14 0 0 1 14-14h${2 * half - 28}a14 14 0 0 1 14 14v${hem - 110}a10 10 0 0 1-10 10h${-(2 * half - 20)}a10 10 0 0 1-10-10z`, fill: topColor }));
  if (s.top === "coat") nodes.push(h("path", { d: `M${CX - half + 2} 118h${2 * half - 4}M${CX - half + 2} 140h${2 * half - 4}M${CX - half + 2} 162h${2 * half - 4}`, stroke: p.paper, strokeWidth: 1.6, opacity: 0.4 }));
  if (s.top === "shell" || s.top === "coat" || s.top === "fleece") nodes.push(h("path", { d: `M${CX} 90V${s.top === "fleece" ? 128 : hem + 6}`, stroke: p.paper, strokeWidth: 1.8, opacity: 0.55, strokeDasharray: s.top === "fleece" ? undefined : "1 5", strokeLinecap: "round" }));
  if (s.under) nodes.push(h("path", { d: `M${CX - 13} 86l13 15l13-15z`, fill: s.under === "coat" ? p.coat : p.fleece }));

  // neck and head
  nodes.push(h("rect", { x: CX - 8, y: 70, width: 16, height: 20, rx: 6, fill: p.body }));
  if (s.hoodUp) nodes.push(h("path", { d: `M${CX - 30} 92c-6-44 10-66 30-66s36 22 30 66z`, fill: p.shellDark }));
  nodes.push(h("circle", { cx: CX, cy: 52, r: 21, fill: p.body }));
  if (s.hoodUp) nodes.push(h("path", { d: `M${CX - 24} 62c-4-26 8-40 24-40s28 14 24 40`, stroke: p.shell, strokeWidth: 7, fill: "none", strokeLinecap: "round" }));

  if (s.head === "beanie") {
    nodes.push(h("path", { d: `M${CX - 22} 46a22 22 0 0 1 44 0z`, fill: p.accent }));
    nodes.push(h("rect", { x: CX - 24, y: 41, width: 48, height: 9, rx: 4.5, fill: p.accent }));
    nodes.push(h("rect", { x: CX - 24, y: 41, width: 48, height: 9, rx: 4.5, fill: p.ink, opacity: 0.14 }));
    if (!s.hoodUp) nodes.push(h("circle", { cx: CX, cy: 24, r: 5.5, fill: p.accent }));
  } else if (s.head === "brim") {
    nodes.push(h("path", { d: `M${CX - 16} 40a16 14 0 0 1 32 0z`, fill: p.accent }));
    nodes.push(h("ellipse", { cx: CX, cy: 40, rx: 34, ry: 6.5, fill: p.accent }));
    nodes.push(h("ellipse", { cx: CX, cy: 40, rx: 34, ry: 6.5, fill: p.ink, opacity: 0.12 }));
  }
  if (s.sunglasses) {
    nodes.push(h("path", { d: `M${CX - 17} 51h34`, stroke: p.shoe, strokeWidth: 2.2 }));
    nodes.push(h("rect", { x: CX - 17, y: 50, width: 14, height: 10, rx: 4, fill: p.shoe }));
    nodes.push(h("rect", { x: CX + 3, y: 50, width: 14, height: 10, rx: 4, fill: p.shoe }));
  }

  // umbrella
  if (s.umbrella === "carry") {
    const ux = rightHand.x;
    nodes.push(h("path", { d: `M${ux} 22V${rightHand.y - 6}`, stroke: p.ink, strokeWidth: 3, strokeLinecap: "round" }));
    nodes.push(h("path", { d: `M${ux - 70} 44c2-50 138-50 140 0c-12-9-24-9-35 0c-11-9-24-9-35 0c-11-9-24-9-35 0c-11-9-23-9-35 0z`, fill: p.accent }));
    nodes.push(h("path", { d: `M${ux} 8v6`, stroke: p.ink, strokeWidth: 3, strokeLinecap: "round" }));
  } else if (s.umbrella === "not-suitable") {
    const ux = 196;
    const uy = 84;
    // blown inside-out
    nodes.push(h("path", { d: `M${ux} ${uy + 6}v52a7 7 0 0 1-14 0`, stroke: p.soft, strokeWidth: 3, strokeLinecap: "round", fill: "none" }));
    nodes.push(h("path", { d: `M${ux - 34} ${uy - 26}c8 22 60 22 68 0c-6 4-12 5-17 2c-6 4-12 4-17 0c-5 4-11 4-17 0c-5 3-11 2-17-2z`, fill: p.soft }));
    nodes.push(h("circle", { cx: ux + 20, cy: uy + 32, r: 13, fill: p.stop }));
    nodes.push(h("path", { d: `M${ux + 14.5} ${uy + 26.5}l11 11M${ux + 25.5} ${uy + 26.5}l-11 11`, stroke: p.paper, strokeWidth: 2.6, strokeLinecap: "round" }));
  }

  return { width: W, height: H, nodes, alt: s.alt };
}
