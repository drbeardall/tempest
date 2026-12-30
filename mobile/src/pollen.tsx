import { Linking } from "react-native";
import { POLLEN_LABELS, POLLEN_SPECIES, fmtClock, pollenAt, sourceLine } from "./core";
import { Callout, KeyValue, LinkBtn, Section, T } from "./kit";
import { useStore } from "./store";

export function PollenPanel() {
  const { world, place } = useStore();
  const snapshot = world.pollen;
  const point = snapshot ? pollenAt(snapshot, world.now) : null;
  const values = point ? POLLEN_SPECIES.filter((s) => point.concentrations[s] != null) : [];
  const source = snapshot ? sourceLine(snapshot.prov, world.now, place.zone) : null;
  return (
    <Section title="Pollen forecast" lead="Species-specific concentrations, when the connected model covers this location.">
      {values.length ? <>
        <KeyValue rows={POLLEN_SPECIES.map((species) => ({ label: POLLEN_LABELS[species], value: point?.concentrations[species] == null ? "Not supplied" : `${point.concentrations[species]?.toFixed(1)} grains/m³` }))} />
        <T v="hint">Modeled for {point ? fmtClock(point.t, place.zone) : "the supplied forecast hour"}. These are concentrations, not an allergy diagnosis or an AQI.</T>
      </> : <Callout tone="unknown" icon="pollen" title={world.pollenCoverage === "out-of-coverage" ? "Outside this model's pollen coverage" : "Pollen values unavailable"}><T v="small">{snapshot?.reason || "No species-specific pollen values were supplied for this location. Missing data is not zero pollen."}</T></Callout>}
      {source ? <T v="hint">{source.text}{source.state === "stale" ? " · out of date" : ""}</T> : null}
      <T v="small">Coverage varies by region. Follow your existing allergy or asthma care plan; do not change medication based only on this panel.</T>
      <LinkBtn icon="book" onPress={() => void Linking.openURL("https://open-meteo.com/en/docs/air-quality-api").catch(() => undefined)}>Pollen source and coverage</LinkBtn>
    </Section>
  );
}
