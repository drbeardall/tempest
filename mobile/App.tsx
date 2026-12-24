/**
 * Veyentra for iOS and Android.
 *
 * The same engines, evidence and wording as the web app (packages/core,
 * packages/providers, packages/app), drawn with React Native. The shell here is
 * small: load the fonts and what was saved, then a wordmark bar, the current
 * screen and five tabs. Emergency help is one tap from everywhere.
 */
import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { Inter_700Bold } from "@expo-google-fonts/inter/700Bold";
import { Marcellus_400Regular } from "@expo-google-fonts/marcellus/400Regular";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./src/art";
import { scenePhoto } from "./src/core";
import type { Saved, SceneKey } from "./src/core";
import { PageHead } from "./src/kit";
import { ICON, SCENES } from "./src/scenes";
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

const BAR = 54;
const TABS_H = 62;

const TABS: { route: Route; label: string; icon: string }[] = [
  { route: "today", label: "Today", icon: "today" },
  { route: "plan", label: "Plan", icon: "plan" },
  { route: "guard", label: "Guard", icon: "guard" },
  { route: "navigate", label: "Navigate", icon: "navigate" },
  { route: "health", label: "Health", icon: "health" },
];

function TopBar() {
  const { route, go, open, today, c } = useStore();
  const insets = useSafeAreaInsets();
  const count = today.tray.active.length + today.tray.upcoming.length;
  return (
    <View style={[styles.top, { paddingTop: insets.top, height: BAR + insets.top, backgroundColor: tint(c.bg, 0.9), borderBottomColor: c.line }]}>
      <Pressable onPress={() => go("more")} accessibilityRole="button" accessibilityLabel="Menu: settings, your data and sources" accessibilityState={{ selected: route === "more" }} style={styles.topBtn}>
        <Icon name="menu" size={22} color={route === "more" ? c.gold : c.ink} />
      </Pressable>
      <Pressable onPress={() => go("today")} accessibilityRole="button" accessibilityLabel="Veyentra: go to Today" style={styles.wordmark}>
        <Image source={ICON} alt="" style={{ width: 30, height: 30, borderRadius: 7.5 }} />
        <Text style={{ fontFamily: FONT.display, fontSize: 23, color: c.ink, letterSpacing: 0.3 }}>Veyentra</Text>
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Pressable onPress={() => go("guard")} accessibilityRole="button" accessibilityLabel={count ? `${count} official ${count === 1 ? "alert" : "alerts"}. Open Guard` : "Alerts and advisories: open Guard"} style={styles.topBtn}>
          <Icon name="bell" size={21} color={c.ink} />
          {count ? (
            <View style={[styles.badge, { borderColor: c.bg }]}>
              <Text style={{ fontFamily: FONT.bold, fontSize: 10.5, color: "#FFFFFF" }}>{count}</Text>
            </View>
          ) : null}
        </Pressable>
        <Pressable onPress={() => open({ kind: "help" })} accessibilityRole="button" accessibilityLabel="Emergency help" style={styles.help}>
          <Icon name="help" size={18} color="#FFFFFF" />
          <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: "#FFFFFF" }}>Help</Text>
        </Pressable>
      </View>
    </View>
  );
}

function TabBar() {
  const { route, go, c } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.tabs, { height: TABS_H + insets.bottom, paddingBottom: insets.bottom, backgroundColor: c.bg, borderTopColor: c.line }]}>
      {TABS.map((t) => {
        const on = route === t.route;
        return (
          <Pressable key={t.route} onPress={() => go(t.route)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={t.label} style={styles.tab}>
            <View style={[styles.tabIcon, on ? { backgroundColor: tint(c.gold, 0.2), borderColor: tint(c.gold, 0.55) } : { borderColor: "transparent" }]}>
              <Icon name={t.icon} size={22} color={on ? c.gold : c.ink3} />
            </View>
            <Text style={{ fontFamily: FONT.semi, fontSize: 11, color: on ? c.gold : c.ink3 }}>{t.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The picture and title above every screen but Today, which has its own. */
function Head({ topInset }: { topInset: number }) {
  const { route, place, today } = useStore();
  const sky = today.sky;
  const now = useMemo(
    () => scenePhoto({ terrain: place.terrain, elevation: sky.elevation, cloud: sky.cloud, precip: sky.precip, fog: sky.fog, thunder: sky.thunder, haze: sky.haze, waveM: sky.waveM }),
    [place.terrain, sky.elevation, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.waveM],
  );
  const guardScene: SceneKey = now.key === "hiker-ridge" ? "rock-valley" : now.wide;
  switch (route) {
    case "plan":
      return <PageHead topInset={topInset} title="Trail planner" lead="Time, daylight, water to carry and a packing list for one outing." scene="trail-peak" icon="plan" />;
    case "guard":
      return <PageHead topInset={topInset} title="Safety and alerts" lead={`Official alerts, air, water${place.coastal ? ", the coast" : ""} and home, each on its own. Showing ${place.name}.`} scene={guardScene} icon="guard" />;
    case "navigate":
      return <PageHead topInset={topInset} title="Navigate" lead="A compass, your position, and what to do if you are not sure where you are." scene="range" icon="compass" />;
    case "health":
      return <PageHead topInset={topInset} title="My health check-in" lead="How you feel and your own readings, kept on this phone." scene="sunset-hood" icon="heart" />;
    case "guide":
      return <PageHead topInset={topInset} title="Ask the Guide" lead="Answers built from the rules and sources in this app. It says so when it does not know." scene="hiker-tall" icon="guide" />;
    case "more":
      return <PageHead topInset={topInset} title="Settings and sources" lead="Appearance, your data, and the evidence behind every rule." icon="sliders" />;
    default:
      return null;
  }
}

function Screen() {
  const { route } = useStore();
  const insets = useSafeAreaInsets();
  const top = BAR + insets.top;
  switch (route) {
    case "plan":
      return <Plan />;
    case "guard":
      return <Guard />;
    case "navigate":
      return <Navigate />;
    case "health":
      return <Health />;
    case "guide":
      return <Guide />;
    case "more":
      return <Settings />;
    default:
      return <Today topInset={top} />;
  }
}

function Shell() {
  const { route, c, dark } = useStore();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      <ScrollView key={route} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: TABS_H + insets.bottom + 8 }} keyboardShouldPersistTaps="handled">
        <Head topInset={BAR + insets.top} />
        <Screen />
      </ScrollView>
      <TopBar />
      <TabBar />
      <Sheets />
    </View>
  );
}

/** Shown for the moment it takes to load the fonts and what was saved: the walker, the name, and nothing to wait for. */
function Splash() {
  return (
    <View style={{ flex: 1, backgroundColor: "#06131D" }}>
      <Image source={SCENES["hiker-tall"]} resizeMode="cover" alt="A walker with a pack watches the sun set over a river valley." style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,19,29,0.42)" }]} />
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 6, padding: 24 }}>
        <Text style={{ fontSize: 40, color: "#F6F3EA", letterSpacing: 0.5 }}>Veyentra</Text>
        <Text style={{ fontSize: 16, color: "#FFD98A", textAlign: "center" }}>Know what&apos;s ahead. Go prepared.</Text>
      </View>
    </View>
  );
}

export default function App() {
  const [fontsReady, fontError] = useFonts({ Marcellus_400Regular, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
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
  top: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  topBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44 },
  badge: { position: "absolute", top: 4, right: 3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, backgroundColor: "#E2584A", alignItems: "center", justifyContent: "center" },
  help: { flexDirection: "row", alignItems: "center", gap: 5, height: 38, paddingLeft: 10, paddingRight: 13, marginLeft: 3, marginRight: 4, borderRadius: 19, backgroundColor: "#C8402F", borderWidth: 1, borderColor: "rgba(255,176,160,0.5)" },
  tabs: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 20, flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  tabIcon: { width: 56, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
