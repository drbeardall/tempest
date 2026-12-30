# Veyentra — Astra 6.3 Ultra implementation prompt

**Owner directive, revised December 30, 2026.** Attach the supplied Veyentra outdoor and everyday design boards to this prompt. This document instructs implementation; it is not a claim that every capability below already exists. The current owner instructions are: implement the app, use live data, provide no demo mode, add adjustable refresh and a phone power monitor, verify three distinct ways, and save the result to GitHub.

## 1. Your assignment

Act as Veyentra's principal product designer, application architect, platform engineer, and quality lead. Implement a beautiful, useful, reliable application for iPhone, Android, and the web. Use the supplied images as the visual specification and the existing repository as the engineering starting point.

The product helps a person answer: What matters around me? When should I go? What should I wear and carry? How should I prepare for this route? Which current official notices deserve attention? How can I record symptoms and readings? What can this device actually tell me?

Deliver working software, functioning controls, documented integrations, and evidence. Do not finish with only a proposal, screenshots, another scaffold, or an untested collection of components. Maintain a requirements ledger linking each feature to its implementation and test. Where a provider, permission, credential, hardware capability, license, or clinical validation is genuinely missing, show that specific limitation and complete all independent work.

Use the configured tools and model capabilities actually available. “Astra 6.3 Ultra” identifies the development assistant requested by the owner; it does not establish that the same model is available inside a phone app. Explain consequential decisions briefly and report actual results. Keep credentials and personal records out of source, reports, and screenshots.

Proceed with authorized coding, reversible fixes, reviews, tests, and GitHub saves without repeatedly requesting permission. Respect environment controls. Do not bypass permissions, force-push unrelated work, buy services, create billable API usage, send messages to others, or submit to an app store without relevant authorization. Preserve a resumable implementation log if the execution environment ends; never promise indefinite background work that is not running.

## 2. Inspect the current project before changing it

Repository context: `https://github.com/drbeardall/tempest`. Inspect remote branches and current working state. A previously supplied branch or screenshot may be older than the owner's latest work. Start from the newest appropriate implementation, preserve unrelated changes, and create an isolated delivery branch.

Read current package manifests, lockfiles, local instructions, existing UI, shared engines, provider adapters, native code, and validation scripts. The project has TypeScript/React web code and an Expo/React Native phone app. Confirm the present architecture and versions instead of silently replacing them. Share pure domain logic, evidence contracts, units, and calculations across platforms; isolate device APIs behind adapters.

Read all supplied reference images visually. Inventory unique boards and duplicates. Do not infer visual fidelity from filenames. Do not use the mockups' readings as real observations. The weather, routes, blood pressure, battery level, crime labels, dates, and names visible in them are illustrative.

Use documented public APIs and authorized device interfaces. The earlier reverse-engineering project context is not permission to use private authentication flows or undocumented protected services.

## 3. Binding visual contract

Preserve the recognizable product in the images: midnight-navy canvas, mountain and coastal imagery, deep teal panels, restrained gold accents, refined branding, large weather numerals, compact icon-led recommendations, vivid but readable notices, a substantial map, and a gold compass instrument.

Implement real UI elements inside the reference phone screens. The poster's phone bezels, hardware cutouts, marketing captions, typography specimens, and footer illustrations are not app chrome. Never paste a full board over the interface or hide controls and text inside a raster screenshot.

Reference authority:

| Reference family | Apply it to |
|---|---|
| Outdoor Safety App Design Board / dual-panel board | Palette, outlined icons, Wear & Carry rows, large water card, environmental Guard panels, compass and readiness list |
| Outdoor Safety App Showcase / two-horizontal-panel board | Scenic composition, refined wordmark, trail header, gold selected navigation, compact forecast and strong contrast |
| Everyday Safety and Wellness | Today hierarchy, health summary, symptom/reading cards, visible emergency actions and practical shortcuts |
| Everyday Safety Companion UI | Real map with route sheet, selectable symptom grid, and the two-column tablet dashboard |

Create a design-token file and reference-to-screen map before broad screen changes. Use these starting values, adjusting only where necessary for measured contrast:

| Token | Starting value |
|---|---|
| Midnight canvas | `#081726` |
| Deep alternate canvas | `#0B1726` |
| Mineral teal | `#176B6A` |
| Sunrise gold | `#F2B760` |
| Warm off-white | `#E8EEEA` |
| Fog blue | `#A7C6D9` |
| Spacing | 4, 8, 12, 16, 24, 32 logical pixels |
| Phone gutters | 16–20 logical pixels |
| Card padding / radius | 14–18 / 16–20 logical pixels |
| Ordinary motion | 120–200 ms, disabled or simplified with reduced motion |

Use a refined serif for the wordmark and selected display branding, readable sans-serif headings, and one consistent body family. Appropriately licensed Marcellus/Sora/Inter or platform equivalents are suitable starting choices. A “Trajan Pro-style” label is not a font license. Bundle permitted fonts where practical. Keep changing measurements in tabular numerals. Typical phone targets: weather 64–80, screen heading 26–32, card heading 18–22, body 16–18, secondary metadata 13–14 logical pixels. Support text enlargement.

Use one coherent line-icon family, with the supplied illustrated gear pieces where they remain legible. Maintain teal surfaces, subtle one-pixel borders and gold selected states. Avoid heavy blur, excessive glow, all-gold body text, distracting fire/wave animation, and tiny text placed directly over a detailed photograph.

Use the owner's permitted local assets. Record asset provenance. Decorative imagery must remain recognizable even when data are unavailable, while being clearly illustrative rather than a live camera or evidence of the weather. All numbers, charts, map geometry, text, buttons, and warnings come from code and appropriate data.

Keep brand text configurable. Do not change persistent app identity or signing identifiers when changing a display name. Do not display a registered-trademark symbol without verified registration.

## 4. One navigation system across the boards

Use five primary destinations: **Today · Explore · Guard · Navigate · Health**. The internal `plan` route is displayed as Explore and contains the trail workflows. Guard incorporates Safety and environmental notices. Navigate contains map and compass modes. Health incorporates Wellness. Provide a global Guide action, and put History, Data & Power, privacy and advanced preferences in a predictable secondary menu.

The owner's December 30 visual correction is binding: use one compact top navigation system immediately beneath a 54-pixel brand header, with gold active icons/text. Do not add a bottom primary bar or a desktop side rail. Keep alert access and emergency help in the header. Tablet and desktop retain that compact header and use balanced content columns below. Preserve back behavior and deep links. Open directly into Today; do not put the promotional poster, a feature-pitch welcome, or a large footer between the user and the working interface.

Every chevron opens a useful detail. Every action has a real outcome, loading state, failure state and accessible label. Unsupported actions explain the missing capability. A button that only produces a decorative toast does not complete a feature.

## 5. Today: the first useful screen

Recreate the reference sequence: location action and brand; substantial scenic hero; prominent temperature and conditions; concise daily brief; environmental indicators; practical Wear & Carry rows; nearby notices; and a clear next action.

Show actual source/validity time near current conditions. Allow manual place search and an explicit device-location action. Do not treat Canby, a profile address, or an old fix as the user's current position. Preserve the user's selected place when a delayed GPS response arrives.

The daily brief should answer what changed, what deserves attention, what to wear/carry, and the next practical step. Weather-window suggestions must account for available rain, wind, heat/cold, UV, air and daylight information, with missing inputs visible. Call them weather/comfort windows, not a medical guarantee or a promise of safe sun exposure.

Wear & Carry must cover coats/layers, rain shell, umbrella suitability, footwear/traction, socks/blister prevention, hat, eye/skin protection, water, snacks, headlamp/reflectivity and power. Explain each suggestion on tap: recommendation, reason, evidence, assumptions and alternatives. Use footwear categories and fit/terrain tradeoffs; do not invent product prices or endorsements.

Surface relevant official warnings above favorable summaries. Keep air, pollen, UV, smoke and traffic as separate evidence categories. Unknown is never represented as zero, Low, Clear or Good.

## 6. Plan: route, duration, packing and water

Match the trail-photo header, aligned distance/elevation/time statistics, dominant water card, packing list and route detail from the boards. Support walking, hiking, errands, driving, cycling, outdoor work, beach and boating profiles through focused forms.

There is **no demo mode**. Do not prefill a fictional trail, route geometry, duration, water quantity or incident. Start with user-entered or verified route information. The owner's 10.7-mile example can inform an automated test; it must not silently become a real outing. Label editable planning assumptions as assumptions, not measurements.

Use actual route geometry from an authorized source or imported GPX. Validate coordinates, units, track segments, date boundaries and implausible jumps. Missing elevation is not zero climbing. Do not join disconnected GPX segments into imaginary trails. Give distance-only or geometry-only output when that is all the evidence supports.

Duration must expose pace, breaks, ascent treatment, terrain and planned return. Avoid double-counting hills when a user's pace already includes them. Show the return-trip conditions and daylight, with a changeable turn-around buffer. Record route access/closure uncertainty and the time the information was checked.

Water planning must distinguish total available water, initial carry, container capacity, refill assumptions and reserve. Use comparable user-confirmed prior outings or explicit user-selected rate ranges. Body weight and height alone must not generate an exact personal fluid requirement. Explain which collected variables affect the calculation; do not collect extra health data merely to suggest sophistication.

Fluid restriction or an uncertain clinical plan prevents automatic intake escalation. A closed, contaminated, inaccessible, seasonal or unverified refill does not reduce starting water needs. Recalculate when a refill fails. A packing range is not a drinking prescription, and a reserve is not an instruction to consume it. Do not gamify overdrinking. Do not print an unsupported “±25% confidence” badge.

Provide an editable equipment list with why/priority, per-person quantities where appropriate, checked state and export. Include navigation supplies, first aid, whistle, fully charged phone, power bank and cable, headlamp, reflective items, emergency warmth, food, water and relevant activity protection. Boating must distinguish wearing a suitable life jacket from merely packing it. Include accessible/mobility needs and companion/pet equipment only when selected.

## 7. Guard: actual situational awareness

Build the dramatic environmental and everyday alert layouts in the references. Show an actionable headline, source, location/coverage, issue/validity time, lifecycle and an official detail link. Preserve updates, cancellations and expiry. Deduplicate revisions without losing the issuer's instruction.

Implement independent modules for official weather warnings, smoke/AQI, pollen, road incidents/closures, public-safety notices, coast/surf, water pollution and selected regional hazards. Prioritize the relevant modules rather than showing every possible threat on every visit.

For U.S. AQI, keep the scale, number, category and color consistent; 142/148 belongs to Unhealthy for Sensitive Groups. Do not equate a model grid with a nearby monitor. For UV, correct the reference's “UV 3 · Low”: the standard U.S. 3–5 category is Moderate. No “safe tanning time.”

For pollen, identify the species, concentration or index, units, forecast/observation, model or station, geography, source time and missingness. Do not create a tree/grass/weed score from temperature or season and call it measured pollen. A European model cannot be presented as Canby, Oregon coverage. If a current local feed requires a key or is unavailable, show that fact and provide a verified source route. Do not silently fall back to a seasonal guess.

Traffic requires a real traffic source. Road incidents, road conditions, camera availability, congestion and route ETA are different products. Show only what is supported. An online map is not evidence that traffic is clear.

Public-safety notices and crime history must remain separate. Show official current notices when actually connected and dated reported-incident records where licensed and covered. Preserve reporting delay, jurisdiction, revisions and location uncertainty. Do not infer personal danger, identify suspicious people, use demographic proxies, publish victim addresses, or claim a crime-free route. Replace “Safest Route” with a supported attribute such as “avoids the reported closure.”

Coast: distinguish sneaker waves, high surf, rip currents, tides, storm surge and cold water. Show applicable official advisories and relevant station/model context. Never derive a personal sneaker-wave probability from a few incidents or a calm-looking sea. Water pollution must distinguish recreational-contact, algal toxin, drinking-water boil/do-not-drink/do-not-use and shellfish restrictions. “No advisory returned” is not “tested safe.”

## 8. Navigate: real map, real compass, clear limitations

Use the everyday board's substantial map and bottom route sheet, and the outdoor board's large compass and readiness list. Offer a map/compass mode switch. Keep route information and preparedness controls usable when sensor access is denied.

Use an actual geographic map with visible attribution and lawful provider access. Location sharing with a map provider must be explicit. Search for a real destination, show its location, and support a user-selected travel mode. If no in-app routing engine is configured, provide a clear handoff to an installed navigation app. Never draw invented road geometry or present straight-line distance as a road ETA.

For compass: request permission through the supported platform flow. Use actual absolute/magnetic/true heading as provided. Do not pass a relative orientation angle off as geographic north. Handle screen rotation, circular wrap-around, noisy readings, unsupported sensors, stale samples and cleanup on exit. Label magnetic versus true heading and any reported accuracy/calibration status. Keep the bearing, cardinal text and graphic consistent; 342 degrees is NNW in a 16-point display.

Coordinates must retain timestamp, accuracy and source. Avoid false precision. A stale or low-accuracy fix must be visible when marking or sharing a position. Saving a point, breadcrumbs, downloaded maps and turn-by-turn navigation are separate capabilities.

Offline-map status may say Downloaded only after a real permitted package is complete and has been tested without networking. Do not bulk-download the standard public OpenStreetMap tiles. If no offline map provider is configured, say so; keep saved coordinates and reviewed instructions available without claiming they are a map.

Lost mode should give short reviewed actions: stop and assess, avoid wandering, consider immediate hazards, shelter/visibility, physical whistle, last known position, and user-initiated contact options. It must not direct bushwhacking across unknown terrain. Phone audio cannot replace a physical whistle. Emergency-call actions are deliberate and use the appropriate jurisdiction.

Headphone reminders may encourage attention to surroundings at a crossing. Do not claim validated train detection from vibration or promise to mute other apps, turn off a phone, disable a hearing aid or alter OS settings without actual platform capability and user action.

## 9. Health: useful check-in and multiple measurement methods

Reproduce the selectable symptom grid and clear measured-reading cards. Support dizziness, balance changes, lightheadedness, fatigue, headache and other symptoms, with onset/suddenness and associated warning signs. Keep the form short and progressively disclose relevant questions.

Urgent symptoms take precedence over ordinary readings, missing data, AI output and questionnaire completeness. A normal-looking BP must not clear sudden balance, speech, vision, walking or weakness symptoms. The emergency action remains available without GPS, internet or a model. Do not advise driving during an emergency.

Interpretation rules belong in versioned deterministic logic with source references and qualified clinical review before clinical release. Distinguish a measured reading from a diagnosis. Handle systolic and diastolic thresholds correctly, preserve glucose units and conversion, and use separate pregnancy/postpartum/pediatric pathways. Never provide medication or insulin changes. Impaired consciousness or swallowing must not trigger oral food/drink instructions.

Darker urine, dizziness, irritability, fatigue and headache are nonspecific clues. Do not automatically diagnose dehydration or recommend a fixed water amount from those symptoms. Do not offer unsupervised standing balance challenges to someone reporting acute unsteadiness.

Replace unsupported “82/100 wellness” and “72% hydration” graphics with meaningful dated readings, a symptom summary, a clearly labeled checklist completion count, or logged quantities. Do not rename an unvalidated medical score and keep the same implication.

Document and model measurement methods separately:

1. Manual entry from a cuff, monitor, wearable or laboratory record, with units, timestamp and source.
2. Documented authorized device imports, using a supported manufacturer interface, HealthKit/Health Connect or a validated standard integration where actually available.
3. Contact camera PPG and remote camera PPG for pulse estimates, with explicit permission, signal-quality requirements and a separate experimental/validated status.
4. Cuffless BP technology only through a specific device/algorithm whose intended use, regulatory status, calibration and independent validation have been examined.

Facial detection/region tracking for optical pulse sensing is not facial identification. Do not build an identity database or infer protected traits. Camera pulse sensing does not by itself provide systolic/diastolic pressure or blood glucose. Do not train a casual regression on a few user values and market it as BP measurement.

A camera-based research feature must disclose compatibility and uncertainty, reject low-quality signals caused by motion/lighting and other documented limits, avoid diagnosis, and process locally with no retained video by default. If no validated implementation is connected, document it as an integration opportunity; do not display invented numerical readings or an inert “Scan BP” control. Source the measurement-methods explanation from current FDA/AHA and primary technical literature.

### Steps and distance: added implementation requirement

Provide a real step counter on supported iPhone and Android hardware and a separately controlled location-distance session on web and native. Use the SDK-compatible OS pedometer interface with explicit motion permission, availability checks and start/pause/reset controls. Do not replace unavailable step sensors with accelerometer guesses, demo counts, or a fabricated daily total. Clearly label foreground session steps; all-day history is a separate permissioned integration that must be implemented and verified before being claimed.

Distance must accumulate only accepted chronological location segments. Validate coordinate range, accuracy, age, gaps and plausible speed; reject jumps, avoid counting small location jitter, and break the chain across pauses or background periods. Show miles or kilometers according to user preference, state location uncertainty and possible undercount, and keep any stride-based estimate separately labeled if one is added. Do not manufacture GPS distance from step count or a height-based stride constant. Make Stop work while permission is pending; late callbacks must not restart tracking. Keep location points in session memory unless the user deliberately saves a route. Background step or GPS behavior must match the specific platform and SDK rather than a generic promise.

Add an Activity card to Health and compact session statistics to Today. Ensure steps, distance, tracking state and battery impact are accessible. Test permission denial, unsupported devices, valid movement, jitter, implausible jumps, stale/inaccurate locations, background pause, resume without bridging the gap, reset and listener cleanup. Physical-device accuracy still needs a real walking test.

## 10. A guide that respects the owner's no-added-API-charge preference

Provide useful deterministic local guidance from the current plan, forecasts, notices and reviewed content. Clearly label it as local guidance. Support contextual questions such as “What changed?”, “Why this coat?”, “What if this refill is closed?”, “What data is missing?”, and “How can I reduce phone use?”

On-device generation is a distinct optional capability. Check real device/runtime availability before offering it. Candidate platform paths include Apple Foundation Models and an appropriate Android/local inference runtime, with a separately tested browser capability where available. Verify current official APIs, device support and model licensing. Do not promise universal support or embed a cloud model by name merely because it wrote this app.

An optional model download must show size, storage and hardware requirements, allow cancel/delete, and avoid surprising mobile-data or battery consumption. Keep safety logic outside the model. Give any model only the minimum consented context and accepted evidence identifiers. Validate output, avoid unsupported claims, and never let generated text override official warnings or clinical escalation.

Do not create API keys, activate paid cloud generation or incur separate API charges. Do not describe canned text as live generative AI. A fallback remains useful and honest when on-device generation is unsupported.

## 11. Current data and historical databases

Implement a provider registry, not a promise to connect every public database. For each source record documentation, access/key requirements, terms, commercial-use limits, attribution, coverage, product type, schema, update behavior and verification date.

Start from documented sources such as NWS, Open-Meteo/CAMS where appropriate, NOAA CO-OPS, AirNow with authorized access, Oregon TripCheck with its required access, Oregon Health Authority advisory sources, and relevant local authorities. A public web page is not automatically a supported API. Do not label a link as an integrated feed.

Free data does not imply unlimited hosted calls, global coverage or unrestricted commercial access. Open-Meteo's free hosted API is for noncommercial use under its current terms. Check the intended deployment and choose a compliant arrangement without silently subscribing. Respect caching, identification, quotas and retry guidance.

Normalize every result with source ID, original URL/record, data kind, observed/valid/issued/retrieved/expiry times, geography, units, model/station, quality and revision. Keep successful-empty, unavailable, out-of-coverage, stale, loading, permission-denied and key-required states distinct. A fresh download of an old observation remains an old observation.

Offer a data-status panel with last attempt, last successful fetch, actual source-validity time, age, next scheduled check, coverage and error. Provide a downloadable current-data manifest/snapshot containing provenance and limitations. Keep health logs out of the public environmental-data export. Never upload the user's precise location or clinical data to GitHub as a convenient fixture.

Use historical databases when they can support context: seasonal weather distributions, appropriately sampled travel-time history, dated reported incidents and user-confirmed previous outings. Label modeled reanalysis separately from observations. Show date range, denominator, sample count, missingness, geographic relevance and corrections. Historical context is not the forecast for a specific day, a causal explanation of symptoms, or a personal danger probability. Preserve “cannot estimate reliably” when evidence is inadequate.

## 12. Adjustable refresh and phone power

Create a prominent Data & Power screen in the same teal/gold visual system. The user controls automatic/manual refresh and can change category intervals within documented provider limits.

Suggested starting foreground intervals are engineering defaults, not promises that the underlying source updates at these rates:

| Category | Proposed default | User-facing purpose |
|---|---:|---|
| Official active alerts | 5 minutes | Check issuer updates/cancellations while the app is in use |
| Weather forecast | 15 minutes | Keep the selected location's forecast refreshed |
| Air quality | 30 minutes | Balance current modeled/observed data with provider cadence |
| Pollen forecast | 60 minutes | Avoid repeated calls for unchanged model output |
| Marine forecast | 30 minutes | Update relevant coastal context |
| Tide prediction series | 6 hours | Refresh the prediction package and its date coverage |

Only enable traffic polling once a provider is actually integrated; use that provider's documented interval. Observed water level and tide predictions require different freshness policies. Provide Balanced, Frequent, Conserve and Manual presets plus per-source adjustment. Show the effective interval after battery/network/provider constraints, not just the requested number.

Pause unnecessary polling when the app is offline or hidden; re-evaluate freshness on return. Prevent concurrent duplicate requests and retry storms. Use cancellation, bounded retry/backoff and provider cache headers. A manual refresh checks permitted sources and reports partial failure instead of replacing everything with defaults. Never refresh stale timestamps simply because a screen rerendered.

The power monitor must use real supported battery APIs on native phones and supported browsers. Show battery percentage, charging, low-power state if exposed, measurement time, and an unsupported state where the platform does not provide them. Do not invent power-bank charge. Let the user confirm a spare battery manually.

If displaying battery drain, calculate it from enough real, comparable samples with a documented observation window; separate charging periods, discontinuities and OS quantization. Avoid claiming a precise remaining runtime. Do not invent CPU, battery temperature or per-app wattage readings that are not available.

Offer app-controlled conservation: reduced animation, lower optional refresh, reduced map work and stopping an unused compass/camera. Explain which data becomes older. Do not suggest disabling required CGM/hearing-device connectivity or emergency communications. Battery Saver and airplane-mode guidance must respect device/manufacturer requirements and remain user-controlled.

Cloud builds may continue while the laptop is offline when an actual hosted job is running. Native local notifications, remote push and chat completion notices are separate transports. State permission/configuration/delivery status truthfully; never say a phone received an alert just because a request was queued.

## 13. Privacy, accessibility, offline and performance

Minimize collection. Provide manual location, consent for sensors, local health storage choices, export/delete and clear sharing controls. Weather/map providers may receive requested coordinates; disclose this accurately. Do not claim nothing leaves the device while sending a location to an API. Keep logs free of health values, tokens and precise routes.

Use established secure platform storage and libraries where appropriate. Treat web, feed and GPX text as untrusted data. Bound input sizes and validate schemas. Do not execute provider text or let it alter model/system instructions. No private tokens in frontend bundles.

Target WCAG 2.2 AA for the web and native accessibility conventions. Verify text contrast, meaningful non-text contrast, visible focus, labels, reading order, keyboard operation, screen readers and text enlargement. Use touch targets of at least 44–48 logical pixels as a product target. Color must not be the only warning signal. Respect reduced motion and platform safe areas.

At phone widths, preserve the reference screen's short scenic strip (about 184 logical pixels), large temperature, four illustrated gear rows and three small forecast indicators. Keep useful content within the opening phone viewport instead of turning the photo into a full-screen hero. At tablet and desktop widths, use the same top navigation, an approximately 230-pixel scenic band, and balanced content columns. Do not create a side rail or decorative footer. Test 320, 390, 430, 768, 1024 and 1440-pixel web widths without horizontal page overflow. Follow `docs/REFERENCE_UI_REBUILD.md` for the corrected screen mapping and compare the actual first viewport against the supplied phone content, not the surrounding marketing poster.

Cache only permitted public app assets and optional user-approved snapshots. Do not cache sensitive health/API responses in the service worker. Offline instructions and checklists must remain distinct from current alerts. Verify a real offline reload; a service-worker registration alone proves nothing. If offline functionality is unavailable, state that accurately.

Set and measure performance budgets on named devices: responsive interactions, bounded network requests, bounded memory, cancellation of unused work, optional asset/model downloads and stable scrolling. Publish measured results; do not invent million-fold speed or battery improvements.

## 14. Three independent verification passes

### Pass A — data and deterministic correctness

Run current manifest-defined type checks, lint, unit tests and production builds. Exercise units, time zones/DST, missing values, source-age logic, pollen geography, interval boundaries, power calculations, cancellations, route calculations, compass wrap-around, health escalation and invalid saved state. Test measured BP/glucose provenance and no synthetic live data. Verify actual provider responses through the deployed request path and keep a sanitized timestamped result record.

### Pass B — visual and functional use

Run the app. Compare screenshots against the relevant content regions of the supplied boards. Verify Today, Plan, Guard, Navigate, Health and Data & Power at phone/tablet/desktop sizes. Exercise real controls, forms, place search, destination handoff, permission failures, map consent, current pollen where covered, uncovered-region behavior, refresh presets, battery support and local export. Test light/dark, large text, reduced motion, keyboard and accessibility. Screenshots of a mockup are not evidence of functioning software.

### Pass C — independent failure and safety review

Use an independent reviewer or a separate adversarial pass. Try lost connectivity, stale observations fetched now, cancelled notices, missing API keys, old saved demo settings, malformed GPX/provider data, rapid location changes, delayed responses, unsupported batteries/compasses, denied permission, low power, interrupted downloads and severe symptoms with normal or missing readings. Repair material failures and rerun affected checks.

Required scenarios include:

- `?demo=` and old saved scenario IDs never activate invented conditions.
- A new user sees live loading/unknown states, not a prerecorded forecast.
- UVI 3 and U.S. AQI 148 have correct categories.
- US pollen outside the selected model's coverage never shows fabricated concentrations.
- A newly fetched old source record remains old; failed refresh preserves its original date.
- A cancelled/expired notice cannot remain an active current warning.
- Hidden/offline/conserve/manual states change polling as documented, with no duplicate requests.
- Real battery charge changes update the monitor; unsupported APIs do not become 100%.
- Relative orientation cannot masquerade as north; stale heading becomes unavailable.
- A failed or nonexistent map download cannot show Downloaded.
- A route handoff uses the selected destination/mode; no synthetic in-app ETA appears.
- Sudden balance trouble plus a normal-looking BP still presents urgent guidance.
- Severe symptoms plus invalid/empty measurements are not blocked by validation.
- Low glucose with impaired swallowing never produces oral-intake advice.
- Fluid restriction and contaminated refill cannot be overridden by a cheerful summary.
- No paid AI call, hidden health upload, private key or personal fixture enters the delivery.

Separate automated browser/sensor simulation from physical-device tests. Report actual device/compiler/export results. An unsigned JS bundle is not an installed phone app. Testing three times does not prove zero defects.

## 15. Delivery and completion definition

Work in coherent increments: establish baseline; lock visual tokens and screen mapping; finish live data and freshness; complete screen flows; add power/refresh and device adapters; verify; document; save GitHub. Keep the existing app usable throughout.

Commit source, intended assets, the Astra prompt, provider registry, setup instructions, capability matrix and verification evidence. Exclude secrets, health logs, large disposable build directories and private locations. Use a normal branch save and verify the remote contents. Provide a reviewable pull request where appropriate without silently changing unrelated production deployments.

Final handoff must include the exact branch/commit, how to run the application, screenshots of the actual implementation, data sources and their coverage/access status, adjustable-refresh defaults, battery/compass/navigation capability limits, three verification passes and any real remaining signing/device/provider/review dependencies. Link the runnable preview if genuinely deployed. Do not invent a URL or call a code repository an installed app.

The visual acceptance test is: when the running app is placed beside these boards, is it unmistakably the same Veyentra product with functioning controls and truthful data? A matching logo and color palette alone are insufficient. A beautiful interface with invented readings is also insufficient. Finish both the experience and the evidence.

**Begin with the current repository and reference images. Implement the app, test the stated claims, and save the result to GitHub.**

---

## Source starting points

These are documentation starting points, not declarations that each integration is connected. Recheck endpoints, terms and support during implementation.

- NWS API: https://www.weather.gov/documentation/services-web-api
- Open-Meteo terms: https://open-meteo.com/en/terms
- Open-Meteo air/pollen: https://open-meteo.com/en/docs/air-quality-api
- Open-Meteo historical weather: https://open-meteo.com/en/docs/historical-weather-api
- AirNow AQI: https://www.airnow.gov/aqi/aqi-basics/
- AirNow developer documentation: https://docs.airnowapi.org/docs/
- TripCheck API: https://www.tripcheck.com/Pages/API
- Portland reported crime data: https://www.portland.gov/police/open-data/reported-crime-data
- Clackamas alerts: https://www.clackamas.us/dm/publicalerts
- OHA beach status: https://www.oregon.gov/oha/ph/HealthyEnvironments/Recreation/BeachWaterQuality/Pages/status.aspx
- NOAA CO-OPS: https://api.tidesandcurrents.noaa.gov/api/prod/
- OpenStreetMap tile policy: https://operations.osmfoundation.org/policies/tiles/
- NWS UV categories: https://www.weather.gov/abr/uv-index
- NWS sneaker waves: https://www.weather.gov/safety/sneaker-waves
- CDC stroke symptoms: https://www.cdc.gov/stroke/signs-symptoms/
- AHA BP guidance: https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure
- CDC low glucose: https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html
- NATA fluid-replacement statement: https://www.nata.org/press-release/nata-publishes-new-fluid-replacement-physically-active-position-statement-journal-athletic-training
- FDA BP device communication: https://www.fda.gov/medical-devices/safety-communications/do-not-use-unauthorized-devices-measuring-blood-pressure-fda-safety-communication
- AHA cuffless BP statement: https://www.ahajournals.org/doi/10.1161/HYP.0000000000000254
- Apple Foundation Models: https://developer.apple.com/documentation/foundationmodels
- Google local inference: https://developers.google.com/edge/litert-lm/android
- WCAG 2.2: https://www.w3.org/TR/WCAG22/
