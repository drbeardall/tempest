# Veyentra

**Know what's ahead. Go prepared.**

Veyentra is an implemented weather, preparation, and everyday wellness companion for the **web, iPhone, and Android**. It combines a responsive React web app, native Expo views, and shared TypeScript rules for weather context, packing, water availability, and conservative health warning guidance. It includes original landscape artwork and a configurable working brand.

The current application lives at `/`. The earlier Tempest weather interface remains at `/legacy` as a **partial legacy prototype**; its existence does not establish feature parity, provider completeness, or release readiness.

**Start here:** [Feature status](docs/FEATURE_STATUS.md) · [Actual verification record](docs/VERIFICATION.md) · [Claude Code implementation prompt](docs/CLAUDE_CODE_IMPLEMENTATION.md) · [Design assets](design/README.md)

## What is implemented

| Area | Current implementation | Important boundary |
| --- | --- | --- |
| Weather and sunlight | Selected-location forecast, hourly/daily views, source times, explicit demo mode, sunlight-window estimates | Modeled data and planning heuristics; sunlight is not activity clearance |
| Wear and carry | Weather/activity-based coats, layers, rain shells, umbrellas, sunglasses, skin coverage, footwear, power, navigation, visibility, and water-activity packing | Suggestions explain their reasons; surface conditions, fit, and equipment suitability still require judgment |
| Water planning | Transparent time × chosen range + reserve arithmetic; refill controls, bottle capacity, water weight, and a 10.7-mile example | Availability to pack, not a required amount to consume or a physiological prediction |
| Health check-in | Session-only symptoms and optional current, manually entered BP/glucose readings; deterministic warning priorities | Educational development feature; no diagnosis, sensor measurement, CGM monitoring, or clinical sign-off |
| Environment | Modeled US AQI/PM2.5/ozone, official U.S. NWS notices, source age, expiration, and failure states | No personal exposure sensor; missing notices do not establish safety |
| Coast, traffic, and public safety | Preparation guidance and clearly identified official external sources | No integrated crime/traffic/pollution feed, person profiling, train detector, or sneaker-wave probability |
| Navigation | Permission-based coordinates, compass session, and lost-mode guidance; web GPX distance import | No verified trail routing, bundled offline topographic map, or monitored rescue service |
| History and guide | Dated ERA5 reanalysis lookup; local rule-based guide; optional owner-configured Claude endpoint on web | History is past context; the optional model has no live app context or clinical authority |
| Offline and notifications | Packaged web shell, optional weather cache, native local reminder controls, notification-permission flows | Phone installation, OS permissions, actual delivery, and remote push infrastructure are separate gates |

The [complete feature matrix](docs/FEATURE_STATUS.md) covers the requested protections and the remaining roadmap. The [verification report](docs/VERIFICATION.md) records checks actually performed; this README does not claim zero defects or universal device compatibility.

## Interface preview

This is an actual capture of the running web app in explicitly labeled **demonstration mode**. The landscape is artwork, and the weather values are illustrative.

![Veyentra desktop web interface with clearly labeled demonstration weather](design/screenshots/desktop-today.png)

Phone-width browser captures: [Today](design/screenshots/phone-today.png) · [Plan](design/screenshots/phone-plan.png) · [Health](design/screenshots/phone-health.png). These are web views at a phone-sized viewport, not screenshots from installed native devices. No personal health readings were entered for these captures.

## Run the web app

Use a current supported Node.js release that satisfies both projects. **Node 22.18 or later** meets the web manifest's 22.13 minimum and the native configuration's direct TypeScript import requirement. Use the committed lockfiles. The shell build helpers need Bash and the supported Node toolchain; their bounded runner does not require GNU `timeout`. On Windows, use a compatible Bash environment such as WSL. Native platform builds need the additional toolchains described below.

From the repository root:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. The web app uses Next-style App Router source with **Vinext/Vite and the existing Cloudflare/Sites integration**; use the repository scripts rather than assuming `next dev` or a fixed port.

Build and start the production artifact:

```sh
npm run build
npm run start
```

The build synchronizes branding, runs the bounded Vinext build and artifact validation, then generates the offline asset manifest. The optional Claude route remains unavailable until explicitly configured; ordinary forecast, local planning, and check-in features do not require a model credential.

## Run the iPhone and Android app

```sh
cd mobile
npm ci
npm run typecheck
npm run test:policy
npm run bundle:check
npm start
```

This is an **Expo/React Native app with native views**, not a web page in a WebView. Use a development client compatible with the pinned Expo SDK. Local native builds use the platform toolchains:

```sh
npm run ios
npm run android
```

The iOS command needs an appropriate macOS/Xcode environment; the Android command needs the Android SDK/emulator or a configured device. `bundle:check` exports iOS and Android JavaScript/assets. It does not produce an installed, signed store release.

For standalone builds, EAS profiles, owner-controlled signing, and notification prerequisites, read [Native delivery and notifications](docs/MOBILE_NOTIFICATIONS.md) and the [mobile README](mobile/README.md). Credentials, real project identities, and device receipt must be established before claiming a phone is receiving notifications.

## Screens and shared architecture

The web app has **eight views**: Today, Plan, Guard, Health, History, Guide, Navigate, and Settings. The native app has **five tabs**: Today, Plan, Guard, Health, and Guide. Native Guard contains navigation; native Guide contains historical lookup, notification controls, and preferences. The two clients share rules while keeping platform-appropriate layouts.

```mermaid
flowchart TD
    W["Web client"] --> S["Shared TypeScript rules and adapters"]
    N["Native iPhone / Android"] --> S
    S --> P["Public weather, air, alerts, and history sources"]
    W -->|"Consented question only"| G["Private owner guide endpoint"]
    G --> C["Configured Claude API"]
```

The provider path carries the location/date information needed for a selected lookup. Health check-in entries are handled locally in memory; the guide request sends only the question and explicit consent, not the check-in, coordinates, GPX, or hidden app state.

| Path | Purpose |
| --- | --- |
| [`app/veyentra-client.tsx`](app/veyentra-client.tsx), [`app/veyentra.css`](app/veyentra.css) | Responsive web views and visual system |
| [`app/api/guide/route.ts`](app/api/guide/route.ts) | Optional server route; no client-side provider secret |
| [`core/index.ts`](core/index.ts) | Shared data contracts, public adapters, water/gear/sun rules, health priorities, local guide |
| [`core/server-guide.ts`](core/server-guide.ts) | Bounded, authenticated optional Claude integration |
| [`mobile/`](mobile/) | Expo native UI, storage policy, compass, and notification helpers |
| [`config/brand.ts`](config/brand.ts) | Working brand name, language, and palette |
| [`public/sw.js`](public/sw.js), [`scripts/prepare-offline.mjs`](scripts/prepare-offline.mjs) | Public app-shell caching and production asset manifest |
| [`public/art/`](public/art/), [`mobile/assets/`](mobile/assets/) | Original generated artwork used by the clients |
| [`design/`](design/) | Concept references and documentation for real UI captures |
| [`tests/`](tests/), [`mobile/tests/`](mobile/tests/) | Domain, API, rendered output, browser, and notification-policy checks |
| [`docs/`](docs/) | Current implementation instructions, clinical review, feature status, deployment notes, and historical specifications |

## Optional Claude explanations

The default Guide is explicitly **local and rule-based**. The web app also includes `POST /api/guide` for general explanations from an owner-configured Claude model. Configure these in private server environment settings or an ignored local environment file:

| Variable | Meaning |
| --- | --- |
| `ANTHROPIC_API_KEY` | Your authorized server-side provider credential |
| `ANTHROPIC_MODEL` | Exact model identifier available to your account |
| `VEYENTRA_GUIDE_ACCESS_TOKEN` | Separate random owner access token, 32–256 characters; never the provider key |
| `ANTHROPIC_API_VERSION` | Optional API-version override |
| `ANTHROPIC_WORKSPACE_ID` | Optional workspace selector when required by the credential |

[`env.example`](env.example) contains blank placeholders. Never prefix secrets with `NEXT_PUBLIC_` or `EXPO_PUBLIC_`, commit real values, or place the provider key in the app. The owner token is entered separately in the web UI and held in memory. An explicitly consented request may incur provider charges. Missing configuration produces an honest unavailable state; the local guide continues to work.

Read [AI guide setup, boundaries, and tests](docs/AI_GUIDE.md) before enabling this **private, single-owner** endpoint. Multi-user release needs individual authentication, a shared cost/rate budget, provider policy review, and operational monitoring. A configured model cannot override deterministic health guidance or authoritative warnings. No paid provider call or successful live-model response is implied by mocked API tests.

## Evidence, privacy, and safety

- **Evidence has a type and time.** Forecasts, modeled air, historical reanalysis, official notices, user inputs, assumptions, and demonstration data remain distinct. Fetch time does not replace valid time. Stale, missing, expired, or out-of-coverage evidence stays visible.
- **History adds context.** The historical adapter retrieves ERA5 reanalysis with a selected location, date range, sample size, and coverage. It does not predict a particular person's health event, victimization, sneaker wave, or today's water quality.
- **Health stays optional.** No personal medical history, connected Health import, or real patient records are supplied by this implementation. Check-in inputs remain in the running session unless the user explicitly exports them. Tests use synthetic fixtures.
- **Secrets are not supplied.** The app does not ship with a configured model key, owner token, APNs/FCM credential, or invented Expo project. Templates are configuration instructions, not authorization to use someone else's account.
- **Location is a choice.** Search a city or request foreground location. Weather-cache storage is opt-in and includes the selected coordinates in ordinary unencrypted device/browser storage. Deletion and export controls must remain functional.
- **The app shell is separate from personal data.** The service worker targets the unpersonalized root document and packaged assets. It excludes API routes, authorization-bearing requests, provider responses, and health input.
- **Safety claims need evidence.** The health content has an AI engineering review, **not licensed clinical sign-off**. Do not advertise diagnosis, emergency response, validated medical monitoring, or a safe-to-go score. See [Clinical and public safety review](docs/CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md).

Public providers currently used by the shared adapters are [Open-Meteo Forecast](https://open-meteo.com/en/docs), [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api), [CAMS via Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api), [Open-Meteo Historical Weather](https://open-meteo.com/en/docs/historical-weather-api), and [U.S. National Weather Service](https://www.weather.gov/documentation/services-web-api). Provider licensing, quotas, geographic coverage, attribution, and commercial eligibility must be checked for the intended deployment. No private Apple WeatherDaemon token flow or reverse-engineered private origin is required.

## Laptop offline versus phone offline

| Situation | What can work | What it does not establish |
| --- | --- | --- |
| Development continues in an online cloud workspace while the laptop sleeps | Authorized cloud work can run independently of the laptop | A chat turn or repository does not create an unlimited unattended service |
| A standalone native app is installed and the laptop is off | Bundled UI, local rules, packing calculations, saved content, and scheduled local reminders | Development mode connected to Metro is not a standalone installation |
| The phone has no network | Bundled/local information and previously prepared cache; OS-scheduled local reminders subject to device behavior | Fresh weather, new advisories, cloud AI, and new remote push cannot be assumed |
| The phone is online and remote push is configured | A future authenticated backend can send opted-in messages | Source code or a generated token alone is not proof of delivery or continuous hazard monitoring |

Power-saving advice remains conditional: preserve the user's medical, hearing, navigation, and essential communication behavior. The app does not silently switch OS battery mode, disable Bluetooth, mute other apps, or control a medical-device alarm.

## Verify the implementation

Run the checks that match the change and record the real results:

```sh
npm run typecheck
npm run lint
npm run test:unit
npm test
npm run test:ui
```

`npm test` builds and checks rendered output. Browser tests need a Chromium executable; install the Playwright-managed browser with `npx playwright install chromium`, or set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an approved existing Chromium path. The Playwright configuration starts the production server on port 4173. `npm run verify` runs the full listed web sequence. The native checks are listed above.

The intended review structure has three distinct passes: **static/build/domain correctness**, **actual UI and offline interactions**, and **independent adversarial review**. See [VERIFICATION.md](docs/VERIFICATION.md) for executed commands, counts, artifacts, fixes, and untested cases. Device signing, physical iPhone/Android behavior, push receipt, accessibility on assistive technology, and clinical validation cannot be inferred from TypeScript or bundle success.

## Continue with Claude Code

Use this current directive first:

> Read `README.md`, `docs/FEATURE_STATUS.md`, `docs/VERIFICATION.md`, and `docs/CLAUDE_CODE_IMPLEMENTATION.md`. Inspect the actual source and configuration. Continue implementation in bounded increments, preserve the evidence and safety contracts, use the supplied design assets, and record three distinct verification passes. Keep working features and setup-gated features accurately labeled.

| Document | Role |
| --- | --- |
| [Claude Code implementation directive](docs/CLAUDE_CODE_IMPLEMENTATION.md) | Current engineering/UX instructions, autonomy, scientific limits, model availability, and verification requirements |
| [Complete Veyentra specification](docs/Veyentra_Complete_Claude_Build_Specification.md) | Broad product requirements and candidate expansion areas |
| [Everyday AI master prompt](docs/VEYENTRA_NEXT_EVERYDAY_AI_MASTER_PROMPT.md) | Ambitious everyday-life roadmap; not a claim that every integration exists |
| [Earlier Fable 5.2 prompt](docs/VEYENTRA_FABLE_5_2_MASTER_PROMPT.md) | Preserved historical context; the name does not establish an installed model or account entitlement |
| [Original Tempest prompt](docs/MASTER_BUILD_PROMPT.md) | Historical weather-app requirements, including features outside the current Veyentra scope |

Use the model that is actually configured and available in the user's Claude account; inspect supported `/model`, `/status`, or installed-version help. Do not install tools, invent model flags, bypass permissions, or start paid work solely because a historical prompt mentions them. Ordinary authorized coding and reversible fixes should proceed without repeated approval loops.

## Branding and design

**Veyentra is a configurable working name.** Change presentation in [`config/brand.ts`](config/brand.ts) and run `npm run brand:sync`; retain stable application identifiers and stored-data keys. No trademark clearance, domain exclusivity, or copyright protection for a name has been established.

The six prior concept boards are preserved under [`design/reference/`](design/reference/). Embedded mock medical readings, safety scores, crime markers, route lines, and exact risk claims are **deprecated as product evidence**. Use their visual direction, not their fabricated metrics. The original new icon and landscape assets are documented in [design/README.md](design/README.md). Only real running-app captures should be described as screenshots of the implementation.
