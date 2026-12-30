# Veyentra

**Know what's ahead. Go prepared.**

Veyentra brings weather, outdoor preparation, navigation tools, local health logs and session activity tracking into the navy, teal and gold interface defined by the owner's supplied design boards. It has a shared TypeScript core, a responsive React web app and Expo apps for iPhone and Android.

**This build uses live public providers. There is no demo selector, invented live reading or prerecorded fallback.** Missing access, stale information, unsupported sensors and geographic coverage gaps are visible.

This is a functioning development build, not a clinically validated or field-tested safety service. Native exports compile the application; they are not signed IPA/APK installers. Read [the verification and release status](docs/VEYENTRA_STATUS.md) before treating any capability as validated on a physical phone.

## Open or implement

- Existing private web address: [tempest-weather.drbeardall.chatgpt.site](https://tempest-weather.drbeardall.chatgpt.site). The status document records the published revision; source existence alone does not prove deployment.
- [Astra 6.3 Ultra implementation prompt](docs/ASTRA_6_3_ULTRA_IMPLEMENTATION_PROMPT.md): visual contract, implementation requirements, scientific limits and acceptance criteria.
- [Measurement methods](docs/MEASUREMENT_METHODS.md): cuffs, wearables, finger-camera PPG, facial-video rPPG and device-specific cuffless BP requirements.
- [Native setup and verification](mobile/README.md).
- [Provider documentation](packages/providers/README.md) and [actual live-check evidence](docs/evidence/live-providers-2026-12-30.json).

## Reference UI rebuild

The December 30 visual do-over uses the supplied boards as the layout specification. The app opens directly into a compact brand header and gold **Today · Explore · Guard · Navigate · Health** tabs. The original mountain, smoke and ocean artwork is placed inside the working screens. Four illustrated gear rows, the large route/water card, a prominent compass and the six-tile wellness check-in follow the boards' hierarchy. Detailed entry forms and secondary explanations expand when needed.

See [the reference comparison and verification record](docs/REFERENCE_UI_REBUILD.md) and [the actual rendered screens](design/rebuilt/README.md). The previous large welcome poster, side rail and decorative footer are removed.

## What works

| Area | Implemented behavior |
|---|---|
| Today | Selected-place forecast, sun/comfort windows, UV, air/smoke context, clothing, umbrella, footwear and packing guidance with source status |
| Explore | User-entered distance, climb, pace and breaks; daylight and turn-around planning; explicitly assumed water-carry range and optional refill handling; no estimate for an incomplete route |
| Guard | NWS notices in the issuer's wording, modeled air quality, regional pollen, coastal wave/tide context, official water-quality links, field cards and contextual preparation |
| Navigate | Actual compass where supported, permission and stale-reading handling, consent-based online map, real location fixes, destination search/coordinates and directions opened in a map app |
| Health | Red-flag check-in, manual blood-pressure/glucose/fluid/pulse logs; pulse method/source/time; no inferred vital signs or composite wellness score |
| Activity | Explicit walking/running session controls; supported native step sensor; filtered device-location distance in miles or kilometers; no guessed browser step total |
| Data & Power | Actual supported battery readings, whole-device discharge observations, adjustable source intervals, manual mode, source ledger and public-data export |
| Guide | Local, deterministic answers grounded in shared rules and available facts. No cloud model or additional AI API charge |

Traffic and historical public-safety references open their official sources. No live traffic-key integration, crime-risk prediction, offline map package, remote push service, automatic health-device import or camera-vital measurement is represented as connected.

## Data and refresh

| Source | Balanced foreground interval | Minimum selectable/request interval |
|---|---:|---:|
| Weather | 15 minutes | 5 minutes |
| Air quality | 30 minutes | 10 minutes |
| Pollen | 60 minutes | 30 minutes |
| Official alerts | 5 minutes | 1 minute |
| Offshore waves | 30 minutes | 15 minutes |
| Tide predictions | 6 hours | 1 hour |

Data & Power offers Balanced, Frequent, Conserve and Manual schedules plus individual intervals. Automatic checks pause when hidden or offline. A low battery can lengthen optional intervals while keeping the selected official-alert interval. Polling frequency is an application setting, not a provider update or notification guarantee.

The current connected pollen model covers a European region. It does **not** provide current Canby/US pollen. AAAAI station access and CDC historical context are identified separately. Historical data never becomes a fabricated current reading or a precise personal-risk forecast.

The live-data export is a timestamped snapshot with provenance, not a database that updates after download. Private health entries and exact coordinate fields are excluded by default. Open-Meteo's no-key endpoint has noncommercial/usage terms; review provider licensing before commercial release. No paid account or API key was created.

## Run locally

Node.js 22.13+ is required; CI uses Node 24.

```bash
npm ci
npm run dev
```

The same screens can be built as a static application:

```bash
npm run preview:build
npx vite preview --config preview/vite.config.ts
```

For the native app, use [mobile/README.md](mobile/README.md). Android step sensing requires a suitable development/standalone build and permissions; Expo Go support is not assumed.

## Verify

```bash
npm run lint
npm run typecheck
npm test
npm run preview:build
npx playwright install chromium
npm run test:ui
cd mobile
npm run typecheck
npm test
npx expo export --platform ios --platform android --platform web
```

Browser tests use isolated provider and sensor transports. These are test-only doubles, not product modes. Live-provider verification is separate:

```bash
node --experimental-strip-types packages/providers/scripts/live-smoke.ts
```

The verification report distinguishes unit checks, production compilation, actual HTTP checks, browser interaction/accessibility, and remaining hardware/clinical release checks.

## Repository layout

```text
packages/core/       Shared domain models and rules, including activity and power
packages/providers/ Documented live adapters, provenance, provider registry
packages/app/       Shared saved state, independent refresh and planning
ui/                 Responsive React interface and browser host adapters
app/                Vinext/Next-compatible web application
preview/            Static build of the same interface
mobile/             Expo iPhone and Android source
public/scenes/      Existing artwork derived from supplied design boards
design/reference/  Original supplied visual references
docs/              Astra prompt, measurement methods, evidence and status
```

## Privacy and safety behavior

- Health logs and preferences stay in device storage. Location and activity session points remain in memory unless separately saved by an explicit feature. Weather requests necessarily disclose the selected place coordinates to the provider.
- Maps and geocoding disclose their query/location to their provider after the user requests that feature. Online maps do not imply offline downloads or a verified safe route.
- Sensor access starts from an explicit user action. Activity tracking pauses when hidden; session totals are not all-day totals.
- Emergency signs take priority over reassuring measurements. No medication or insulin dose is calculated. Water planning describes an amount to carry, not an amount a person must drink.
- No phone vibration or microphone classifier is claimed to detect a train or a threat. Crossing awareness remains an explicit reminder.
- Branding is configurable in `config/brand.ts`; stable app and storage identifiers retain the earlier Tempest identity. Veyentra remains a working name, without a claim of trademark clearance.
