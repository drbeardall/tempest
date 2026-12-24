/**
 * Safety diagrams: pictures that carry one instruction each. Every diagram has
 * a caption list that says the same thing in words, so nothing depends on being
 * able to see the picture. Facts and wording trace to the evidence registry.
 *
 * Original vector art. Colors come from the caller's theme so the same drawing
 * works in light and dark and on both platforms.
 */
import { h, text } from "./vnode.ts";
import type { Picture, VNode } from "./vnode.ts";

export interface DiagramPalette {
  ink: string; // lines and figures
  soft: string; // secondary lines
  fill: string; // neutral shapes
  paper: string; // background of the diagram
  water: string;
  waterDeep: string;
  sand: string;
  go: string; // the recommended path
  stop: string; // the thing not to do
  warm: string; // sun, heat
  cold: string;
}

export interface Diagram extends Picture {
  id: string;
  title: string;
  /** The same message as the picture, in order. */
  captions: string[];
  sourceIds: string[];
}

const W = 320;
const H = 200;

function badge(x: number, y: number, n: string, color: string, paper: string): VNode {
  return h("g", {}, [h("circle", { cx: x, cy: y, r: 9, fill: color }), text({ x, y: y + 4, textAnchor: "middle", fontSize: 12, fontWeight: 700, fill: paper }, n)]);
}
function tick(x: number, y: number, ok: boolean, p: DiagramPalette): VNode {
  return h("g", {}, [
    h("circle", { cx: x, cy: y, r: 10, fill: ok ? p.go : p.stop }),
    h("path", { d: ok ? `M${x - 4.5} ${y + 0.5}l3 3l6 -6.5` : `M${x - 4} ${y - 4}l8 8M${x + 4} ${y - 4}l-8 8`, stroke: p.paper, strokeWidth: 2.2, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" }),
  ]);
}
function arrow(d: string, color: string, dashed = false, width = 3): VNode {
  return h("path", { d, stroke: color, strokeWidth: width, strokeLinecap: "round", strokeLinejoin: "round", fill: "none", strokeDasharray: dashed ? "2 7" : undefined });
}
function person(x: number, y: number, s: number, color: string): VNode {
  return h("g", { fill: "none", stroke: color, strokeWidth: 2.4 * s, strokeLinecap: "round", strokeLinejoin: "round" }, [
    h("circle", { cx: x, cy: y - 26 * s, r: 4.2 * s, fill: color, stroke: "none" }),
    h("path", { d: `M${x} ${y - 20 * s}v${13 * s}M${x} ${y - 7 * s}l${-5 * s} ${11 * s}M${x} ${y - 7 * s}l${5 * s} ${11 * s}M${x - 7 * s} ${y - 14 * s}l${7 * s} ${-3 * s}l${7 * s} ${3 * s}` }),
  ]);
}

/** Top-down: a rip current, the wrong way out, and the right way out. [S53] */
export function ripCurrentDiagram(p: DiagramPalette): Diagram {
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.waterDeep }),
    h("rect", { x: 0, y: 70, width: W, height: 90, fill: p.water }),
    h("path", { d: `M0 158c40 -8 80 6 120 0s80 -8 120 -2s50 4 80 -2V${H}H0Z`, fill: p.sand }),
    // surf lines
    h("path", { d: "M8 92c20 -6 36 6 56 0s34 -6 52 0M196 92c20 -6 36 6 56 0s34 -6 60 0M8 124c22 -6 40 6 62 0s30 -5 44 -1M200 124c22 -6 40 6 62 0s30 -5 52 0", stroke: p.paper, strokeWidth: 2, strokeLinecap: "round", fill: "none", opacity: 0.55 }),
    // the rip: a channel running seaward and fanning out
    h("path", { d: "M132 156c2 -30 0 -62 -8 -84c-10 -24 -26 -34 -30 -52h124c-4 18 -20 28 -30 52c-8 22 -10 54 -8 84z", fill: p.waterDeep, opacity: 0.85 }),
    arrow("M156 146V108M156 92V58M148 66l8 -9l8 9", p.paper, false, 2.4),
    // the swimmer
    h("circle", { cx: 156, cy: 100, r: 6, fill: p.warm }),
    // wrong: straight back against it
    arrow("M150 112V140", p.stop, true, 3),
    h("path", { d: "M142 134l16 14M158 134l-16 14", stroke: p.stop, strokeWidth: 3, strokeLinecap: "round" }),
    // right: along the shore, then angle in
    arrow("M166 100H246", p.go),
    arrow("M246 100L270 146M258 140l12 7l2 -14", p.go),
    badge(150, 82, "1", p.ink, p.paper),
    badge(208, 86, "2", p.go, p.paper),
    badge(282, 122, "3", p.go, p.paper),
  ];
  return {
    id: "rip-current",
    title: "Caught in a rip current",
    width: W,
    height: H,
    nodes,
    alt: "Diagram from above: a rip current flows straight out from the beach. A swimmer in it should not swim straight back against it, but along the shore until out of the pull, then angle back to the beach.",
    captions: ["Stay calm. It pulls you out, not under. Don't swim against it.", "Swim along the shore until you're out of the pull.", "Then angle back to the beach. Can't get out? Float, wave and yell."],
    sourceIds: ["S53", "S30"],
  };
}

/** Beach cross-section: where to stand, and the log. [S29] */
export function sneakerWaveDiagram(p: DiagramPalette): Diagram {
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    h("path", { d: `M0 150L140 132L${W} 108V${H}H0Z`, fill: p.sand }),
    // quiet sea, then the surge running far up the sand
    h("path", { d: `M0 150L96 138L0 138Z`, fill: p.water }),
    h("path", { d: "M0 118c18 -10 34 -4 46 4c14 10 30 10 60 12l66 -8c-30 10 -60 14 -76 14L0 150z", fill: p.water, opacity: 0.55 }),
    h("path", { d: "M2 120c16 -10 32 -4 44 4c14 10 30 10 58 12", stroke: p.waterDeep, strokeWidth: 2.4, fill: "none", strokeLinecap: "round" }),
    arrow("M70 112h78M138 105l10 7l-10 7", p.waterDeep, true, 2.6),
    // the log, in reach of the water
    h("rect", { x: 112, y: 121, width: 46, height: 10, rx: 5, fill: p.ink, opacity: 0.85, transform: "rotate(-6 135 126)" }),
    tick(135, 96, false, p),
    // a person well back, facing the sea
    person(262, 114, 1, p.ink),
    tick(262, 62, true, p),
    arrow("M176 170H290M184 164l-8 6l8 6M282 164l8 6l-8 6", p.go, false, 2.4),
    h("path", { d: "M236 94l-22 6", stroke: p.ink, strokeWidth: 1.6, strokeDasharray: "2 4", strokeLinecap: "round" }),
  ];
  return {
    id: "sneaker-wave",
    title: "Sneaker waves",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: a wave surges far up a beach after a quiet spell and reaches a drift log. A person stands well back up the dry sand, facing the ocean.",
    captions: ["A quiet ocean is not a safe one: sneaker waves follow 10 to 20 minutes of small surf.", "Stay off logs. A few inches of water can roll one.", "Stand well back on dry sand, facing the water, with a way off the beach."],
    sourceIds: ["S29"],
  };
}

/** What counts as lightning shelter, and what does not. [S37] */
export function lightningShelterDiagram(p: DiagramPalette): Diagram {
  const cell = W / 5;
  const baseY = 122;
  const stroke = { stroke: p.ink, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" } as const;
  const cx = (i: number) => cell * i + cell / 2;
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    h("path", { d: `M10 ${baseY + 1}H${W - 10}`, stroke: p.soft, strokeWidth: 1.5, strokeLinecap: "round" }),
    // building
    h("path", { d: `M${cx(0) - 18} ${baseY}V${baseY - 34}l18 -14l18 14V${baseY}zM${cx(0) - 5} ${baseY}v-16h10v16`, ...stroke }),
    // hard-top car
    h("path", { d: `M${cx(1) - 22} ${baseY - 8}h44v-8l-8 -2l-6 -12h-16l-6 12l-8 2zM${cx(1) - 12} ${baseY - 18}h24`, ...stroke }),
    h("circle", { cx: cx(1) - 12, cy: baseY - 6, r: 5, fill: p.paper, stroke: p.ink, strokeWidth: 2.4 }),
    h("circle", { cx: cx(1) + 12, cy: baseY - 6, r: 5, fill: p.paper, stroke: p.ink, strokeWidth: 2.4 }),
    // tent
    h("path", { d: `M${cx(2)} ${baseY - 40}L${cx(2) - 22} ${baseY}h44zM${cx(2)} ${baseY - 20}l-7 20h14z`, ...stroke }),
    // open picnic shelter
    h("path", { d: `M${cx(3) - 22} ${baseY - 30}l22 -12l22 12zM${cx(3) - 16} ${baseY - 30}V${baseY}M${cx(3) + 16} ${baseY - 30}V${baseY}M${cx(3) - 9} ${baseY - 10}h18M${cx(3) - 9} ${baseY - 10}v10M${cx(3) + 9} ${baseY - 10}v10`, ...stroke }),
    // lone tree
    h("path", { d: `M${cx(4)} ${baseY}v-18M${cx(4)} ${baseY - 18}a15 15 0 1 1 0.1 0`, ...stroke }),
    tick(cx(0), 158, true, p),
    tick(cx(1), 158, true, p),
    tick(cx(2), 158, false, p),
    tick(cx(3), 158, false, p),
    tick(cx(4), 158, false, p),
    h("path", { d: `M${cx(4) + 16} 26l-7 16h7l-9 20`, stroke: p.warm, strokeWidth: 2.6, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" }),
  ];
  return {
    id: "lightning-shelter",
    title: "Thunder: what counts as shelter",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: a building and a hard-top car are marked as shelter from lightning. A tent, an open picnic shelter and a lone tree are marked as not shelter.",
    captions: ["Shelter: an enclosed building, or a hard-top vehicle with the windows up.", "Not shelter: a tent, an open pavilion, a porch, an umbrella or a tree.", "Wait 30 minutes after the last thunder."],
    sourceIds: ["S37"],
  };
}

/** Where to put cold cloths or ice while waiting for help. [S21] */
export function coolingPointsDiagram(p: DiagramPalette): Diagram {
  const cx = 110;
  const spot = (x: number, y: number) => h("g", {}, [h("circle", { cx: x, cy: y, r: 11, fill: p.cold, opacity: 0.28 }), h("circle", { cx: x, cy: y, r: 5.5, fill: p.cold })]);
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    // a figure lying in shade would be ideal; an upright outline reads more clearly at this size
    h("circle", { cx, cy: 34, r: 15, fill: p.fill, stroke: p.ink, strokeWidth: 2.2 }),
    h("path", { d: `M${cx - 9} 52h18l22 12l12 50l-11 4l-13 -36v38l6 62h-17l-8 -52l-8 52h-17l6 -62v-38l-13 36l-11 -4l12 -50z`, fill: p.fill, stroke: p.ink, strokeWidth: 2.2, strokeLinejoin: "round" }),
    spot(cx, 22),
    spot(cx, 52),
    spot(cx - 22, 74),
    spot(cx + 22, 74),
    spot(cx, 124),
    // sun and shade cue
    h("circle", { cx: 262, cy: 40, r: 13, fill: p.warm }),
    h("path", { d: "M262 14v8M262 58v8M236 40h8M280 40h8M244 22l6 6M274 52l6 6M280 22l-6 6M250 52l-6 6", stroke: p.warm, strokeWidth: 2.4, strokeLinecap: "round" }),
    h("path", { d: "M206 112h96M206 112c10 -30 86 -30 96 0", stroke: p.ink, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" }),
    h("path", { d: "M254 112v54", stroke: p.ink, strokeWidth: 2.2, strokeLinecap: "round" }),
    arrow("M252 70V92M245 86l7 8l7 -8", p.go, false, 2.4),
  ];
  return {
    id: "cooling-points",
    title: "Suspected heat stroke: cool fast",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: a figure with markers on the head, neck, both armpits and the groin, beside a sun with an arrow down into shade.",
    captions: ["Call 911 first. Confusion, slurred speech, collapse or a seizure in the heat is an emergency.", "Move the person to shade or a cool place and remove outer clothing.", "Cold wet cloths or ice on the head, neck, armpits and groin. Wet the skin and fan it."],
    sourceIds: ["S21"],
  };
}

/** A life jacket that fits does not ride up. [S27] */
export function lifeJacketDiagram(p: DiagramPalette): Diagram {
  const fig = (cx: number, rise: number, ok: boolean): VNode[] => [
    h("circle", { cx, cy: 46, r: 16, fill: p.fill, stroke: p.ink, strokeWidth: 2.2 }),
    h("path", { d: `M${cx - 30} 178V96c0 -14 12 -22 30 -22s30 8 30 22v82z`, fill: p.fill, stroke: p.ink, strokeWidth: 2.2 }),
    h("path", { d: `M${cx - 26} ${92 - rise}c0 -10 8 -14 14 -14v${72}h-14zM${cx + 26} ${92 - rise}c0 -10 -8 -14 -14 -14v${72}h14z`, fill: ok ? p.go : p.stop, opacity: 0.9 }),
    h("path", { d: `M${cx - 26} ${116 - rise}h14M${cx + 12} ${116 - rise}h14M${cx - 26} ${134 - rise}h14M${cx + 12} ${134 - rise}h14`, stroke: p.paper, strokeWidth: 2.4 }),
    h("path", { d: `M${cx - 40} 62h80`, stroke: p.ink, strokeWidth: 1.6, strokeDasharray: "3 5", strokeLinecap: "round" }),
    tick(cx + 44, 34, ok, p),
  ];
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    ...fig(86, 0, true),
    ...fig(230, 24, false),
    arrow("M196 150V118M189 126l7 -9l7 9", p.stop, false, 2.4),
    arrow("M264 150V118M257 126l7 -9l7 9", p.stop, false, 2.4),
  ];
  return {
    id: "life-jacket",
    title: "Life jacket: worn, and snug",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: two figures. On the left a life jacket sits below the chin line. On the right, lifted at the shoulders, it rides up over the chin and ears.",
    captions: ["Wear it whenever you're underway. Stowed, it does nothing.", "Check the label for your weight and chest size.", "Have someone lift it at the shoulders: it should not ride up past your chin or ears."],
    sourceIds: ["S27", "S28"],
  };
}

/** Air temperature is not water temperature. [S28] */
export function coldWaterDiagram(p: DiagramPalette, airText: string, waterText: string): Diagram {
  const thermo = (x: number, level: number, color: string): VNode[] => [
    h("path", { d: `M${x - 8} 122V40a8 8 0 0 1 16 0v82a16 16 0 1 1 -16 0z`, fill: p.paper, stroke: p.ink, strokeWidth: 2.2 }),
    h("path", { d: `M${x} 136V${124 - level * 78}`, stroke: color, strokeWidth: 7, strokeLinecap: "round" }),
    h("circle", { cx: x, cy: 136, r: 9, fill: color }),
  ];
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    ...thermo(92, 0.82, p.warm),
    ...thermo(228, 0.24, p.cold),
    h("circle", { cx: 50, cy: 50, r: 10, fill: p.warm }),
    h("path", { d: "M252 60c8 0 9 -7 17 -7s9 7 17 7M252 74c8 0 9 -7 17 -7s9 7 17 7", stroke: p.cold, strokeWidth: 2.6, fill: "none", strokeLinecap: "round" }),
    h("path", { d: "M146 92h28M146 104h28M168 82l-14 32", stroke: p.stop, strokeWidth: 3, strokeLinecap: "round" }),
    text({ x: 92, y: 180, textAnchor: "middle", fontSize: 15, fontWeight: 700, fill: p.ink }, airText),
    text({ x: 228, y: 180, textAnchor: "middle", fontSize: 15, fontWeight: 700, fill: p.ink }, waterText),
  ];
  return {
    id: "cold-water",
    title: "Warm air is not warm water",
    width: W,
    height: H,
    nodes,
    alt: `Diagram: two thermometers. The air reads ${airText}; the water reads ${waterText}. A not-equal sign sits between them.`,
    captions: ["Cold shock can be as severe at 50–60°F as near freezing.", "The first minutes are the danger: gasping and loss of breath control.", "Wear a life jacket and dress for the water, whatever the air feels like."],
    sourceIds: ["S28"],
  };
}

/** A bearing is a direction, not a route. */
export function bearingDiagram(p: DiagramPalette): Diagram {
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    // contour lines bunching into a cliff band
    h("path", { d: "M20 40c60 -20 120 30 180 6s70 -20 100 -6M20 66c60 -18 120 30 180 8s70 -18 100 -6M118 196c10 -40 30 -70 28 -110M134 196c10 -40 30 -70 28 -112M150 196c10 -40 30 -70 28 -114", stroke: p.soft, strokeWidth: 1.6, fill: "none", strokeLinecap: "round" }),
    h("path", { d: "M126 196c10 -40 30 -70 28 -112", stroke: p.stop, strokeWidth: 5, fill: "none", strokeLinecap: "round", opacity: 0.35 }),
    // river
    h("path", { d: "M208 0c-10 40 20 60 10 100s-30 60 -20 100", stroke: p.water, strokeWidth: 9, fill: "none", strokeLinecap: "round" }),
    // straight bearing, crossing both
    arrow("M48 150L270 60", p.stop, true, 3),
    // the actual trail
    arrow("M48 150c10 -40 40 -70 80 -80s70 -30 90 -34s34 0 52 24", p.go, false, 3),
    h("path", { d: "M196 34h28", stroke: p.ink, strokeWidth: 4, strokeLinecap: "round" }),
    h("circle", { cx: 48, cy: 150, r: 7, fill: p.ink }),
    h("path", { d: "M270 60m-8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0", fill: p.paper, stroke: p.ink, strokeWidth: 2.6 }),
    tick(150, 132, false, p),
    tick(120, 52, true, p),
  ];
  return {
    id: "bearing",
    title: "A bearing is not a route",
    width: W,
    height: H,
    nodes,
    alt: "Map sketch: a straight dashed line from you to a waypoint crosses a cliff band and a river. The actual trail curves around the cliff and crosses the river at a bridge.",
    captions: ["The arrow shows direction only. The terrain between you and the waypoint is not assessed.", "It may cross cliffs, rivers, closures or private land.", "Follow a mapped route. Don't shortcut down drainages or steep ground."],
    sourceIds: ["S23"],
  };
}

/** Three blasts, pause, three blasts. [S51] */
export function whistleDiagram(p: DiagramPalette): Diagram {
  const bar = (x: number) => h("rect", { x, y: 78, width: 26, height: 44, rx: 8, fill: p.go });
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    bar(22),
    bar(58),
    bar(94),
    h("path", { d: "M138 100h44", stroke: p.soft, strokeWidth: 3, strokeDasharray: "3 8", strokeLinecap: "round" }),
    bar(200),
    bar(236),
    bar(272),
    text({ x: 71, y: 152, textAnchor: "middle", fontSize: 14, fontWeight: 700, fill: p.ink }, "3 blasts"),
    text({ x: 160, y: 152, textAnchor: "middle", fontSize: 14, fill: p.ink }, "pause"),
    text({ x: 249, y: 152, textAnchor: "middle", fontSize: 14, fontWeight: 700, fill: p.ink }, "3 blasts"),
    h("path", { d: "M36 40h30a13 13 0 1 1 -11 20l-19 -10z", fill: "none", stroke: p.ink, strokeWidth: 2.4, strokeLinejoin: "round" }),
    h("path", { d: "M94 36c6 6 6 16 0 22M104 30c10 10 10 24 0 34", stroke: p.ink, strokeWidth: 2.2, fill: "none", strokeLinecap: "round" }),
  ];
  return {
    id: "whistle",
    title: "Signal for help",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: three bars, a pause, then three more bars, under a whistle.",
    captions: ["Three blasts, pause, three again. Three of anything means distress.", "A whistle carries farther than shouting and needs no battery.", "Stay where you are once you've signaled, unless the spot is dangerous."],
    sourceIds: ["S51"],
  };
}

/** The 15-15 loop for a low glucose reading. [S17] */
export function fifteenDiagram(p: DiagramPalette, lowText: string): Diagram {
  const node = (x: number, big: string, small: string, color: string): VNode =>
    h("g", {}, [h("circle", { cx: x, cy: 88, r: 38, fill: color, opacity: 0.16 }), h("circle", { cx: x, cy: 88, r: 38, fill: "none", stroke: color, strokeWidth: 2.6 }), text({ x, y: 86, textAnchor: "middle", fontSize: 19, fontWeight: 700, fill: p.ink }, big), text({ x, y: 104, textAnchor: "middle", fontSize: 11.5, fill: p.ink }, small)]);
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    node(56, "15 g", "fast carbs", p.warm),
    node(160, "15 min", "wait", p.soft),
    node(264, "Check", "again", p.go),
    arrow("M98 88h20M111 81l8 7l-8 7", p.ink, false, 2.4),
    arrow("M202 88h20M215 81l8 7l-8 7", p.ink, false, 2.4),
    arrow("M264 132c0 34 -208 34 -208 2M49 142l7 -9l8 8", p.ink, true, 2.4),
    text({ x: 160, y: 180, textAnchor: "middle", fontSize: 12.5, fill: p.ink }, `Still below ${lowText}? Go around again.`),
  ];
  return {
    id: "fifteen",
    title: "Low reading: the 15-15 steps",
    width: W,
    height: H,
    nodes,
    alt: `Diagram: a loop of three steps: 15 grams of fast carbohydrate, wait 15 minutes, check again; repeat while still below ${lowText}.`,
    captions: ["Your own care plan comes first.", "Only for someone awake and able to swallow. Otherwise call 911.", "Afterward, eat a snack or meal. Children often need less than 15 grams."],
    sourceIds: ["S17", "S16"],
  };
}

/** Three layers, each doing a different job. */
export function layersDiagram(p: DiagramPalette): Diagram {
  const garment = (x: number, color: string, hood: boolean, zip: boolean): VNode[] => [
    h("path", { d: `M${x - 18} 62l-24 12l-8 40l14 4l6 -26v70h60v-70l6 26l14 -4l-8 -40l-24 -12c-2 8 -9 12 -18 12s-16 -4 -18 -12z`, fill: color, opacity: 0.22, stroke: color, strokeWidth: 2.6, strokeLinejoin: "round" }),
    ...(hood ? [h("path", { d: `M${x - 18} 62c0 -18 8 -26 18 -26s18 8 18 26`, fill: "none", stroke: color, strokeWidth: 2.6 })] : []),
    ...(zip ? [h("path", { d: `M${x} 74v88`, stroke: color, strokeWidth: 2.2, strokeDasharray: "2 5", strokeLinecap: "round" })] : []),
  ];
  const nodes: VNode[] = [
    h("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: p.paper }),
    ...garment(58, p.cold, false, false),
    ...garment(160, p.warm, false, true),
    ...garment(262, p.go, true, true),
    badge(58, 182, "1", p.cold, p.paper),
    badge(160, 182, "2", p.warm, p.paper),
    badge(262, 182, "3", p.go, p.paper),
    h("path", { d: "M106 110h10M208 110h10", stroke: p.ink, strokeWidth: 2.4, strokeLinecap: "round" }),
    h("path", { d: "M111 105v10M213 105v10", stroke: p.ink, strokeWidth: 2.4, strokeLinecap: "round" }),
  ];
  return {
    id: "layers",
    title: "Three layers, three jobs",
    width: W,
    height: H,
    nodes,
    alt: "Diagram: three garments side by side: a base layer, an insulating layer with a zip, and a hooded shell.",
    captions: ["Base: moves sweat off your skin.", "Insulation: holds warmth. Take it off before you overheat.", "Shell: stops wind and rain. A warm coat is not a rain shell."],
    sourceIds: ["S13"],
  };
}

/** Palettes for the two themes. */
export const DIAGRAM_DARK: DiagramPalette = { ink: "#F2EFE6", soft: "#7C8FA0", fill: "#1C3345", paper: "#12283A", water: "#2A7F8C", waterDeep: "#17505E", sand: "#8C7A5C", go: "#5CC4B0", stop: "#F07D6B", warm: "#F2B760", cold: "#8CC6E8" };
export const DIAGRAM_LIGHT: DiagramPalette = { ink: "#0B1726", soft: "#8A98A6", fill: "#E4E9E6", paper: "#FFFFFF", water: "#8CC9CF", waterDeep: "#3F97A0", sand: "#E3D2AE", go: "#176B6A", stop: "#B53730", warm: "#C9811A", cold: "#2F7FB5" };
