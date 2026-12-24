# Veyentra feature status and complete request map

Reviewed against the implementation on **December 23, 2026**. This matrix maps the requested weather, health, outdoor, and everyday-life features to actual source. It is a product inventory, not a clinical certification or a promise of complete hazard coverage.

**Status vocabulary:** “Implemented” means code and UI exist for the stated scope. “Limited” means a useful narrower behavior exists. “Setup-gated” means real owner credentials, infrastructure, permissions, or installation are required. “Roadmap” means the requested behavior is not implemented. Actual executed verification belongs in [VERIFICATION.md](VERIFICATION.md), including untested physical-device behavior.

## 1. Platforms and experience

| Request | Current status and location | Boundary or next step |
| --- | --- | --- |
| Beautiful web app | Implemented: responsive `app/veyentra-client.tsx` and `app/veyentra.css`, original artwork, light/dark presentation, keyboard semantics, loading/empty/error states | Actual browser captures and checks belong in the verification report; no universal accessibility certification |
| iPhone app | Implemented: native Expo app in `mobile/` | Signing, standalone installation, physical-device checks, and distribution remain separate |
| Android app | Implemented: same native Expo project with shared domain rules | Device/emulator behavior, permissions, signing, and store delivery need their own evidence |
| Web navigation | Implemented: Today, Plan, Guard, Health, History, Guide, Navigate, Settings | Eight web views are not eight native tabs |
| Native navigation | Implemented: Today, Plan, Guard, Health, Guide | Navigation is inside Guard; history, reminders, and preferences are inside Guide |
| Configurable name and branding | Implemented: `config/brand.ts`, branding sync, native configuration | Veyentra is a working name; no trademark clearance or exclusive rights are represented |
| Previous names and prompts | Preserved as context: Tempest, WeatherWell, Solaventra, Veyentra | Name history does not change stable IDs, storage keys, or clinical rules |
| Prior UX images | Six concept boards retained under `design/reference/` | Mock scores/readings/maps are deprecated; see [design notes](../design/README.md) |
| New visual assets | Original generated square icon and landscape in web/native asset folders | Original PNGs are unchanged; release-specific exports and store artwork are distinct tasks |
| Legacy weather program | Preserved at `/legacy` | Partial prototype; do not count legacy mock/unfinished behavior as implemented Veyentra functionality |

## 2. Weather, sunlight, and wear

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| Current/hourly/daily weather | Implemented: public forecast adapter with source, valid time, fetch time, units, and explicit failure handling | Modeled forecast; no automatic fallback to unlabeled demonstration data |
| City search and current location | Implemented: search or foreground permission request | A delayed location result must not override a newer selection; accuracy remains explicit |
| Find sun | Implemented: explainable ranking of daylight, cloud, rain, and fog forecast intervals | Hourly planning estimate, not minute-precise sunlight, vitamin-D dosing, or medical advice |
| Pause promotions for known hazards | Implemented: known severe notices/high modeled AQI and stale evidence affect sunlight presentation | Missing data is not clearance; clinical emergency guidance has priority |
| Coat, warm layers, hat, gloves | Implemented: apparent-temperature/activity heuristics with reasons | Does not verify insulation, wetness, individual sensitivity, or conditions at every trail point |
| Rain shell and umbrella | Implemented: forecast rain, gust, and activity context; hands-free alternatives | An umbrella is not lightning shelter; exact product selection is not implemented |
| Sunglasses and eye protection | Implemented: UV-rated eyewear and shade/coverage language | No inference from lens darkness; specialized industrial/sport protective fitting is outside scope |
| Skin protection | Implemented: hat, shade, skin coverage, label-directed sunscreen guidance | No burn-time guarantee, skin-cancer assessment, or personalized UV dose |
| Foot protection and shoes | Implemented: trail/water/general fit and tread categories, spare socks and hot-spot awareness | No retail recommendation engine, gait diagnosis, shoe-fit measurement, or diabetic-foot assessment |
| Heat, wind, cold, thunderstorm context | Limited: forecast metrics, official notices, clothing rules, substantial-shelter guidance | No validated personal heat-strain model, exposure sensor, or route-wide weather analysis |
| Pollen and allergies | Roadmap for current Veyentra adapter/UI | Needs an authorized provider, sensitivity settings, provenance, and evaluated advice; legacy/spec references are not an integration |
| Altitude, snow/ice traction, avalanche, evacuation | Limited to general preparation and applicable official NWS notices | Specialized local feeds, route/terrain coverage, equipment fit, and closure precedence need implementation |

## 3. Water, route effort, and nutrition

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| Water to carry for 10.7 miles | Implemented: labeled example; editable distance, pace, breaks, planning-rate range, reserve, bottle size | A packing calculation, not a prescribed drinking schedule |
| Scientific and explainable calculation | Implemented: time/rate/reserve assumptions, units, water mass, capacity, validation | Transparent arithmetic is not a clinically validated model of the user's physiology |
| Body weight and height | Limited: optional web entries; body weight contextualizes carrying load | Height/weight alone do not determine sweat loss; native has no body-size physiology form |
| Sweat-rate calibration | Limited: unit-checked shared helper and entry of a comparable calibrated range | No complete guided measurement workflow or clinical verification; measurement uncertainty matters |
| Pace, terrain, ascent, pack weight, ability | Limited: users must reflect these in entered pace and breaks | The app does not inspect a trail, calculate elevation effort, or infer fitness |
| Temperature/humidity/exertion/acclimatization | Weather is displayed as context; user assumptions remain explicit | No hidden coefficients claiming to incorporate every individual variable; personalization needs measured data and validation |
| Refill planning | Implemented: user-confirmed, unverified, closed, contaminated, or no-refill states; first-leg carry and longest-leg capacity | A map point is not proof of potability/access; contaminated, closed, or unverified refill is not subtracted |
| Fluid restrictions | Implemented: restriction or uncertainty pauses automatic quantities | A clinician's personal fluid plan takes priority; examples preserve entered restrictions |
| Overdrinking and electrolyte plans | Limited: availability is explicitly not an instruction to drink all of it | No sodium dosing, fluid quotas, medication changes, or automatic electrolyte prescription |
| GPX route import | Implemented on web: bounded file, valid coordinates, one continuous route/segment, distance | Distance only; no verified elevation/access/surface condition, routing, or native GPX UI |
| Food, snacks, emergency supplies | Limited: activity/remoteness-aware packing suggestions | No calorie requirement, nutrition diagnosis, individualized glucose strategy, or meal ordering |

### What the example actually means

The built-in example uses **10.7 miles**, **2 mph**, **0.65 hours of breaks**, a hypothetical **0.5–0.7 L/h packing range**, **0.75 L reserve**, and **1 L containers**, with no accepted refill and no fluid restriction. These are example assumptions, not recommendations for a particular person.

```text
Planned duration = 10.7 / 2 + 0.65 = 6 hours
Available water range = 6 × (0.5 to 0.7) + 0.75 = 3.75 to 4.95 liters
Container count for the upper packing amount = ceiling(4.95 / 1) = 5
```

The water alone at the upper value is approximately 4.95 kg; containers and other gear add weight. That output should prompt consideration of capacity, a shorter route, a cooler start, and reliable access where appropriate. It does not mean the user should drink 4.95 L. See [`core/index.ts`](../core/index.ts) and the [NATA fluid-replacement source](https://www.nata.org/sites/default/files/2025-08/fluid_replacement_for_the_physically_active.pdf) used in the clinical review.

## 4. Health check-in and warning guidance

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| User health evaluation | Limited: optional educational check-in | Not a diagnosis or comprehensive examination; clinical, intended-use/regulatory, and outcomes review remain gates |
| Dizziness and balance problems | Implemented: symptoms, sudden-onset flag, conservative escalation, seated safety advice | No phone balance diagnosis or unsupported standing/eyes-closed challenge |
| Stroke-type warning signs | Implemented: sudden new neurological patterns, weakness, speech/vision concerns, emergency priority | Checklist cannot rule out stroke; normal readings never cancel severe symptoms |
| Chest pain, severe breathing difficulty, collapse, confusion | Implemented: conservative urgent/emergency paths before ordinary planning | No differential diagnosis, ongoing monitoring, or automatic dispatch |
| Blood pressure | Implemented: optional current manual cuff readings, invalid/extreme values, symptoms-first escalation | Phone does not measure BP; one reading cannot diagnose or authorize medication changes |
| Blood sugar | Implemented: optional current measured glucose in mg/dL, low-glucose education, swallowing constraints | No CGM connection, insulin dosing, estimated glucose, automated treatment, or continuous alarm service |
| Children, pregnancy, postpartum scope | Limited: explicit special-care controls and conservative scope handling, including markedly high pregnancy/postpartum BP escalation | Full pediatric/maternal assessment is not provided; shared-rule tests and clinical review define actual scope |
| Darker urine | Implemented as one possible clue with confounding explanations | No camera color measurement or hydration score; color alone cannot diagnose dehydration |
| Tea/cola-colored urine and marked muscle symptoms | Implemented in shared warning logic | Not a diagnosis; severe or unusual symptoms require appropriate professional assessment |
| Irritability and nonspecific symptoms | Limited: native copy explains that these can have other causes | No causal dehydration inference; irritability is not a standalone diagnostic classifier |
| Symptom notes and export | Web supports deliberate session notes/export; native check-in remains session-only | Export is explicit, not automatic health-data sync |
| HealthKit, Health Connect, wearables, BP/CGM imports | Roadmap | Device permissions, provenance, units/timestamps, revocation, intended use, and real integrations required |
| Falls, gait, blood oxygen, ECG, sleep, medications | Roadmap | Do not infer unavailable measurements from phone sensors or add unvalidated medical recommendations |

The source-backed review is [CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md](CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md). It is an **AI engineering review, not licensed clinical sign-off**. No normal result is displayed as fit-to-go clearance.

## 5. Smoke, water pollution, and the coast

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| Smoke and air quality | Implemented: CAMS modeled US AQI, PM2.5, ozone, source age, official-source links | Not a local monitor, personal exposure measurement, indoor assessment, or every-smoke-plume forecast |
| Respiratory preparation | Limited: source-backed smoke context and exposure-reduction options | No individualized respirator fitting, medical prescription, or guarantee of filtered protection |
| Official severe-weather alerts | Implemented: U.S. NWS coverage and active alerts, expiration, stale/unavailable states | No guaranteed latency, global alert coverage, or all-hazards emergency service |
| Life jacket on water | Implemented: activity-specific instruction to wear a fitted approved life jacket | No buoyancy/fit certification, boating license check, or automated water rescue |
| Sneaker waves | Implemented: specific coastal caution and official guidance | No detector, personal probability, or calm-means-safe inference |
| Rip currents, tides, cold water, surf, escape routes | Limited: hazards are distinguished and official guidance linked | No unified live marine model; legacy tide displays do not establish new-app coverage |
| Beach-water pollution | Limited: official Oregon beach advisory/monitoring links | No ingested live pollution feed or arbitrary-location prediction |
| Harmful algal blooms | Limited: official authority links and water-source caution | No camera/toxin detection; historical samples cannot clear present water |
| Drinking-water advisories | Implemented educational distinction: boil-water, do-not-drink, do-not-use | Cannot assume boiling removes chemical contamination or decide treatment for an unknown contaminant |
| Water-contact and shellfish advisories | Limited distinction from drinking-water notices | Current provider-specific notices and geographic applicability require integration |
| Pollution-aware refill estimate | Implemented when user marks a refill contaminated or closed | User-entered status, not automatic detection |

Provider contracts are in [`core/README.md`](../core/README.md). The clinical review includes [CDC water-advisory guidance](https://www.cdc.gov/water-emergency/about/drinking-water-advisories-an-overview.html), [AirNow smoke guidance](https://www.airnow.gov/wildfires/when-smoke-is-in-the-air/), and [NWS coastal guidance](https://www.weather.gov/safety/ripcurrent-waves).

## 6. Everyday safety, navigation, and equipment

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| Traffic and road conditions | Limited: official external sources such as Oregon TripCheck | No live ingestion, collision prediction, turn-by-turn validation, or automatic rerouting |
| Crime and public safety | Limited: clearly labeled official external notice/report sources | No live crime feed, personal threat score, face/demographic profiling, neighborhood ranking, or victimization probability |
| Historical crime context | Roadmap for an actual ingested database | Future work needs event/report/fetch dates, coverage, revisions, missingness, denominator; history cannot identify a present threat |
| Situational awareness | Implemented preparation language and attention reminders | App does not watch surroundings or certify a scene as safe |
| Earphones, trains, vibration alerts | Limited: manual pause-media/look/listen guidance and explicit detector limitation | No train-vibration/audio detector, microphone surveillance, automatic muting, or phone shutdown |
| Compass | Implemented: opt-in native heading; permission-based browser orientation where supported | Device sensor accuracy varies; bearing does not establish passability |
| Coordinates and accuracy | Implemented after permission, with accuracy and time | GPS can be stale/inaccurate/unavailable; no continuous tracking service |
| Lost mode and bushwhacking | Limited: stop, assess hazards/last reliable position/daylight, conserve resources, contact help | No straight-line bushwhacking through unknown terrain, rescue monitoring, or automatic SOS |
| Physical whistle | Implemented packing/lost-mode reminder | No synthetic whistle sound, guaranteed audibility, or automated rescue signal |
| Reflective gear and night visibility | Implemented headlamp/reflective preparation for darkness or delayed return | Not a visibility guarantee or substitute for safe crossings |
| Charged phone, spare battery, cable | Implemented gear suggestions and battery-setting cautions | No fabricated battery sensor or automatic charge scheduling |
| Save-battery mode | Limited: conditional advice preserving essential medical/hearing/navigation alerts | No silent OS change, Bluetooth shutdown, or CGM-alarm suppression |
| First aid, shelter, food, offline map | Implemented packing context | Appropriate supplies/training remain necessary; no licensed offline topo map is bundled |
| Trip sharing and checklists | Implemented deliberate packing share/export and saved ticks | Not live family tracking, overdue-party detection, emergency-contact delivery, or dispatch confirmation |
| Pets, children, groups, mobility, accessibility plans | Roadmap beyond existing special-care warnings/responsive UI | Explicit profiles, route constraints, private sharing, inclusive tests, qualified content needed |

## 7. AI, history, privacy, and delivery

| Request | Current status and behavior | Boundary or next step |
| --- | --- | --- |
| Everyday AI guide | Implemented local rule-based helper with explanations and limitations | Honestly labeled local; no fabricated generative call |
| Claude-powered explanations | Setup-gated on web: bounded server route, consent, owner token, configurable model | Server credentials/network required; mock tests do not establish live paid-model success |
| Native generative AI | Roadmap; native Guide uses local helper | Never put provider credentials in the Expo bundle |
| All-variables personalization | Limited to explicit supported inputs and available evidence | Unknown or unmeasured variables remain unknown; no inference of everything |
| Historical weather database | Implemented ERA5 archive request with dates, samples, missingness, coverage | Historical modeled reanalysis, not a local observation, forecast, climate normal, or individual risk model |
| Unpredictable events/probabilities | Implemented honesty contract: limits and preparation alternatives | No exact crime/wave/health probability without an applicable evaluated model |
| Offline web | Implemented production app-shell cache and optional weather snapshot | Prepare online first; no new live data or cloud AI offline |
| Offline native | Implemented bundled UI/local rules, optional saved weather | Standalone installation needed for laptop independence; Metro development is different |
| Native local notifications | Implemented test/reminder/cancel controls and permission flow | Physical delivery, Focus/power behavior, terminated-app behavior, OS handling need device validation |
| Remote push | Setup-gated seam for valid project/device token | Needs linking, APNs/FCM, authenticated backend, deletion/rotation, receipts, phone tests |
| Development with laptop offline | An independently running online cloud workspace can continue authorized work | No infinite unattended work or durable scheduled task is created by chat alone |
| Privacy and deletion | Implemented session-only health, explicit export, preferences/ticks, opt-in cache, deletion | Device/browser storage is unencrypted; runtime pending-request/delete behavior needs checks |
| Security and costs | Optional guide bounds input/output, keeps server-only key, uses owner token and timeout, no paid retry | Private-owner design; multi-user budgets/authentication/monitoring need more implementation |
| GitHub | Source, prompts, assets, and documentation are repository deliverables | Commit/branch/PR is not deployment or store availability; final delivery uses verified links |
| Three checks | Static/domain, runtime/UI, independent-review structure | Exact evidence in [VERIFICATION.md](VERIFICATION.md); unperformed checks are not passed |
| Fable 5.2/model selection | Historical prompt retained; current directive requires actual account discovery | No alias availability, installation, or model capability is assumed |

## 8. Further everyday-life expansion

The broad specification also proposes calendar-aware preparation, medication/appointment reminders, home air quality, commute planning, travel documents, shopping, sleep/activity journaling, caregiver sharing, pets, and household readiness. These are **roadmap areas**, not hidden completed integrations. Before shipping one, implement its actual adapter/permissions, cancellation/deletion controls, provenance, failure states, accessible UI, and meaningful tests.

Keep official instructions and deterministic emergency guidance ahead of decorative summaries or model output. The current directive is [CLAUDE_CODE_IMPLEMENTATION.md](CLAUDE_CODE_IMPLEMENTATION.md); historical ambition documents provide requirements context without becoming release claims.
