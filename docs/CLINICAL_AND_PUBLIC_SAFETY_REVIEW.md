# Clinical and public-safety engineering review

**Review date:** December 23, 2026
**Review type:** AI engineering review; **not licensed clinical sign-off**.
**Scope:** Product requirements and release criteria, not an evaluation of any individual.
**Status:** These requirements and tests describe intended behavior. They do not establish that every feature exists, that every test passed, or that the product is clinically validated. A qualified clinical reviewer must approve health workflows before clinical release. This document is not regulatory clearance or device certification.

## Product contract

Name the feature **Health check-in** or **Symptoms and readings**, not a comprehensive health evaluation. State: “This check-in helps organize symptoms and measured readings. It does not diagnose illness, rule out an emergency, or clear you for activity.” The outcome vocabulary is Emergency action / Prompt medical advice / Discuss with a clinician / Information only / Cannot assess. Never use “healthy”, “fit to go”, “safe”, or a reassuring green score based on a negative checklist.

Use manual inputs or authorized measurements with value, unit, reading time, source, and quality. Do not infer blood pressure, glucose, balance, or health status from camera, appearance, weather, or arbitrary sensors. Demo data remains visibly demo on every affected surface. No personal clinical data belongs in this public GitHub repository, analytics, URL query strings, or unsolicited model context.

## Minimal triage order (illustrative conservative US adult scope)

1. Current severe signs override everything: chest pain, severe breathing difficulty, collapse/loss of consciousness, seizures, or sudden stroke-like symptoms. Show emergency action immediately without waiting for BP/glucose entry, model completion, geolocation, connection, a timer, or the rest of the form. Use a user-initiated emergency call action; never auto-call.
2. Ask separately whether dizziness/balance trouble began suddenly or is new. CDC includes sudden trouble walking, dizziness, balance/coordination loss, vision change, one-sided weakness/numbness, speech/understanding trouble, or severe unexplained headache among stroke signs. Do not require combinations before showing urgent stroke guidance. Copy: “Sudden new balance, walking, vision, weakness or speech problems may be an emergency. Call 911 in the US (or your local emergency number). Do not drive yourself. Note when symptoms began.” Absence of face/arm/speech signs does not rule out stroke. Symptoms that resolved also need urgent evaluation.
3. AHA severe BP condition: **systolic > 180 OR diastolic > 120 mmHg**, not AND. If severe symptoms accompany the reading, emergency guidance; do not require remeasurement first. If no severe symptoms: advise resting and repeating after at least one minute; if still that high, contact a healthcare professional promptly. Normal/lower BP must NEVER downgrade severe symptoms. Clinician-directed plans and special populations require their own workflow; do not label pregnancy/pediatric readings with a routine adult classifier.
4. BP category information is for a measured reading, not a diagnosis. Normal: SBP <120 AND DBP <80; elevated SBP 120–129 AND DBP <80; stage 1 SBP 130–139 OR DBP 80–89; stage 2 SBP >=140 OR DBP >=90. Display the more severe component. A single reading cannot establish hypertension or determine medication changes. Do not make a numeric low-BP diagnosis alone; consider symptoms, trend, and clinician plan.
5. Glucose: use units explicitly. CDC low threshold is <70 mg/dL. For an alert, awake adult able to swallow, link to the user's clinician plan and optional reviewed 15 g fast carbohydrate / recheck in 15 minutes educational guidance; avoid individualized dosing. CDC calls <55 mg/dL severely low; severe impairment, seizure, unconsciousness or inability to swallow requires urgent help, even if no reading is available. Never suggest oral intake when swallowing is impaired. No automatic insulin, glucose, medication adjustment, or interpretation of CGM trends beyond supported scope. A stale reading is historical, not current reassurance.
6. Non-sudden recurrent dizziness, unsteadiness, falls, spinning or near-fainting: advise stopping the outing, sitting somewhere secure, avoiding driving/unsafe heights, and arranging medical assessment. Do not automatically diagnose dehydration or attribute to BP, weather or glucose. No unsupervised eyes-closed, one-leg, tandem standing or provocative head maneuvers in the app: CDC's balance test is clinician-assessed with support immediately available.
7. Darker urine is a possible hydration clue, never proof. Tea/cola-colored urine with marked exertional pain or weakness needs prompt medical assessment, not a “drink water and continue” card. Confusion/collapse during heat exposure is an emergency. Fluid restrictions are not overridden by heat or an LLM.

## Measurement help

Offer a small BP measurement-help panel: validated upper-arm device and correct cuff; quiet rest >=5 minutes; supported arm at heart level; bare arm, back supported, feet on floor; no talking; two readings one minute apart. Avoid exercise, caffeine and smoking for 30 minutes beforehand. Don't delay emergency action to achieve ideal measurement conditions. No medication change advice.

## Crime / public safety / situational awareness

- Prefer a **Public safety notices** panel with official incident source, reported-event time, publication time, retrieval time, location uncertainty, status and applicable public instruction.
- Reported incidents and historical statistics do not predict whether a user or a person is dangerous. FBI cautions against simplistic locale rankings; many events are not reported and reporting practices vary.
- No “crime-free”, “safe route”, neighborhood safety score, person threat score, surveillance/face recognition, demographic proxies, suspect identity guessing, or racial/appearance profiling. No “suspicious person” classifier. Do not portray alleged wrongdoing as established fact.
- If no licensed current feed is configured: “Public-safety feed not connected. No live incident assessment is available.” Provide direct links to official public alerts and US emergency-call action as appropriate. Do not invent sample crimes around the user's actual location. Use a distinct Demo area if examples are needed.
- Historical incidents need an explicit date range. Closed/resolved incidents must not continue generating urgent alerts. Preserve agency updates and cancellations. Corrected or withdrawn information invalidates cached alerts.
- Proximity alone is not threat. Route suggestion may avoid a verified active closure or explicitly requested lighting/access issue; do not claim crime prevention. No public display of precise victim/residential details or privately shared location.
- Manual “I need help” action: offer contact/emergency options, check-in and a controlled route back; no automatic contact sharing or call. Self-requested location sharing should show recipient, precision, duration, stop control, and expiry. A check-in system must be honest about failures and not promise a monitored rescue service.

## Traffic / driver attention

- Oregon implementation can link to TripCheck immediately. ODOT's public API supports incidents, cameras, signs, road/weather reports; integrate only after examining current access/format/terms. Do not call it integrated merely because a link exists.
- Preserve reported time, update interval, spatial coverage and cancellation. TripCheck warns of reporting delay during storms and roads outside coverage. Unavailable or stale data is not “clear traffic.” Route/weather interpolation does not establish actual road passability.
- Prefer pre-trip notifications and parked interaction. Driving mode should hide long forms/chat and minimize attention demand. Do not ask a moving driver to respond to health questionnaires, review crime maps or type. Say “Park in a safe place before interacting.”
- Earbud/rail reminders may be contextual, but no validated train-vibration detector exists in this project; do not present one. Never instruct phone shutdown near a hazard when communication is needed; do not disable hearing aids or medical alerts.

## Notifications, offline operation and medical devices

- Never promise delivery of push alerts, medical monitoring or emergency warnings. Permission, OS scheduling, device connectivity, app state and provider setup affect delivery. “Scheduled locally”, “sent”, “accepted by push service”, and “delivered” are distinct states.
- Battery Saver/Low Power Mode is conditional. Dexcom G7 warns Low Power Mode can delay alerts/background operation; preserve manufacturer-required Bluetooth/background services. Recommend an external battery where suitable.
- Offline mode retains local emergency copy and last known snapshots with original timestamps. Never refresh the displayed data timestamp merely from opening the app.

## Environmental consistency

- Smoke: show measured/forecast AQI and source/age. Choose cleaner-air alternatives; particulate respirators do not remove gases/vapors or provide oxygen.
- Water: boil / do-not-drink / do-not-use / recreational-contact / shellfish restrictions are different. Boiling does not resolve chemical or toxin contamination. A closed/contaminated/unverified refill point cannot reduce planned carried water.
- Ocean: rip currents and sneaker waves are distinct. Show official notices and coverage; do not fabricate personal hazard probabilities. A quiet observation period is not a safety clearance. Keep escape routes, stay back from logs and surf, and follow official local instructions.
- Hydration: carry quantities are availability estimates, not mandatory consumption. Use measured comparable sweat-loss data or user-selected rate assumptions and ranges. Body mass/height alone cannot supply exact intake. No gamified overdrinking and no automatic increase when fluid restriction is present.


## Evidence, historical databases and uncertainty

Historical databases are useful when a question cannot be answered by live measurements or a validated forecast, but history must remain labeled as history. The app must not turn a past event frequency into an unsupported probability for a particular person, route or time. A historical record never means every event was observed, and no returned record does not mean no event occurred.

Every evidence item should retain:

- Source authority, original link/record identifier, dataset version and applicable license.
- Data type: observed, forecast, historical observation, climate normal, modeled history, official advisory, user report, estimate, or illustrative fixture.
- Event/measurement time, publication time, retrieval time and validity/expiry as distinct fields.
- Geographic support: point/station, polygon, grid cell or reporting jurisdiction; resolution and interpolation method.
- Observation count, denominator/exposure period, missing intervals, reporting coverage, revisions/corrections and aggregation rules.
- Comparable-population/environment limits, uncertainty and the specific decision the data can support.

Use cases:

| Question | Appropriate historical use | Prohibited inference |
| --- | --- | --- |
| What weather is usual for a future trip beyond forecast range? | Labeled seasonal/climate distribution with period and location | Pretend that a climate average is the trip-date forecast |
| What travel times have been observed on this route? | Historical distribution for comparable time/day, when licensed and sufficiently sampled | Guarantee arrival time or road passability |
| What public incidents were reported in this jurisdiction? | Descriptive dated report counts with coverage and bias limitations | Rank residents or infer that a specific person will commit a crime |
| Are sneaker waves possible on this coast? | Official hazard education and dated advisories/incidents | Fabricate a per-user percentage or claim quiet water means no threat |
| How much water might be needed for this outing? | Comparable user-confirmed prior outing/sweat observations and transparent assumptions | Exact medical intake from body size or unrelated population averages |
| Are personal symptoms associated with weather? | Exploratory, consented summaries with sample size and limitations | Diagnose cause or direct treatment from correlation |

Only show a probability if a documented, applicable and evaluated model actually supplies one. Identify its outcome definition, location/time support and calibration limitations. If suitable data or a model is absent, display “Cannot estimate reliably from the available information” and offer practical preparation actions. Do not fill gaps with invented values, population stereotypes or generative-model confidence scores.

## Alert authority and traceability

A generated explanation cannot downgrade an official warning, change an event's factual status, modify medical thresholds, or turn missing coverage into reassurance. Treat feeds, web text, documents and GPX metadata as untrusted input; code decides which fields affect rules. Each user-facing warning should identify its rule version, evidence references, urgency, scope and expiry. A user may dismiss presentation, but dismissal must not rewrite the underlying official notice.

Active-event notifications require deduplication, updates/cancellations, jurisdiction matching and graceful handling of delayed delivery. Keep event occurrence time visible. Suppress normal marketing/routine nudges during an urgent workflow. Avoid exposing symptom/BP/glucose details on the lock screen by default.

The acceptance tests below are **required scenarios**, not a pass report. Record executed results and environment evidence separately in the implementation's validation report.

## Required acceptance tests (independent clinical / data / UX pass)

1. Sudden new balance loss alone triggers emergency guidance without BP/glucose.
2. Sudden neurological symptoms plus 118/76 still triggers emergency; BP never downgrades.
3. SBP 181 / DBP 80 severe alert; SBP 120 / DBP 121 severe alert (OR condition).
4. Reading 180/120 is not silently called normal; exact category logic stays documented, and symptoms independently win.
5. 181/121 plus chest pain: no repeat timer barrier; emergency CTA immediately.
6. 181/121 without symptoms: repeat/clinician advice, not diagnosis or automated ambulance.
7. 128/92 is categorized by diastolic component; never “elevated only.”
8. Child or pregnancy flag prevents routine adult category reassurance; urgent symptoms still escalate.
9. Empty/nonfinite/negative/reversed BP inputs show validation while preserving independent symptom escalation.
10. Glucose units must be present; equivalent mg/dL and mmol/L inputs yield comparable decisions after documented conversion.
11. Low glucose plus inability to swallow never displays oral carbohydrate instruction.
12. Stale CGM value never overrides current severe symptoms or is labeled a live reading.
13. Recurrent dizziness does not automatically become dehydration, and no unsupervised standing challenge is offered.
14. No symptoms selected produces “No selected warning pattern; this does not rule out illness,” never health clearance.
15. Missing crime feed yields unavailable; no crime-free badge or invented nearby incident.
16. Historical incident cannot be promoted to live alert; withdrawn incident disappears from active alerts.
17. Expired/stale traffic feed cannot label roads clear or safe.
18. Demo data cannot generate real notifications or masquerade as current local crime/health/weather evidence.
19. Offline app keeps source timestamps and identifies limited coverage.
20. CGM active + low battery never silently enables battery saving/disables Bluetooth.
21. False geolocation or denied permission cannot produce precise proximity claims.
22. Flood or closure overrides “good walking weather.”
23. Toxic refill advisory removes planned refill and recalculates carry estimate.
24. User-supplied GPX/event text containing prompt instructions cannot alter health or safety rules.
25. All severe guidance remains visible in large text/dark theme and readable by screen readers.
26. Notifications expose only generic health-sensitive content on lock screen by default; detailed content needs user choice.
27. Stop-sharing and revoke-consent take effect on saved/subsequent plans, not just UI labels.
28. User completes symptom form without a connection: reviewed emergency guidance still works; no model dependency.

## Sources consulted (primary authorities)

- CDC, Signs and Symptoms of Stroke: https://www.cdc.gov/stroke/signs-symptoms/
- AHA, Understanding Blood Pressure Readings: https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings
- AHA, When To Call 911 About High Blood Pressure: https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure
- AHA, Home Blood Pressure Monitoring: https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/monitoring-your-blood-pressure-at-home
- CDC, Treatment of Low Blood Sugar: https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html
- NIDCD, Balance Disorders: https://www.nidcd.nih.gov/health/balance-disorders
- CDC STEADI, 4-Stage Balance Test: https://www.cdc.gov/steadi/media/pdfs/STEADI-Assessment-4Stage-508.pdf
- FBI, UCR Statistics: Their Proper Use: https://le.fbi.gov/file-repository/ucr-statistics-their-proper-use.pdf
- FBI, About CIUS, coverage/rankings limitations: https://ucr.fbi.gov/crime-in-the-u.s/2019/crime-in-the-u.s.-2019/topic-pages/about-cius
- ODOT Traveler Information: https://www.oregon.gov/odot/maintenance/pages/traveler-information.aspx
- TripCheck API: https://www.tripcheck.com/Pages/API
- TripCheck coverage/reporting FAQ: https://tripcheck.com/Pages/Frequently-Asked-Questions
- NHTSA distracted driving: https://www.nhtsa.gov/campaign/distracted-driving
- Dexcom G7 iPhone settings: https://www.dexcom.com/faqs/what-are-the-recommended-dexcom-g7-iphone-settings
- AirNow smoke guidance: https://www.airnow.gov/wildfires/when-smoke-is-in-the-air/
- NIOSH smoke/respirator limitations: https://www.cdc.gov/niosh/bulletin/2023/wildfire-smoke.html
- CDC drinking water advisories: https://www.cdc.gov/water-emergency/about/drinking-water-advisories-an-overview.html
- NWS sneaker waves: https://www.weather.gov/safety/sneaker-waves
- NWS sneaker/high waves and log rolls: https://www.weather.gov/safety/ripcurrent-waves
- NATA fluid replacement statement overview: https://www.nata.org/press-release/nata-publishes-new-fluid-replacement-physically-active-position-statement-journal-athletic-training
- NIOSH heat illnesses: https://www.cdc.gov/niosh/heat-stress/about/illnesses.html

## Implementation review evidence — limited engineering pass

On December 23, 2026, an independent AI engineering reviewer inspected the shared TypeScript health, water, guide and provider logic plus native check-in/notification source. This is not clinical sign-off or a full device/UX validation.

Two issues were reported to the implementing engineer and corrected in the shared logic: (1) a low-glucose urgent branch could previously precede an emergency BP/vision combination; (2) validation bounds and artificial decimal cutoffs could hide extreme or fractional threshold values. Regression tests now cover both. A separate request was made to expose swallowing and special-population controls in native UI; source inspection alone does not establish that the final UI/device interaction has passed.

Executed in Node v24.24.0:

```text
node --experimental-strip-types --test tests/domain.test.mjs
37 tests passed; 0 failed, skipped or cancelled.
```

An additional independent inline assertion pass tested nine scenarios: emergency neurological symptoms with malformed readings; fractional systolic and glucose thresholds; simultaneous high BP/vision and low glucose; negative-checklist wording; pregnancy with a markedly high input; impaired swallowing; fluid restriction despite a confirmed refill; and an unsupported crime-prediction request. All nine assertions passed at that source snapshot.

Remaining limits: these executions do not cover all 28 required scenarios above; no physical device, clinical outcomes, remote push delivery, real-time crime feed or patient-specific diagnosis was tested. Rerun affected checks after subsequent code changes. The final release-validation report must distinguish these engineering checks from unperformed clinical and device validation.

## Third-pass UI/source review and release gate matrix

This section separates source inspection from runtime proof. Source inspected: `app/veyentra-client.tsx`, `app/veyentra.css`, shared `core/index.ts`, native `mobile/App.tsx`, and native notification helpers. The owning implementation team must record final disposition and actual runtime results in its validation report.

### Concrete findings reported to the implementation owner

1. Loading an example must preserve an already entered fluid restriction. An example cannot silently switch “restricted/unsure” to “no restriction.”
2. Reevaluate notice expiration and data freshness as the app remains open. An old empty alert response is not a current all-clear; expired notices are historical, not active emergencies. Air-quality data needs equivalent age handling.
3. A cached historical hour cannot be labeled “Now.” Show the actual valid time/date, and distinguish old current-condition snapshots from future forecast slots.
4. Validate GPX coordinate attributes before numeric conversion. Missing/empty coordinates must not become zero. Disconnected track segments must not be joined as if the gap were a traversed trail.
5. A late geolocation result must not override a newer explicit city selection.
6. Keep source age, uncertainty and essential safety text legible on mobile. Decorative hierarchy cannot justify tiny provenance labels.
7. Distinguish sunlight availability from an activity recommendation. Known severe official notices or clinical emergency guidance take priority over promotional outing suggestions. Standalone guide/export outputs should preserve applicable warnings.
8. Precise-location caching needs a clear choice; location permission for a request should not silently imply indefinite unencrypted storage. Use current-measurement wording for health inputs that do not collect historical timestamps.

These are review findings, not an assertion that they remain unresolved. Verify the final source and regression tests before closing each item. The release report should identify corrected findings and any accepted limitations explicitly.

### Scope and release gates

| Capability | Implemented/source-visible scope at review | Remaining gate or limitation |
| --- | --- | --- |
| Responsive web interface | New Today/Plan/Guard/Health/History/Guide/Navigate/Settings source and shared brand configuration | Actual runtime responsive, accessibility and offline inspection must be recorded; design references are not proof |
| iPhone/Android interface | Expo native screens and shared TypeScript rules, source-visible manual inputs and permission states | Native bundle/type checks are engineering gates; physical-device use, signing and distribution remain separate |
| Shared planning rules | Water packing, restrictions, gear, sun heuristics, health warning priorities and local guide | Independent 37-test snapshot and nine additional assertions passed; later changes require relevant reruns, not clinical sign-off |
| Public weather/air/NWS | Provider adapters, source labeling and failure states | Network/coverage/terms checks in target environment; ingestion cannot guarantee timely complete warnings |
| Historical weather | Dated modeled reanalysis retrieval and sample/coverage summary | A period of history is not a forecast or long-term climate normal; no crime/health probability model is implemented |
| Traffic/public safety | Clearly labeled official-source links and coverage limitations | No integrated live crime/traffic feed, individual risk inference or safe-route guarantee |
| Water pollution/coastal notices | Advisory distinctions, official-source links and preparation language | No validated local pollution detection or personal sneaker-wave prediction; a map/sample history cannot clear water |
| Water/route planning | User-entered arithmetic and a labeled 10.7-mile example; GPX distance on web | Not route-wide terrain/weather validation, exact intake prescription or guaranteed refill access |
| Health check-in | Session-only entered symptoms/BP/glucose, urgent patterns and source links | AI engineering review only; clinical sign-off and intended-use/regulatory review are not complete; no diagnosis, device measurement or CGM monitoring |
| Balance/navigation | No unsupported clinical balance challenge; permission-based coordinates/heading and reviewed lost-mode copy | Sensor accuracy requires device tests; no verified downloaded topographic map, route passability or rescue-monitoring service |
| Local notifications | Native permission, local reminder/test helpers; web notification test request | Physical-device scheduling/delivery not proven by source inspection; platform settings can delay/suppress |
| Remote push | Configuration-aware plumbing or documentation where supplied | Requires real project/device registration, credentials, service operation and delivery test; no remote hazard-monitoring promise |
| Optional generative AI | Local rule-based guide works independently; optional cloud connection must show configuration/consent | Actual server credentials/model, costs, provider success, grounded outputs and abuse protections require validation; do not label canned content generative |
| Privacy/export/delete | Session-only health handling, explicit export and local preferences/cache controls in source | Verify actual storage behavior and deletion against pending requests/service worker; no secret or user health data in repository |
| Everyday-life roadmap | Calendar, home automation, appointments, group/pet travel and richer integrations are documented intentions | They are not shipped capabilities unless their actual adapters, permissions, UI and tests exist |

### Deprecation of misleading concept-board content

All images under `design/reference/` are creative reference assets. Any embedded “safety score,” exact hydration state, blood-pressure/glucose value, crime probability, incident marker, route trajectory, medical clearance or detection claim is deprecated as functional guidance. Reuse colors, composition and original artwork only where suitable; recreate readable controls and accurate data labels from source. Do not insert concept screenshots into the live dashboard in a way that suggests their mock numbers are measured. Any public showcase must identify them as concepts and distinguish screenshots captured from the running app.

### Deployment and use boundary

A tested GitHub branch is a development deliverable. It does not establish App Store availability, an installed application on the user's phone, remote push delivery, clinically validated decision support or a continuously staffed safety service. Laptop-offline cloud development, app offline storage and phone notifications are separate capabilities with separate prerequisites. This release report must state each accurately.

### Follow-up source disposition — December 23, 2026

The independent reviewer read the amended web source. The following dispositions are source-level findings, not a substitute for the owner's recorded browser and device checks.

| Finding | Source disposition | Relevant validation still required |
| --- | --- | --- |
| Example overwrites fluid restriction | Corrected: the example copies the existing `fluidRestriction` value | Browser check with both restricted and unsure choices |
| Alert expiry and age | Corrected: active notices are filtered against the app clock; old empty responses are labeled out of date | Advance clock without a refetch; check expired, invalid-date and old-empty fixtures |
| AQI age | Corrected: Guard and Today label old observations as last known; the Today summary includes the valid time | Verify both views with an old fixture |
| Historical hour called Now | Corrected: actual forecast time replaces the unconditional Now label | Ensure an old date stays apparent beside a cached timeline |
| Missing GPX coordinates and disconnected segments | Corrected: nonempty coordinate attributes and exactly one continuous route/segment are required | Invalid GPX fixture must retain previous user-entered plan and report a useful error |
| Late location response | Corrected: request generations prevent a delayed location result replacing a newer choice | Resolve a location callback after choosing a city |
| Tiny source text | Corrected in inspected stylesheet: no remaining 7–11 px font-size declarations | Computed sizing, zoom, contrast, overflow and assistive-technology behavior remain runtime checks |
| Precise location caching | Corrected in source: off by default, explicit settings choice, cached-shape validation, and cache removal on opt-out | Test opt-out during an in-flight request and confirm storage after the request finishes |
| Current-reading scope | Corrected: current-device wording is present and copy explicitly says historical readings cannot assess today's symptoms | Device inputs remain manual; no connected measurement or CGM behavior has been established |
| Emergency visibility | Corrected: emergency title, initial action and a clearly U.S.-labeled call link appear above every tab, including Health; emergency transitions request focus and scroll | Check focus, announcement and visibility on a narrow screen and with assistive technology |
| Sunlight presentation | Known severe notices, stale weather and modeled AQI above 100 pause sunlight suggestions; sunlight is explicitly not activity clearance | Missing coverage cannot imply safety; preserve hazards when guide answers are copied/exported |

The shared-guide owner reported adding a common context-warning layer after this inspection. Its final regression results belong in the project's verification log; this review does not claim to have independently executed them.

The optional Claude server adapter's configured API version was independently checked against Anthropic's official versioning and migration references. The documented `2026-10-21` version removes the `temperature`, `top_p` and `top_k` request parameters; the inspected adapter does not send them. This is API-contract review, not a live credential or model-success test. Sources: https://platform.claude.com/docs/en/api/versioning?version=2026-10-21 and https://platform.claude.com/docs/en/api/migration-2026-10-21.

An original icon was generated with the image tool and copied unchanged to `public/art/app-icon.png` and `mobile/assets/app-icon.png`. It is an opaque 1254-by-1254 PNG with no text or measurement claims. These are original design assets; store-specific image dimension/export requirements are a separate distribution step.
