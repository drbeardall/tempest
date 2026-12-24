import React, { createContext, useContext, type PropsWithChildren } from "react";
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View, type KeyboardTypeOptions, type StyleProp, type TextStyle, type ViewStyle } from "react-native";

export const NIGHT = { background: "#071922", surface: "#102A35", elevated: "#153744", text: "#F4F6F3", muted: "#BBCDD2", line: "#2C4A55", teal: "#8BE5D3", gold: "#F4C886", danger: "#FFB4A8", dangerBg: "#42292C", caution: "#F1CA87", cautionBg: "#3F3322", button: "#B7EBDE", buttonText: "#102C31" };
export const DAY = { background: "#F4F3ED", surface: "#FFFFFF", elevated: "#E7EDEA", text: "#102C31", muted: "#4F656A", line: "#CBD7D6", teal: "#145F5B", gold: "#76501C", danger: "#912C23", dangerBg: "#FFEBE7", caution: "#705010", cautionBg: "#FBF0D8", button: "#174F4F", buttonText: "#FFFFFF" };
export type Palette = typeof NIGHT;
export const ThemeContext = createContext<Palette>(NIGHT);
export const usePalette = () => useContext(ThemeContext);
export const serif = Platform.select({ ios: "Georgia", android: "serif", default: "Georgia" });

export function Copy({ children, muted = false, small = false, style }: PropsWithChildren<{ muted?: boolean; small?: boolean; style?: StyleProp<TextStyle> }>) {
  const p = usePalette();
  return <Text style={[{ color: muted ? p.muted : p.text, fontSize: small ? 13 : 16, lineHeight: small ? 20 : 25 }, style]}>{children}</Text>;
}
export function Eyebrow({ children }: PropsWithChildren) { const p = usePalette(); return <Text style={{ color: p.teal, fontSize: 11, lineHeight: 18, fontWeight: "700", letterSpacing: 1.7 }}>{children}</Text>; }
export function Heading({ children, subtitle }: PropsWithChildren<{ subtitle?: string }>) {
  const p = usePalette();
  return <View style={{ gap: 6, marginBottom: 9 }}><Text accessibilityRole="header" style={{ color: p.text, fontFamily: serif, fontSize: 32, lineHeight: 39 }}>{children}</Text>{subtitle && <Copy muted>{subtitle}</Copy>}</View>;
}
export function Panel({ children, style, tone }: PropsWithChildren<{ style?: StyleProp<ViewStyle>; tone?: "danger" | "caution" }>) {
  const p = usePalette();
  return <View style={[{ backgroundColor: tone === "danger" ? p.dangerBg : tone === "caution" ? p.cautionBg : p.surface, borderColor: tone === "danger" ? p.danger : tone === "caution" ? p.caution : p.line, borderWidth: 1, borderRadius: 20, padding: 20, gap: 12 }, style]}>{children}</View>;
}
export function Button({ children, onPress, secondary = false, danger = false, disabled = false, busy = false, accessibilityLabel }: PropsWithChildren<{ onPress: () => void; secondary?: boolean; danger?: boolean; disabled?: boolean; busy?: boolean; accessibilityLabel?: string }>) {
  const p = usePalette();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress} style={({ pressed }) => [{ minHeight: 48, paddingHorizontal: 16, paddingVertical: 13, borderRadius: 13, borderWidth: secondary ? 1 : 0, borderColor: p.line, alignItems: "center", justifyContent: "center", flexDirection: "row", gap: 9, opacity: disabled || busy ? .5 : pressed ? .75 : 1, backgroundColor: danger ? p.dangerBg : secondary ? "transparent" : p.button }]}>{busy && <ActivityIndicator color={p.teal} />}<Text style={{ color: danger ? p.danger : secondary ? p.text : p.buttonText, fontSize: 15, fontWeight: "700", textAlign: "center" }}>{children}</Text></Pressable>;
}
export function Pill({ children, active = false, onPress }: PropsWithChildren<{ active?: boolean; onPress?: () => void }>) {
  const p = usePalette();
  return <Pressable accessibilityRole={onPress ? "button" : "text"} accessibilityState={onPress ? { selected: active } : undefined} onPress={onPress} disabled={!onPress} style={{ minHeight: 48, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: active ? p.button : p.elevated, borderWidth: 1, borderColor: active ? p.button : p.line }}><Text style={{ color: active ? p.buttonText : p.text, fontSize: 13, fontWeight: "600" }}>{children}</Text></Pressable>;
}
export function Field({ label, value, onChange, placeholder, numeric = false, multiline = false, helper }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string; numeric?: boolean; multiline?: boolean; helper?: string }) {
  const p = usePalette();
  return <View style={{ flex: 1, minWidth: 110, gap: 6 }}><Text style={{ color: p.muted, fontSize: 13, fontWeight: "600" }}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={p.muted} keyboardType={numeric ? "decimal-pad" as KeyboardTypeOptions : "default"} multiline={multiline} maxLength={multiline ? 1000 : 100} autoCapitalize={numeric ? "none" : "sentences"} style={{ backgroundColor: p.background, borderColor: p.line, borderWidth: 1, borderRadius: 12, padding: 13, minHeight: multiline ? 90 : 48, color: p.text, fontSize: 16, textAlignVertical: multiline ? "top" : "center" }} />{helper && <Copy muted small>{helper}</Copy>}</View>;
}
export function Check({ label, detail, checked, onPress }: { label: string; detail?: string; checked: boolean; onPress: () => void }) {
  const p = usePalette();
  return <Pressable onPress={onPress} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={label} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", minHeight: 48, paddingVertical: 7 }}><View style={{ width: 25, height: 25, borderRadius: 7, borderWidth: 1, borderColor: checked ? p.teal : p.muted, alignItems: "center", justifyContent: "center", backgroundColor: checked ? p.button : "transparent" }}><Text style={{ color: p.buttonText, fontWeight: "700" }}>{checked ? "✓" : ""}</Text></View><View style={{ flex: 1, gap: 2 }}><Copy>{label}</Copy>{detail && <Copy muted small>{detail}</Copy>}</View></Pressable>;
}
export const common = StyleSheet.create({ row: { flexDirection: "row", flexWrap: "wrap", gap: 10 }, stack: { gap: 16 }, metrics: { flexDirection: "row", flexWrap: "wrap", gap: 12 }, metric: { flex: 1, minWidth: 85, gap: 4 }, divider: { height: 1, marginVertical: 4 } });
