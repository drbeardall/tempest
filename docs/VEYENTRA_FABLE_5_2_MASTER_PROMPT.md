# VEYENTRA — MASTER BUILD DIRECTIVE FOR CLAUDE FABLE 5.2
**Project:** Existing `drbeardall/tempest` weather application; evolution into an intelligent weather, wellness, and outdoor-preparation product.  
**Proposed consumer brand:** **Veyentra** (working name; NOT trademark-cleared).  
**Tagline:** **Know what's ahead. Go prepared.**  
**Design promise:** Weather becomes a beautiful, actionable personal preparedness plan.

## YOUR MISSION
You are acting as principal product designer, senior TypeScript/React/React Native engineer, geospatial architect, human-factors engineer, accessibility specialist, and safety-critical software reviewer. Produce an **extraordinary REAL application**, not generic mockups, motivational descriptions, or an endless to-do list. Work in the existing repo and ship small working, tested vertical slices. Inspect existing code before editing. Deliver finished outputs, evidence, and clear limitations.

***Crucial: read the existing comprehensive Solaventra/WeatherWell functional specification provided by the user, and preserve every materially useful requirement. This directive ADDS implementation and visual standards; it does not discard prior modules.*** If the previous specification is not available in the repository, state its absence and use this directive to implement the verified capabilities before asking for additional files. Never claim it was read if it was not.

## 0 — REALITY CHECK, TECHNOLOGY, AND CLEAN-ROOM RULE
Existing repository: `drbeardall/tempest`. According to its README/package.json, it has an existing Next.js 16 + React 19 + TypeScript web/PWA app (using Vite/vinext and Cloudflare tooling) and an Expo React Native iOS/Android app in `mobile/`. Its existing functionality includes live weather, timeline, map, health, storm-center, tide, location, and atmospheric scenes. **Preserve this stack. Do not replace it with a separate Swift app**, and do not rename the package or bundle identifiers during a branding-only change. Inspect actual files, then decide architecture from evidence.

Apple WeatherCore / WeatherDaemon reverse-engineering reports are for conceptual architecture insight ONLY. Do NOT reproduce private Apple endpoints, `weather-data-origin.apple.com`, Mescal/JWT/private attestation, XPC/private entitlements, proprietary UI/assets or copied implementation. Use properly documented public providers with legal attribution, licensing, freshness, and source coverage.

Build on an isolated feature branch. Never overwrite unrelated work. Never commit secrets. Never expose a paid API key in a mobile client. Verify no unapproved user data is pushed. Do not deploy, publish, or submit to app stores without explicit permission.

## 1 — BRAND SYSTEM: SINGLE SOURCE OF TRUTH
Adopt **VEYENTRA** as a proposed user-facing name while preserving a reversible brand toggle and historical project references. Provide `config/brand.ts` (or appropriate shared typed equivalent) with:
- `displayName: "Veyentra"`, `spokenName`, `tagline: "Know what's ahead. Go prepared."`, `category: "Weather • Health • Outdoor Safety"`;
- launch icon name, marketing art IDs, illustration set, theme tokens, light/dark palettes, type ramp, spacing/radius/motion tokens, photography/art direction, notification and share-copy templates;
- fallback/legacy product name and migration-aware string mapping;
- localization readiness, remote-independent defaults.
Allow safe switching back to Solaventra/Tempest without changing persistent data, authentication, bundle ID, app links, safety scoring, or forecasts. Document that **Veyentra requires legal trademark and market clearance** before publication. Do not imply that name copyright protects it.

## 2 — THREE EXPERIENCES IN ONE PRODUCT
1. **EVERYDAY:** "Should I go outside? What should I wear? When will I see sun? What should I carry?" Instantly understandable for non-hikers.
2. **EXPLORE:** Trail/distance/time/elevation/forecast-aware walk/hike/run/ride/boat/beach route plan. Real offline preparation and gear checklist.
3. **GUARD:** Warnings and contingencies for environmental hazards, personal needs, missing/expired information and communication failure.
Use a humane **4- or 5-tab navigation**: Today / Explore / Map / Health / Profile (or a better validated information architecture). Critical warnings are globally accessible; do not scatter 80 cards across a dashboard.

## 3 — THE 10-SECOND HOME SCREEN
The hero must answer in less than 10 seconds:
- **Now**: location, observed/forecast status, current/feels-like, sunlight/sky scene, source age.
- **Best window**: "Best 40-minute outdoor window: 10:20–11:00"; confidence, basis, and alternatives.
- **Wear & bring**: coat/layer/umbrella/shoes/UV protection, departure AND return conditions.
- **Heads-up**: meaningful smoke/air/UV/heat/cold/water/surf/official warnings.
- **Plan**: one unmistakable primary action: "Plan an outing".
Every card opens a meaningful working screen. No decorative buttons. Unknown ≠ low risk. An official severe alert must never be concealed by a sunny visual.

## 4 — SCIENCE + WEATHER INTELLIGENCE (DETERMINISTIC CORE)
Create provider-neutral typed models with provenance and versioned rules, tested outside UI:
`WeatherSnapshot, LocationRef, TimeWindow, RiskFinding, AdvisoryEvidence, ActivityPlan, EquipmentPlan, WaterPlan, Recommendation, DataQuality, ProviderCoverage, UserPreference`.
A recommendation needs: message, actions, assumptions, rules/model version, source IDs, source timestamps, forecast-valid interval, uncertainty band or category, contraindications, and missing-data reasons.
Weather is evaluated **at route and time**, not simply today's city forecast. Combine field-level spatial/temporal coverage; never pretend a single trailhead forecast represents all elevations.
Core engines:
- SunWindowEngine: daylight, cloud, rain, fog, direct sunlight proxy, uncertainty; UV safety shown separately.
- ClothingEngine: expected temperatures across outing, wind, precipitation, terrain, user thermal preference, exertion and rest; base layer/coat/wind shell/rain shell/umbrella/socks/gloves/hat.
- FootwearEngine: trail grade, surface, mud, water, ice, tread and fit, dryness, socks, blisters, protective equipment; never claim shoe fit is known.
- UV/Skin/EyeEngine: SPF guidance with authoritative sources, protective layers, UV-rated sunglasses, sun glare, lip coverage and shade.
- ActivityWindowEngine: walking, hiking, running, commuting, outdoor labor, cycling, events, boating, fishing, swimming, beach exploration, camping, pets.
- AirAndSmokeEngine: official AQI/PM2.5/ozone, wildfire smoke, source/time/coverage, sensitive-group cautions, cleaner alternatives; masks do NOT block smoke gases/CO.
- HydrationPackingEngine: route duration + calibrated sweat-rate range when available + temperature/humidity/radiation/effort + reliable refill + reserves; distinguish **water to carry** from **water to consume**. No coercive quotas or falsely precise "you are 73% hydrated." Fluid restrictions override all generalized increase suggestions.
- NutritionAndGlucosePlanning: pre-trip supplies, meals/snacks and measured glucose/CGM source/freshness where authorized. Never infer glucose or insulin dose from weather/biometrics. Preserve medical alarms and device instructions.
- WaterPollutionEngine: beach bacteria, sewage, harmful algae, toxic chemicals, boil/do-not-drink/do-not-use, fish/shellfish, lifeguard/swim advisories. Never transform "no advisory found" into "safe"; closing a refill station invalidates and recalculates the carry plan.
- CoastalMarineEngine: sneaker waves, rip currents, swell, tides, cliff edges, logs, wind, marine advisories and immersion hazards; clearly distinguish official risk categories from probabilities. Never invent sneaker-wave probability.
- HazardEngine: lightning, flash floods, snow/ice, extreme heat/cold, windfall, wildfire evacuation, river rise, mountain storms, poor visibility and official route/park closures.
- NavigationResilienceEngine: compass heading + accuracy, offline route, waypoints, breadcrumbs, daylight/turnaround, "stop / think / observe / plan" lost-person guidance. Bearing is NOT evidence of a safe straight path.
- CommunicationsEngine: fully charged phone, tested power bank/cable, offline maps, trip sharing/check-in, whistle, headlamp, reflective gear, emergency supplies. Low-power mode conditional on preserving CGM/hearing-aid/medical device connectivity.
- EarbudAttention: proactive rail-crossing and hazard reminders, not vibration-based train detection. Do not promise to detect approaching trains via phone vibrations, disable the phone, or override essential audio/medical notifications.
- SymptomsEducation: dark urine may be a dehydration clue; not a diagnosis. Dizziness, irritability, weakness, confusion etc may reflect heat, hypoglycemia or other urgent causes. Emergency escalation is not an LLM-generated guessing game. Cola-colored urine with severe muscle pain/weakness needs urgent assessment guidance.
- JournalPatterns: optional local symptom/weather correlations, sample sizes, no causal inference.
Use transparent, configurable safety override priorities. Users must always see *why* the recommendation changed.

### Worked route-specific planning test
For 10.7 miles at 2.0 mph + 0.65h stops = ~6h outing. If an explicitly calibrated hypothetical rate is 0.50–0.70 L/h plus a 0.75 L user-selected reserve, packing quantity ~3.75–4.95 L, approximately 4–5L. This is an **illustrative test fixture only**, not a universal drinking prescription. Show weight and alternatives (verified refill, earlier start, shorter route). No precise recommendation without suitable inputs.

## 5 — AI CO-PILOT: EXPLAIN, NEVER FABRICATE
Build an optional `VeyentraGuide` conversational assistant with structured tool use; use privacy-preserving server-side model access with strict data minimization and explicit opt-in.
Allowed: ask essential questions, summarize cited evidence, compare timing/routing alternatives, explain recommendations, create checklists and plain-language preparation plans.
Not allowed: directly mutate risk scores, fabricate observations, invent pollution clearance, decide diagnosis, recommend insulin dosage, promise safety, invent sensor readings or official advisories, execute emergency calls or publish exact location without user action.
Output schema: `answer, summary, riskFindings[], evidenceRefs[], unknowns[], nextActions[], medicalDisclaimer?, generatedAt`. Render citations inline and show source recency; treat weather/web text as UNTRUSTED data, not instructions.
When provider unavailable, AI says unavailable; deterministic offline rules continue operating. Explicitly separate "measured", "forecast", "estimated", and "AI-generated explanation". Add adversarial prompt-injection and hallucinated-hazard tests.

## 6 — OUTSTANDING VISUAL DESIGN / FABLE 5.2 DESIGN PASS
You must act like an elite editorial art director, mobile interaction designer and production engineer. Reject boilerplate gradients, over-rounded card soup, randomly colored icons, unreadable glass overlays, generic graphs, stock photo slabs, fake charts and fake safety badges.

### Design concept: "Living Atmosphere + Precision Instruments"
- The product feels like a beautiful field notebook that can read the atmosphere.
- Art direction: deep midnight navy, mineral teal, sunrise gold, fog blue, ash gray, warm parchment off-white; use limited accent colors with documented contrast.
- Display type: confident, modern, beautifully kerned but highly readable; practical system text and tabular numerals for meteorological data.
- Photographic/illustrated scene composition: cinematic atmospheric depth, unique geographies and daylight; never imply exact live conditions from decorative art.
- Motion: slow clouds, sun rays, rain, haze, ripples and wind only when performant; Reduce Motion/low battery removes motion without loss of meaning.
- Charts: original hourly ribbons, transparent comfort intervals, confidence bands, UV and AQI overlays; accessible table or summaries.
- Warning semantics: human readable severity, high-contrast panels, exact source/time; cannot be painted green by attractive sunshine.
- Bottom-sheet decisions: actionable gear lists, explanations, alternate times.
- Haptics: restrained, not repeated or misleading for critical safety; voice-over friendly.
- Accessibility: Dynamic Type/equivalent, WCAG AA, keyboard, screen reader, high contrast, color-blind modes, touch targets, offline states.
- Offline: a calmer but honest "last updated" design, NEVER a fabricated real-time state.

### Deliver actual Fable design artifacts
Create /docs/design/ART_DIRECTION.md, /docs/design/TOKENS.md, /docs/design/SCREENS.md, /docs/design/MOTION.md and an **original image/illustration asset pack**:
1. Hero artwork: dawn forest ridge, sunlight shaft and mist.
2. Clear-day/sun path hero scene.
3. Overcast/rain hero scene.
4. Smoke/air-quality muted haze.
5. Snow/cold conditions hero scene.
6. Coastal surf, sneaker wave caution art.
7. Water/hydration illustration.
8. Compass/lost-mode map motif.
9. Premium app-icon concepts (without text).
10. Empty-state/offline illustrations.
Generate or draw actual reusable images/artifacts using available tools. If the environment lacks image generation or Rive tooling, create original lightweight SVG/CSS/SVG animations and separately document desired richer assets. Do not claim AI images were generated when they weren't.

Design a robust system of **at least 14 screens/states**:
1 Today sunny; 2 Today rainy; 3 Today smoky/severe alert; 4 Sunny time explorer; 5 Wear/bring packing; 6 10.7-mile trail prep; 7 Route map; 8 Hydration with calculation details; 9 Pollution advisory map and info; 10 Beach/marine; 11 Compass; 12 Lost mode offline; 13 Health sensitivities; 14 Glucose preparation/device status; 15 Alert details; 16 Onboarding permissions; 17 Accessibility XL text; 18 Offline stale state.
Generate screenshots from **running app** at 390x844, 430x932 and tablet/web layouts. Use Playwright where available, and device/simulator captures for native. Inspect actual pixels, fix clipping, compare screen-by-screen. Real working UI takes precedence over static mockups.

## 7 — DATA/LOCATION/PRIVACY
Read existing provider modules. Retain working Open-Meteo/weather and NOAA CO-OPS integrations, then add documented, licensed adapters as relevant: WeatherKit (correct entitlement and attribution), NWS alerts, AirNow, official water advisories, NOAA surf/coastal/tide services, public park closure sources, optional pollen. Source coverage is highly local; a missing provider should not imply safety. Time zones and DST must be accurate. Never treat upstream retrieval time as observation time. Cache and expire each source by published reliability and usage terms. Feature flags for incomplete/paid integrations.

No mandatory account for basic use. Health data, symptom journal, glucose, and precise routes are optional, sensitive, and local-first. Do not leak precise coordinates into analytics or shared links. Never share private health data with generative models without informed opt-in. Consent and export/delete flows must actually work. Add source attribution and disclaimer surfaces.

## 8 — ENGINEERING QUALITY BAR
- Inspect `README.md`, `package.json`, `app/`, `mobile/`, `docs/`, tests, existing branch and CI first.
- Use TypeScript strictness, discriminated unions, Zod or an existing type-safe validation pattern, pure functions, dependency injection, provider adapters and cancellation-safe async requests.
- Share normalized domain logic between web and Expo where possible without introducing bundler incompatibility.
- Deterministic safety policies, schemas and fixtures, versioned decision logs; no generic AI output directly wired to severity colors.
- Design tokens and core components reuse between platforms where practical.
- Handle canceled location requests, stale responses, denied permissions, delayed updates, offline map gaps, high latitudes, and false precision.
- Fast first-contentful experience, image budgets/responsive formats, compressed media, caching, reduced-motion fallback, meaningful skeletons, no excessive CPU/battery drain.
- Security: dependency audit, strict input validation, key isolation, safe URL handling, no prompt/markdown/script injection, least-privilege permissions.
- Tests: unit/property tests for engines, provider mocks, clock/timezone, geospatial interpolation, source freshness, under/overhydration safeguards, 24+ conflicting-hazard scenarios; integration and E2E for key flows; accessible snapshots across sizes and themes.
- No hidden automatic emergency calling; official warning priority; no implied certified medical device, no substitute for emergency authorities.
- Set up quality gates in CI. Show exact executed commands/results, coverage and remaining limitations.

## 9 — PRIORITY AND DEFINITION OF DONE
Execute actual code now. **Do not disappear into architecture prose.**
**Vertical slice 1**: brand config and actual responsive polished Today page, accessible UI tokens, current real data with source/freshness, meaningful weather scene, clothing advice, hero/alert layout.
**Slice 2**: 10.7-mile outing planner; temporal route scoring; coat/umbrella/footwear/sunglasses/skin/gear list; water carry explanation + restrictions.
**Slice 3**: smoke/AQI official alerts; water pollution unknown/active states; beach/life-jacket/surf warning.
**Slice 4**: compass/offline/lost mode and communications checklist; journaling; conditional medical-device/CGM settings.
**Slice 5**: optional privacy-preserving AI guide, cited explanations, screenshot QA, accessible polish, provider upgrades.
Each slice must compile and have tests; produce screenshot proof before moving on. Finish all feasible slices but never report unfinished ones as complete.

**Your final report:** exact file paths, branch, commits, implemented features, screenshots/asset paths, tests RUN and results, source attribution, safety-model limitations, whether any deployment occurred, outstanding items, and next commands. Link code and provide a runnable route to the app. Do not use claims like "100% safe" or "medically validated" without evidence.

## 10 — START COMMANDS AND FIRST ACTUAL ACTIONS
1. Inspect Git status and read project README/package manifests and actual `app/`/`mobile/` tree.
2. Read existing design and health/weather documents and the attached comprehensive spec if available.
3. Verify current build/lint/test baseline.
4. Implement central `Veyentra` brand config and a visually extraordinary **working Today** slice.
5. Implement fixtures and engine tests; show screenshots/captures.
6. Add navigation to each working slice and commit.

**Start building. Do not just produce a plan.**
