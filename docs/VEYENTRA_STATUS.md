# Veyentra: implementation and verification status

Updated **2026-12-30** for branch `feature/veyentra-reference-ui`.

**The interface has been rebuilt from the owner's supplied boards.** It opens directly into a compact brand header and gold Today / Explore / Guard / Navigate / Health tabs. The primary scenic panels display exact regions of the unmodified original images. The large welcome poster, desktop rail and decorative footer have been removed. Core live data, navigation, health logs, activity and power behavior are preserved.

This is an engineering implementation with automated and browser verification. Physical-phone validation, clinical review, signed mobile distribution and notification delivery remain separate release tasks. Successful checks do not establish that software is error-free.

## Reference UI release checkpoint

Build completion status: VERIFIED_REFERENCE_UI_REBUILD

| Item | Verified result |
| --- | --- |
| Delivery branch | [`feature/veyentra-reference-ui`](https://github.com/drbeardall/tempest/tree/feature/veyentra-reference-ui) |
| Root software checks | 210 unit tests, 18 browser tests, shared/web TypeScript, full lint, production Worker build, artifact validation, rendered document and static build passed |
| Native software checks | 13 boundary tests, TypeScript, scoped lint and iOS/Android/web exports passed |
| Visual evidence | Five web phone screens, tablet and desktop Today, plus five native-web screens at Standard and Largest text sizes; see [the gallery](../design/rebuilt/README.md) |
| Original photographs | Both source-board copies are byte-identical to their supplied originals; the UI clips decorative scene regions only |
| Live environmental capture | Actual weather, air and NWS responses returned HTTP 200; capture transport and limitations are recorded in the gallery reports |
| Hosted application | [tempest-weather.drbeardall.chatgpt.site](https://tempest-weather.drbeardall.chatgpt.site), existing owner-only Site. **Published successfully** from Site source commit `2b162c6feeaab781af1f88242f26b42fbb88e1e3` at 2026-12-30 10:14 UTC. [Publication receipt](evidence/reference-ui-publication-2026-12-30.json). |
| Signed iPhone/Android installation | Not produced or validated by JavaScript bundle export |

Automatic approval review blocked the post-publication browser redirect to the private authentication origin. Publication is confirmed by the Sites publisher; a fresh signed-in production browser check is not claimed. The managed preview and compiled app checks completed separately.

[The rebuild audit](REFERENCE_UI_REBUILD.md) explains the reference comparison and corrections. [The verification record](evidence/reference-ui-verification-2026-12-30.json) separates source tests, actual HTTP responses, rendered UI and unverified hardware. The Site and GitHub retain separate repository histories. The previous release's publication receipt remains in `evidence/publication-2026-12-30.json`; the [final UI-rebuild receipt](evidence/reference-ui-publication-2026-12-30.json) records the successful new publication.

## What is implemented

| Area | Implementation |
| --- | --- |
| Shared domain logic | `packages/core`: weather interpretation, sun/comfort windows, clothing and umbrella guidance, route-time and water-availability planning, packing, air, official alerts, coastal/water context, health checks, navigation, source evidence, power and location-distance filters |
| Public data adapters | `packages/providers`: live Open-Meteo weather/air/pollen/marine, NWS alerts and NOAA CO-OPS tides; documented source coverage and access registry; sanitized public snapshot export |
| Shared app behavior | `packages/app`: saved-state migration, live-only world selection, per-source refresh policy and entered-route planning |
| Web | `app/` and `ui/`: Veyentra at `/`, with the earlier Tempest screen retained at `/classic`; responsive Today, Explore, Guard, Navigate, Health, Guide and Settings/Data & Power |
| Native | `mobile/`: Expo SDK 57/React Native application using the shared packages, native battery/heading/location interfaces and supported OS pedometer reports |
| Reference UX | Original-board scenic regions, compact gold top tabs, illustrated gear rows, route/water cards, smoke/coast panels, compass and six-tile health check-in; light/dark, enlarged text and reduced-motion controls |
| Implementation brief | `docs/ASTRA_6_3_ULTRA_IMPLEMENTATION_PROMPT.md`: the requested Astra implementation prompt, including the actual capability and safety boundaries |

Reference-board numbers and unsupported promises are not live data. The app does not reproduce the boards' wellness score, hydration percentage, low-crime verdict, guaranteed safest route, generic face-to-blood-pressure measurement or completed offline-map badge. Branding is defined in `config/brand.ts`; existing internal persistence and application identifiers are retained. Veyentra remains a working name without a claimed trademark clearance.

Decorative mountain, coast and smoke imagery is illustrative. It is not a camera feed or evidence of current conditions. Artwork origin and crop details remain in `design/reference/README.md`; the new shared region map preserves the original photographic pixels instead of the previous flattened enlargement.

## Live data and coverage

| Channel | Connected source | What is available and what it does not establish |
| --- | --- | --- |
| Weather | Open-Meteo Forecast API | Current model values plus hourly/daily forecasts. A model grid does not measure the exact conditions on every trail or street. |
| Air quality | CAMS through Open-Meteo | Modeled US-scale AQI and pollutant values, with their represented time. These are not nearby monitor observations. |
| Pollen | CAMS European regional forecast through Open-Meteo | Six taxa in grains/m³, with model, hour, units, missing values and geography. The connected product does not supply current US station counts. |
| Official alerts | US National Weather Service | Official notices for the requested point within connected coverage. A failed or old check does not become a successful “no alerts” result. |
| Offshore waves | Open-Meteo Marine API | Wave/swell model context for coastal places. No personal sneaker-wave probability, surf-zone clearance or swimming-safety prediction. |
| Tides | NOAA CO-OPS | High/low astronomical predictions at configured nearby Oregon stations, with the station and datum. Not observed surge or beach-access approval. |

The current-data ledger separates the last request attempt, last successful check, retrieval time, represented time, forecast horizon, coverage and any error. Old values remain old even when downloaded again. A failed selective refresh preserves the earlier successful data and original timestamps, marks the affected source stale, and retains older official notices with a failed-check explanation.

### Current US pollen and historical context

Canby, Newport and other US locations show the connected pollen source as out of coverage. Missing values are not replaced with “low,” zero or a seasonal average. A zero is displayed only when the provider actually supplies that numerical model value for the selected species and hour.

The app links to AAAAI National Allergy Bureau station reports and identifies their access/reuse requirements. It also links to the CDC historical pollen dataset for selected sites and years. The CDC reference is **not automatically imported** and is **not today's pollen count**. Historical data can describe a dated pattern; it does not fill a missing current observation or certify present safety.

### Links and integrations that remain separate

- Oregon TripCheck is an official road-information link, not an automatically connected traffic feed. Its API needs registration and a subscription key. No invented congestion, incident state or ETA is shown.
- Portland reported-crime information is a delayed historical reference for that jurisdiction. It is not live Canby coverage or an individual crime-probability model.
- Oregon beach-water information is an official-page link with a dated manual reference. The usual monitoring schedule and an old page read cannot establish today's monitoring, pollution or advisory status. The original reference timestamp is preserved.
- No universal live water-pollution feed, route-specific rip-current forecast or complete global official-alert network is connected.

The provider catalog records connected adapters, official links, historical references and unconfigured services separately. Public keyless access does not mean unrestricted use: Open-Meteo's hosted free service has noncommercial/prototype terms and usage limits. No paid API subscription, billable AI service or undisclosed provider account is enabled by these changes. Commercial distribution still needs terms-compliant hosting/data arrangements.

See `packages/providers/README.md` and `packages/providers/src/registry.ts` for the integration details and official source URLs.

## Refresh controls and actual power readings

Settings exposes per-source intervals and Balanced, Frequent/Active, Conserve and Manual modes. Balanced defaults are:

| Source | Default check interval |
| --- | ---: |
| Weather | 15 minutes |
| Air quality | 30 minutes |
| Pollen | 60 minutes |
| Official alerts | 5 minutes |
| Marine | 30 minutes |
| Tides | 6 hours |

These are app polling choices, not provider update schedules or hazard-delivery guarantees. Minimum request spacing is enforced, including repeated manual refreshes. Only due sources are requested. Automatic checks pause while the app is offline or hidden, and Manual mode does not silently fetch on startup. Returning to foreground does not replay every missed interval.

The web uses a genuine supported browser battery interface. Native uses `expo-battery`. Unsupported access remains unavailable; the native web fallback that could report a synthetic full battery is not treated as an actual 100% reading. Power state includes charge, charging and reported low-power mode where available. Device readings and their times remain separate from user checklist confirmations about a power bank.

Adaptive conservation lengthens optional source intervals while preserving the selected official-alert interval. The dedicated conservation action also preserves that interval. The app does not change operating-system battery settings. Observed discharge requires comparable device samples and describes the whole device; it does not estimate hours remaining or this app's individual energy use. Medical and hearing-device connectivity is not disabled by battery guidance.

## Session steps and miles traveled

Today provides a compact activity entry; Health contains the full Steps & Distance controls.

**Native session steps:** the phone app consumes actual supported `expo-sensors` Pedometer reports after the user's action and platform permission. Cumulative subscription values are added once; repeated values do not double count. Invalid or backward readings do not manufacture steps. An unavailable sensor is distinct from a genuine zero reading. These are observed session counts, not an inferred all-day total. No HealthKit or Health Connect history is connected.

**Web steps:** unavailable is displayed explicitly. The browser does not substitute accelerometer guesses, location-derived steps or a stride-based estimate.

**Location distance on web and native:** tracking starts separately and uses actual foreground device-position fixes. The shared accumulator rejects malformed, stale, future, poor-accuracy and implausibly fast changes, filters stationary drift, and preserves missing intervals. Pause, backgrounding, a long gap or loss of usable positioning breaks the baseline. The next usable point starts a new segment; the missing travel is not joined by a straight line.

Distance remains unknown until a usable pair of fixes exists. A stationary usable pair can produce zero. Session totals remain in memory, are cleared by reset/reload, and are not uploaded by the tracker. No complete coordinate trail is saved. Start/pause/reset controls and quality counters are visible. Tracking stops on backgrounding and requires an explicit resume.

The default filters are walking/running engineering heuristics. Turns, indoor movement, short displacement, pauses and poor signal can cause undercounting; location drift can still affect results. This is not surveyed mileage, a driving tracker or a navigation guarantee. Location tracking can use additional power.

Android Pedometer requires the appropriate native build and Activity Recognition permission; Android Expo Go does not provide this capability. Native hardware, motion permission behavior and actual outdoor distance accuracy still require physical-phone testing. See `mobile/README.md` for platform details.

## Planning, health and the Guide

The planner begins with entered-route controls, not the former hypothetical 10.7-mile route. Legacy fixture selections cannot activate a runtime route or rate. A missing/invalid route has no usable itinerary, and an absent positive planning rate produces no calculated water-carry amount. Time, rate, reserve, capacity and refill assumptions are exposed. Water to have available is distinct from an instruction to drink it. Failed or source-expired weather does not generate current outing clothing advice.

Health retains symptom/red-flag guidance and manual BP, glucose, fluid and pulse records. Pulse entries preserve measurement time, entry time, method and named source. Naming a wearable or external camera app does not imply an automated sensor connection. This build does not capture facial video, identify people, measure camera pulse, infer blood pressure from a photograph, measure glucose optically or adjust medication doses.

The standard web and native Guide produces grounded answers from fixed rules and available app data. No cloud language model or downloaded on-device language model is connected in these standard builds. An implementation prompt or an optional host interface is not evidence that an AI service is running.

The shipped review state remains `development-only: not clinically reviewed`. The source register is inspectable in `packages/core/src/evidence.ts`. Individual entries retain their own review dates; this update does not claim that every clinical source or rule was re-reviewed on December 30. Clinical review is still needed for escalation wording, BP/glucose interpretation, dizziness and balance guidance, heat/cold first aid, hydration planning and field cards.

## Navigation, situational awareness and offline limits

Web navigation includes a consent-loaded map, provider-backed place search and an explicit handoff to external directions. Native also offers an external directions handoff. Travel modes and destination/origin data are disclosed; an external maps handoff is not an internally verified route, passability assessment or traffic calculation.

Compass readings use supported actual absolute/true/magnetic information, reject relative orientation as north, handle stale/invalid readings and stop when inactive. Permission denial remains visible. A stored in-session waypoint is not a breadcrumb route, rescue message or downloaded map. The app does not detect trains from phone vibrations or guarantee that headphones will be muted around a hazard.

The repository contains offline-shell/service-worker logic for permitted public app assets. This does not establish that every asset or every launch path is available offline, and this status does not claim a completed final offline-reload check. Current weather and warnings need a connection; saved instructions and stale retained data must remain distinct from current information. No licensed offline map package is installed or labeled as downloaded.

A signed, installed standalone phone build can operate without the development laptop, subject to its own network/data requirements. `expo start` development still depends on its development server. JavaScript exports are not signed IPA/APK files. No verified remote-push subscription/backend, iPhone notification delivery or background hazard-monitoring service is provided by the foreground polling implementation. A service-worker notification-click handler alone does not establish delivery.

## Verification completed

| Check | Evidence/status as of this update |
| --- | --- |
| Final combined root automated suite | **210/210 passed** on the final source |
| Shared activity unit tests, included above | **12/12 passed**: genuine distance, zero vs unavailable, jitter, gaps, invalid/stale/future/out-of-order points, jumps, pause/resume/reset and immutability |
| Native boundary tests | **13/13 passed**: device readings and step-session behavior |
| Final combined browser suite | **18/18 passed** against the final compiled reference-UI artifact; includes all prior flows plus first-viewport layout, expandable Plan controls, and 320/390px Largest text/light-theme checks |
| Browser activity tests, included above | **4/4 passed**: explicit start/permission denial, actual accepted segments, pause/reset/late callbacks, hidden-app pause and poor-data filtering |
| Repository lint | Passed with **zero warnings** |
| Shared and web TypeScript | Passed |
| Production Worker build and artifact validation | Passed |
| Rendered-page test | **1/1 passed** |
| Static build | Passed |
| Native TypeScript, scoped lint and SDK compatibility | Passed; see `mobile/README.md` |
| Native production JavaScript/assets | Final iOS, Android and web exports passed with the original-board scenery and revised native screens. Export verifies bundling, not physical installation or sensor hardware. |
| Native-interface browser smoke | Ten final captures at 390 × 844: five tabs at Standard/Largest text; zero page or console errors, failed requests, horizontal overflow or broken image/SVG resources. Native boundary tests cover software sensor/session behavior. |
| Actual unmocked web provider run | Weather, air and NWS requests returned **HTTP 200**; zero page errors in all five final phone captures. Direct managed-browser review also displayed current weather/air/NWS results. |
| Actual Node provider run | Six live requests returned **HTTP 200**; finite/current normalized metadata and expected US pollen coverage gap recorded in the evidence file below |

The live Node report is [`evidence/live-providers-2026-12-30.json`](evidence/live-providers-2026-12-30.json), completed **2026-12-30 08:50 UTC**. It checks named public sample places: Canby weather/air/NWS and unavailable US pollen, Paris regional pollen, and Newport marine/tides. These are real response checks, not app seed data. A success at that time does not establish future provider availability or field accuracy.

Final visual/capture evidence is in [`design/rebuilt`](../design/rebuilt/README.md). Screenshots contain actual returned environmental values, empty personal records, and honest unsupported states. The test runner fulfills the compiled app from disk; screenshot-only requests to an allowlist of public environmental APIs are relayed through curl using the executor-provided proxy and CA, retaining TLS verification and exact current response bytes/status. This avoids changing the shared trust store and is separate from direct managed-browser review. It is not a product proxy or stored fallback. The earlier browser run remains in `evidence/live-browser-2026-12-30.json` as historical evidence.

The browser activity and native device-boundary tests simulate platform events to verify software behavior. They do not replace physical iPhone/Android sensor tests. No automated test count should be presented as a guarantee of zero defects.

## Privacy and stored information

Preferences, plans and health entries use browser local storage or native app storage. The app does not create a health-data server account or send those records to weather providers or a language model. Local storage is not a claim of an encrypted clinical vault, and native operating-system backup may include app data. Export/delete controls need to be understood in that context.

Weather requests transmit the selected place coordinates to the relevant providers; rounding them to four decimal places is not anonymization. Loading an external map, searching for a place or requesting external directions sends the relevant location/query to that service. A device-location request and a continuous activity session are separate user-triggered actions. Activity and battery histories are memory-only in this implementation.

The public environmental export excludes health logs, preferences, credentials, private user water reports and exact place-coordinate fields by default. Request URLs are replaced by documentation links; request-error details that could echo coordinates are omitted from the exported file. Place name, broad region and time zone remain visible. A timestamped downloaded snapshot does not keep updating by itself.

## Remaining release work

- Test supported physical iPhone and Android devices: permissions, pedometer, battery states, heading, GPS filtering, interrupted sessions, background transitions, installation and operating-system differences.
- Validate accessibility with actual assistive technology and users; automated checks and responsive screenshots cover only part of that work.
- Perform outdoor/field validation of route-time, water-availability assumptions, distance accumulation, location coverage and environmental-source limitations.
- Complete the stated clinical review and any applicable product/device review before clinical reliance or medical claims.
- Configure and verify any future push, background jobs, authorized wearable history, US pollen feed, live traffic, offline maps or other additional integrations before labeling them connected.
- Review artwork rights, source-data terms and branding/distribution requirements for the intended release. No paid service or legal clearance is assumed by a working local build.

## Current documentation map

- `README.md`: project setup and execution.
- `docs/ASTRA_6_3_ULTRA_IMPLEMENTATION_PROMPT.md`: requested implementation prompt and acceptance requirements.
- `packages/providers/README.md`: source access, coverage, refresh, provenance and snapshot contracts.
- `packages/providers/src/registry.ts`: machine-readable provider registry.
- `mobile/README.md`: native capabilities, installation/export distinctions and device-test evidence.
- `design/reference/README.md`: artwork provenance and reference-to-asset audit; consult this status file for current runtime capability.
- `packages/core/src/evidence.ts`: source register and clinical review state.
- `docs/evidence/live-providers-2026-12-30.json`: sanitized actual provider-check evidence.
- `docs/evidence/publication-2026-12-30.json`: verified hosted publication and final check counts.
- `docs/evidence/live-browser-2026-12-30.json`: actual unmocked browser provider responses and rendered-weather evidence.
