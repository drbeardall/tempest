import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { Icon } from "./art";
import type { SceneKey } from "./core";
import { Fade, T } from "./kit";
import { SceneArtwork } from "./SceneArtwork";
import { useStore } from "./store";

/** Compact illustrated headers and expandable details keep the reference composition intact. */
export function PhotoHeading({ scene, title, subtitle, height = 166, children, icon }: { scene: SceneKey; title: string; subtitle?: string; height?: number; children?: ReactNode; icon?: string }) {
  return <View style={{ minHeight: height, borderRadius: 13, overflow: "hidden", justifyContent: "flex-end", backgroundColor: "#08202B" }}>
    <SceneArtwork scene={scene} />
    <Fade from="rgba(3,17,25,0.04)" to="rgba(3,17,25,0.92)" start={0.15} />
    <View style={{ padding: 14, gap: 3 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>{icon ? <Icon name={icon} size={33} color="#62D8CA" /> : null}<T v="title" color="#FFFFFF" style={{ flex: 1, fontSize: 25, lineHeight: 31 }}>{title}</T></View>
      {subtitle ? <T v="small" color="#E6EFEB">{subtitle}</T> : null}
      {children}
    </View>
  </View>;
}

export function Disclosure({ title, icon = "chevron-down", children, initiallyOpen = false }: { title: string; icon?: string; children: ReactNode; initiallyOpen?: boolean }) {
  const { c } = useStore();
  const [expanded, setExpanded] = useState(initiallyOpen);
  return <View style={{ borderRadius: 12, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card, overflow: "hidden" }}>
    <Pressable onPress={() => setExpanded(!expanded)} accessibilityRole="button" accessibilityState={{ expanded }} accessibilityLabel={title} style={{ minHeight: 50, paddingHorizontal: 13, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Icon name={icon} size={22} color={c.gold} />
      <T v="strong" style={{ flex: 1 }}>{title}</T>
      <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={c.ink2} />
    </Pressable>
    {expanded ? <View style={{ padding: 10, paddingTop: 0, gap: 10 }}>{children}</View> : null}
  </View>;
}

export function ScreenTitle({ title, sub, icon }: { title: string; sub?: string; icon: string }) {
  const { c } = useStore();
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
    <Icon name={icon} size={31} color={c.accent} />
    <View style={{ flex: 1, gap: 2 }}><T v="title" style={{ fontSize: 24, lineHeight: 29 }}>{title}</T>{sub ? <T v="small">{sub}</T> : null}</View>
  </View>;
}
