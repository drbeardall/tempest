# Native iPhone / Android delivery and laptop-off operation

## What is implemented

The native Expo app in `mobile/` uses the shared pure TypeScript domain and provider layer in `core/`. It includes Today, Plan, Guard, Health and Guide screens, city search / optional foreground location, source-aware forecast and modeled air quality, NWS alert retrieval, user-controlled historical archive lookup, water-availability arithmetic with fluid-plan safeguards, packing and sharing, manual health check-ins, an explicit compass sensor session, and optional local weather caching. These are native views, not a WebView.

Health inputs remain in memory for the current app session. They are not written to AsyncStorage or sent to a generative model. Preferences and checklist ticks are stored on the device. Optional weather caching includes the selected location in **unencrypted AsyncStorage**, only after the user enables it; its fetched and valid times are displayed. Stored payloads pass the shared full snapshot validator before use. Evidence age updates when the app resumes as well as on a timer. The Guide is explicitly a local rule-based helper. It does not impersonate a connected generative model.

`expo-notifications` is configured with a foreground handler. The Guide screen offers:

- An optional test notification after approximately five seconds.
- One local preparation reminder between one minute and 24 hours. Rescheduling replaces the app's prior preparation reminder instead of accumulating duplicates.
- A cancellation control.
- A permission prompt only after a user selects a notification action.
- Notification-tap routing through both the foreground listener and the last-response API for cold starts; delivery and cold-start behavior still require physical-device validation.

No severe-weather, medical, or crime push-monitoring service is claimed or enabled. The reminder content contains no health readings, precise coordinates or alarm thresholds. OS settings, Focus modes and power management can prevent or delay delivery.

## Working while the laptop is offline

A release app embeds its JavaScript and assets. Once installed, its bundled UI, packing calculations, local guidance, previously saved weather and scheduled local reminders can operate without a laptop. Fresh weather, historical retrieval and remote notifications still depend on the appropriate network/service availability.

`expo start` / Expo Go / a development client connected to Metro are development workflows; they must **not** be described as a laptop-independent installed release.

`eas.json` includes `preview`, `ios-simulator` and `production` profiles. The `preview` profile is a standalone internal distribution (Android APK; iOS signed internal build). No `developmentClient` flag is used. Signing and installation were not performed in this coding environment.

```sh
cd mobile
npm ci
npm run typecheck
npm run test:policy
npm run bundle:check
npx eas-cli build --profile preview --platform all
```

The final command needs the project owner's Expo authorization and signing configuration and may consume paid build quota. Do not start paid work or upload credentials just because a command appears in this document. On iOS, the appropriate Apple Developer membership, signing identity and registered device or distribution channel are required. Android release distribution needs the owner's keystore and later store setup. The bundle export command validates JavaScript/assets; it does **not** produce a signed IPA/APK or prove device behavior.

The app display name comes from `config/brand.ts` via `mobile/app.config.ts`. Stable identity stays `com.drbeardall.tempest` for iOS/Android, with the existing `tempest` scheme. Build configuration uses Node 22.18+ for its direct TypeScript config import. Expo remains on SDK 57. The SDK compatibility check identified older baseline patches, so Expo's installer aligned Expo 57.0.34, React Native 0.86.3, location/gradient modules and TypeScript 6.0.3 with the recommended SDK 57 set. `npx expo install --check` passes.

## Remote push prerequisites

`services/notifications.ts` provides `getConfiguredPushToken()` as a guarded integration seam. It only obtains a device token after permission and a valid EAS project UUID. It does not log the token or send it to an invented backend.

To enable remote notifications in a reviewed deployment:

1. Link the authorized Expo project; set `EXPO_PUBLIC_EAS_PROJECT_ID` (a public project identifier, **not a secret**).
2. Configure APNs and/or FCM credentials with the owner-approved tooling. Keep private credentials out of Git and the client bundle.
3. Add an authenticated backend registration endpoint with unsubscribe/delete support, token rotation, bounded retention, rate limits, consent categories and non-sensitive payloads.
4. Retrieve the device token on an explicit opt-in and register it over HTTPS. Verify push receipts and handle rejected/expired tokens.
5. Test foreground, background, app terminated, airplane mode, denied permission, Focus, notification grouping and power saving on actual supported iPhones and Android devices.
6. Keep remote critical monitoring disabled until its latency, feed freshness and failure paths have been reviewed. The application is not a replacement for OS/public emergency alerts or a medical device's alarms.

Local scheduling can be exercised without remote push. Do not claim an iPhone received anything based only on a successful API or bundle-export result.

## Navigation, history and health limitations

- Compass is opt-in and reads Expo Location heading. It shows true versus magnetic heading and the sensor's reported accuracy category. A bearing is not a traversable route. Remove the sensor listener when leaving Guard.
- No licensed offline topographic database is bundled. The UI says so and asks the user to prepare an appropriate map before leaving connectivity.
- Historical weather is an actual request to the Open-Meteo archive, with dates, sample size and coverage. It is never displayed as a current forecast or used to make individual crime/illness predictions.
- Traffic and reported-crime sources are explicit Oregon/Portland external links, not ingested live feeds. No individual profiling, tracking, false "safe route" clearance or neighborhood risk score is produced.
- Clinical guidance is educational, not formally clinically validated. Adult health check-in exposes red flags and sources; it does not diagnose or certify readiness. New sudden neurologic signs take priority over normal readings. Professional content review and device validation remain release gates.

## Three review passes to preserve

1. **Static/domain:** native TypeScript, shared domain tests and input/provenance rules; pure notification-policy edge-case tests.
2. **Bundling/integration:** Expo production export of both iOS and Android JS/assets; compare native provider contracts with shared core.
3. **Human/device:** inspect actual device screens and transitions at small/large type and themes, deny permissions, enable/deny local notifications, kill/relaunch the app, verify deletion/cache and test offline behavior. If a device is unavailable, record these as untested; a JS export is not a substitute.

## Recorded verification — 2026-12-23

The following checks were actually executed in the coding environment:

| Check | Result | What it establishes |
| --- | --- | --- |
| `npm run typecheck` | Passed | Native TypeScript plus imported shared contracts compile with strict checks. |
| `npm run test:policy` | 3 passed, 0 failed | Bounded one-shot timing, invalid schedule rejection and guarded project-ID input. |
| `npx expo install --check` | Dependencies are up to date | Installed native versions match Expo SDK 57 compatibility guidance. |
| `npx expo config --type public --json` | Passed | Correct display name, generated icon path, preserved native IDs and location/notification plugins; no EAS project is fabricated. |
| `npm run bundle:check` | Passed for iOS and Android | Metro resolves shared core/config, generated landscape and native dependencies; both Hermes bundles export successfully. |
| Native source integration / safety review | Completed, with fixes | Readings stay manual/current/session-only, urgent symptoms surface before submit, separate child/other-care, pregnancy/postpartum and swallowing constraints reach the shared engine, source failures remain visible, stale notices relabel, expired warnings do not stay active, and sunlight promotion pauses for known severe alerts or modeled AQI above 100. |

The shared domain suite is tracked separately in the repository's root verification report. During final integration it reached 53 domain cases, including alert precedence and future-onset notices in the guide and pregnancy/postpartum blood-pressure escalation. The root report records the separate guide-API suite.

The first export exposed Expo 57's production lazy-filesystem scope: it intentionally narrows watch folders to the app, hiding sibling `core/` and `config/`. The final Metro configuration uses the repository as the permitted server root and resolves only the native Expo entry explicitly. Normal module resolution is preserved, React/native dependencies remain local to `mobile/`, and both platforms subsequently exported.

**Not performed:** EAS cloud build, signed IPA/APK creation, App Store/Play submission, physical-phone visual/accessibility testing, compass accuracy testing, background/terminated-app notification delivery, offline storage restoration on a device, APNs/FCM registration or any real iPhone push. No successful export is represented as those tests. A minor Node module-type warning in the pure TypeScript policy-test runner and tool-environment color/npm-proxy warnings did not change passing exit codes.

The final export after the separate pregnancy/postpartum flag was wired produced 668 modules per platform:

- `mobile/dist-native/_expo/static/js/ios/AppEntry-78802e9d76e5b4aeb30d3498c2e4aeb3.hbc`
- `mobile/dist-native/_expo/static/js/android/AppEntry-3f4a1a3e9af63825cf9e8e24f34bc7b2.hbc`
- `mobile/dist-native/metadata.json`

These generated bundles are local verification artifacts and are ignored by Git. CI preserves unsigned native JS bundles as an artifact after successful checks. React Native 0.86.3 declares Node `^20.19.4 || ^22.13.0 || ^24.3.0 || >=25`; the EAS Node 22.18.0 profile and Node 24 CI satisfy that runtime range. Local verification used Node 24; the signed EAS build remains unrun.

The original generated square icon is configured for Expo's normal native asset pipeline. Native platform icon generation and store checks occur during a signed build; no store acceptance is claimed.

## Official references

- Expo SDK 57 notifications: https://docs.expo.dev/versions/v57.0.0/sdk/notifications/
- Expo push setup / signing: https://docs.expo.dev/push-notifications/push-notifications-setup/
- Local vs remote delivery: https://docs.expo.dev/push-notifications/what-you-need-to-know/
- Development build lifecycle: https://docs.expo.dev/develop/development-builds/use-development-builds/
- EAS internal distribution: https://docs.expo.dev/build/internal-distribution/
- AsyncStorage (unencrypted storage): https://docs.expo.dev/versions/latest/sdk/async-storage/
- CGM-compatible phone settings: https://www.dexcom.com/en-us/faqs/what-are-the-recommended-dexcom-g7-iphone-settings
