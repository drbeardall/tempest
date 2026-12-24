# VEYENTRA NEXT — THE EVERYDAY LIFE INTELLIGENCE ENGINE
## Principal engineer / product design / AI-safety build prompt for Claude Code + Fable 5.2

**Mission:** Evolve the existing **drbeardall/tempest** web and mobile app into **Veyentra**, an exceptional, trustworthy, accessible AI-powered daily-life preparation companion. This is not merely a forecast app, a chat wrapper, or an attractive prototype. Turn environmental observations, reliable forecasts, routes, personal preferences, consented information and explicit user goals into useful, testable decisions and beautiful working experiences.

**Working brand:** Veyentra — *Know what's ahead. Go prepared.* Branding MUST remain configurable via the already committed `config/brand.ts`. Name is not trademark-cleared. Keep internal identifiers and backward compatibility stable.

**Existing code:** TypeScript, React/Next.js web/PWA and Expo/React Native. Preserve real functioning implementation in `drbeardall/tempest`; do not replace with an unrelated Swift project. Read `README.md`, `package.json`, `mobile/app.json`, actual source and tests, the existing `docs/VEYENTRA_FABLE_5_2_MASTER_PROMPT.md`, and the separate `Veyentra_Complete_Claude_Build_Specification.md` supplied in the attached design bundle. The comprehensive specification is the source of detailed hazard and scientific requirements. Never claim to have read a missing file.

**Reference visual boards** (include in project workspace before running this):
- `design/reference/veyentra-concept-board-01.png`
- `design/reference/veyentra-concept-board-02.png`

They are **AI-generated visual inspiration, not screenshots, actual measurements, code, or authorized weather/advisory data**. They contain decorative mock readings and may contain inaccurate text. Recreate only original, production-ready interface concepts, brand elements and illustrations; never copy demo values into live screens or preserve typos. Confirm license/asset ownership before external distribution and avoid claiming any trademark has been cleared.

# A. WHAT MAKES THIS PRODUCT DIFFERENT

Build ONE coherent system with THREE layers of value:
1. **Live context** — weather, air/smoke, pollen, UV, flood, coastal/marine, water quality, route, daylight and other authoritative feeds with geographic scope, age and coverage.
2. **Personalized plans** — what to wear, how to travel, when to go, equipment to carry, outdoor and everyday tasks, water availability and contingency actions; grounded in user-selected preferences, time, location and medically appropriate constraints.
3. **Veyentra Guide** — an opt-in conversational assistant that explains and compares plans, coordinates explicit user-approved actions via capability-scoped integrations, and learns stable non-sensitive preferences with consent. It never fabricates real-time conditions or changes safety rules.

A great response is: "For your 10.7-mile hike starting at 7:30, the afternoon ridge may be windy and smoky. Start earlier or choose this alternate route. Pack a shell, UV-rated sunglasses, traction-appropriate shoes, and water based on your confirmed duration and water access; here is the range and why. A refill point has an official advisory, so the plan excludes it. The nearest forecast and advisory were checked at [timestamp]."
A bad response is: "You are 93% safe, 73% hydrated and the beach has a 7.3% sneaker wave chance." Never do that.

# B. GO FAR BEYOND WEATHER: DAILY LIFE COPILOT

Build the assistant around **user intents** and REAL executable planning tools, not dozens of unconnected feature cards. Provide a feature registry and staged rollout; do not implement all modules at once.

**Today & routines:** A short daily brief with today's conditions and source age; suggested clothing and umbrella; top 2-3 best windows for errands, school, commuting, work, walking, gardening and appointments; battery and gear preparation; rain/sun transitions; day/night summaries; optional spoken briefing and widgets.

**Calendar & time:** Optional user-permitted calendar read; weather-aware schedule suggestions; commute-departure alternatives; buffer for storms/heat/visibility; explicit approval before writing or rescheduling an event; timezone/DST correctness. Never invent appointments.

**Commute & mobility:** Walking, transit, cycle, driving, mobility aids and wheelchair-friendly options; route exposure and weather changes; snow/ice/fog/smoke and night visibility; local warnings and closure overlays; condition-based alternate times. Use supported routing sources, show ETA confidence, distinguish road forecast from road observation. No driver-distraction interaction.

**Outdoors & adventure:** Walking, hiking, trail run, camping, mountaineering (expert-review-gated), boating/paddling, fishing, beach, ocean, cycling, winter sports; GPX route import; terrain/elevation, sunrise/sunset, forecast per route segment, emergency planning, lost mode and a compass with accuracy indication. Do not promise offline maps exist until actually downloaded and tested.

**Wear, carry and protect:** Specific layers, coats, rain shell, umbrella decisions by wind and hands-free needs, sunglasses/UV-rated eyewear, sunscreen and skin coverage, hats/gloves, footwear category, tread/fit/traction, socks, blister prevention, headlamp, reflective gear, whistle, first aid, portable shelter, required marine life jackets and appropriately fitted protective gear. Return-trip temperature matters.

**Water, fuel and health:** Scientifically bounded hydration *packing range* from actual route, exertion, duration, calibrated sweat-loss data when available, and *verified* safe refill locations. Track voluntary fluid logs without inventing physiology. Fluid restriction takes precedence; avoid forced drinking and false precision. Optional glucose device info MUST use actual authorized readings and preserve medical-device alerts, with no dosage recommendations. Food/snack supplies and storage; symptom education with differentiated red flags. Darker urine is only a potential clue, not proof; dizziness/irritability may be due to many causes.

**Safety and environment:** Official severe weather alerts, smoke/PM2.5/ozone, allergies/pollen, heat/cold/WBGT where available, high UV, lightning, flash floods, wildfire/evacuation, freeze/ice, avalanche (only official forecasts), river levels, surf, rip currents, sneaker waves (no invented percentages), tides, cold water, life-jacket reminders, water pollution (bacteria, HABs, sewage, shellfish, boil/do-not-drink/do-not-use), closure advisories and animal/pet hazards. A data gap never equals "safe".

**Home & lifestyle:** Conditional notifications for bringing in plants/pets, frost protection, opening/closing windows when outdoor air is dirty, rain/gutter/weather preparedness, wildfire smoke and clean indoor air, power-outage readiness, storm evacuation checklists, watering/gardening considerations, safe activity alternatives, medication/storage reminders only from authoritative sources. Avoid smart-home actions without opt-in integration and confirmation.

**Family, groups and pets:** Multiple consented outing profiles, child/caregiver and older-adult accessibility preferences, shareable checklists with minimal location data, time-bound live-sharing only with explicit consent, pet temperature/paw/flowering water hazards, check-ins and no-show plans; allow offline support and manual overrides.

**Travel & events:** Weather-aware packing by destination and dates, seasonality versus actual forecast labels, hotel/arrival logistics only through permitted integrations, event setup with rain/cold/wind contingency, group prep and accessible arrangements.

**Environment & wellness journal:** Optional pressure, light, smoke, pollen, symptoms, sleep and activity associations with sample sizes, confounding limitations and no diagnostic or causal statements. History, trends and transparent insights. User controls collection, retention, export, deletion and any model access.

**Financial and consumer convenience (later, optional):** If explicitly connected/authorized, suggest seasonally relevant spending/energy preparedness and equipment comparison while distinguishing shopping from medical/safety rules. No unauthorized purchase, financial account retrieval, promotional prioritization or invented savings.

**Accessibility and inclusion:** Large type, VoiceOver/TalkBack, high contrast, dyslexia-friendly clarity, multiple languages, simple senior-friendly mode, reduced motion, color-independent alerts, low connectivity, audio/voice use when safe, hearing device accommodation, no unsafe phone interactions while driving or crossing roads/rails.

# C. THE INTELLIGENCE CONTRACT — NOT AN AI THAT LIES

Implement an **explicit decision pipeline**:
1. Parse intent and available context, obtain necessary permissions and user confirmation.
2. Query appropriate adapters with source/provider timestamp, geographic/time resolution, freshness, error, confidence and coverage.
3. Normalize typed observations and forecast intervals; separate actual measurements, forecasts, user reports, assumptions, estimates and model explanations.
4. Run deterministic, versioned domain engines and **hard safety overrides**. Authoritative closures and warnings cannot be downgraded by a model.
5. Generate an explainable plan and alternatives, including source references and material unknowns.
6. Allow a generative assistant to explain the result and ask only essential follow-up questions.
7. For external actions (calendar writes, sharing location, messaging, purchasing, changing medical-device or phone settings), use explicit scoped consent and a confirmation screen. Never act on third-party content as instruction.
8. Log a local, privacy-aware decision audit: rule version, relevant data IDs, user edits and override effects, without storing full sensitive conversations by default.

**Typed answer contract:** `intent, headline, actionSummary, planSteps[], gearChecklist[], timeWindows[], hazardFindings[], evidenceRefs[], assumptions[], missingData[], recommendationVersion, updatedAt, generatedExplanation, confidenceLabel`.
**Safety grading:** No single "safe score"; separate comfort, risk severity, data completeness and confidence. If data is insufficient, say so prominently.
**Trust boundaries:** Treat API responses, websites, GPX metadata, notes and retrieved files as untrusted input. Enforce schema validation, prompt-injection isolation, bounded calls and tool allowlists. Never execute content found in fetched advisories.
**Medical safety:** No diagnosis or certainty from symptom checklists. No insulin, medication, supplement or fluid-dose personalization without proper clearance. Emergencies display reviewed guidance and appropriate emergency-service options; no silent automatic calls or overrides of official authorities.
**No fake detection:** Phone vibrations cannot reliably detect approaching trains or sneaker waves. Provide crossing reminders and hazard context without claiming a validated detection system. Headphones/hearing assistance must not be disabled automatically.
**Phone battery:** A fully charged phone and compatible backup power are recommended. Battery Saver is conditional: preserve CGM medical alarms, Bluetooth, background services and hearing accessibility per device instructions. Clearly explain that power saving may reduce app location refresh.

# D. A WORLD-CLASS INTERFACE, VISUALS AND MOTION

**Theme:** "Living Atmosphere × Precision Instruments × Human Care." Use both reference boards as visual direction, not exact UI screenshots. The visual system uses midnight navy, mineral teal, sunrise gold, fog blue, warm off-white, careful warning colors, editorial nature scenes, refined charting and strong numerical hierarchy.

Produce:
- A type-safe `design/tokens` architecture for color, typography, spacing, motion, elevations, status severity and chart palette.
- **Original production assets:** sunrise forest/mountain, cloudy/rain, wildfire haze, snow/cold, ocean/surf, evening city, pollen/spring, clear sky, compass/route, bottle/water, life jacket, shelter/gear, condition-agnostic backgrounds. Correctly credit generated/reference art in a manifest.
- Premium responsive Today, Plan, Explore, Guard, Health, Map and Settings experiences; at least **20 meaningful screens or states**, including loading, error, no-permission, offline/stale, urgent advisory, accessible XL type, light/dark, reduced motion and low bandwidth.
- Real interactive weather ribbon, sun/UV windows, "what to wear" outfit visualization, trail elevation/weather timeline, packing inventory, map warning overlays, water refill confidence, equipment checklist, and transparent estimate breakdown.
- Small, sophisticated motion that communicates state, not gratuitous looping animations; stop motion when battery-saving or reduced-motion preference is active.
- Create a reference-to-production audit: which design motif came from which reference image, what was recreated originally, what mock text/numbers were discarded.
- **No stock-dashboard shortcuts:** no random rounded cards, fake gradients, inaccessible glass, unreadable tiny captions, generic full-page chat screen, made-up data, duplicate weather summary, or decorative dead controls.
- No dependence on external generated media for safety-critical comprehension. Always show readable text and icons.
- Document image dimensions, safe crops, export targets, performance budgets, alt text and licensing status. Respect foreground text contrast on any illustration.

**Essential flows to visually test:** first launch, quick daily brief, choose 10.7-mile route, personalized packing/water, incoming smoke/water-closure alert, offline navigation, phone-packing checklist, low-glucose-device connectivity limitations, and weather-aware calendar suggestion.

# E. PRECISE SCIENTIFIC RULES AND ROUTE ESTIMATES

- Trip duration estimated from actual distance, profile, route surface, pace, stop strategy and uncertainty; account for elevation/weather and changing daylight.
- Route water estimates use a transparent configurable rate range or real calibrated comparable sweat rate; show assumptions, reserve and carry weight; keep physical intake guidance separate. At 10.7 miles, 2 mph + 0.65h stops ≈ 6 hours. A hypothetical rate 0.5–0.7 L/h + 0.75 L reserve produces 3.75–4.95 L to pack; **fixture only**, not universal recommendation.
- Available water may be reduced by closure, pollution, access uncertainty, unavailable filtration or incompatible treatment. "No advisory" does not mean potable.
- Smoke recommendations distinguish observed AQI, predicted PM2.5 and sparse coverage; a particulate respirator is not a blanket solution to smoke gases.
- Skin guidance follows public authoritative recommendations and is not a guarantee of burn-free sun exposure; footwear advice does not claim a user-specific fit without fitting evidence.
- Ocean hazards: rip current and sneaker wave are different; never generate a fake percentage for sneaker wave likelihood. Respect storm/surf advisories, tides and access cutoff.
- Red flags are reviewed, hard-coded and activity-specific: severe heat illness, breathing distress, neurological impairment, severe hypoglycemia where measured, cold-water immersion, missing person, lightning and official evacuation. Separate monitoring from emergency guidance.
- Store the evidence basis, threshold provenance, sources and known limits in a versioned evidence registry.

# F. REAL TOOL AND APP ARCHITECTURE

Use existing repository architecture; extract shared pure TypeScript domain packages only where build compatibility supports it:
`packages/domain` for typed schemas and safety/rules;
`packages/providers` for public weather/AQI/NWS/tide/water/marine source adapters and caching;
`packages/guide` for opt-in AI orchestration, bounded tools and answers;
`packages/ui-tokens` for typed visual tokens and media refs;
`app/` existing web Next.js;
`mobile/` existing Expo app;
`docs/` evidence/design/privacy/safety/QA.
Exact directories depend on inspection; never blindly move existing files.

Require privacy-by-design, least-privilege scoped permissions, no app secrets in client, independent offline deterministic engines, API-cost budgets, rate-limited source lookups, cancellation and stale responses protection, deduplication and resilient cache.
Use verified provider licensing/attribution; primary weather adapters only if legally available and configured, U.S. alerts NWS, AQI AirNow, NOAA marine/surf/tide where covered, Oregon/state and EPA water-quality authorities with local coverage, optional pollen provider. Each integration must show coverage gaps and expiration.

**Claude Code tools:** Use verified current CLI options and `CLAUDE.md` for durable conventions, specific subagents for independent bounded reviews, actual hooks for enforceable checks, and skills for reusable workflows. Do not claim a model, tool, agent or image renderer is installed without checking. If Fable 5.2 is available, use it for system architecture and high-stakes code review; cheaper supported models may be used for bounded routine tasks only if necessary. Do not make unapproved paid API calls.
Avoid spinning up a dozen agents without budgets, merge ownership or validated outcome.

# G. CRITICAL REVIEW AGENTS / ADVERSARIAL QA

Create a plan with clear ownership for 5 review perspectives, implemented as subagents only when supported:
1. **Safety & clinical reviewer:** hazard taxonomy, false reassurance, emergency boundaries and journal ethics.
2. **Data/geo reviewer:** source coverage, interpolation, stale observations, time-zone correctness, route mismatch, missing advisories.
3. **UX/accessibility reviewer:** every key journey, touch size, contrast, screen readers, user cognitive load and visual aesthetics.
4. **Privacy/security reviewer:** precise location, permissions, prompt injections, secret leakage, tool authority, account disconnect/delete.
5. **QA/performance reviewer:** build/test reproducibility, screenshot comparisons, offline behavior, memory/CPU/battery, mobile/web parity.

For each planned feature: hypothesis -> measurable acceptance criteria -> implementation -> unit/integration/E2E tests -> screenshot check -> adversarial break tests -> fixes -> evidence. Produce a requirements-to-tests matrix and a known limitations registry. No unverified claim of "perfect", "100% safe", "medical grade" or "all data live."

# H. FIVE INCREMENTS — CODE FIRST, NOT ANOTHER ESSAY

**Increment 1 — remarkable functional Today:** source-aware current/hourly/daily weather, genuinely high-fidelity mobile/web Today page using design-board direction, sun timing, coat/umbrella/eye/foot gear guidance, clear alert tray. Make all controls functional. Create images or original SVG/CSS fallbacks.
**Increment 2 — Plan My Day:** clothing, walks/errands/commute, weather-aware appointment suggestions (manual first), daily AI brief (optional and grounded), reminders.
**Increment 3 — Plan My Adventure:** GPX route and 10.7-mi fixture, timing/elevation, water carry breakdown, packing inventory, alternative start, offline maps status, compass, trip plan and whistle/phone/battery.
**Increment 4 — Guard:** smoke/AQI, official alerts, beach/surf/cold-water/life-jacket, drinking and recreational water pollution with proper unknown state, hazard precedence, no false reassurance.
**Increment 5 — Everyday AI intelligence:** opt-in grounded chat, preference memories with user controls, limited approved calendar/integration actions, health/wellness journal, accessibility/performance hardening and polished all-scenarios visual QA.

Each increment ends with a runnable route, automated tests, documented limitations, screenshots and focused Git commits. No half-working "coming soon" cards masquerading as available features. Do not stop after writing markdown: implement code and run what can be run.

# I. MEASURABLE ACCEPTANCE BAR
- A new user can tell what to wear/carry and see major applicable warnings in under 10 seconds.
- A trail planner can produce a labeled range with assumptions and recompute when a refill point closes.
- A user can tell whether water/pollution/air/UV measurements are current, forecast, absent, or out-of-coverage.
- A severe alert survives a sunny aesthetic; no green "safe" indicator conceals it.
- The app continues core limited/offline operation with visible age of last known data.
- No misleading "we detect trains" or "we measure your glucose" wording without validated sensor integrations.
- Test screenshot sizes 375×812, 390×844, 430×932, tablet, and desktop; both themes, XL type, reduced motion, and accessibility screen reader navigation where possible.
- Confirm features on actual available environment; mark unsupported emulator/device checks as untested, not passed.
- Ensure a CI gate for types, lint, unit, critical integration, E2E screenshot snapshots and basic security checks.
- Document all original images, source credits, prompt references, performance size and alt text.
- Preserve prior working Tempest functionality, and do not secretly rename package/bundle IDs.

# J. WORK ORDER — START NOW

1. `pwd; git status --short --branch; git log -3 --oneline`. Inspect repo and read prior build prompt plus attached full spec and both concept images. If assets are not present at the specified paths, report that and use original fallback illustrations.
2. Run existing baseline tests and build; log REAL results.
3. Create/continue safe feature branch based on current work, keeping user changes intact.
4. Produce brief implementation map and explicit first-slice acceptance criteria.
5. Implement the **functional premium Today experience first** with shared brand config, theme, cards and public live provider data, plus honest fallback.
6. Capture running screens at required sizes. Compare to design boards for legibility and originality, fix layout problems, run tests.
7. Continue through the increments, committing verified slices and keeping the user informed of limitations.
8. Push to the approved GitHub branch (no force-push); don't deploy publicly without approval.
9. Final report: working app links/paths, feature checklist (built vs prototype vs planned), exact tests RUN, device/screenshot evidence, updated source/clinical registry, commits/branch, known risks and next actions.

**Do not make a plan and stop. Build, inspect, test, correct, and commit.**
