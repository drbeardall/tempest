# Veyentra native app

Native iPhone and Android views use the same tested weather, hydration and safety rules as the web app in `../core`. The working brand is configured in `../config/brand.ts`; app IDs and stored-data keys remain stable.

```sh
npm ci
npm run typecheck
npm run test:policy
npm run bundle:check
npm start
```

For development on a device, use an Expo development build compatible with SDK 57. Notification and compass behavior require device testing. For a standalone installation that keeps working when the laptop is off, see [`../docs/MOBILE_NOTIFICATIONS.md`](../docs/MOBILE_NOTIFICATIONS.md) and the EAS build profiles.

## Screens

- **Today:** selected-location weather, source age, clothing context, sunlight-only forecast estimate, hourly and daily weather. Demo weather is explicitly selected and labeled.
- **Plan:** explained water availability, fluid-plan safeguards, activity-specific packing, a saved checklist and non-sensitive share sheet.
- **Guard:** modeled air/smoke information, official NWS notices with freshness/expiry, source/coverage limitations, coast/water-quality links, compass and lost-mode preparation.
- **Health:** session-only symptoms and optional current manually entered device readings. Immediate red flags do not wait for submission. No diagnosis or normal-result clearance.
- **Guide:** an explicitly local planning assistant, city search, actual historical reanalysis lookup, opt-in local reminders and storage controls.

No phone measurement, train detection, crime prediction, live pollution feed, background medical monitoring or remote push service is fabricated. History is context about a past period, never a replacement for current evidence.

## Shared Metro imports

Expo 57 scopes its lazy filesystem to the Metro server root during production export. `metro.config.cjs` uses the repository as that root so `../core` and `../config` are available, while resolving the native Expo entry and React/native packages from `mobile/`. Do not duplicate the rules into a separate native copy.

`dist-native/` contains generated JavaScript/Hermes bundles after export and is intentionally ignored. It is not a signed IPA/APK. APNs/FCM credentials, EAS linking, store signing and actual phone delivery are separate deployment steps.
