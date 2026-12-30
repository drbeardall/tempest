/** Settings, your data, and the evidence behind every rule in the app. */
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { CLINICAL_REVIEW_STATE, EVIDENCE, EVIDENCE_VERSION, RULES } from "../core";
import type { UserPrefs } from "../core";
import { Btn, Bullets, Callout, Chips, Details, KeyValue, LinkBtn, Section, T, Toggle } from "../kit";
import { NotLiveNote } from "../sheets";
import { useStore } from "../store";
import { FONT } from "../theme";
import { SourceList } from "./Today";
import { PowerMonitor } from "../power";
import { RefreshControls } from "../refresh-controls";

export default function Settings() {
  const { saved, patch, setPrefs, reset, open, c, scale, worldStatus, refresh } = useStore();
  const { settings, prefs } = saved;
  const [confirming, setConfirming] = useState(false);
  const counts = { bp: saved.health.bp.length, pulse: saved.health.pulse.length, glucose: saved.health.glucose.length, fluids: saved.health.fluids.length, packed: saved.plan.packed.length };
  const checked = EVIDENCE.filter((e) => e.checked).length;
  const rules = Object.entries(RULES);
  return (
    <View style={styles.page}>
      <PowerMonitor />
      <RefreshControls />
      <Section title="Appearance">
        <Chips
          label="Theme"
          wrap
          options={[
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
            { value: "system", label: "Match my phone" },
          ]}
          value={settings.theme}
          onChange={(theme) => patch({ settings: { ...settings, theme } })}
        />
        <Chips
          label="Text size"
          wrap
          options={[
            { value: 1, label: "Standard" },
            { value: 1.15, label: "Large" },
            { value: 1.3, label: "Largest" },
          ]}
          value={settings.textScale}
          onChange={(textScale) => patch({ settings: { ...settings, textScale } })}
        />
        <T v="hint">Your phone&apos;s own text-size setting is respected as well.</T>
        <Btn icon="today" onPress={() => patch({ welcomed: undefined })}>
          Show the welcome screen again
        </Btn>
      </Section>

      <Section title="About you" lead="These shape the advice. Each one is something you tell the app: nothing here is guessed from your behavior.">
        <View style={{ gap: 5 }}>
          <T v="label" color={c.ink2}>
            What should Veyentra call you?
          </T>
          <View style={[styles.input, { borderColor: c.line2, backgroundColor: c.surface }]}>
            <TextInput value={saved.name} onChangeText={(name) => patch({ name: name.slice(0, 40) })} autoComplete="given-name" accessibilityLabel="What should Veyentra call you? Optional" placeholderTextColor={c.ink3} style={{ flex: 1, fontFamily: FONT.ui, fontSize: 16 * scale, color: c.ink, paddingVertical: 10 }} />
          </View>
          <T v="hint">Optional. Used for the greeting on Today. It stays on this phone.</T>
        </View>
        <Chips
          label="Units"
          wrap
          options={[
            { value: "us", label: "°F, mph, miles" },
            { value: "metric", label: "°C, km/h, km" },
          ]}
          value={prefs.units}
          onChange={(units: UserPrefs["units"]) => setPrefs({ units })}
        />
        <T v="label" color={c.ink2}>
          In the same weather as other people, I usually feel
        </T>
        <Chips
          label="How I feel the temperature"
          wrap
          options={[
            { value: -1, label: "Colder" },
            { value: 0, label: "About the same" },
            { value: 1, label: "Warmer" },
          ]}
          value={prefs.thermal}
          onChange={(thermal: UserPrefs["thermal"]) => setPrefs({ thermal })}
        />
        <Chips
          label="Advice is for"
          wrap
          options={[
            { value: "adult", label: "An adult" },
            { value: "child", label: "A child" },
          ]}
          value={prefs.profile}
          onChange={(profile: UserPrefs["profile"]) => setPrefs({ profile })}
        />
        <Toggle label="I am in a group more sensitive to air pollution" detail="Heart or lung disease, older adults, children and teens, pregnancy, outdoor work." value={prefs.airSensitive} onChange={(airSensitive) => setPrefs({ airSensitive })} />
        <Toggle label="I manage diabetes and have a care plan" value={prefs.hasGlucosePlan} onChange={(hasGlucosePlan) => setPrefs({ hasGlucosePlan })} />
        <Toggle label="I use a glucose sensor app on this phone" detail="Battery advice will never tell you to switch on Low Power Mode." value={prefs.usesCgm} onChange={(usesCgm) => setPrefs({ usesCgm })} />
      </Section>

      <Section title="Places and data sources">
        <NotLiveNote />
        <Btn icon="pin" onPress={() => open({ kind: "place" })}>
          Choose a place
        </Btn>
        <SourceList />
        {worldStatus === "live" ? (
          <Btn icon="refresh" onPress={refresh}>
            Refresh
          </Btn>
        ) : null}
        <T v="hint">Weather, air and marine data by Open-Meteo.com. Alerts: U.S. National Weather Service. Tides: NOAA CO-OPS. Beach monitoring status: Oregon Health Authority. Only documented public sources are used.</T>
      </Section>

      <Section title="Your data" lead="Your health readings and checklist stay in this app's storage on this phone. Public weather requests use the selected location. No cloud language model is connected.">
        <KeyValue
          rows={[
            { label: "Blood pressure readings", value: String(counts.bp) },
            { label: "Pulse readings", value: String(counts.pulse) },
            { label: "Glucose readings", value: String(counts.glucose) },
            { label: "Fluid entries", value: String(counts.fluids) },
            { label: "Packing checks", value: String(counts.packed) },
          ]}
        />
        {confirming ? (
          <Callout tone="danger" icon="trash" title="Delete everything on this phone?">
            <T v="small">Your readings, your plan, your settings and your saved place are removed. This can&apos;t be undone.</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              <Btn
                kind="danger"
                icon="trash"
                onPress={() => {
                  reset();
                  setConfirming(false);
                }}
              >
                Delete it all
              </Btn>
              <Btn onPress={() => setConfirming(false)}>Keep it</Btn>
            </View>
          </Callout>
        ) : (
          <Btn icon="trash" onPress={() => setConfirming(true)}>
            Delete my data
          </Btn>
        )}
      </Section>

      <Section title="What this app is, and is not">
        <Bullets
          items={[
            "It is a planning aid built on public forecasts and published guidance. It is not a medical device and it does not diagnose or treat.",
            `Clinical review: ${CLINICAL_REVIEW_STATE}.`,
            "It has not been tested in the field. Sensors, alerts and timing can be wrong or late: check official sources before you rely on anything here.",
            "It never calls a place, a route or a plan safe. It shows what the sources say, what they do not cover, and what would change the picture.",
          ]}
        />
        <Details summary={`The ${rules.length} rules in this version`}>
          {rules.map(([id, r]) => (
            <View key={id} style={{ gap: 2, paddingVertical: 7 }}>
              <T v="strong">{r.title}</T>
              <T v="hint">
                {id} · {r.kind} · version {r.version}
              </T>
            </View>
          ))}
        </Details>
        <LinkBtn icon="book" onPress={() => open({ kind: "evidence", ids: EVIDENCE.map((e) => e.id), title: "Every source" })}>
          All {EVIDENCE.length} sources ({checked} re-read for this version)
        </LinkBtn>
        <T v="hint">Evidence register {EVIDENCE_VERSION}.</T>
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  input: { flexDirection: "row", alignItems: "center", minHeight: 46, paddingHorizontal: 13, borderRadius: 12, borderWidth: 1 },
});
