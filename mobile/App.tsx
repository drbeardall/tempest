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
import { Sora_600SemiBold } from "@expo-google-fonts/sora/600SemiBold";
import { Sora_700Bold } from "@expo-google-fonts/sora/700Bold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "./src/art";
import { scenePhoto } from "./src/core";
import type { Saved, SceneKey } from "./src/core";
import { Fade, PageHead, Piece } from "./src/kit";
import { ICON, MARK, SCENES } from "./src/scenes";
import type { PieceKey } from "./src/scenes";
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
  const { route, go, open, today, c, dark } = useStore();
  const insets = useSafeAreaInsets();
  const count = today.tray.active.length + today.tray.upcoming.length;
  return (
    <View style={[styles.top, { paddingTop: insets.top, height: BAR + insets.top, backgroundColor: tint(c.bg, 0.9), borderBottomColor: c.line }]}>
      <Pressable onPress={() => go("more")} accessibilityRole="button" accessibilityLabel="Menu: settings, your data and sources" accessibilityState={{ selected: route === "more" }} style={styles.topBtn}>
        <Icon name="menu" size={22} color={route === "more" ? c.gold : c.ink} />
      </Pressable>
      <Pressable onPress={() => go("today")} accessibilityRole="button" accessibilityLabel="Veyentra: go to Today" style={styles.wordmark}>
        {dark ? <Image source={MARK} alt="" resizeMode="contain" style={{ width: 56, height: 23 }} /> : <Image source={ICON} alt="" style={{ width: 28, height: 28, borderRadius: 7 }} />}
        <Text style={{ fontFamily: FONT.display, fontSize: 17, color: c.ink, letterSpacing: 2.8 }}>VEYENTRA</Text>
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

/** The picture each screen wears, as a title banner and as the colour behind its cards. */
function useRouteScene(): SceneKey {
  const { route, place, today } = useStore();
  const sky = today.sky;
  const now = useMemo(
    () => scenePhoto({ terrain: place.terrain, elevation: sky.elevation, cloud: sky.cloud, precip: sky.precip, fog: sky.fog, thunder: sky.thunder, haze: sky.haze, waveM: sky.waveM }),
    [place.terrain, sky.elevation, sky.cloud, sky.precip, sky.fog, sky.thunder, sky.haze, sky.waveM],
  );
  switch (route) {
    case "plan":
      return "trail-peak";
    case "guard":
      return now.key === "hiker-ridge" ? "hood-mist" : now.wide;
    case "navigate":
      return "vista-river";
    case "health":
      return "hiker-tall";
    case "guide":
      return "hiker-hood";
    case "more":
      return "hood-mist";
    default:
      return now.key;
  }
}

/** The picture and title above every screen but Today, which has its own. */
function Head({ topInset, scene }: { topInset: number; scene: SceneKey }) {
  const { route, place } = useStore();
  switch (route) {
    case "plan":
      return <PageHead topInset={topInset} title="Trail planner" lead="Time, daylight, water to carry and a packing list for one outing." scene={scene} icon="plan" />;
    case "guard":
      return <PageHead topInset={topInset} title="Safety and alerts" lead={`Official alerts, air, water${place.coastal ? ", the coast" : ""} and home, each on its own. Showing ${place.name}.`} scene={scene} icon="guard" />;
    case "navigate":
      return <PageHead topInset={topInset} title="Navigate" lead="A compass, your position, and what to do if you are not sure where you are." scene={scene} icon="compass" />;
    case "health":
      return <PageHead topInset={topInset} title="My health check-in" lead="How you feel and your own readings, kept on this phone." scene={scene} icon="heart" />;
    case "guide":
      return <PageHead topInset={topInset} title="Ask the Guide" lead="Answers built from the rules and sources in this app. It says so when it does not know." scene={scene} icon="guide" />;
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
  const { route, c, dark, saved } = useStore();
  const insets = useSafeAreaInsets();
  const scene = useRouteScene();
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      {dark ? (
        <>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- decoration: the screen's picture, blurred to colour, behind the cards */}
          <Image source={SCENES[scene]} blurRadius={40} resizeMode="cover" accessible={false} importantForAccessibility="no" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(6,19,29,0.72)" }]} />
        </>
      ) : null}
      <ScrollView key={route} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: TABS_H + insets.bottom + 8 }} keyboardShouldPersistTaps="handled">
        <Head topInset={BAR + insets.top} scene={scene} />
        <Screen />
        <Foot />
      </ScrollView>
      <TopBar />
      <TabBar />
      <Sheets />
      {saved.welcomed ? null : <Welcome />}
    </View>
  );
}

/** Every screen ends on the owner's sunset and the promise the product makes, as the design boards do. */
function Foot() {
  const { c } = useStore();
  return (
    <View style={{ height: 196, marginHorizontal: 16, marginTop: 6, marginBottom: 10, borderRadius: 20, borderWidth: 1, borderColor: c.cardLine, justifyContent: "flex-end", alignItems: "center", overflow: "hidden" }}>
      {/* eslint-disable-next-line jsx-a11y/alt-text -- decoration behind the name and the tagline */}
      <Image source={SCENES["sunset-hood"]} resizeMode="cover" accessible={false} importantForAccessibility="no" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
      <Fade from="rgba(4,12,20,0)" to="rgba(4,12,20,0.6)" start={0.15} style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 140 }} />
      <View style={{ alignItems: "center", gap: 3, paddingBottom: 20 }}>
        <Image source={MARK} alt="" resizeMode="contain" style={{ width: 76, height: 31 }} />
        <Text style={{ fontFamily: FONT.display, fontSize: 24, letterSpacing: 5, color: "#FFFFFF", marginTop: 3 }}>VEYENTRA</Text>
        <Text style={{ fontFamily: FONT.ui, fontSize: 15, color: "#FFE6B8" }}>Know what&apos;s ahead. Go prepared.</Text>
      </View>
    </View>
  );
}

const PROMISES: { badge: PieceKey; title: string; text: string }[] = [
  { badge: "badge-guard", title: "Official alerts, word for word", text: "Warnings are shown as issued. Nothing is softened or averaged away." },
  { badge: "badge-plan", title: "A plan for the day and the trail", text: "What to wear and carry, how long it will take, and how much water to bring." },
  { badge: "badge-health", title: "Health notes that stay with you", text: "Check-ins and readings are kept on this phone." },
  { badge: "badge-help", title: "Help within one tap", text: "Call 911, read out where you are, and follow first steps while you wait." },
];

/** The first thing a new person sees: the owner's hiker at sunset, the name, the promise, and what the app will and will not do. Shown once; Settings can show it again. */
function Welcome() {
  const { saved, patch } = useStore();
  const insets = useSafeAreaInsets();
  const [name, setName] = useState(saved.name);
  const start = () => patch({ welcomed: true, name: name.trim().slice(0, 40) });
  return (
    <Modal visible animationType="fade" onRequestClose={start} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: "#06131D" }}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- decoration behind the welcome */}
        <Image source={SCENES["hiker-tall"]} resizeMode="cover" accessible={false} importantForAccessibility="no" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]} />
        <Fade from="rgba(4,12,20,0.22)" to="rgba(4,12,20,0.94)" start={0.16} />
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: "flex-end", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingTop: insets.top + 36, paddingBottom: insets.bottom + 22 }} keyboardShouldPersistTaps="handled">
          <Image source={MARK} alt="" resizeMode="contain" style={{ width: 132, height: 54 }} />
          <Text accessibilityRole="header" style={{ fontFamily: FONT.display, fontSize: 36, letterSpacing: 7, color: "#FFFFFF" }}>
            VEYENTRA
          </Text>
          <Text style={{ fontFamily: FONT.ui, fontSize: 17, color: "#FFE6B8", marginBottom: 10 }}>Know what&apos;s ahead. Go prepared.</Text>
          <View style={{ alignSelf: "stretch", gap: 12, padding: 16, borderRadius: 20, borderWidth: 1, borderColor: "rgba(126,234,224,0.36)", backgroundColor: "rgba(16,48,62,0.82)" }}>
            {PROMISES.map((p) => (
              <View key={p.badge} style={{ flexDirection: "row", gap: 13, alignItems: "center" }}>
                <Piece name={p.badge} size={44} />
                <View style={{ flex: 1, gap: 1 }}>
                  <Text style={{ fontFamily: FONT.headSemi, fontSize: 16, lineHeight: 21, color: "#FFFFFF" }}>{p.title}</Text>
                  <Text style={{ fontFamily: FONT.ui, fontSize: 14, lineHeight: 20, color: "#CFE0E8" }}>{p.text}</Text>
                </View>
              </View>
            ))}
          </View>
          <View style={{ alignSelf: "stretch", gap: 6, marginTop: 8 }}>
            <Text style={{ fontFamily: FONT.semi, fontSize: 15, color: "#FFFFFF" }}>What should Veyentra call you?</Text>
            <Text style={{ fontFamily: FONT.ui, fontSize: 14, color: "#B9CCD6" }}>Optional. It stays on this phone.</Text>
            <TextInput value={name} onChangeText={setName} maxLength={40} autoComplete="given-name" returnKeyType="done" onSubmitEditing={start} accessibilityLabel="What should Veyentra call you? Optional." style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: "rgba(126,234,224,0.4)", backgroundColor: "rgba(5,16,25,0.72)", color: "#FFFFFF", fontFamily: FONT.ui, fontSize: 16 }} />
            <Pressable onPress={start} accessibilityRole="button" style={{ minHeight: 54, marginTop: 6, borderRadius: 999, backgroundColor: "#F2B760", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontFamily: FONT.head, fontSize: 17, color: "#1C1405" }}>Get started</Text>
            </Pressable>
          </View>
          <Text style={{ alignSelf: "stretch", fontFamily: FONT.ui, fontSize: 13, lineHeight: 19, color: "#B9CCD6", marginTop: 6 }}>
            Veyentra works from public forecasts and official notices. It cannot see everything: a gap is shown as a gap, and nothing here is ever called safe. It is not a medical device. In an emergency, call 911.
          </Text>
        </ScrollView>
      </View>
    </Modal>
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
  top: { position: "absolute", left: 0, right: 0, top: 0, zIndex: 20, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  topBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 13 },
  wordmark: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44 },
  badge: { position: "absolute", top: 4, right: 3, minWidth: 18, height: 18, paddingHorizontal: 4, borderRadius: 9, borderWidth: 2, backgroundColor: "#E2584A", alignItems: "center", justifyContent: "center" },
  help: { flexDirection: "row", alignItems: "center", gap: 5, height: 38, paddingLeft: 10, paddingRight: 13, marginLeft: 3, marginRight: 4, borderRadius: 19, backgroundColor: "#C8402F", borderWidth: 1, borderColor: "rgba(255,176,160,0.5)" },
  tabs: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 20, flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  tabIcon: { width: 56, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
});
