/**
 * Brand mark: a four-point guiding star over a peak, with two currents below.
 * Original artwork. The name it sits beside is a working name pending clearance.
 */
import { h } from "./vnode.ts";
import type { Picture, VNode } from "./vnode.ts";

export interface MarkColors {
  star: string;
  peak: string;
  snow: string;
  current: string;
  current2: string;
}

export const MARK_ON_DARK: MarkColors = { star: "#F2B760", peak: "#C9DCE5", snow: "#F7F5EE", current: "#3FA39C", current2: "#F2B760" };
export const MARK_ON_LIGHT: MarkColors = { star: "#C9811A", peak: "#0B1726", snow: "#176B6A", current: "#176B6A", current2: "#C9811A" };

export function brandMarkNodes(c: MarkColors): VNode[] {
  return [
    // star
    h("path", { d: "M32 3l2.3 8.7L43 14l-8.7 2.3L32 25l-2.3-8.7L21 14l8.7-2.3z", fill: c.star }),
    // peak with a lit left plane
    h("path", { d: "M7 46L24.5 27l5.5 6l6.5-9L57 46z", fill: c.peak }),
    h("path", { d: "M36.5 24l-4.6 6.4l2.6 3.6l2.4-3l3 4.2l1.6-3.4z", fill: c.snow }),
    // currents
    h("path", { d: "M5 51.5c9-5 17 4.5 27 1.5s15-6.500 27-2", stroke: c.current, strokeWidth: 3.2, strokeLinecap: "round", fill: "none" }),
    h("path", { d: "M12 58.500c8-3.500 14 3 21 1.500s11-3.500 19-1.500", stroke: c.current2, strokeWidth: 2.2, strokeLinecap: "round", fill: "none" }),
  ];
}

export function brandMark(c: MarkColors = MARK_ON_DARK): Picture {
  return { width: 64, height: 64, nodes: brandMarkNodes(c), alt: "Veyentra mark: a star above a mountain and two flowing lines" };
}

/** App icon: the mark on a night-to-teal field. 1024 grid. */
export function appIcon(): Picture {
  const nodes: VNode[] = [
    h("defs", {}, [
      h("linearGradient", { id: "icon-bg", x1: 0, y1: 0, x2: 0, y2: 1 }, [h("stop", { offset: 0, stopColor: "#0B1726" }), h("stop", { offset: 0.62, stopColor: "#11364A" }), h("stop", { offset: 1, stopColor: "#176B6A" })]),
      h("radialGradient", { id: "icon-glow", cx: "50%", cy: "24%", r: "46%" }, [h("stop", { offset: 0, stopColor: "#F2B760", stopOpacity: 0.42 }), h("stop", { offset: 1, stopColor: "#F2B760", stopOpacity: 0 })]),
    ]),
    h("rect", { x: 0, y: 0, width: 1024, height: 1024, fill: "url(#icon-bg)" }),
    h("rect", { x: 0, y: 0, width: 1024, height: 1024, fill: "url(#icon-glow)" }),
    h("g", { transform: "translate(112 96) scale(12.5)" }, brandMarkNodes(MARK_ON_DARK)),
  ];
  return { width: 1024, height: 1024, nodes, alt: "Veyentra app icon" };
}
