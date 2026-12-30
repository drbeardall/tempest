# Veyentra for iPhone and Android

The native app keeps the supplied Veyentra board imagery, navy/teal/gold theme and five main tabs. It uses the shared TypeScript weather, planning, health, evidence and source-lifecycle code in `packages/`.

## Reference UI rebuild — 2026-12-30

The app now opens directly into Today. A compact Veyentra header and one gold tab strip provide **Today, Explore, Guard, Navigate and Health**; the poster-style welcome, duplicate page banners and bottom navigation have been removed.

`src/SceneArtwork.tsx` renders clipped scenic windows into the **unmodified original board PNGs** bundled in `assets/scenes/reference-board-a.png` and `reference-board-b.png`. The shared `REFERENCE_SCENES` coordinates select scenery only, excluding mockup controls and readings. These original-source windows replace the earlier enlarged scenic crops on the primary screens.

Today leads with the compact mountain/weather panel, four illustrated Wear/Umbrella/Shoes/Carry rows and environmental tiles. Explore leads with trail, route statistics and the water-carry estimate. Guard leads with air and coast/water panels. Navigate places the actual compass before map controls and readiness checks. Health uses a short mountain title band, six symptom tiles, a full-width BP card, guidance and smaller reading cards. Emergency signs remain ahead of routine guidance. Forms, source explanations and secondary tools expand when requested.

The text component applies the selected text scale to the final merged type style, including per-screen size overrides. The current captures at `../design/rebuilt/native-*.png` include both Standard and Largest text at 390 × 844 and supersede the older native UI screenshots. They show the React Native interface rendered on the web, not an installed physical-phone build.

## Run and verify

From this directory:

```sh
npm ci
npm run typecheck
npm test
npx expo install --check
npx expo start
```

For production JavaScript and asset exports:

```sh
npx expo export --platform all --output-dir /tmp/veyentra-native-export
```

The export produces iOS and Android Hermes bundles and a browser version of the React Native interface. It does not produce signed IPA/APK packages or install the app. Development through `expo start` requires its development server. An appropriately signed and installed standalone build can run without that laptop; live providers still require a connection.

## Actual device power monitoring

`expo-battery` is installed using the Expo SDK 57 compatibility resolver. The monitor reads the device's battery level, charge state and reported Low Power/Battery Saver mode. Readings refresh from native events and once per minute while the app is in the foreground. It does not create a background monitoring service or change system settings.

- Unsupported devices and the Expo SDK 57 web fallback show unavailable, never an invented 100%.
- Charging, full, disconnected and charging-paused states remain distinct.
- History is memory-only and bounded. Observed whole-device battery change requires comparable, continuous readings and is not a remaining-runtime estimate or app-specific energy measurement.
- Power bank charge is not inferred from phone charge.
- Optional source polling can slow when the actual phone reports low power/low battery. Official-alert polling retains the selected interval.
- Medical and hearing-device connectivity instructions take precedence over generic battery-saving suggestions.

Reference: [Expo SDK 57 Battery](https://docs.expo.dev/versions/v57.0.0/sdk/battery/).

## Live information and adjustable requests

There is no demo selector or recorded fallback in the runtime. A missing source remains unavailable. Existing stored scenario selections are cleared by the shared migration.

Settings provides Balanced, Active outing, Conserve power and Manual modes, independent source intervals, minimum request spacing, last attempt/success times, source errors and the currently effective interval. Only due sources are requested. Network failures are recorded; retries do not manufacture weather, AQI, traffic, advisories or pollen values.

Automatic requests pause while the app is backgrounded. Returning to the foreground requests only due sources. A manual refresh respects minimum per-source spacing and explains when a recently requested feed is not fetched again.

Manual mode also survives a restart without an automatic provider request. Switching refresh presets preserves the user's chosen official-alert interval.

Pollen uses the shared CAMS European forecast adapter. The native interface displays the supplied species-specific concentrations and model/time information, including genuine zero values. Outside the provider's pollen coverage, it explicitly says so. This is not a universal pollen service or an allergy diagnosis.

## Compass and directions

The compass starts only on a tap. It distinguishes supplied true and magnetic headings, rejects malformed readings, hides stale/uncalibrated headings and stops when the app leaves the foreground. Expo reports a calibration class; the app does not turn that class into an invented angular precision.

The directions panel passes a user-entered destination to Google Maps only on a tap. A recent usable position may be passed as an origin; otherwise the map provider asks for or resolves its own origin. The destination and any origin coordinates are disclosed before this external action. Veyentra does not claim that the external handoff means it has downloaded offline tiles or checked route passability.

References: [Expo SDK 57 Location](https://docs.expo.dev/versions/v57.0.0/sdk/location/); [Google Maps URLs](https://developers.google.com/maps/documentation/urls/get-started).

## Step counter and miles traveled

Health now includes a **Steps and distance** card, with a compact summary on Today. The two measurements start separately and only after the user taps their controls:

- **Session steps:** actual `expo-sensors` Pedometer reports. A new subscription reports a cumulative count for that segment; the app adds that segment once to previously observed steps. Repeated cumulative values do not double count, and an invalid or backward counter never creates steps. No count appears before a real reading, including a genuine zero reading.
- **GPS distance:** foreground `expo-location` fixes passed to the shared distance filter. Miles and kilometers are displayed together, with the user's preferred unit first. Distance is not inferred from steps, stride length, body dimensions or map routing.

Both subscriptions stop on backgrounding, pause, reset or unmount. Resuming is explicit and begins a new segment; background or paused intervals are not reconstructed. The distance filter breaks uncertain segments, rejects stale, poor-accuracy, duplicate and implausibly fast fixes, and reduces stationary drift. Its walking/running defaults are engineering heuristics. Turns, short movement and missing segments can be undercounted; it is not surveyed mileage or a driving tracker.

The session is kept only in memory and cleared on reset or an app restart. Only the points needed for filtering are retained; there is no saved route history or upload of session measurements. GPS requires separate foreground location permission and can use more power. Low-battery guidance explains this without disabling medical or hearing-device connectivity.

This is **session tracking**, not an all-day step total. No HealthKit or Health Connect history is connected. Native steps are unavailable in a browser. Android Pedometer requires a development or standalone build with Activity Recognition permission; Android Expo Go does not support it. The iOS motion-purpose string and Android permission are configured in `app.json`.

Reference: [Expo SDK 57 Pedometer](https://docs.expo.dev/versions/v57.0.0/sdk/pedometer/). Location reference is above. Hardware and permission behavior still need physical-device validation.

## Health methods

Manual BP, glucose, fluid and pulse logs use entered/actual readings. Pulse records preserve measurement time separately from entry time and identify counted, monitor, wearable or separate camera-app estimate methods. No wearable connection is implied by recording its name.

The methods panel explains that camera pulse estimation and facial identity recognition are different capabilities. This build performs neither camera-based vital measurement nor facial identification. It never derives blood pressure from a photograph or pulse number. Any future cuffless or camera integration requires a specific validated method, its intended use, appropriate authorization and device-level testing.

Health entries remain in the app's on-device AsyncStorage. This is not a claim of an encrypted clinical vault or that operating-system backup cannot include app data. Health entries are not sent to the public weather providers or to a cloud language model. Settings can delete saved entries.

## Verification recorded for this change

On 2026-12-30, after the reference UI rebuild:

- Native TypeScript and scoped lint checks passed with no errors or warnings.
- **13 native boundary tests passed:** eight device-reading tests and five step-session tests.
- iOS, Android and web production JavaScript/assets exported successfully with the original board artwork.
- Ten phone-sized exported-interface captures covered Today, Explore, Guard, Navigate and Health in **Standard and Largest** text. All had zero JavaScript page exceptions, zero horizontal overflow and no broken image/scene resources. Measured title sizes increased by the selected 1.3 factor.
- The current screenshot run displayed real weather, AQI and NWS responses, all HTTP 200. The test-only relay used `curl` with the executor's supplied CA and proxy to preserve live response bytes and status because Chromium did not have that CA in its trust store. TLS validation was kept on. This is not a claim that direct Chromium provider fetching or native phone networking was validated.
- Capture results and transport details are recorded in `../design/rebuilt/native-render-report.json`. No provider fixtures, sensor simulations, invented health readings or demo fallbacks were used for these captures. Pollen outside provider coverage and unavailable browser sensors remain explicitly unavailable.

The device tests cover unavailable battery sentinels, genuine zero charge, invalid levels/states, charging-paused semantics, real true/magnetic heading selection, malformed headings, calibration precision and uncalibrated failures. Shared source, power, scheduling and clinical rules have their own tests in `packages/`.

Physical iPhone/Android battery reporting, compass and pedometer hardware, GPS track accuracy, accessibility services, signing, installation and actual notification delivery have not been validated by these exports. They require physical-device review before release.
