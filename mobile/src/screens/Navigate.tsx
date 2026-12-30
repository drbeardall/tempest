import * as Location from "expo-location";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking, Share, Pressable, StyleSheet, TextInput, View } from "react-native";
import Svg, { Circle, G, Line, Path, Text as SvgText } from "react-native-svg";
import {
  BEARING_CAVEAT,
  CROSSING_PROMPT,
  LOST_IF_DANGEROUS,
  LOST_SIGNALS,
  LOST_STEPS,
  LOST_TELL_RESPONDERS,
  MESSAGE_STATUS_TEXT,
  NO_TRAIN_DETECTION,
  SAVED_PLACES,
  compassPoint,
  fmtClock,
  fmtCoord,
  fmtDistance,
  haversineKm,
  headingView,
  initialBearing,
  positionSummary,
  speakCoord,
} from "../core";
import type { CoordFormat, HeadingSample } from "../core";
import { Icon } from "../art";
import { Btn, Bullets, Callout, Chips, Details, Figure, KeyValue, LinkBtn, Note, Section, Sources, T, Wrap } from "../kit";
import { useDiagram } from "../sheets";
import { SceneArtwork } from "../SceneArtwork";
import { useStore } from "../store";
import { FONT } from "../theme";
import { nativeCalibrationLabel, nativeHeadingSample } from "../heading-reading";
import { PowerMonitor } from "../power";
import { Disclosure } from "../Reference";

const FORMATS: { value: CoordFormat; label: string }[] = [
  { value: "dd", label: "Decimal" },
  { value: "dmm", label: "Degrees, minutes" },
  { value: "dms", label: "Deg, min, sec" },
];

/** The compass: a gold instrument drawn to sit over the owner's ridge-and-river view, as on the design boards. Its colours do not change with the theme because the picture behind it does not. */
function Dial({ heading, needle }: { heading: number | null; needle: boolean }) {
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const on = needle && heading != null;
  const gold = "#F2B760";
  const gold2 = "#FFD98A";
  return (
    <Svg viewBox="0 0 240 240" width={216} height={216} accessible accessibilityRole="image" accessibilityLabel={on ? `Compass: facing ${Math.round(heading)} degrees, ${compassPoint(heading)}` : "Compass: no valid heading"}>
      <Circle cx={120} cy={120} r={112} fill="#051019" fillOpacity={0.68} stroke={gold} strokeOpacity={on ? 1 : 0.55} strokeWidth={2.5} />
      <Circle cx={120} cy={120} r={84} fill="none" stroke={gold} strokeOpacity={0.3} strokeWidth={1} />
      <G rotation={on ? -heading : 0} origin="120, 120" opacity={on ? 1 : 0.5}>
        {ticks.map((d) => (
          <Line key={d} x1={120} y1={d % 90 === 0 ? 14 : d % 30 === 0 ? 16 : 18} x2={120} y2={d % 30 === 0 ? 30 : 25} rotation={d} origin="120, 120" stroke={d % 30 === 0 ? gold2 : "#FFFFFF"} strokeOpacity={d % 30 === 0 ? 1 : 0.5} strokeWidth={d % 30 === 0 ? 2 : 1} strokeLinecap="round" />
        ))}
        {(["N", "E", "S", "W"] as const).map((p, i) => (
          <SvgText key={p} x={120} y={54} textAnchor="middle" rotation={i * 90} origin="120, 120" fontFamily={FONT.display} fontSize={20} fill={p === "N" ? "#FF8A75" : "#FFFFFF"}>
            {p}
          </SvgText>
        ))}
        {on ? <Path d="M120 34l9 20h-18z" fill="#FF8A75" /> : null}
      </G>
      <Path d="M120 2l7 14h-14z" fill={gold2} />
      <SvgText x={120} y={120} textAnchor="middle" fontFamily={FONT.head} fontSize={40} fill="#FFFFFF">
        {on ? `${Math.round(heading)}°` : "—"}
      </SvgText>
      <SvgText x={120} y={143} textAnchor="middle" fontFamily={FONT.semi} fontSize={13} fill="#FFE6B8">
        {on ? compassPoint(heading) : "no heading"}
      </SvgText>
    </Svg>
  );
}

function Compass() {
  const { c } = useStore();
  const [sample, setSample] = useState<HeadingSample | null>(null);
  const [clock, setClock] = useState(() => Date.now());
  const [state, setState] = useState<"idle" | "starting" | "on" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [calibration, setCalibration] = useState<number | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const sensor = useRef<{ session: number; subscription: Location.LocationSubscription | null }>({ session: 0, subscription: null });
  const last = useRef(0);

  useEffect(() => {
    const activeSensor = sensor.current;
    const app = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        activeSensor.session++;
        activeSensor.subscription?.remove();
        activeSensor.subscription = null;
        setSample(null);
        setState("idle");
      }
    });
    return () => { activeSensor.session++; activeSensor.subscription?.remove(); app.remove(); };
  }, []);
  useEffect(() => {
    if (state !== "on") return;
    const id = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state]);

  const start = async () => {
    const current = ++sensor.current.session;
    sensor.current.subscription?.remove();
    setState("starting");
    setError(null);
    setSample(null);
    setCalibration(null);
    last.current = 0;
    try {
      const next = await Location.watchHeadingAsync((h) => {
        if (sensor.current.session !== current) return;
        const now = Date.now();
        if (now - last.current < 100) return;
        last.current = now;
        setClock(now);
        setCalibration(h.accuracy);
        setSample(nativeHeadingSample(h, now));
      }, () => {
        if (sensor.current.session !== current) return;
        sensor.current.session++;
        sensor.current.subscription?.remove();
        sensor.current.subscription = null;
        setSample(null);
        setError("This device could not keep providing a calibrated compass reading.");
        setState("error");
      });
      if (sensor.current.session !== current) { next.remove(); return; }
      sensor.current.subscription = next;
      setState("on");
    } catch {
      if (sensor.current.session !== current) return;
      setError("This device did not provide a compass heading.");
      setState("error");
    }
  };
  const stop = () => {
    sensor.current.session++;
    sensor.current.subscription?.remove();
    sensor.current.subscription = null;
    setState("idle");
    setSample(null);
  };
  const view = headingView(state === "on" ? sample : null, clock);
  return <View style={{ borderRadius: 13, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card, overflow: "hidden" }}>
    <View style={{ paddingLeft: 13, paddingRight: 2, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 9 }}><Icon name="compass" size={23} color={c.accent} /><T v="h2" style={{ flex: 1, fontSize: 21, lineHeight: 27 }}>Compass</T><Pressable onPress={() => setShowDetails(!showDetails)} accessibilityRole="button" accessibilityLabel="Compass accuracy and sensor details" accessibilityState={{ expanded: showDetails }} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}><Icon name="info" size={19} color={c.ink2} /></Pressable></View>
    <View style={{ alignItems: "center", justifyContent: "center", paddingVertical: 4, minHeight: 224, overflow: "hidden" }}>
      <SceneArtwork scene="vista-river" />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(4,12,20,0.32)" }]} />
      <View><Dial heading={sample?.heading ?? null} needle={view.showNeedle} /></View>
    </View>
    <View style={{ padding: 12, gap: 8 }}>
      {state === "on" ? <T v="strong">{view.text}</T> : null}
      {calibration === 1 && state === "on" ? <Note>Low calibration: move away from magnets, vehicles and metal. Do not use this for a fine bearing.</Note> : null}
      {state === "on" ? <Btn icon="stop" onPress={stop}>Stop the compass</Btn> : <Btn icon="compass" kind="primary" onPress={() => void start()} disabled={state === "starting"}>{state === "starting" ? "Starting…" : "Start the compass"}</Btn>}
      {error ? <Note>{error}</Note> : null}
      {showDetails ? <View style={{ gap: 8 }}>
        <T v="small">{view.detail}</T>
        {calibration != null && state === "on" ? <T v="small">{nativeCalibrationLabel(calibration)} reported by the phone. This is a calibration class, not a measured ± degree error.</T> : null}
        <T v="hint">The readout identifies true or magnetic north as supplied by the phone. Sensors drift near cars, steel, power lines and magnets in cases. The compass stops when the app leaves the foreground; tap to start it again.</T><Sources ids={["S22"]} />
      </View> : null}
    </View>
  </View>;

}

function Position() {
  const { fix, locate, locating, locateError, world, saved, patch, place, speak, stopSpeaking } = useStore();
  const [speaking, setSpeaking] = useState(false);
  const format = saved.settings.coordFormat;
  const pos = positionSummary(fix, world.now);
  return (
    <Section title="Where you are">
      {fix ? (
        <>
          <Callout tone="neutral" icon="pin" title={fmtCoord(fix.lat, fix.lon, format)}>
            <T v="small">
              {pos.text}, taken {fmtClock(fix.at, place.zone)}
            </T>
            {!pos.reliable ? <T v="small">Treat this as approximate: say what you can see around you too.</T> : null}
          </Callout>
          <Chips label="Coordinate format" options={FORMATS} value={format} onChange={(coordFormat) => patch({ settings: { ...saved.settings, coordFormat } })} />
          <Wrap>
            <Btn icon="refresh" onPress={() => void locate()} disabled={locating}>
              {locating ? "Getting position…" : "Update"}
            </Btn>
            <Btn icon="share" onPress={() => void Share.share({ message: `${fmtCoord(fix.lat, fix.lon, format)} (${pos.text})` }).catch(() => undefined)}>
              Share
            </Btn>
            <Btn
              icon={speaking ? "stop" : "speaker"}
              onPress={() => {
                if (speaking) {
                  stopSpeaking();
                  setSpeaking(false);
                  return;
                }
                setSpeaking(true);
                speak(speakCoord(fix.lat, fix.lon), () => setSpeaking(false));
              }}
            >
              {speaking ? "Stop" : "Read it out"}
            </Btn>
          </Wrap>
          <T v="hint">When you give coordinates to a dispatcher, say the format and how old the fix is.</T>
        </>
      ) : (
        <>
          <Callout tone="unknown" icon="pin" title="No position taken">
            <T v="small">Veyentra asks for your position only when you tap the button, and never in the background. The forecast on Today is for {place.name}, which may not be where you are.</T>
          </Callout>
          <Btn icon="pin" kind="primary" onPress={() => void locate()} disabled={locating}>
            {locating ? "Getting position…" : "Get my position"}
          </Btn>
        </>
      )}
      {locateError ? <Note>{locateError}</Note> : null}
    </Section>
  );
}

function Bearing() {
  const { fix, place, saved } = useStore();
  const diagram = useDiagram("bearing");
  const from = fix ? { lat: fix.lat, lon: fix.lon, name: "your last position fix" } : { lat: place.lat, lon: place.lon, name: `${place.name} (the saved place, not your position)` };
  const targets = SAVED_PLACES.filter((p) => haversineKm(from.lat, from.lon, p.lat, p.lon) > 0.5);
  const [targetId, setTargetId] = useState(targets[0]?.id ?? "");
  const target = targets.find((t) => t.id === targetId) ?? targets[0];
  if (!target) return null;
  const km = haversineKm(from.lat, from.lon, target.lat, target.lon);
  const brg = initialBearing(from.lat, from.lon, target.lat, target.lon);
  return (
    <Section title="Direction to a place">
      {targets.length > 1 ? <Chips label="Destination" options={targets.map((t) => ({ value: t.id, label: t.name }))} value={target.id} onChange={setTargetId} /> : null}
      <KeyValue
        rows={[
          { label: "From", value: from.name },
          { label: "To", value: `${target.name}, ${target.region ?? ""}` },
          { label: "Straight line", value: fmtDistance(km, saved.prefs.units, km < 20 ? 1 : 0) },
          { label: "Initial bearing", value: `${Math.round(brg)}° true (${compassPoint(brg)})` },
        ]}
      />
      <Callout tone="caution" icon="alert" title="A direction, not a route">
        <T v="small">{BEARING_CAVEAT}</T>
        <T v="small">The bearing is measured from true north. A phone or magnetic compass points to magnetic north, and the two can differ by many degrees depending on where you are: look up the declination for your area before you navigate by bearing.</T>
      </Callout>
      {diagram ? <Figure diagram={diagram} /> : null}
    </Section>
  );
}

function Lost() {
  const { open, c } = useStore();
  const [step, setStep] = useState<number | null>(null);
  const whistle = useDiagram("whistle");
  if (step == null) {
    return (
      <Section title="Lost or unsure" lead="If you're not sure where you are, stop first. Most people who stay put are found.">
        <Wrap>
          <Btn icon="hand" kind="primary" onPress={() => setStep(0)}>
            Walk me through it
          </Btn>
          <Btn icon="help" kind="danger" onPress={() => open({ kind: "help" })}>
            Emergency help
          </Btn>
        </Wrap>
      </Section>
    );
  }
  const s = LOST_STEPS[step];
  return (
    <Section title="Lost or unsure">
      {s ? (
        <View style={{ gap: 10, padding: 20, borderRadius: 22, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }} accessibilityLabel={`Step ${step + 1} of ${LOST_STEPS.length}: ${s.title}`}>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {LOST_STEPS.map((x, i) => (
              <View key={x.key} style={{ width: 32, height: 32, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: i === step ? c.ink : c.line2, backgroundColor: i === step ? c.ink : "transparent" }}>
                <T v="strong" color={i === step ? c.bg : i < step ? c.ink : c.ink3}>
                  {x.key}
                </T>
              </View>
            ))}
          </View>
          <Icon name={s.icon} size={36} color={c.sun} />
          <T v="title">{s.title}</T>
          <T v="body" style={{ fontSize: 17.5, lineHeight: 26 }}>
            {s.text}
          </T>
          <Wrap>
            {step > 0 ? (
              <Btn icon="chevron-left" onPress={() => setStep(step - 1)}>
                Back
              </Btn>
            ) : null}
            <Btn kind="primary" onPress={() => setStep(step + 1)}>
              {step === LOST_STEPS.length - 1 ? "Signal for help" : "Next"}
            </Btn>
          </Wrap>
        </View>
      ) : (
        <>
          <T v="h3">Signal</T>
          <Bullets items={LOST_SIGNALS} />
          {whistle ? <Figure diagram={whistle} /> : null}
          <T v="h3">If you reach someone, tell them</T>
          <Bullets items={LOST_TELL_RESPONDERS} />
          <Note>{LOST_IF_DANGEROUS}</Note>
          <Wrap>
            <Btn icon="help" kind="danger" onPress={() => open({ kind: "help" })}>
              Emergency help
            </Btn>
            <Btn icon="refresh" onPress={() => setStep(0)}>
              Start over
            </Btn>
            <Btn icon="close" onPress={() => setStep(null)}>
              Close
            </Btn>
          </Wrap>
        </>
      )}
      <Sources ids={["S23", "S51"]} />
    </Section>
  );
}

function CheckIn() {
  const { fix, saved, place, world, c } = useStore();
  const message = `${fix ? `Checking in at ${fmtClock(world.now, place.zone)}. I'm at ${fmtCoord(fix.lat, fix.lon, saved.settings.coordFormat)} (${positionSummary(fix, world.now).text}).` : `Checking in at ${fmtClock(world.now, place.zone)}. I don't have a position fix.`} I'm OK. I'll check in again at ____.`;
  return (
    <Section title="Check in with someone" lead="Veyentra can write the message and hand it to your messaging app. It cannot tell you whether anyone read it.">
      <View style={{ padding: 14, borderRadius: 14, backgroundColor: c.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: c.line }}>
        <T v="strong">{message}</T>
      </View>
      <Btn icon="share" onPress={() => void Share.share({ message }).catch(() => undefined)}>
        Send with another app
      </Btn>
      <Details summary="What message statuses really mean">
        <KeyValue rows={(Object.keys(MESSAGE_STATUS_TEXT) as (keyof typeof MESSAGE_STATUS_TEXT)[]).map((k) => ({ label: k.charAt(0).toUpperCase() + k.slice(1), value: MESSAGE_STATUS_TEXT[k] }))} />
        <T v="hint">Only a reply means someone knows. Don&apos;t count on a message that says sent.</T>
      </Details>
    </Section>
  );
}

function MapHandoff() {
  const { fix, world, c, scale } = useStore();
  const [destination, setDestination] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"walking" | "driving" | "bicycling">("walking");
  const goodFix = fix && positionSummary(fix, world.now).reliable ? fix : null;
  const openMap = async () => {
    setError(null);
    if (!destination.trim()) return;
    const origin = goodFix ? `&origin=${goodFix.lat},${goodFix.lon}` : "";
    try { await Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination.trim())}&travelmode=${mode}${origin}`); }
    catch { setError("The maps app could not be opened. Enter the destination directly in your preferred map app."); }
  };
  return (
    <Section title="Open directions" lead="Choose a destination for your maps provider to route.">
      <TextInput value={destination} onChangeText={setDestination} placeholder="Address, trailhead or place" placeholderTextColor={c.ink3} accessibilityLabel="Destination for directions" maxLength={200} returnKeyType="go" onSubmitEditing={() => void openMap()} style={{ minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: c.line2, backgroundColor: c.surface, color: c.ink, fontSize: 16 * scale, fontFamily: FONT.ui }} />
      <Chips label="Travel mode" wrap value={mode} options={[{ value: "walking", label: "Walk" }, { value: "driving", label: "Drive" }, { value: "bicycling", label: "Cycle" }]} onChange={setMode} />
      <T v="small">{goodFix ? "A recent position fix will be passed as the starting point." : "No recent accurate fix: your map app will choose or ask for the starting point."} Destination and any starting coordinates are sent to Google Maps only when you open directions.</T>
      <Btn icon="map" kind="primary" disabled={!destination.trim()} onPress={() => void openMap()}>Open in Google Maps</Btn>
      {error ? <Note>{error}</Note> : null}
      <T v="hint">Turn-by-turn directions, traffic and downloaded maps are provided by the map app. Veyentra has not downloaded route tiles or checked trail passability.</T>
    </Section>
  );
}

function Readiness() {
  const { saved, setPlan, power, c } = useStore();
  const rows = [{ id: "power", label: "Power bank & cable (charged)" }, { id: "whistle", label: "Whistle" }, { id: "headlamp", label: "Headlamp / reflective gear" }, { id: "trip-plan", label: "Trip plan left with someone" }];
  const pct = power.level == null ? null : Math.round(power.level * 100);
  return <View style={{ padding: 12, gap: 3, borderRadius: 13, borderWidth: 1, borderColor: c.cardLine, backgroundColor: c.card }}>
    <View style={{ flexDirection: "row", gap: 9, alignItems: "center", marginBottom: 5 }}><Icon name="bag" size={23} color={c.gold} /><T v="strong">Readiness Checklist</T></View>
    <View style={{ minHeight: 43, flexDirection: "row", alignItems: "center", gap: 10 }}><Icon name="battery" size={22} color={c.accent} /><T v="small" style={{ flex: 1 }}>Phone battery</T><T v="strong">{pct == null ? "Unavailable" : `${pct}%`}</T></View>
    {rows.map((row) => {
      const on = saved.plan.packed.includes(row.id);
      return <Pressable key={row.id} onPress={() => setPlan({ packed: on ? saved.plan.packed.filter((id) => id !== row.id) : [...saved.plan.packed, row.id] })} accessibilityRole="checkbox" accessibilityState={{ checked: on }} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 10 }}><View style={{ width: 21, height: 21, borderWidth: 1.5, borderRadius: 4, borderColor: on ? c.accent : c.line2, backgroundColor: on ? c.accentBg : "transparent", alignItems: "center", justifyContent: "center" }}>{on ? <Icon name="check" size={15} color="#FFF" /> : null}</View><T v="small" style={{ flex: 1 }}>{row.label}</T></Pressable>;
    })}
    <T v="hint">Gear checks are your confirmation. Veyentra cannot inspect your equipment.</T>
  </View>;
}

export default function Navigate() {
  const { open } = useStore();
  return <View style={{ padding: 12, paddingBottom: 24, gap: 10 }}>
    <Compass />
    <Disclosure title="Map, directions & position" icon="map"><MapHandoff /><Position /></Disclosure>
    <Readiness />
    <Lost />
    <Disclosure title="Bearing to a place" icon="compass"><Bearing /></Disclosure>
    <Disclosure title="Check in with someone" icon="share"><CheckIn /></Disclosure>
    <Disclosure title="Phone power & battery settings" icon="battery"><PowerMonitor /></Disclosure>
    <Disclosure title="Railroad crossing awareness" icon="train"><Bullets items={CROSSING_PROMPT} ordered /><Note>{NO_TRAIN_DETECTION}</Note><LinkBtn icon="train" onPress={() => open({ kind: "card", id: "crossing" })}>Railroad crossing card</LinkBtn></Disclosure>
    <Disclosure title="Before you lose signal" icon="map"><Bullets items={[
      "This build has no maps. Download the area in your map app and open it in airplane mode to prove it works.",
      "The field cards, the lost-mode steps and your packing list are part of the app and need no connection.",
      "The forecast shown is the last one fetched, with its time. It is not updated without a connection.",
      "Tell someone your route and your turn-around time before you go: Plan can share a page to leave with them.",
    ]} /></Disclosure>
  </View>;
}
