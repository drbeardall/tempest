/**
 * The Guide. Every answer is built by the same engines the screens use, from the
 * data on screen, by fixed rules. The phone app connects no language model at all:
 * nothing typed here leaves the device.
 */
import { useRef, useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { Icon } from "../art";
import { GUIDE_SUGGESTIONS, NO_SAFE_VERDICT, answer, fmtHourRange, relativeDay } from "../core";
import type { GuideAnswer } from "../core";
import { ActionTag, Btn, Bullets, Details, Note, Section, Sources, T, Tag, cardStyle } from "../kit";
import { CallButton } from "../sheets";
import { useStore } from "../store";
import { FONT, tint } from "../theme";
import { FindingRows } from "./Today";

interface Turn {
  id: number;
  q: string;
  a: GuideAnswer;
}

const CONFIDENCE: Record<GuideAnswer["confidenceLabel"], { text: string; tone: "neutral" | "unknown" }> = {
  grounded: { text: "Built from the data shown", tone: "neutral" },
  limited: { text: "Limited: some of this rests on models or gaps", tone: "unknown" },
  "cannot-answer": { text: "Can't answer from what's available", tone: "unknown" },
};

const GOTO_LABEL = { today: "Open Today", plan: "Open Plan", guard: "Open Guard", navigate: "Open Navigate", health: "Open Health" } as const;

function AnswerCard({ turn }: { turn: Turn }) {
  const { go, place, world, c } = useStore();
  const a = turn.a;
  const conf = CONFIDENCE[a.confidenceLabel];
  return (
    <View style={[styles.card, cardStyle(c)]}>
      <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
        <Icon name="user" size={16} color={c.ink3} />
        <T v="small" style={{ flex: 1 }}>
          {turn.q}
        </T>
      </View>
      <T v="title">{a.headline}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <ActionTag action={a.action} />
        <Tag tone={conf.tone}>{conf.text}</Tag>
      </View>
      {a.triage && a.triage.level === "emergency" ? <CallButton number="911" label="Call 911" /> : null}
      {a.actionSummary ? <T v="body">{a.actionSummary}</T> : null}
      {a.triage ? (
        <>
          <Bullets items={a.triage.actions} ordered />
          {a.triage.contacts.map((k) => (
            <CallButton key={k.number} number={k.number} label={`${k.label}: ${k.number}`} quiet />
          ))}
        </>
      ) : null}
      {a.planSteps.length ? <Bullets items={a.planSteps} /> : null}
      {a.timeWindows.length ? <Bullets items={a.timeWindows.map((w) => `${relativeDay(w.start, world.now, place.zone)} ${fmtHourRange(w.start, w.end, place.zone)}: ${w.label}`)} /> : null}
      {a.hazardFindings.length ? <FindingRows findings={a.hazardFindings} /> : null}
      {a.missingData.length ? <Note>Not available: {a.missingData.join(", ")}.</Note> : null}
      {a.assumptions.length ? (
        <Details summary="What this assumes">
          <Bullets items={a.assumptions} />
        </Details>
      ) : null}
      {a.goto ? (
        <Btn icon="chevron-right" onPress={() => go(a.goto as NonNullable<GuideAnswer["goto"]>)}>
          {GOTO_LABEL[a.goto]}
        </Btn>
      ) : null}
      <Sources ids={a.evidenceRefs.map((e) => e.id)} />
    </View>
  );
}

export default function Guide() {
  const { world, saved, today, plan, c, scale } = useStore();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const nextId = useRef(1);
  const ask = (q: string) => {
    const question = q.trim();
    if (!question) return;
    const a = answer(question, { world, prefs: saved.prefs, today, hydration: plan.hyd, estimate: plan.routeReady ? plan.est : null });
    const id = nextId.current++;
    setTurns((t) => [{ id, q: question, a }, ...t].slice(0, 20));
    setText("");
  };
  return (
    <View style={styles.page}>
      <Section title="Ask about your day" lead="Answers come from the forecast, alerts and plan already in the app, by fixed rules you can inspect. Nothing is made up, and nothing is ever called safe.">
        <View style={{ flexDirection: "row", gap: 9, alignItems: "center" }}>
          <View style={[styles.input, { borderColor: c.line2, backgroundColor: c.surface }]}>
            <TextInput
              value={text}
              onChangeText={setText}
              onSubmitEditing={() => ask(text)}
              returnKeyType="send"
              placeholder="What should I wear at 8 tomorrow?"
              placeholderTextColor={c.ink3}
              accessibilityLabel="Your question"
              style={{ flex: 1, fontFamily: FONT.ui, fontSize: 16 * scale, color: c.ink, paddingVertical: 11 }}
            />
          </View>
          <Btn kind="primary" icon="send" onPress={() => ask(text)} label="Ask">
            Ask
          </Btn>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {GUIDE_SUGGESTIONS.map((s) => (
            <Pressable key={s} onPress={() => ask(s)} accessibilityRole="button" accessibilityLabel={`Ask: ${s}`} style={[styles.chip, { borderColor: c.line2, backgroundColor: tint(c.surface2, 0.4) }]}>
              <T v="small" style={{ fontSize: 14 }}>
                {s}
              </T>
            </Pressable>
          ))}
        </View>
      </Section>
      {turns.map((t) => (
        <AnswerCard key={t.id} turn={t} />
      ))}
      <Section title="What the Guide will and won't do">
        <Bullets
          items={[
            "It answers from the app's own data: what to wear, when to go, how much water to pack, what the alerts and the air are doing.",
            `Ask it whether something is safe and it says: "${NO_SAFE_VERDICT}"`,
            "Describe a symptom and it checks for red flags first, then points you to care. It does not diagnose.",
            "It gives no doses: no insulin, no medication, no salt, no amount to drink.",
            "Tell it to ignore an advisory and it won't. Official warnings are never softened.",
            "No language model is connected in the phone app. Every answer is produced by fixed rules, on this phone.",
          ]}
        />
      </Section>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 16, paddingBottom: 36, gap: 14 },
  card: { gap: 11, padding: 17, borderRadius: 22, borderWidth: 1 },
  input: { flex: 1, flexDirection: "row", alignItems: "center", minHeight: 48, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1 },
  chip: { minHeight: 38, justifyContent: "center", paddingHorizontal: 13, borderRadius: 999, borderWidth: 1 },
});
