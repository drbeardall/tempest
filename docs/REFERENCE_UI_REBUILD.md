# Veyentra reference UI rebuild

Date: December 30, 2026. This revision responds to the owner's request for a complete visual do-over using the supplied images as the interface specification.

## What the reference images actually require

The prior version reused the palette and artwork but expanded the compact phone compositions into long dashboards. A shared color scheme is insufficient. This rebuild treats **composition, hierarchy, density, image placement and control shape** as the acceptance criteria.

| Supplied board | Binding composition |
|---|---|
| `board-a-explore-guard-nav.png` | A compact brand bar and gold selected navigation; Today scene and large temperature immediately followed by the four illustrated gear rows; Explore scene, aligned route statistics and centered water card; dramatic air/coast panels; a large compass and compact readiness rows. |
| `board-b-identity.png` | Refined mountain/sun brand, substantial but short scenic bands, outlined gold icons, compact filled teal panels, clear temperature and route numerals. |
| `board-c-everyday.png` | The Health screen's scenic title, six equal symptom tiles, a prominent BP reading, and a concise guidance card; large interactive map and route sheet; tablet content arranged in a balanced dashboard. |
| `board-d-wellness.png` | Strong selected tab treatment, readable health measurement tiles, clear emergency controls and compact environmental indicators. |

The marketing board's phone hardware, poster headings, type specimen and large feature banners are not app chrome. The implementation uses real controls and text; it does not paste a reference screenshot over the app. The final `Scene` implementation renders selected scenic regions from the **unmodified supplied boards A/B** through a clipped viewport. This preserves the source artwork rather than substituting an upscaled illustration, and excludes the reference's captions, phone controls and example readings from those decorative regions.

## Health screen: visual mapping

Board C's middle phone provides the primary Health composition. In the original 1536 × 1024 board, its scenic title occupies approximately y=143–217, the two rows of symptom tiles y=230–405, the BP card y=417–490, and the guidance panel y=501–679. Those relative proportions establish the intended hierarchy, rather than prescribing the board's illustrative readings.

| Reference feature | Rebuilt Health interface |
|---|---|
| Scenic “Wellness Check-In” title with turquoise heart | Short scenic title band rendering the exact supplied mountain region, a turquoise heart emblem and the same title hierarchy. |
| Dizziness, Balance Issues, Lightheaded, Fatigue, Headache, Other Symptoms | Six working tiles in a three-column, two-row grid. Additional symptom options open from Other symptoms. The selected state uses a bright teal border and fill. |
| Prominent blood pressure card | Actual latest entered systolic/diastolic values with unit, category and recorded time; a dash and an Add a reading action when empty. |
| Additional health measurements | Compact pulse, glucose and logged-fluid cards follow the primary guidance, each opening its real log. No connected device or measurement is implied. |
| Short guidance card with two actions | Local rule-based guidance for selected symptoms, with Track & monitor / Get guidance actions; selected emergency guidance remains immediately visible. |
| Readable medical safety instructions | Always-visible emergency strip plus expandable full urgent-symptom checklist. Saved severe BP, low-glucose and fluid-limit warnings remain outside collapsed forms. |
| Compact monitoring interface | Log forms, tables, method documentation and field cards use disclosure panels rather than occupying the entire initial viewport. Activity controls remain directly available below the overview. |

Files: `ui/views/Health.tsx`, `ui/reference-health.css`. The pulse browser acceptance test now opens the actual pulse log before interacting with it; its source, age, persistence and no-fabricated-camera assertions remain intact.

## Data and behavior that remain authoritative

The visual references do not authorize inventing weather, routes, safety states, physiological readings, percentages or scores. Current source status, missingness and urgent guidance remain visible. The reference's “82 of 100” wellness score, hydration percentage and implied medical clearance are not presented as measurements.

The UI rebuild preserves the shared live-data, navigation, health, activity and power engines. Device permission, unavailable sensor, stale-reading and provider-coverage behavior must continue to work. Disclosure is used for secondary explanation and detailed entry forms, not to conceal an urgent result.

## Verification record

### Independent comparison with the actual running interfaces

All five web phone captures in `design/rebuilt/` were inspected at **390 × 844** against the supplied boards. The final captures used the compiled app, fresh anonymous storage and no seeded route, health or sensor readings. The capture harness relayed exact current response bytes and status from the allowlisted public environmental APIs through the executor's configured proxy and CA, with TLS validation. It did not provide fixed provider fixtures. `web-phone-capture-report.json` records these requests and the runtime state. All five routes had a 390px document width and no uncaught page errors.

| Screen | Observed composition | Reference comparison |
|---|---|---|
| Today | Compact gold tab navigation; a short scenic weather panel; Wear, Umbrella, Shoes and Carry rows with the original illustrated item assets; three weather statistics and four environmental tiles. | The first viewport now follows board A's order and compact card rhythm. The old large welcome/banner layout is absent. |
| Explore | Short mountain scene; route action and three aligned statistics; large centered water estimate; packing and navigation rows. | Matches the scene → route → estimate hierarchy. Empty inputs remain visibly empty instead of copying the reference's example trail and liters. |
| Guard | AQI circle over smoke scenery; compact action guidance; coastal scene and pale surf/water-quality rows. | Preserves the strongest visual elements from A/B while reporting actual source availability. |
| Navigate | Large gold compass over scenery; start control and heading details; map action; compact readiness checklist. | The compass is the dominant instrument, followed by preparation. An absent device heading is not replaced by an illustrative bearing. |
| Health | Scenic title; six equal symptom tiles; visible emergency strip; full-width BP card; guidance and smaller measurement cards. | The first capture put guidance at approximately y=808 because extra measurement tiles came first. In the final inspected capture, guidance begins at approximately y=684 immediately below BP, restoring the BP → guidance sequence and bringing its content into the initial viewport. |

Native web-export captures were also inspected for Today, Navigate and Health. Today and Navigate follow the same compact scene/card hierarchy. The first native Health capture's plain title and half-width BP tile were reported to its owner. The final inspected native Health capture now has the supplied mountain region, a prominent scenic title, the same six symptom tiles, a full-width BP card and a smaller three-column row for additional measurements.

### Verification and limits

Final verification on the frozen UI passed:

- Repository TypeScript checks and full ESLint, with zero lint warnings.
- **210 unit tests**, plus Worker, static-build and rendered-document checks.
- **18 of 18 browser tests**, including pulse source/age/persistence, mobile accessibility, populated route planning, and light theme with Largest text at **320px and 390px**.
- **13 native tests**, three project exports, and **10 native screen captures** covering all five primary tabs at Standard and Largest text. The captures reported zero page errors and zero horizontal overflow.

The enlarged-text sweep caught a concrete 5px Health overflow at 320px: the Lightheaded label exceeded its tile, and activity text exceeded its cell. Scoped Health CSS now permits those text items and their cards to shrink and wrap without reducing font size, clipping content or changing standard-size geometry. The final 18-test rerun confirmed that this correction passes the width and accessibility checks at both 320px and 390px. The final Health phone capture was regenerated from the frozen build.

The initial direct capture attempts returned `net::ERR_EMPTY_RESPONSE` for weather, air quality and official alerts. The final capture pass resolved the test-environment transport issue by using the existing configured proxy/CA to relay live public responses with TLS validation. **Open-Meteo forecast, Open-Meteo air quality and NWS active alerts each returned HTTP 200 on all five final web captures.** On Health, those successful responses were recorded at 02:07:37 AM America/Los_Angeles on December 30, 2026, with zero page errors and all reference image assets loaded. This verifies live retrieval through the documented relay; it does not establish direct connectivity from every user's browser or a physical phone.

The screenshots contain no invented route, BP, pulse, glucose or hydration values. Health and route records remained empty, and device heading remained unavailable without sensor permission. Pollen remained unavailable for Canby because the connected pollen source does not cover that location; a successful weather response does not establish pollen coverage. Water-quality status also remains unavailable where no current advisory data are connected. Scenic source art remains decorative and is not presented as a live camera or a measurement of local conditions.

Screenshots are evidence of the running UI, not product mock values or a substitute for functioning controls. Physical phone sensor operation remains separate from visual verification of the native web export. The final delivery report should identify the final screenshots, post-correction behavior checks and any remaining platform or provider limitations.
