"use client";

/**
 * The Guide. Every answer is built by the same engines the screens use, from the
 * data on screen, by fixed rules. A language model is optional, opt-in, and only
 * ever re-words an answer that already exists: its text is checked against the
 * facts before it is shown, and thrown away if it adds anything.
 */
import { useRef, useState } from "react";
import { GUIDE_SUGGESTIONS, NO_SAFE_VERDICT, answer, buildAiPrompt, fmtHourRange, guardAiText, mayUseAi, relativeDay } from "../core.ts";
import type { GuideAnswer } from "../core.ts";
import { ActionTag, Button, Callout, List, Section, Sources, ToneTag } from "../kit.tsx";
import { usePlanModel } from "../planModel.ts";
import { useStore } from "../store.tsx";
import { Icon } from "../svg.tsx";
import { FindingRows } from "./Today.tsx";

interface Turn {
  id: number;
  q: string;
  a: GuideAnswer;
  ai: { state: "idle" | "asking" | "shown" | "rejected" | "failed"; text?: string; reasons?: string[] };
}

const CONFIDENCE: Record<GuideAnswer["confidenceLabel"], { text: string; tone: "neutral" | "unknown" }> = {
  grounded: { text: "Built from the data shown", tone: "neutral" },
  limited: { text: "Limited: some of this rests on models or gaps", tone: "unknown" },
  "cannot-answer": { text: "Can't answer from what's available", tone: "unknown" },
};

const GOTO_LABEL = { today: "Open Today", plan: "Open Plan", guard: "Open Guard", navigate: "Open Navigate", health: "Open Health" } as const;

function AnswerCard({ turn, onReword }: { turn: Turn; onReword: (id: number) => void }) {
  const { go, place, world, host, saved } = useStore();
  const a = turn.a;
  const canAi = Boolean(host.ask) && mayUseAi(a);
  const conf = CONFIDENCE[a.confidenceLabel];
  return (
    <article className="vy-answer">
      <p className="vy-answer-q">
        <Icon name="user" size={16} />
        {turn.q}
      </p>
      <div className="vy-answer-a">
        <h2>{a.headline}</h2>
        <div className="vy-row-tags">
          <ActionTag action={a.action} />
          <ToneTag tone={conf.tone}>{conf.text}</ToneTag>
        </div>
        {a.triage && a.triage.level === "emergency" ? (
          <a className="vy-btn vy-btn-danger vy-btn-full vy-btn-xl" href="tel:911">
            <Icon name="phone" size={22} />
            Call 911
          </a>
        ) : null}
        {a.actionSummary ? <p className="vy-answer-sum">{a.actionSummary}</p> : null}
        {a.triage ? (
          <>
            <List items={a.triage.actions} ordered />
            {a.triage.contacts.map((c) => (
              <a key={c.number} className="vy-btn vy-btn-quiet" href={`tel:${c.number.replace(/[^0-9]/g, "")}`}>
                <Icon name="phone" size={18} />
                {c.label}: {c.number}
              </a>
            ))}
          </>
        ) : null}
        {a.planSteps.length ? <List items={a.planSteps} /> : null}
        {a.timeWindows.length ? (
          <ul className="vy-list">
            {a.timeWindows.map((w) => (
              <li key={w.start}>
                <strong>
                  {relativeDay(w.start, world.now, place.zone)} {fmtHourRange(w.start, w.end, place.zone)}
                </strong>
                : {w.label}
              </li>
            ))}
          </ul>
        ) : null}
        {a.hazardFindings.length ? <FindingRows findings={a.hazardFindings} /> : null}
        {a.missingData.length ? <p className="vy-note">Not available: {a.missingData.join(", ")}.</p> : null}
        {a.assumptions.length ? (
          <details className="vy-details">
            <summary>What this assumes</summary>
            <List items={a.assumptions} />
          </details>
        ) : null}

        {turn.ai.state === "shown" && turn.ai.text ? (
          <div className="vy-ai">
            <p>{turn.ai.text}</p>
            <p className="vy-hint">Re-worded by {host.askLabel} from the answer above, then checked against its facts. The answer above is the one to act on.</p>
          </div>
        ) : null}
        {turn.ai.state === "rejected" ? (
          <p className="vy-note">A re-wording came back, but it failed the safety check ({(turn.ai.reasons ?? []).join("; ")}), so it is not shown. The answer above stands.</p>
        ) : null}
        {turn.ai.state === "failed" ? <p className="vy-note">The re-wording could not be fetched. The answer above does not depend on it.</p> : null}

        <div className="vy-callout-actions">
          {a.goto ? (
            <Button icon="chevron-right" onClick={() => go(a.goto as NonNullable<GuideAnswer["goto"]>)}>
              {GOTO_LABEL[a.goto]}
            </Button>
          ) : null}
          {canAi && turn.ai.state !== "shown" ? (
            <Button icon="guide" onClick={() => onReword(turn.id)} disabled={turn.ai.state === "asking"}>
              {turn.ai.state === "asking" ? "Asking…" : saved.aiConsent ? "Say it another way" : `Say it another way (uses ${host.askLabel})`}
            </Button>
          ) : null}
          <Sources ids={a.evidenceRefs.map((e) => e.id)} />
        </div>
        {host.ask && !mayUseAi(a) ? <p className="vy-hint">Not sent to a language model: emergencies, symptoms, readings and anything about dosing are answered by fixed rules only.</p> : null}
      </div>
    </article>
  );
}

export default function Guide() {
  const { world, saved, today, host, patch } = useStore();
  const plan = usePlanModel();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState("");
  const [pending, setPending] = useState<number | null>(null);
  const nextId = useRef(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const ask = (q: string) => {
    const question = q.trim();
    if (!question) return;
    const a = answer(question, { world, prefs: saved.prefs, today, hydration: plan.hyd, estimate: plan.routeReady ? plan.est : null });
    const id = nextId.current++;
    const turn: Turn = { id, q: question, a, ai: { state: "idle" } };
    setTurns((t) => [turn, ...t].slice(0, 20));
    setText("");
  };

  const runReword = async (id: number) => {
    const turn = turns.find((t) => t.id === id);
    const askModel = host.ask;
    if (!turn || !askModel || !mayUseAi(turn.a)) return;
    const setAi = (ai: Turn["ai"]) => setTurns((ts) => ts.map((t) => (t.id === id ? { ...t, ai } : t)));
    setAi({ state: "asking" });
    try {
      const reply = (await askModel(buildAiPrompt(turn.q, turn.a, world.place.name))).trim();
      const check = guardAiText(reply, turn.a);
      setAi(check.ok ? { state: "shown", text: reply } : { state: "rejected", reasons: check.reasons });
    } catch {
      setAi({ state: "failed" });
    }
  };
  const onReword = (id: number) => {
    if (!saved.aiConsent) {
      setPending(id);
      return;
    }
    void runReword(id);
  };
  const pendingTurn = pending != null ? turns.find((t) => t.id === pending) : null;

  return (
    <div className="vy-page">
      <Section title="Ask about your day" lead="Answers come from the forecast, alerts and plan already in the app, by fixed rules you can inspect. Nothing is made up, and nothing is ever called safe.">
        <form
          className="vy-ask"
          onSubmit={(e) => {
            e.preventDefault();
            ask(text);
          }}
        >
          <label className="vy-sr" htmlFor="vy-ask-input">
            Your question
          </label>
          <div className="vy-input">
            <input id="vy-ask-input" ref={inputRef} type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="What should I wear at 8 tomorrow?" autoComplete="off" maxLength={300} enterKeyHint="send" />
          </div>
          <Button type="submit" kind="primary" icon="send" label="Ask">
            Ask
          </Button>
        </form>
        <div className="vy-chips vy-chips-wrap" role="group" aria-label="Try one of these">
          {GUIDE_SUGGESTIONS.map((s) => (
            <button key={s} type="button" className="vy-chip" onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      </Section>

      {pendingTurn ? (
        <Callout tone="notice" icon="lock" title={`Send this answer to ${host.askLabel}?`}>
          <p>
            To say it another way, the app sends your question and the facts of this one answer. It does not send your location, your health log, your saved plan or anything else. The reply is checked against those facts before you see it.
          </p>
          <details className="vy-details">
            <summary>Exactly what would be sent</summary>
            <List items={[`Your question: "${pendingTurn.q}"`, `Place name: ${world.place.name}`, ...pendingTurn.a.facts.slice(0, 24)]} />
          </details>
          <div className="vy-callout-actions">
            <Button
              kind="primary"
              onClick={() => {
                patch({ aiConsent: true });
                const id = pendingTurn.id;
                setPending(null);
                void runReword(id);
              }}
            >
              Allow
            </Button>
            <Button onClick={() => setPending(null)}>Not now</Button>
          </div>
        </Callout>
      ) : null}

      {turns.length ? (
        <div className="vy-answers" aria-live="polite">
          {turns.map((t) => (
            <AnswerCard key={t.id} turn={t} onReword={onReword} />
          ))}
        </div>
      ) : (
        <Section title="What the Guide will and won't do">
          <List
            items={[
              "It answers from the app's own data: what to wear, when to go, how much water to pack, what the alerts and the air are doing.",
              `Ask it whether something is safe and it says: "${NO_SAFE_VERDICT}"`,
              "Describe a symptom and it checks for red flags first, then points you to care. It does not diagnose.",
              "It gives no doses: no insulin, no medication, no salt, no amount to drink.",
              "Tell it to ignore an advisory and it won't. Official warnings are never softened.",
              host.ask ? `It can ask ${host.askLabel} to say an answer another way, if you allow it. That text is checked against the facts first.` : "No language model is connected in this build. Every answer is produced by fixed rules.",
            ]}
          />
        </Section>
      )}
    </div>
  );
}
