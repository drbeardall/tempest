# Tempest

**Your atmosphere, made legible.**

Tempest is a weather experience for web, iPhone, iPad, Android, and installable
PWA. The current vertical slice includes live current/hourly/daily weather,
privacy-controlled precise location, animated atmospheric scenes, practical
rain-gear guidance, barometric pressure, real moon phase, NOAA tide predictions,
and working Timeline, Map, Health, and Storm Center views.

Live web application: https://tempest-weather.drbeardall.chatgpt.site

## Repository structure

```text
app/                 Responsive web/PWA application
mobile/              Expo application for iOS and Android
docs/                Product and provider documentation
tests/               Web build verification
.github/workflows/   Automated quality checks
```

## Web development

Requirements:

- Node.js 22.13 or later
- npm

```bash
npm ci
npm run dev
```

Build and test:

```bash
npm run lint
npm test
```

The web demonstration uses Open-Meteo for forecast data and NOAA CO-OPS for
Oregon tide predictions. Production builds should configure WeatherKit and
Google Pollen credentials through server-side secrets, follow attribution and
retention requirements, and retain the provider-neutral architecture described
in the master build specification.

## iPhone and Android development

```bash
cd mobile
npm install
npm run start
```

Then press `i` for the iOS Simulator, `a` for Android, or scan the Expo QR code
with a supported development device.

Native builds:

```bash
npm run ios
npm run android
```

The mobile project is a real Expo/React Native implementation rather than a
WebView. It uses device location permission, live forecast data, native
scrolling, and platform-aware layouts. Device barometer support, push
notifications, widgets, and production weather-provider keys are planned in the
documented implementation sequence.

## Data and privacy

- Location is requested only after a user action.
- Exact-address display is optional.
- Precise coordinates must never be placed in analytics, crash reports, shared
  caches, URLs intended for sharing, or notification payloads.
- Forecasts, tide predictions, modeled history, observations, climate normals,
  and records must be labeled as distinct data types.
- Dark Sky is a design inspiration only. Its API was retired in 2023 and is not
  used by this project.

## Product sources

- [Apple WeatherKit](https://developer.apple.com/weatherkit/)
- [Apple Dark Sky transition](https://support.apple.com/en-us/102594)
- [Google Pollen API](https://developers.google.com/maps/documentation/pollen/overview)
- [NOAA CO-OPS](https://api.tidesandcurrents.noaa.gov/api/prod/)
- [NOAA National Hurricane Center GIS](https://www.nhc.noaa.gov/gis/)
- [Open-Meteo Historical Weather](https://open-meteo.com/en/docs/historical-weather-api)

## Status

This is the first production-deployable vertical slice. Provider adapters,
official alert ingestion, notifications, deeper maps, weather history, and
store-ready native builds should be developed in focused pull requests with
tests and provider licensing review.
