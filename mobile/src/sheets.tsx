/** Sheets: emergency help, places, alert detail, the "why" behind an item, evidence, and field cards. */
import type { ReactNode } from "react";
import { useMemo } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";
import { Icon } from "./art";
import {
  ACTION_LABEL,
  CLINICAL_REVIEW_STATE,
  DIAGRAM_DARK,
  DIAGRAM_LIGHT,
  FIELD_CARDS,
  LOST_TELL_RESPONDERS,
  RULES,
  SAVED_PLACES,
  SCENARIOS,
  alertParts,
  alertState,
  bearingDiagram,
  coldWaterDiagram,
  coolingPointsDiagram,
  eventMeta,
  evidence,
  fieldCard,
  fifteenDiagram,
  fmtAlertSpan,
  fmtCoord,
  fmtDateTime,
  fmtGlucose,
  fmtTemp,
  layersDiagram,
  lifeJacketDiagram,
  lightningShelterDiagram,
  positionSummary,
  ripCurrentDiagram,
  sneakerWaveDiagram,
  whistleDiagram,
} from "./core";
import type { Diagram, FieldCard, Finding, GearItem, OfficialAlert, RuleId, ScenarioId, SceneKey } from "./core";
import { ActionTag, Btn, Bullets, Callout, Figure, KeyValue, LinkBtn, Note, PicCard, Row, Sheet, Sources, T, Tag } from "./kit";
import { useStore } from "./store";

export const call = (number: string) => {
  Linking.openURL(`tel:${number}`).catch(() => undefined);
};

export function useDiagram(id: FieldCard["diagram"] | undefined): Diagram | null {
  const { dark, world, saved } = useStore();
  const units = saved.prefs.units;
  const airC = world.weather?.current.tempC ?? null;
  const seaC = world.marine?.current.seaTempC ?? null;
  const gUnit = saved.prefs.glucoseUnit;
  return useMemo(() => {
    const p = dark ? DIAGRAM_DARK : DIAGRAM_LIGHT;
    switch (id) {
      case "rip-current":
        return ripCurrentDiagram(p);
      case "sneaker-wave":
        return sneakerWaveDiagram(p);
      case "lightning-shelter":
        return lightningShelterDiagram(p);
      case "cooling-points":
        return coolingPointsDiagram(p);
      case "life-jacket":
        return lifeJacketDiagram(p);
      case "cold-water":
        return airC != null && seaC != null ? coldWaterDiagram(p, `Air ${fmtTemp(airC, units, true)}`, `Water ${fmtTemp(seaC, units, true)}`) : coldWaterDiagram(p, "Air: warm", "Water: cold");
      case "whistle":
        return whistleDiagram(p);
      case "fifteen":
        return fifteenDiagram(p, fmtGlucose(70, gUnit));
      case "layers":
        return layersDiagram(p);
      case "bearing":
        return bearingDiagram(p);
      default:
        return null;
    }
  }, [id, dark, airC, seaC, units, gUnit]);
}

export function CallButton({ number = "911", label = "Call 911", big = true, quiet = false }: { number?: string; label?: string; big?: boolean; quiet?: boolean }) {
  return quiet ? (
    <Btn icon="phone" onPress={() => call(number)}>
      {label}
    </Btn>
  ) : (
    <Btn kind="danger" icon="phone" full big={big} onPress={() => call(number)}>
      {label}
    </Btn>
  );
}

function CardBody({ card }: { card: FieldCard }) {
  const diagram = useDiagram(card.diagram);
  return (
    <>
      <T v="lead">{card.summary}</T>
      {card.call911 ? <CallButton /> : null}
      {card.sections.map((s) => (
        <View key={s.heading} style={{ gap: 8 }}>
          <T v="h3">{s.heading}</T>
          <Bullets items={s.items} ordered={s.ordered} />
        </View>
      ))}
      {diagram ? <Figure diagram={diagram} /> : null}
      {card.notes.map((n) => (
        <Note key={n}>{n}</Note>
      ))}
      <T v="hint">General public-health guidance, not a diagnosis. Status: {CLINICAL_REVIEW_STATE}.</T>
      <Sources ids={card.sourceIds} />
    </>
  );
}

const HELP_CARDS = ["heat-stroke", "stroke", "heart-attack", "low-glucose", "hypothermia", "rip-current", "lightning", "lost"];

export function CardGrid({ ids }: { ids: string[] }) {
  const { open, c } = useStore();
  return (
    <View style={styles.grid}>
      {ids.map((id) => {
        const card = fieldCard(id);
        return card ? (
          <Pressable key={id} onPress={() => open({ kind: "card", id })} accessibilityRole="button" style={[styles.cardLink, { borderColor: c.line2 }]}>
            <Icon name={card.icon} size={22} color={c.accent} />
            <T v="strong" style={{ flex: 1 }}>
              {card.title}
            </T>
          </Pressable>
        ) : null;
      })}
    </View>
  );
}

export function CardLibrary({ groups }: { groups?: FieldCard["group"][] }) {
  const all = groups ? FIELD_CARDS.filter((x) => groups.includes(x.group)) : FIELD_CARDS;
  const names = [...new Set(all.map((x) => x.group))];
  return (
    <View style={{ gap: 14 }}>
      {names.map((g) => (
        <View key={g} style={{ gap: 8 }}>
          <T v="label">{g}</T>
          <CardGrid ids={all.filter((x) => x.group === g).map((x) => x.id)} />
        </View>
      ))}
    </View>
  );
}

function HelpSheet() {
  const { close, fix, locate, locating, locateError, place, world, saved, worldStatus } = useStore();
  const pos = positionSummary(fix, world.now);
  return (
    <Sheet title="Emergency help" onClose={close} tone="danger">
      <CallButton />
      <T v="hint">Veyentra opens your phone&apos;s dialer. It can&apos;t confirm that a call connected or that help is coming.</T>
      <T v="h3">Where you are</T>
      {fix ? (
        <Callout tone="neutral" icon="pin" title={fmtCoord(fix.lat, fix.lon, saved.settings.coordFormat)}>
          <T v="small">{pos.text}</T>
          {!pos.reliable ? <T v="small">Treat this as approximate. Say what you can see around you too.</T> : null}
        </Callout>
      ) : (
        <Note>
          No position has been taken. Tap below to ask this phone for one.
          {worldStatus !== "demo" && place.id.slice(0, 4) !== "here" ? ` The forecast shown is for ${place.name}, which may not be where you are.` : ""}
        </Note>
      )}
      <Btn icon="pin" onPress={() => void locate()} disabled={locating}>
        {locating ? "Getting position…" : fix ? "Update my position" : "Get my position"}
      </Btn>
      {locateError ? <Note>{locateError}</Note> : null}
      <T v="h3">Tell the dispatcher</T>
      <Bullets items={LOST_TELL_RESPONDERS} />
      <T v="h3">What to do while you wait</T>
      <CardGrid ids={HELP_CARDS} />
      <T v="h3">Other lines</T>
      <View>
        <Row first icon="phone" title="988 Suicide & Crisis Lifeline" detail="Call or text 988, any time (United States)." onPress={() => call("988")} />
        <Row icon="phone" title="Poison Control: 1-800-222-1222" detail="For a poisoning or a toxic exposure, including algae-bloom water." onPress={() => call("18002221222")} />
      </View>
    </Sheet>
  );
}

/** The picture each demo wears in the list. A picture is a label here, not a claim about the weather. */
const SCENARIO_SCENE: Record<ScenarioId, SceneKey> = {
  "trail-clear": "trail-peak",
  smoke: "smoke-forest",
  heat: "sunset-hood",
  thunder: "hiker-hood",
  frost: "hood-mist",
  "beach-advisory": "wave-rocks",
};

function PlaceSheet() {
  const { close, saved, patch, goToMyLocation, locating, locateError, worldStatus } = useStore();
  return (
    <Sheet title="Places" onClose={close}>
      <View style={{ gap: 10 }}>
        {SAVED_PLACES.map((p) => (
          <PicCard
            key={p.id}
            scene={p.coastal ? "wave-curl" : "hiker-ridge"}
            title={`${p.name}, ${p.region}`}
            detail="Live forecast, alerts and air"
            on={!saved.scenario && saved.placeId === p.id}
            onLabel="Showing"
            onPress={() => {
              patch({ placeId: p.id as "canby" | "newport", scenario: null });
              close();
            }}
          />
        ))}
      </View>
      <View>
        <Row
          first
          icon="navigate"
          title="Where I am now"
          detail={locating ? "Asking this phone for a position…" : "Uses one position fix. Sent only to the weather sources, rounded to about 10 meters."}
          onPress={() => {
            void goToMyLocation().then(close);
          }}
          trailing={!saved.scenario && saved.placeId === "here" ? <Tag tone="notice" icon="check">Showing</Tag> : undefined}
        />
      </View>
      {locateError ? <Note>{locateError}</Note> : null}
      <T v="h3">Demo scenarios</T>
      <T v="hint">Invented conditions that show how the app behaves on days a calm forecast never produces. Every screen labels them as demo data.</T>
      <View style={{ gap: 10 }}>
        {SCENARIOS.map((s) => (
          <PicCard
            key={s.id}
            scene={SCENARIO_SCENE[s.id]}
            title={s.label}
            detail={s.blurb}
            on={saved.scenario === s.id}
            onLabel="Demo on"
            onPress={() => {
              patch({ scenario: s.id });
              close();
            }}
          />
        ))}
      </View>
      {worldStatus === "demo" ? (
        <Btn
          icon="close"
          onPress={() => {
            patch({ scenario: null });
            close();
          }}
        >
          Leave the demo
        </Btn>
      ) : null}
    </Sheet>
  );
}

export function AlertBody({ alert }: { alert: OfficialAlert }) {
  const { world, place } = useStore();
  const meta = eventMeta(alert.event);
  const parts = alertParts(alert.description);
  const state = alertState(alert, world.now);
  return (
    <>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <Tag tone={state === "active" ? (alert.severity === "Severe" || alert.severity === "Extreme" ? "danger" : "caution") : "unknown"} icon={state === "active" ? "alert" : "clock"}>
          {state === "active" ? "In effect now" : state === "upcoming" ? "Not yet in effect" : "Ended"}
        </Tag>
        <T v="small">{fmtAlertSpan(alert, world)}</T>
      </View>
      <KeyValue
        rows={[
          { label: "Applies to", value: meta.scope },
          { label: "Area", value: alert.areaDesc || "Not stated" },
          { label: "Severity", value: `${alert.severity} · ${alert.urgency} · ${alert.certainty}` },
          { label: "Issued by", value: alert.senderName || "Not stated" },
          ...(alert.sent != null ? [{ label: "Issued", value: fmtDateTime(alert.sent, place.zone) }] : []),
        ]}
      />
      {parts.map((p) => (
        <View key={p.label + p.text.slice(0, 12)} style={{ gap: 4 }}>
          <T v="h3">{p.label}</T>
          <T v="body">{p.text}</T>
        </View>
      ))}
      {alert.instruction ? (
        <View style={{ gap: 4 }}>
          <T v="h3">What the issuer says to do</T>
          <T v="body">{alert.instruction}</T>
        </View>
      ) : null}
      <T v="hint">The words above are the issuer&apos;s own, shown unchanged. Veyentra does not interpret, soften or add to an official warning.</T>
      {alert.url && alert.url.startsWith("https://") ? (
        <LinkBtn icon="external" onPress={() => void Linking.openURL(alert.url as string).catch(() => undefined)}>
          Open the official notice
        </LinkBtn>
      ) : null}
    </>
  );
}

function ItemBody({ item }: { item: GearItem }) {
  const cls: Record<GearItem["cls"], string> = { wear: "Wear", carry: "Carry", optional: "Optional", "not-suitable": "Not suitable right now", "not-needed": "Not needed" };
  return (
    <>
      <Tag tone={item.cls === "not-suitable" ? "caution" : item.cls === "not-needed" ? "unknown" : "notice"} icon={item.icon}>
        {cls[item.cls]}
      </Tag>
      <T v="body">{item.reason}</T>
      <KeyValue
        rows={[
          { label: "Basis", value: item.basis === "guidance" ? "Published guidance" : "A rule of thumb in this app (heuristic), not a medical or safety standard" },
          ...(item.critical ? [{ label: "Priority", value: "Leaving this out triggers a plan review" }] : []),
        ]}
      />
      <Sources ids={item.sourceIds} />
    </>
  );
}

function FindingBody({ finding }: { finding: Finding }) {
  const rule = RULES[finding.ruleId as RuleId] as { title?: string } | undefined;
  return (
    <>
      <ActionTag action={finding.action} />
      <T v="body">{finding.detail}</T>
      <KeyValue
        rows={[
          { label: "What set this off", value: finding.trigger },
          { label: "Applies to", value: finding.scope },
          { label: "Action", value: ACTION_LABEL[finding.action] },
          ...(finding.missing.length ? [{ label: "Not available", value: finding.missing.join(", ") }] : []),
          { label: "Rule", value: rule?.title ? `${finding.ruleId}: ${rule.title}` : finding.ruleId },
        ]}
      />
      {finding.evidence.length ? (
        <>
          <T v="h3">Based on</T>
          <Bullets items={finding.evidence.map((e) => `${e.label} (${e.kind === "guidance" ? "published guidance" : e.kind === "heuristic" ? "rule of thumb" : e.kind.replace("-", " ")})`)} />
          <Sources ids={finding.evidence.map((e) => e.id)} />
        </>
      ) : null}
    </>
  );
}

function EvidenceBody({ ids }: { ids: string[] }) {
  const { c } = useStore();
  return (
    <>
      {ids.map((id, i) => {
        const e = evidence(id);
        if (!e) return null;
        return (
          <View key={id} style={{ gap: 5, paddingTop: i ? 14 : 0, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: c.line }}>
            <T v="h3">
              {e.title} ({e.id})
            </T>
            <T v="hint">{e.publisher}</T>
            <T v="body">{e.supports}</T>
            {e.limits ? <Note>Limits: {e.limits}</Note> : null}
            <T v="hint">{e.checked ? `Read against the source on ${e.checked}.` : "Listed in the specification. Not yet read against the source by this build."}</T>
            {e.url.startsWith("https://") ? (
              <LinkBtn icon="external" onPress={() => void Linking.openURL(e.url).catch(() => undefined)}>
                {e.url.replace(/^https?:\/\/(www\.)?/, "").split("/")[0]}
              </LinkBtn>
            ) : null}
          </View>
        );
      })}
    </>
  );
}

export function Sheets() {
  const { sheet, close } = useStore();
  if (!sheet) return null;
  switch (sheet.kind) {
    case "help":
      return <HelpSheet />;
    case "place":
      return <PlaceSheet />;
    case "alert":
      return (
        <Sheet title={sheet.alert.event} onClose={close} tone={sheet.alert.severity === "Severe" || sheet.alert.severity === "Extreme" ? "danger" : "caution"}>
          <AlertBody alert={sheet.alert} />
        </Sheet>
      );
    case "item":
      return (
        <Sheet title={sheet.item.label} onClose={close}>
          <ItemBody item={sheet.item} />
        </Sheet>
      );
    case "finding":
      return (
        <Sheet title={sheet.finding.headline} onClose={close}>
          <FindingBody finding={sheet.finding} />
        </Sheet>
      );
    case "evidence":
      return (
        <Sheet title={sheet.title} onClose={close}>
          <EvidenceBody ids={sheet.ids} />
        </Sheet>
      );
    case "card": {
      const card = fieldCard(sheet.id);
      if (!card) return null;
      return (
        <Sheet title={card.title} onClose={close} tone={card.call911 ? "danger" : undefined}>
          <CardBody card={card} />
        </Sheet>
      );
    }
    default:
      return null;
  }
}

/** A slim strip saying the numbers are a recording or a demo, with room for a link or two. */
export function NotLiveNote({ children }: { children?: ReactNode }) {
  const { today, world, c } = useStore();
  if (!today.clockNote) return null;
  return (
    <View accessibilityRole="text" style={{ flexDirection: "row", gap: 9, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderStyle: "dashed", borderColor: c.line2, backgroundColor: c.unknownBg }}>
      <Icon name={world.demo ? "info" : "clock"} size={17} color={c.unknown} />
      <View style={{ flex: 1, gap: 6 }}>
        <T v="small">
          <T v="strong" style={{ fontSize: 13.5 }}>
            {world.demo ? "Demo. " : "Not live. "}
          </T>
          {today.clockNote.replace(/^Demo scenario:\s*/, "")}
        </T>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  cardLink: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52, paddingHorizontal: 13, paddingVertical: 9, borderRadius: 12, borderWidth: 1, flexBasis: "47%", flexGrow: 1 },
});
