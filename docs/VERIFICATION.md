# Veyentra implementation and verification

**Review date:** December 23, 2026, America/Los_Angeles.
**Build completion status: VERIFIED_SOURCE_DELIVERY**

This report documents a source-code delivery, verified builds and the checks that were actually executed. It is not an App Store release, physical-phone test, clinical validation, certification, guarantee of protection, or claim of error-free software. The tested app and its limits are described in [FEATURE_STATUS.md](FEATURE_STATUS.md).

## Three independent verification passes

### Pass 1 — Domain, API, types and code review

| Check | Observed result |
| --- | --- |
| Shared domain rules/provider-contract tests | **53 passed** |
| Optional Claude API boundary tests with mocked provider | **20 passed** |
| Native notification-policy tests | **3 passed** |
| Root TypeScript | Passed, strict configuration |
| Native TypeScript | Passed, strict configuration |
| Shared core strict TypeScript with `noUncheckedIndexedAccess` | Passed |
| Root ESLint and native/source reviews | Passed |
| Portable build/install helper checks | **10 targeted checks passed**; see below |
| Git whitespace check | Passed |
| Limited credential-pattern scan | No matching API keys, GitHub tokens or private-key blocks found; not a complete secrets audit |

The 73 shared/API tests include actual arithmetic, invalid units/input boundaries, refill contamination, restricted fluid plans, symptom precedence, pregnancy/postpartum escalation, safe-swallowing conditions, malformed readings, alert onset/expiry, stale and mismatched evidence, historical coverage and provider failures. The API cases exercise authentication, missing configuration, consent, schema/size/origin limits, concurrency, rate budgets, provider errors, cancellation and timeout release. No paid model request was made.

A separate agent reviewed the source and ran adversarial clinical/planning scenarios before the final suite. Its earlier counts are explicitly snapshot evidence in [CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md](CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md); they must not be added to the final 73 as if all were distinct final tests.

### Pass 2 — Production builds and real data integration

- Web production build completed with Vinext/Vite and the retained Sites/Cloudflare Worker packaging.
- `dist/server/index.js` exposes the required Worker `fetch` function; packaged hosting metadata validated.
- Rendered production HTML test passed.
- The offline build injects the exact packaged asset list and revision into the service worker. It caches the unpersonalized app shell and packaged assets, never the AI API, provider responses or Health entries.
- **iOS and Android production Hermes exports both passed**, with 668 modules each. These are JavaScript/assets bundles, not signed IPA/APK files.
- Expo's SDK compatibility check reported dependencies up to date.
- Live hosted-environment provider smoke checks succeeded: Open-Meteo forecast returned 168 hourly samples/7 days; CAMS modeled air responded; NWS validated the Canby point and returned its current result; location search returned real places; ERA5 historical data returned all seven requested sample days. These responses establish adapter integration at the test time, not permanent availability or individual exposure accuracy.

Final native outputs are recorded in [MOBILE_NOTIFICATIONS.md](MOBILE_NOTIFICATIONS.md):

```text
iOS     AppEntry-78802e9d76e5b4aeb30d3498c2e4aeb3.hbc
Android AppEntry-3f4a1a3e9af63825cf9e8e24f34bc7b2.hbc
```

### Pass 3 — Actual browser interactions, offline behavior and UX

**14 Playwright scenarios passed** against the built application. They exercise:

1. Forecast provenance and place search without silently requesting GPS.
2. The 10.7-mile example preserving restrictions; contamination restoring required initial carry.
3. Sudden balance symptoms overriding normal BP, urgent guidance scrolled into view, and no health persistence after reload.
4. Historical records showing their real sample coverage and missing values.
5. Failed feeds remaining unknown, with demonstration data requiring an explicit choice.
6. Expired alerts disappearing and stale alert/AQI evidence becoming explicit.
7. Malformed/missing GPX coordinates and disconnected segments being rejected.
8. Validated old weather remaining stale even when its fetch timestamp is recent.
9. An unconfigured cloud guide failing closed while the local guide still works.
10. Automated accessibility checks across Today, Plan, Health, Settings and a daylight-theme location dialog: **no serious or critical findings** in the selected WCAG A/AA rule sets.
11. All eight sections remaining navigable without horizontal overflow at **320, 390, 768 and 1440 px**.
12. A prepared app reloading offline with interactive water planning and immediate Health guidance; API URLs excluded from shell caches.
13. A late GPS callback being unable to replace a newer explicit city selection.
14. Turning off weather storage while a request is pending preventing cache recreation.

These are controlled-fixture browser tests, not measured field conditions. The local Linux image lacked a working system Chromium binary, and its normal Playwright CDN download failed. Tests were run using Chromium 158.0.8127.0 from a standard serverless Chromium package installed separately from the repository. CI uses Playwright's normal Chromium installation. No browser-runtime workaround is included in the app dependencies.

The actual screenshots in [design/screenshots](../design/screenshots) were captured from the running web interface in **explicit demonstration mode**, without entering personal health measurements. Phone-width browser screenshots do not establish native-device layout or sensor performance. Automated accessibility is a useful partial check, not complete VoiceOver/TalkBack or user testing.

## Problems found and corrected

The checks were not a claim that the first draft was flawless. They found and drove corrections to:

- An example trip replacing a previously selected fluid restriction.
- Urgent medical signs being vulnerable to ordinary readings or incomplete inputs.
- Pregnancy/postpartum pressure escalation and its native UI flag mapping.
- Expired/old alerts and air-quality results appearing current.
- Upcoming already-issued warnings being suppressed because hazard onset is later.
- Severe official instructions disappearing in a lower-priority guide topic.
- Unconditional “Now” labeling on old hourly data.
- Missing GPX coordinate attributes becoming zero, and disconnected segments becoming invented travel distance.
- Late GPS responses replacing a city chosen while the request was pending.
- Precise-location weather being stored without a separate cache choice.
- Emergency guidance appearing after a long form on narrow displays.
- An hourly panel lacking keyboard access and date inputs overflowing at 320 px.
- An offline page reopening without the JavaScript assets needed for interaction. The complete pre-cache list is now embedded in the generated worker; installation must finish before the app reports the shell prepared.
- Legacy prototype panels implying configured pollen/storm feeds that did not exist.
- Historical decorative bars with a fixed clipped scale; exact numerical summaries and daily records now present the archive without that misleading graphic.
- Build/install helpers relying on GNU/Linux-specific tools and an overridden HOME. They now use portable Node mechanisms, preserving the user's HOME.

The portable helper checks covered successful/failed child exits, invalid timeouts, forced termination, descendant cleanup, unchanged HOME, cache/hash stamping, failed-install lock cleanup, busy-lock refusal, and successful/failing artifact validation.

## Reproduce the checks

Use Node 24 (the hosted validation used Node 24.24.0). Install only from the committed lockfiles:

```sh
npm ci
npm run typecheck
npm run lint
npm run test:unit
npm test
npx playwright install --with-deps chromium
npm run test:ui
npm run capture:ux
```

Native:

```sh
cd mobile
npm ci
npx expo install --check
npm run typecheck
npm run test:policy
npm run bundle:check
```

The GitHub workflow performs these gates on pushes/PRs. Its action references are pinned to verified release commits. Inspect the actual Actions run for its outcome; local success does not assert that a remote CI run has already passed.

## Remaining release gates

| Gate | Actual status |
| --- | --- |
| Source in GitHub | Delivered on `feature/veyentra-everyday-app`; see commit/PR link supplied with delivery |
| Public web deployment | Not performed by this source-delivery task |
| Claude live generation | Adapter implemented and mock-tested; requires owner API key, available model ID, private owner access token and online server |
| Signed iPhone/Android app | EAS profiles provided; no paid cloud build, signing credentials, IPA/APK installation or store submission performed |
| iPhone/Android notifications | Local permission/scheduling code implemented and policy-tested; actual device delivery not verified |
| Remote push | Needs backend registration, APNs/FCM credentials, delivery/receipt handling and device tests |
| ChatGPT completion notification | Separate cloud completion check configured in the conversation; phone delivery depends on ChatGPT notification/Focus settings |
| Compass, GPS, battery use | Source and unsupported/uncertain states implemented; physical-device accuracy and background behavior unvalidated |
| Clinical/public safety release | Requires qualified clinical/regulatory review and documented intended use; not a cleared medical device or emergency monitor |
| Real traffic/crime/pollution history feeds | Official links and explicit unknown states; licensed, scoped integrations still required |
| Global reliability | Geography, data licenses, coverage, expiration, accessibility, localization, scaling and operational incident response need release-specific validation |
| Zero errors | No such guarantee is made. Reported checks and remaining limits are the evidence. |

No reverse-engineered Apple production authentication, private WeatherDaemon service, Mescal token generation, or private endpoint access was used. Public documented providers supply the implemented weather and historical data.
