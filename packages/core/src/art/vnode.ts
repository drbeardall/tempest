/**
 * A tiny vector node tree. Art is authored once as data and rendered by two thin
 * renderers: inline SVG on the web and react-native-svg on iOS and Android.
 * Only elements both can draw are used: no filters, no CSS, no foreignObject.
 */
export interface VNode {
  /** SVG element name: g, path, rect, circle, ellipse, line, polygon, polyline, defs, linearGradient, radialGradient, stop, clipPath, text. */
  t: string;
  a?: Record<string, string | number>;
  c?: VNode[];
  /** Text content, for <text>. */
  x?: string;
}

export function h(t: string, a?: Record<string, string | number | undefined | null>, c?: (VNode | null | false | undefined)[]): VNode {
  const node: VNode = { t };
  if (a) {
    const clean: Record<string, string | number> = {};
    for (const k of Object.keys(a)) {
      const v = a[k];
      if (v !== undefined && v !== null) clean[k] = v;
    }
    node.a = clean;
  }
  if (c) node.c = c.filter((n): n is VNode => Boolean(n));
  return node;
}

export function text(a: Record<string, string | number>, content: string): VNode {
  return { t: "text", a, x: content };
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (ch) => ESC[ch] as string);

/** camelCase attribute names → the kebab-case SVG expects (viewBox and gradientUnits etc. stay as they are). */
const KEEP = new Set(["viewBox", "gradientUnits", "gradientTransform", "preserveAspectRatio", "clipPathUnits", "textAnchor", "patternUnits"]);
export function attrName(k: string): string {
  if (k === "textAnchor") return "text-anchor";
  if (KEEP.has(k)) return k;
  return k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

export function toSvg(node: VNode): string {
  const attrs = node.a ? Object.keys(node.a).map((k) => ` ${attrName(k)}="${esc(String((node.a as Record<string, string | number>)[k]))}"`).join("") : "";
  const inner = (node.c ?? []).map(toSvg).join("") + (node.x != null ? esc(node.x) : "");
  return inner ? `<${node.t}${attrs}>${inner}</${node.t}>` : `<${node.t}${attrs}/>`;
}

export interface Picture {
  width: number;
  height: number;
  nodes: VNode[];
  /** A plain description for screen readers. */
  alt: string;
}

export function pictureToSvg(p: Picture, extra = ""): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${p.width} ${p.height}" role="img" aria-label="${esc(p.alt)}"${extra}>${p.nodes.map(toSvg).join("")}</svg>`;
}

/* small numeric helpers shared by the art modules */

export const r1 = (n: number): number => Math.round(n * 10) / 10;
export const r2 = (n: number): number => Math.round(n * 100) / 100;

/** A filled circle as path data, so many dots can share one node. */
export function dot(cx: number, cy: number, r: number): string {
  return `M${r1(cx - r)} ${r1(cy)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0`;
}
