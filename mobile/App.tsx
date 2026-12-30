/** Native interface composed directly from the supplied Veyentra phone boards. */
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Marcellus_400Regular } from "@expo-google-fonts/marcellus/400Regular";
import { Sora_600SemiBold } from "@expo-google-fonts/sora/600SemiBold";
import { Sora_700Bold } from "@expo-google-fonts/sora/700Bold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./src/art";
import type { Saved } from "./src/core";
import { ICON, MARK } from "./src/scenes";
import Guard from "./src/screens/Guard";
import Guide from "./src/screens/Guide";
import Health from "./src/screens/Health";
import Navigate from "./src/screens/Navigate";
import Plan from "./src/screens/Plan";
import Settings from "./src/screens/Settings";
import Today from "./src/screens/Today";
import { Sheets } from "./src/sheets";
import { StoreProvider, loadSaved, useStore } from "./src/store";
import type { Route } from "./src/store";
import { FONT, tint } from "./src/theme";

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: "today", label: "Today", icon: "today" },
  { route: "plan", label: "Explore", icon: "plan" },
  { route: "guard", label: "Guard", icon: "guard" },
  { route: "navigate", label: "Navigate", icon: "compass" },
  { route: "health", label: "Health", icon: "heart" },
];

function Header() {
  const { route, go, open, today, c, dark } = useStore();
  const insets = useSafeAreaInsets();
  const count = today.tray.active.length + today.tray.upcoming.length;
  return <View style={{ paddingTop: insets.top, backgroundColor: c.bg, borderBottomWidth: 1, borderBottomColor: c.line }}>
    <View style={styles.top}>
      <Pressable onPress={() => go("more")} accessibilityRole="button" accessibilityLabel="Menu: settings, your data and sources" style={styles.topBtn}><Icon name="menu" size={22} color={c.ink} /></Pressable>
      <Pressable onPress={() => go("today")} accessibilityRole="button" accessibilityLabel="Veyentra: go to Today" style={styles.wordmark}>
        <Image source={dark ? MARK : ICON} alt="" resizeMode="contain" style={dark ? { width: 45, height: 23 } : { width: 25, height: 25 }} />
        <Text style={{ fontFamily: FONT.display, fontSize: 24, color: c.ink, letterSpacing: 0.2 }}>Veyentra</Text>
      </Pressable>
      <View style={{ flexDirection: "row" }}>
        <Pressable onPress={() => go("guard")} accessibilityRole="button" accessibilityLabel={count ? `${count} official alerts. Open Guard` : "Alerts and advisories: open Guard"} style={styles.topBtn}>
          <Icon name="bell" size={21} color={c.ink} />
          {count ? <View style={styles.badge}><Text style={{ color: "#FFFFFF", fontSize: 10, fontFamily: FONT.bold }}>{count}</Text></View> : null}
        </Pressable>
        <Pressable onPress={() => open({ kind: "help" })} accessibilityRole="button" accessibilityLabel="Emergency help" style={styles.topBtn}><View style={styles.help}><Icon name="help" size={18} color="#FFFFFF" /></View></Pressable>
      </View>
    </View>
    <View accessibilityRole="tablist" style={styles.tabs}>
      {TABS.map((tab) => {
        const on = route === tab.route;
        return <Pressable key={tab.route} onPress={() => go(tab.route)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={tab.label} style={[styles.tab, { backgroundColor: on ? tint(c.gold, 0.16) : "transparent", borderColor: on ? tint(c.gold, 0.55) : "transparent" }]}>
          <Icon name={tab.icon} size={20} color={on ? c.gold2 : c.ink2} />
          <Text style={{ fontFamily: on ? FONT.bold : FONT.medium, fontSize: 12, color: on ? c.gold2 : c.ink2 }}>{tab.label}</Text>
          {on ? <View style={{ position: "absolute", left: 12, right: 12, bottom: 0, height: 3, borderRadius: 2, backgroundColor: c.gold }} /> : null}
        </Pressable>;
      })}
    </View>
  </View>;
}

function Screen() {
  const { route } = useStore();
  switch (route) {
    case "plan": return <Plan />;
    case "guard": return <Guard />;
    case "navigate": return <Navigate />;
    case "health": return <Health />;
    case "guide": return <Guide />;
    case "more": return <Settings />;
    default: return <Today />;
  }
}

function Shell() {
  const { route, c, dark } = useStore();
  const insets = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <StatusBar style={dark ? "light" : "dark"} />
    <View style={{ flex: 1, width: "100%", maxWidth: 720, alignSelf: "center", backgroundColor: c.bg }}>
      <Header />
      <ScrollView key={route} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled"><Screen /></ScrollView>
      <Sheets />
    </View>
  </View>;
}

function Splash() {
  return <View style={{ flex: 1, backgroundColor: "#081726", alignItems: "center", justifyContent: "center", gap: 12 }}>
    <Image source={MARK} alt="" resizeMode="contain" style={{ width: 112, height: 46 }} />
    <Text style={{ color: "#E8EEEA", fontSize: 29, letterSpacing: 2 }}>VEYENTRA</Text>
    <Text style={{ color: "#F2B760", fontSize: 14 }}>Know what&apos;s ahead. Go prepared.</Text>
  </View>;
}

export default function App() {
  const [fontsReady, fontError] = useFonts({ Marcellus_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Sora_600SemiBold, Sora_700Bold });
  const [initial, setInitial] = useState<Saved | null>(null);
  useEffect(() => {
    let live = true;
    void loadSaved().then((s) => {
      if (live) setInitial(s);
    });
    return () => {
      live = false;
    };
  }, []);
  // If a font fails to load the app still opens, in the system face: guidance matters more than type.
  const ready = (fontsReady || Boolean(fontError)) && initial;
  return (
    <SafeAreaProvider>
      {ready ? (
        <StoreProvider initial={initial}>
          <Shell />
        </StoreProvider>
      ) : (
        <Splash />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  top: { height: 54, flexDirection: "row", alignItems: "center", paddingHorizontal: 6, justifyContent: "space-between" },
  topBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  wordmark: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, minHeight: 44 },
  badge: { position: "absolute", top: 3, right: 3, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8, backgroundColor: "#D64F3F", alignItems: "center", justifyContent: "center" },
  help: { width: 30, height: 30, borderRadius: 15, backgroundColor: "#BC4838", alignItems: "center", justifyContent: "center" },
  tabs: { flexDirection: "row", gap: 4, paddingHorizontal: 10, paddingBottom: 6 },
  tab: { flex: 1, minHeight: 54, alignItems: "center", justifyContent: "center", gap: 4, borderWidth: 1, borderRadius: 9, overflow: "hidden" },
});
