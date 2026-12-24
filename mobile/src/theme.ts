/** Design tokens for the phone app. The same palette and type roles as the web app (ui/veyentra.css). */
export interface Palette {
  bg: string;
  surface: string;
  surface2: string;
  line: string;
  line2: string;
  ink: string;
  ink2: string;
  ink3: string;
  accent: string;
  accentBg: string;
  onAccent: string;
  sun: string;
  rain: string;
  danger: string;
  dangerBg: string;
  dangerSolid: string;
  caution: string;
  cautionBg: string;
  notice: string;
  noticeBg: string;
  unknown: string;
  unknownBg: string;
  /** A card's fill, its lit edge, and the gold used for the thing you picked. */
  card: string;
  cardLine: string;
  gold: string;
  gold2: string;
  hue: Record<Hue, string>;
  /** What a hue is mixed into for the large action tiles. */
  actBase: string;
}

export type Hue = "teal" | "gold" | "coral" | "green" | "violet" | "blue";

export const DARK: Palette = {
  bg: "#06131D",
  surface: "#10293A",
  surface2: "#183A4D",
  line: "rgba(164,224,228,0.14)",
  line2: "rgba(164,224,228,0.32)",
  ink: "#F6F3EA",
  ink2: "#C6D6DB",
  ink3: "#94AAB2",
  accent: "#62D8CA",
  accentBg: "#14807C",
  onAccent: "#FFFFFF",
  sun: "#F2B760",
  rain: "#7CC4F2",
  danger: "#FF9A86",
  dangerBg: "rgba(255,122,100,0.14)",
  dangerSolid: "#C8402F",
  caution: "#F6C06A",
  cautionBg: "rgba(242,183,96,0.14)",
  notice: "#62D8CA",
  noticeBg: "rgba(98,216,202,0.12)",
  unknown: "#AEBDC6",
  unknownBg: "rgba(174,189,198,0.10)",
  card: "rgba(20,56,70,0.80)",
  cardLine: "rgba(126,234,224,0.36)",
  gold: "#F2B760",
  gold2: "#FFD98A",
  hue: { teal: "#62D8CA", gold: "#F2B760", coral: "#FF8F78", green: "#74DE9C", violet: "#C6A8FF", blue: "#80C8F4" },
  actBase: "#0A2231",
};

export const LIGHT: Palette = {
  bg: "#F3F1E9",
  surface: "#FFFFFF",
  surface2: "#ECEAE0",
  line: "rgba(11,23,38,0.11)",
  line2: "rgba(11,23,38,0.24)",
  ink: "#0B1726",
  ink2: "#3F4D5C",
  ink3: "#5F6B77",
  accent: "#12706C",
  accentBg: "#176B6A",
  onAccent: "#FFFFFF",
  sun: "#B46F12",
  rain: "#2F7AA6",
  danger: "#B53730",
  dangerBg: "#F8E6E2",
  dangerSolid: "#B53730",
  caution: "#8A4D00",
  cautionBg: "#FAEED6",
  notice: "#12706C",
  noticeBg: "#E1EFED",
  unknown: "#53606D",
  unknownBg: "#ECEAE2",
  card: "#FFFFFF",
  cardLine: "rgba(11,23,38,0.10)",
  gold: "#A4640A",
  gold2: "#8A5206",
  hue: { teal: "#12706C", gold: "#A4640A", coral: "#B8402F", green: "#1E7A45", violet: "#6A45B8", blue: "#1F6FA8" },
  actBase: "#FFFFFF",
};

/** `a` at the given opacity, for tints of a hue on any background. */
export function tint(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((x) => x + x).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

export const FONT = {
  display: "Marcellus_400Regular",
  ui: "Inter_400Regular",
  medium: "Inter_500Medium",
  semi: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  /** Headlines and figures, as the design boards specify. */
  head: "Sora_700Bold",
  headSemi: "Sora_600SemiBold",
} as const;

export type Tone = "neutral" | "notice" | "caution" | "danger" | "unknown";

export function toneColors(c: Palette, tone: Tone): { fg: string; bg: string } {
  switch (tone) {
    case "notice":
      return { fg: c.notice, bg: c.noticeBg };
    case "caution":
      return { fg: c.caution, bg: c.cautionBg };
    case "danger":
      return { fg: c.danger, bg: c.dangerBg };
    case "unknown":
      return { fg: c.unknown, bg: c.unknownBg };
    default:
      return { fg: c.ink2, bg: c.surface2 };
  }
}
