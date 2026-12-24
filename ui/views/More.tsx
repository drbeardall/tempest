"use client";

/** Settings, your data, and the evidence behind every rule in the app. */
import { createElement, useState } from "react";
import { CLINICAL_REVIEW_STATE, EVIDENCE, EVIDENCE_VERSION, RULES } from "../core.ts";
import type { UserPrefs } from "../core.ts";
import { Button, Callout, Chips, KeyValue, List, Section, Toggle, ToneTag } from "../kit.tsx";
import { SourceList } from "./Today.tsx";
import { useStore } from "../store.tsx";
import type { Settings } from "../store.tsx";
import { Icon } from "../svg.tsx";

export default function More() {
  const { saved, patch, setPrefs, reset, host, open, world, worldStatus, worldErrors, refresh } = useStore();
  const { settings, prefs } = saved;
  const [confirming, setConfirming] = useState(false);
  const [exported, setExported] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "checked" | "unchecked">("all");
  const setSettings = (p: Partial<Settings>) => patch({ settings: { ...settings, ...p } });
  const counts = { bp: saved.health.bp.length, glucose: saved.health.glucose.length, fluids: saved.health.fluids.length, packed: saved.plan.packed.length };
  const checked = EVIDENCE.filter((e) => e.checked).length;
  const shown = EVIDENCE.filter((e) => (filter === "all" ? true : filter === "checked" ? Boolean(e.checked) : !e.checked));

  const exportData = async () => {
    if (!host.save) return;
    const ok = await host.save("veyentra-my-data.json", JSON.stringify({ exportedAt: new Date().toISOString(), app: "Veyentra", note: "Everything this app has stored on this device.", data: saved }, null, 2), "application/json");
    setExported(ok ? "Saved. The file contains your health log: keep it somewhere private." : "The file could not be saved here.");
  };

  return (
    <div className="vy-page">
      <Section title="Appearance">
        <Chips
          label="Theme"
          options={[
            { value: "system", label: "Match my device" },
            { value: "dark", label: "Dark" },
            { value: "light", label: "Light" },
          ]}
          value={settings.theme}
          onChange={(theme: Settings["theme"]) => setSettings({ theme })}
        />
        <Chips
          label="Text size"
          options={[
            { value: 1, label: "Standard" },
            { value: 1.15, label: "Large" },
            { value: 1.3, label: "Largest" },
          ]}
          value={settings.textScale}
          onChange={(textScale: Settings["textScale"]) => setSettings({ textScale })}
        />
        <Toggle label="Reduce motion" detail="Stops the picture's slow arrival, the falling rain and the sheet animations." checked={settings.motion === "reduce"} onChange={(on) => setSettings({ motion: on ? "reduce" : "system" })} />
        <div>
          <Button icon="today" onClick={() => patch({ welcomed: undefined })}>
            Show the welcome screen again
          </Button>
        </div>
      </Section>

      <Section title="About you" lead="These shape the advice. Each one is something you tell the app: nothing here is guessed from your behavior.">
        <div className="vy-field" style={{ maxWidth: "18rem" }}>
          <label htmlFor="vy-name">What should Veyentra call you?</label>
          <div className="vy-input">
            <input id="vy-name" type="text" autoComplete="given-name" maxLength={40} value={saved.name} onChange={(e) => patch({ name: e.target.value })} aria-describedby="vy-name-h" />
          </div>
          <span className="vy-hint" id="vy-name-h">
            Optional. Used for the greeting on Today. It stays on this device.
          </span>
        </div>
        <Chips
          label="Units"
          options={[
            { value: "us", label: "°F, mph, miles" },
            { value: "metric", label: "°C, km/h, km" },
          ]}
          value={prefs.units}
          onChange={(units: UserPrefs["units"]) => setPrefs({ units })}
        />
        <Chips
          label="In the same weather as other people, I usually feel"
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
          options={[
            { value: "adult", label: "An adult" },
            { value: "child", label: "A child" },
          ]}
          value={prefs.profile}
          onChange={(profile: UserPrefs["profile"]) => setPrefs({ profile })}
        />
        <Toggle label="I am in a group more sensitive to air pollution" detail="Heart or lung disease, older adults, children and teens, pregnancy, outdoor work." checked={prefs.airSensitive} onChange={(airSensitive) => setPrefs({ airSensitive })} />
        <Toggle label="I manage diabetes and have a care plan" checked={prefs.hasGlucosePlan} onChange={(hasGlucosePlan) => setPrefs({ hasGlucosePlan })} />
        <Toggle label="I use a glucose sensor app on this phone" detail="Battery advice will never tell you to switch on Low Power Mode." checked={prefs.usesCgm} onChange={(usesCgm) => setPrefs({ usesCgm })} />
      </Section>

      <Section title="Places and data sources" aside={<ToneTag tone={worldStatus === "live" ? "neutral" : "unknown"} icon={worldStatus === "live" ? "check" : "clock"}>{worldStatus === "live" ? "Live" : worldStatus === "demo" ? "Demo scenario" : worldStatus === "loading" ? "Loading" : "Saved forecast"}</ToneTag>}>
        <SourceList />
        {worldErrors.length ? <p className="vy-note">Did not answer on the last try: {worldErrors.map((e) => e.source).join(", ")}.</p> : null}
        {world.recorded ? <p className="vy-note">{world.recorded.reason}</p> : null}
        <div className="vy-callout-actions">
          <Button icon="pin" onClick={() => open({ kind: "place" })}>
            Places and demo scenarios
          </Button>
          {host.fetch ? (
            <Button icon="refresh" onClick={refresh}>
              Refresh now
            </Button>
          ) : null}
        </div>
        <p className="vy-hint">Weather, air and marine data by Open-Meteo.com. Alerts: U.S. National Weather Service. Tides: NOAA CO-OPS. Beach monitoring status: Oregon Health Authority. Only documented public sources are used.</p>
      </Section>

      <Section title="Your data" lead="Everything you enter stays in this browser on this device. There is no account and no server copy.">
        <KeyValue
          rows={[
            { label: "Blood pressure readings", value: String(counts.bp) },
            { label: "Glucose readings", value: String(counts.glucose) },
            { label: "Fluid entries", value: String(counts.fluids) },
            { label: "Packing checks", value: String(counts.packed) },
            { label: "Sent to a language model", value: host.ask ? (saved.aiConsent ? `Only an answer you ask to have re-worded, with its facts. Never your health log or location.` : "Nothing. You haven't allowed it.") : "Nothing. No model is connected in this build." },
            { label: "Sent to weather sources", value: "The coordinates of the place shown, rounded to about 10 meters. Nothing about you." },
          ]}
        />
        {host.ask && saved.aiConsent ? <Toggle label={`Allow re-wording by ${host.askLabel}`} checked={saved.aiConsent} onChange={(aiConsent) => patch({ aiConsent })} /> : null}
        <div className="vy-callout-actions">
          {host.save ? (
            <Button icon="download" onClick={() => void exportData()}>
              Export a copy
            </Button>
          ) : null}
          {confirming ? (
            <>
              <Button
                kind="danger"
                icon="trash"
                onClick={() => {
                  reset();
                  setConfirming(false);
                  setExported("Everything stored by this app on this device was deleted.");
                }}
              >
                Yes, delete everything
              </Button>
              <Button onClick={() => setConfirming(false)}>Keep it</Button>
            </>
          ) : (
            <Button icon="trash" onClick={() => setConfirming(true)}>
              Delete everything
            </Button>
          )}
        </div>
        {confirming ? <p className="vy-note">This removes your settings, your plan and your whole health log from this device. It cannot be undone.</p> : null}
        {exported ? (
          <p className="vy-note" role="status">
            {exported}
          </p>
        ) : null}
      </Section>

      <Section title="Evidence" aside={<span className="vy-muted">Version {EVIDENCE_VERSION}</span>} lead={`Every recommendation traces to one of these sources or is labeled as the app's own rule of thumb. ${checked} of ${EVIDENCE.length} have been read against the live source by this build; the rest are listed from the specification and say so.`}>
        <Callout tone="unknown" icon="info" title="Not clinically reviewed">
          <p>Status: {CLINICAL_REVIEW_STATE}. The health content restates published public guidance. No clinician has reviewed this build, and it has not been tested in the field.</p>
        </Callout>
        <Chips
          label="Show"
          options={[
            { value: "all", label: `All ${EVIDENCE.length}` },
            { value: "checked", label: `Read ${checked}` },
            { value: "unchecked", label: `Not yet read ${EVIDENCE.length - checked}` },
          ]}
          value={filter}
          onChange={setFilter}
        />
        <details className="vy-details">
          <summary>Browse the sources ({shown.length})</summary>
        <div className="vy-ledger">
          {shown.map((e) => (
            <button key={e.id} type="button" className="vy-row vy-row-btn" onClick={() => open({ kind: "evidence", ids: [e.id], title: e.title })}>
              <span className="vy-row-body">
                <span className="vy-row-title">{e.title}</span>
                <span className="vy-row-detail">
                  {e.publisher} · {e.id} · {e.checked ? `read ${e.checked}` : "not yet read"}
                </span>
              </span>
              <Icon name="chevron-right" size={18} className="vy-row-chev" />
            </button>
          ))}
        </div>
        </details>
        <details className="vy-details">
          <summary>The app&apos;s own rules ({Object.keys(RULES).length})</summary>
          <KeyValue rows={(Object.keys(RULES) as (keyof typeof RULES)[]).map((id) => ({ label: `${id} v${RULES[id].version}`, value: `${RULES[id].title} (${RULES[id].kind === "heuristic" ? "rule of thumb" : "rule"})` }))} />
        </details>
      </Section>

      <Section title="About this build">
        <List
          items={[
            "Veyentra is a working name, pending trademark clearance.",
            "The pictures are original vector art drawn by the app from the forecast: the sun and moon sit where they really are for the place and hour.",
            "There is no overall wellness score, no \"safe\" badge and no crime or threat rating. Each of those would reassure without evidence.",
            "Not in this build: maps and routing, push notifications, wearable or sensor connections, pollen, rip-current forecasts and heat-stress (WBGT) data. Each shows as not connected, never as a good reading.",
            "It has been checked in a desktop browser at phone, tablet and desktop sizes. It has not been tested on a physical phone, outdoors, or by a clinician.",
          ]}
        />
        {host.kind === "web" ? (
          <a className="vy-link" href="/classic">
            <Icon name="external" size={14} />
            Open the earlier Tempest view
          </a>
        ) : (
          <>
            <p className="vy-hint">This is a preview hosted inside Claude. Your entries live in this browser&apos;s storage and can be cleared with it; the phone app keeps them in on-device storage.</p>
            {createElement("claude-share")}
          </>
        )}
      </Section>
    </div>
  );
}
