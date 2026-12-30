/** Building blocks for the phone app: the same vocabulary as the web kit, in React Native. */
import { useId, useState } from "react";
import type { ReactNode } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { Art, Icon } from "./art";
import { ACTION_LABEL, SCENE_ALT, evidence } from "./core";
import type { Action, Diagram, SceneKey } from "./core";
import { PIECES, SCENES } from "./scenes";
import type { PieceKey } from "./scenes";
import { useStore } from "./store";
import { FONT, tint, toneColors } from "./theme";
import type { Hue, Palette, Tone } from "./theme";

export const ACTION_TONE: Record<Action, Tone> = {
  none: "neutral",
  prepare: "notice",
  "cannot-assess": "unknown",
  "extra-caution": "caution",
  "change-time-or-route": "caution",
  avoid: "danger",
  "stop-and-assess": "danger",
  "urgent-help": "danger",
  emergency: "danger",
};
const ACTION_ICON: Record<Action, string> = {
  none: "check",
  prepare: "bag",
  "cannot-assess": "info",
  "extra-caution": "alert",
  "change-time-or-route": "clock",
  avoid: "close",
  "stop-and-assess": "hand",
  "urgent-help": "phone",
  emergency: "phone",
};

type Variant = "body" | "small" | "hint" | "strong" | "h2" | "h3" | "title" | "lead" | "label";

/** Text in the app's type roles. Sizes follow the in-app text-size setting and the system's. */
export function T({ v = "body", color, style, children, numberOfLines }: { v?: Variant; color?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number }) {
  const { c, scale } = useStore();
  const base: Record<Variant, TextStyle> = {
    body: { fontFamily: FONT.ui, fontSize: 15, lineHeight: 22, color: c.ink },
    small: { fontFamily: FONT.ui, fontSize: 14, lineHeight: 20, color: c.ink2 },
    hint: { fontFamily: FONT.ui, fontSize: 13, lineHeight: 18, color: c.ink3 },
    strong: { fontFamily: FONT.semi, fontSize: 15, lineHeight: 21, color: c.ink },
    h2: { fontFamily: FONT.headSemi, fontSize: 18.5, lineHeight: 24, letterSpacing: -0.2, color: c.ink },
    h3: { fontFamily: FONT.semi, fontSize: 15, lineHeight: 20, color: c.ink },
    title: { fontFamily: FONT.head, fontSize: 22.5, lineHeight: 28, letterSpacing: -0.3, color: c.ink },
    lead: { fontFamily: FONT.ui, fontSize: 15, lineHeight: 22, color: c.ink2 },
    label: { fontFamily: FONT.semi, fontSize: 13, lineHeight: 17, color: c.ink3 },
  };
  const b = base[v];
  return (
    <Text numberOfLines={numberOfLines} style={[b, { fontSize: (b.fontSize ?? 15) * scale, lineHeight: (b.lineHeight ?? 22) * scale }, color ? { color } : null, style]}>
      {children}
    </Text>
  );
}

export function Tag({ tone, icon, children }: { tone: Tone; icon?: string; children: ReactNode }) {
  const { c, scale } = useStore();
  const t = toneColors(c, tone);
  return (
    <View style={[styles.tag, { backgroundColor: t.bg }]}>
      {icon ? <Icon name={icon} size={14} color={t.fg} /> : null}
      <Text style={{ fontFamily: FONT.semi, fontSize: 12.5 * scale, color: t.fg, flexShrink: 1 }}>{children}</Text>
    </View>
  );
}

export function ActionTag({ action, short }: { action: Action; short?: string }) {
  return (
    <Tag tone={ACTION_TONE[action]} icon={ACTION_ICON[action]}>
      {short ?? ACTION_LABEL[action]}
    </Tag>
  );
}

/** The look of a card: a deep teal fill with a lit edge and a soft shadow. */
export function cardStyle(c: Palette): ViewStyle {
  return { backgroundColor: c.card, borderColor: c.cardLine, shadowColor: "#000000", shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 3 };
}

/** Splits "rgba(r,g,b,a)" into a colour and an opacity: gradient stops take them separately. */
function stop(color: string): { color: string; opacity: number } {
  const m = /^rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)$/.exec(color);
  return m ? { color: `rgb(${m[1]},${m[2]},${m[3]})`, opacity: Number(m[4]) } : { color, opacity: 1 };
}

/**
 * A vertical fade, drawn with the vector library so no extra native module is needed.
 * It fills its parent unless `style` places it (give position, edges and a height).
 */
export function Fade({ from, to, start = 0, style }: { from: string; to: string; start?: number; style?: StyleProp<ViewStyle> }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const a = stop(from);
  const b = stop(to);
  return (
    <View pointerEvents="none" style={style ?? StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 1 1">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset={start} stopColor={a.color} stopOpacity={a.opacity} />
            <Stop offset={1} stopColor={b.color} stopOpacity={b.opacity} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={1} height={1} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

/** An icon in a small lit square. */
/**
 * The owner's own gold line icons, lifted from the design boards, stand in for the drawn icon of the
 * same thing. They are gold on clear, so they are used on the dark theme only.
 */
const GLYPHS: Record<string, PieceKey> = {
  coat: "glyph-coat",
  umbrella: "glyph-umbrella",
  sunglasses: "glyph-sunglasses",
  bottle: "glyph-bottle",
  compass: "glyph-compass",
  "life-jacket": "glyph-lifejacket",
};

/** One of the small pieces of board art: a badge, a painted item or a line glyph. Decoration beside its label. */
export function Piece({ name, size }: { name: PieceKey; size: number }) {
  // eslint-disable-next-line jsx-a11y/alt-text -- decoration: the label beside it says what it is
  return <Image source={PIECES[name]} resizeMode="contain" accessible={false} importantForAccessibility="no" style={{ width: size, height: size }} />;
}

export function IconTile({ icon, hue = "teal", size = 22, box = 42, off = false }: { icon: string; hue?: Hue; size?: number; box?: number; off?: boolean }) {
  const { c, dark } = useStore();
  const h = off ? c.ink3 : c.hue[hue];
  const art = dark && hue !== "coral" && !off ? GLYPHS[icon] : undefined;
  return (
    <View style={{ width: box, height: box, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: off ? "transparent" : tint(h, 0.16), borderWidth: 1, borderColor: off ? c.line2 : tint(h, 0.48) }}>
      {art ? <Piece name={art} size={Math.round(box * 0.72)} /> : <Icon name={icon} size={size} color={h} />}
    </View>
  );
}

/** One reading at a glance. A missing reading is shown as missing, in the unknown tone. */
export function Tile({ icon, label, value, sub, tone, hue = "teal", onPress }: { icon: string; label: string; value: string; sub?: string; tone?: Tone; hue?: Hue; onPress?: () => void }) {
  const { c } = useStore();
  const h = tone === "unknown" ? c.ink3 : c.hue[hue];
  const valueColor = tone ? toneColors(c, tone).fg : c.hue[hue];
  const body = (
    <View style={[{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 13, paddingHorizontal: 5, borderRadius: 14, borderWidth: 1 }, cardStyle(c)]}>
      <Icon name={icon} size={24} color={h} />
      <T v="small" color={c.ink2} style={{ fontFamily: FONT.semi, fontSize: 12.5, lineHeight: 17, textAlign: "center" }}>
        {label}
      </T>
      <T v="strong" color={valueColor} style={{ fontFamily: FONT.head, fontSize: 16, lineHeight: 21, textAlign: "center" }}>
        {value}
      </T>
      {sub ? (
        <T v="hint" style={{ fontSize: 12, lineHeight: 16, textAlign: "center" }}>
          {sub}
        </T>
      ) : null}
    </View>
  );
  const a11y = `${label}: ${value}${sub ? `, ${sub}` : ""}`;
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={a11y} style={{ flex: 1 }}>
      {body}
    </Pressable>
  ) : (
    <View accessible accessibilityLabel={a11y} style={{ flex: 1 }}>
      {body}
    </View>
  );
}

/** A large coloured button for one of the things people come here to do. */
export function ActionTile({ icon, badge, label, sub, hue, onPress }: { icon: string; badge?: PieceKey; label: string; sub?: string; hue: Hue; onPress: () => void }) {
  const { c } = useStore();
  const h = c.hue[hue];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={sub ? `${label}: ${sub}` : label} style={{ flex: 1, alignItems: "center", gap: 4, paddingVertical: 15, paddingHorizontal: 5, borderRadius: 14, borderWidth: 1, borderColor: tint(h, 0.55), backgroundColor: c.actBase, overflow: "hidden" }}>
      <Fade from={tint(h, 0.3)} to={tint(h, 0.07)} />
      {badge ? <Piece name={badge} size={52} /> : <Icon name={icon} size={28} color={h} />}
      <T v="strong" style={{ fontSize: 13.5, lineHeight: 17, textAlign: "center" }}>
        {label}
      </T>
      {sub ? (
        <T v="hint" color={c.ink2} style={{ fontSize: 12, lineHeight: 16, textAlign: "center" }}>
          {sub}
        </T>
      ) : null}
    </Pressable>
  );
}

/** A choice shown as one of the owner's pictures with its name on it. */
export function PicCard({ scene, title, detail, on, onLabel, onPress }: { scene: SceneKey; title: string; detail: string; on?: boolean; onLabel?: string; onPress: () => void }) {
  const { c } = useStore();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: Boolean(on) }} accessibilityLabel={`${title}. ${detail}${on && onLabel ? `. ${onLabel}` : ""}`} style={{ height: 116, borderRadius: 16, borderWidth: on ? 2 : 1, borderColor: on ? c.gold : c.cardLine, overflow: "hidden", justifyContent: "flex-end" }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- decoration: the card's label names the choice */}
      <Image source={SCENES[scene]} resizeMode="cover" accessible={false} importantForAccessibility="no" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
      <Fade from="rgba(4,12,20,0.05)" to="rgba(4,12,20,0.8)" start={0.2} />
      <View style={{ padding: 12, gap: 1 }}>
        <Text style={{ fontFamily: FONT.headSemi, fontSize: 16.5, lineHeight: 21, color: "#FFFFFF" }}>{title}</Text>
        <Text style={{ fontFamily: FONT.ui, fontSize: 13.5, lineHeight: 18, color: "#E9F1F5" }}>{detail}</Text>
      </View>
      {on && onLabel ? (
        <View style={{ position: "absolute", top: 9, right: 9, flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, backgroundColor: "#F2B760" }}>
          <Icon name="check" size={13} color="#1C1405" />
          <Text style={{ fontFamily: FONT.bold, fontSize: 12, color: "#1C1405" }}>{onLabel}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

/** The picture and title at the top of a screen. */
export function PageHead({ title, lead, scene, icon, topInset = 0 }: { title: string; lead?: string; scene?: SceneKey; icon?: string; topInset?: number }) {
  const { c } = useStore();
  const on = scene ? "#FFFFFF" : c.ink;
  const shadow = scene ? { textShadowColor: "rgba(3,9,16,0.6)", textShadowRadius: 12, textShadowOffset: { width: 0, height: 1 } } : null;
  return (
    <View style={{ minHeight: scene ? 196 + topInset : 96 + topInset, justifyContent: "flex-end", backgroundColor: scene ? "#0A1826" : "transparent" }}>
      {scene ? (
        <>
          <Image source={SCENES[scene]} resizeMode="cover" alt={SCENE_ALT[scene]} style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
          <Fade from="rgba(4,12,20,0.12)" to="rgba(4,12,20,0.62)" start={0.3} />
        </>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 13, paddingHorizontal: 20, paddingBottom: 16, paddingTop: topInset + 16 }}>
        {icon ? (
          <View style={{ width: 46, height: 46, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: scene ? "rgba(6,19,29,0.62)" : tint(c.gold, 0.16), borderWidth: 1, borderColor: tint(c.gold2, 0.5) }}>
            <Icon name={icon} size={24} color={scene ? "#FFD98A" : c.gold} />
          </View>
        ) : null}
        <View style={{ flex: 1, gap: 3 }}>
          <Text accessibilityRole="header" style={[{ fontFamily: FONT.head, fontSize: 26, lineHeight: 31, letterSpacing: -0.4, color: on }, shadow]}>
            {title}
          </Text>
          {lead ? <Text style={[{ fontFamily: FONT.ui, fontSize: 14.5, lineHeight: 20, color: scene ? "rgba(255,255,255,0.92)" : c.ink2 }, shadow]}>{lead}</Text> : null}
        </View>
      </View>
    </View>
  );
}

/** The icon that goes with a card, found from its title so every screen gets one without asking. */
const SECTION_ICON: [RegExp, string, Hue][] = [
  [/^steps and distance/i, "hike", "gold"],
  [/^what to wear/i, "coat", "gold"],
  [/^best times/i, "clock", "green"],
  [/^conditions/i, "sliders", "teal"],
  [/^the days ahead/i, "today", "blue"],
  [/^what was checked|data sources/i, "check", "teal"],
  [/^the route/i, "hike", "gold"],
  [/^when/i, "clock", "blue"],
  [/^the forecast/i, "partly", "blue"],
  [/^water to carry|^fluids/i, "bottle", "blue"],
  [/^pack/i, "bag", "green"],
  [/^official alerts/i, "alert", "coral"],
  [/^air/i, "lungs", "green"],
  [/^coast/i, "wave", "blue"],
  [/^water quality/i, "drop", "teal"],
  [/^at home/i, "home", "gold"],
  [/^field cards/i, "first-aid", "coral"],
  [/^lost/i, "hand", "coral"],
  [/^where you are/i, "pin", "gold"],
  [/^compass/i, "compass", "gold"],
  [/^direction/i, "navigate", "blue"],
  [/^check in/i, "send", "teal"],
  [/battery/i, "battery", "green"],
  [/railroad/i, "train", "gold"],
  [/signal/i, "map", "teal"],
  [/^how are you feeling/i, "heart", "coral"],
  [/^blood pressure/i, "heart", "coral"],
  [/^glucose/i, "glucose", "violet"],
  [/^ask about/i, "guide", "gold"],
  [/guide will/i, "guard", "teal"],
  [/^appearance/i, "sun", "gold"],
  [/^about you/i, "user", "teal"],
  [/^your data/i, "lock", "green"],
  [/^what this app/i, "info", "blue"],
  [/sources|evidence|rules/i, "book", "teal"],
];

export function Section({ title, aside, lead, children, banner }: { title: string; aside?: ReactNode; lead?: string; children: ReactNode; banner?: SceneKey }) {
  const { c } = useStore();
  const found = SECTION_ICON.find(([re]) => re.test(title));
  return (
    <View style={[styles.section, cardStyle(c)]} accessibilityLabel={title}>
      {banner ? (
        <View style={{ height: 132, marginHorizontal: -17, marginTop: -17, borderTopLeftRadius: 21, borderTopRightRadius: 21, overflow: "hidden" }}>
          <Image source={SCENES[banner]} resizeMode="cover" alt={SCENE_ALT[banner]} style={{ width: "100%", height: "100%" }} />
          <Fade from={tint(c.card, 0)} to={c.card} start={0.45} />
        </View>
      ) : null}
      <View style={styles.sectionHead}>
        {found ? <IconTile icon={found[1]} hue={found[2]} size={20} box={38} /> : null}
        <T v="h2" style={{ flex: 1, minWidth: 140 }}>
          {title}
        </T>
        {aside}
      </View>
      {lead ? <T v="lead">{lead}</T> : null}
      {children}
    </View>
  );
}

export function Row({ icon, title, detail, trailing, onPress, tone, children, first, label }: { icon?: string; title: string; detail?: string; trailing?: ReactNode; onPress?: () => void; tone?: Tone; children?: ReactNode; first?: boolean; label?: string }) {
  const { c } = useStore();
  const t = tone ? toneColors(c, tone) : { fg: c.accent, bg: tint(c.accent, 0.14) };
  const body = (
    <View style={[styles.row, { borderTopColor: c.line, borderTopWidth: first ? 0 : StyleSheet.hairlineWidth }]}>
      {icon ? (
        <View style={[styles.rowIcon, { backgroundColor: t.bg, borderWidth: 1, borderColor: tint(tone && tone !== "neutral" ? t.fg.startsWith("#") ? t.fg : c.accent : c.accent, 0.38) }]}>
          <Icon name={icon} size={22} color={t.fg} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 3 }}>
        {label ? <T v="hint">{label}</T> : null}
        <T v="strong">{title}</T>
        {detail ? <T v="small">{detail}</T> : null}
        {children}
      </View>
      {trailing ? <View style={{ alignSelf: "center" }}>{trailing}</View> : null}
      {onPress ? (
        <View style={{ alignSelf: "center" }}>
          <Icon name="chevron-right" size={18} color={c.ink3} />
        </View>
      ) : null}
    </View>
  );
  return onPress ? (
    <Pressable onPress={onPress} accessibilityRole="button" android_ripple={{ color: c.line }}>
      {body}
    </Pressable>
  ) : (
    body
  );
}

export function Chips<V extends string | number>({ label, options, value, onChange, wrap }: { label: string; options: { value: V; label: string; icon?: string }[]; value: V; onChange: (v: V) => void; wrap?: boolean }) {
  const { c, scale, dark } = useStore();
  const items = options.map((o) => {
    const on = o.value === value;
    return (
      <Pressable
        key={String(o.value)}
        onPress={() => onChange(o.value)}
        accessibilityRole="radio"
        accessibilityState={{ selected: on }}
        accessibilityLabel={`${label}: ${o.label}`}
        style={[styles.chip, { borderColor: on ? tint(c.gold, 0.62) : c.line2, backgroundColor: on ? tint(c.gold, 0.2) : tint(c.surface2, 0.4) }]}
      >
        {o.icon ? <Icon name={o.icon} size={18} color={on ? c.gold2 : c.ink2} /> : null}
        <Text style={{ fontFamily: on ? FONT.semi : FONT.medium, fontSize: 14 * scale, color: on ? (dark ? c.gold2 : c.ink) : c.ink2 }}>{o.label}</Text>
      </Pressable>
    );
  });
  if (wrap) return <View style={styles.chipsWrap}>{items}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
      {items}
    </ScrollView>
  );
}

export function Toggle({ label, detail, value, onChange }: { label: string; detail?: string; value: boolean; onChange: (v: boolean) => void }) {
  const { c } = useStore();
  return (
    <View style={[styles.toggle, { borderTopColor: c.line }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="strong">{label}</T>
        {detail ? <T v="small">{detail}</T> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: c.accentBg, false: c.line2 }} thumbColor="#FFFFFF" accessibilityLabel={label} />
    </View>
  );
}

export function Btn({ children, onPress, kind = "quiet", icon, disabled, full, big, label }: { children: ReactNode; onPress: () => void; kind?: "primary" | "quiet" | "danger"; icon?: string; disabled?: boolean; full?: boolean; big?: boolean; label?: string }) {
  const { c, scale } = useStore();
  const bg = kind === "primary" ? c.accentBg : kind === "danger" ? c.dangerSolid : tint(c.surface2, 0.5);
  const fg = kind === "quiet" ? c.ink : "#FFFFFF";
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      style={[styles.btn, { backgroundColor: bg, borderColor: kind === "quiet" ? c.line2 : kind === "danger" ? "rgba(255,176,160,0.45)" : "rgba(150,240,228,0.36)", opacity: disabled ? 0.5 : 1, alignSelf: full ? "stretch" : "flex-start", minHeight: big ? 58 : 46 }]}
    >
      {icon ? <Icon name={icon} size={big ? 22 : 18} color={fg} /> : null}
      <Text style={{ fontFamily: FONT.semi, fontSize: (big ? 19 : 15) * scale, color: fg }}>{children}</Text>
    </Pressable>
  );
}

export function Callout({ tone, icon, title, children }: { tone: Tone; icon: string; title: string; children?: ReactNode }) {
  const { c } = useStore();
  const t = toneColors(c, tone);
  return (
    <View style={[styles.callout, { backgroundColor: t.bg, borderColor: tone === "neutral" ? c.line : t.fg + "66" }]} accessibilityRole={tone === "danger" ? "alert" : undefined}>
      <Icon name={icon} size={22} color={t.fg} />
      <View style={{ flex: 1, gap: 6 }}>
        <T v="strong">{title}</T>
        {children}
      </View>
    </View>
  );
}

export function KeyValue({ rows }: { rows: { label: string; value: string }[] }) {
  const { c } = useStore();
  return (
    <View>
      {rows.map((r, i) => (
        <View key={r.label} style={[styles.kv, { borderTopColor: c.line, borderTopWidth: i === 0 ? 0 : StyleSheet.hairlineWidth }]}>
          <T v="hint" style={{ width: 116 }}>
            {r.label}
          </T>
          <T v="body" style={{ flex: 1 }}>
            {r.value}
          </T>
        </View>
      ))}
    </View>
  );
}

export function Bullets({ items, ordered, color }: { items: string[]; ordered?: boolean; color?: string }) {
  const { c } = useStore();
  return (
    <View style={{ gap: 7 }}>
      {items.map((s, i) => (
        <View key={s} style={{ flexDirection: "row", gap: 8 }}>
          <T v="strong" color={c.ink3} style={{ width: ordered ? 20 : 10 }}>
            {ordered ? `${i + 1}.` : "•"}
          </T>
          <T v="body" color={color} style={{ flex: 1 }}>
            {s}
          </T>
        </View>
      ))}
    </View>
  );
}

export function Note({ children }: { children: ReactNode }) {
  const { c } = useStore();
  return (
    <View style={{ borderLeftWidth: 2, borderLeftColor: c.line2, paddingLeft: 10 }}>
      <T v="small">{children}</T>
    </View>
  );
}

export function Details({ summary, children }: { summary: string; children: ReactNode }) {
  const { c } = useStore();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.details}>
        <Icon name={open ? "chevron-down" : "chevron-right"} size={16} color={c.accent} />
        <T v="strong" color={c.accent} style={{ flex: 1 }}>
          {summary}
        </T>
      </Pressable>
      {open ? <View style={{ gap: 10, paddingBottom: 12 }}>{children}</View> : null}
    </View>
  );
}

export function NumberField({ label, value, onChangeText, unit, hint }: { label: string; value: string; onChangeText: (v: string) => void; unit?: string; hint?: string }) {
  const { c, scale } = useStore();
  return (
    <View style={{ flex: 1, minWidth: 132, gap: 5 }}>
      <T v="label" color={c.ink2}>
        {label}
      </T>
      <View style={[styles.input, { borderColor: c.line2, backgroundColor: c.surface }]}>
        <TextInput value={value} onChangeText={onChangeText} keyboardType="decimal-pad" accessibilityLabel={unit ? `${label}, ${unit}` : label} placeholderTextColor={c.ink3} style={{ flex: 1, fontFamily: FONT.ui, fontSize: 16 * scale, color: c.ink, paddingVertical: 10 }} />
        {unit ? <T v="hint">{unit}</T> : null}
      </View>
      {hint ? <T v="hint">{hint}</T> : null}
    </View>
  );
}

/** A number field that keeps what was typed and commits only real numbers. Remount (key) to reset it. */
export function Num({ label, initial, onCommit, unit, hint, min = 0, max = 100000 }: { label: string; initial: number | null; onCommit: (n: number | null) => void; unit?: string; hint?: string; min?: number; max?: number }) {
  const [text, setText] = useState(initial == null ? "" : String(initial));
  return (
    <NumberField
      label={label}
      value={text}
      unit={unit}
      hint={hint}
      onChangeText={(v) => {
        setText(v);
        if (v.trim() === "") {
          onCommit(null);
          return;
        }
        const n = Number(v.replace(",", "."));
        if (Number.isFinite(n) && n >= min && n <= max) onCommit(n);
      }}
    />
  );
}

export function Sources({ ids, title = "Where this comes from" }: { ids: string[]; title?: string }) {
  const { open, c } = useStore();
  const known = ids.filter((id) => evidence(id));
  if (!known.length) return null;
  return (
    <Pressable onPress={() => open({ kind: "evidence", ids: known, title })} accessibilityRole="button" style={styles.link}>
      <Icon name="book" size={14} color={c.accent} />
      <T v="strong" color={c.accent} style={{ textDecorationLine: "underline" }}>
        {known.length === 1 ? "Source" : `${known.length} sources`}
      </T>
    </Pressable>
  );
}

export function LinkBtn({ icon, children, onPress }: { icon: string; children: ReactNode; onPress: () => void }) {
  const { c } = useStore();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.link}>
      <Icon name={icon} size={14} color={c.accent} />
      <T v="strong" color={c.accent} style={{ textDecorationLine: "underline" }}>
        {children}
      </T>
    </Pressable>
  );
}

/** A safety diagram with its caption list. The captions say everything the picture does. */
export function Figure({ diagram }: { diagram: Diagram }) {
  const { c } = useStore();
  return (
    <View style={{ gap: 10 }}>
      <View style={{ borderRadius: 12, overflow: "hidden", borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
        <Art picture={diagram} style={{ width: "100%", aspectRatio: diagram.width / diagram.height }} />
      </View>
      <T v="strong">{diagram.title}</T>
      <Bullets items={diagram.captions} ordered color={c.ink2} />
      <Sources ids={diagram.sourceIds} />
    </View>
  );
}

export function Sheet({ title, onClose, tone, children }: { title: string; onClose: () => void; tone?: Tone; children: ReactNode }) {
  const { c } = useStore();
  const insets = useSafeAreaInsets();
  const edge = tone === "danger" ? c.danger : tone === "caution" ? c.caution : c.line;
  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: c.surface }}>
        <View style={[styles.sheetHead, { borderBottomColor: edge, borderBottomWidth: tone ? 2 : StyleSheet.hairlineWidth, paddingTop: 14 }]}>
          <T v="h2" style={{ flex: 1 }}>
            {title}
          </T>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={10} style={styles.iconBtn}>
            <Icon name="close" size={22} color={c.ink} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 28, gap: 14 }}>{children}</ScrollView>
      </View>
    </Modal>
  );
}

export function Stack({ children, gap = 12, style }: { children: ReactNode; gap?: number; style?: StyleProp<ViewStyle> }) {
  return <View style={[{ gap }, style]}>{children}</View>;
}

export function Wrap({ children }: { children: ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{children}</View>;
}

export function BigNumber({ label, value, sub }: { label: string; value: string; sub?: ReactNode }) {
  const { c, scale } = useStore();
  return (
    <View style={{ gap: 2 }}>
      <T v="hint">{label}</T>
      <Text style={{ fontFamily: FONT.semi, fontSize: 48 * scale, lineHeight: 52 * scale, color: c.ink, letterSpacing: -1 }}>{value}</Text>
      {typeof sub === "string" ? <T v="small">{sub}</T> : sub}
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { flexDirection: "row", alignItems: "center", gap: 5, paddingVertical: 3, paddingHorizontal: 9, borderRadius: 999, alignSelf: "flex-start", maxWidth: "100%" },
  section: { gap: 12, padding: 17, borderRadius: 22, borderWidth: 1 },
  sectionHead: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12 },
  row: { flexDirection: "row", gap: 13, paddingVertical: 13, alignItems: "flex-start" },
  rowIcon: { width: 42, height: 42, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 40, paddingHorizontal: 15, borderRadius: 999, borderWidth: 1 },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toggle: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  btn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 18, borderRadius: 999, borderWidth: 1 },
  callout: { flexDirection: "row", gap: 12, padding: 15, borderRadius: 18, borderWidth: 1 },
  kv: { flexDirection: "row", gap: 14, paddingVertical: 9 },
  details: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 46 },
  input: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 46, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1 },
  link: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 30, alignSelf: "flex-start" },
  sheetHead: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22 },
});
