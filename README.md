# Veyentra

**Know what's ahead. Go prepared.**

Veyentra is a weather, health and outdoor-safety app for the web, iPhone and Android. It joins a
forecast to the things people do with one: what to wear, when to go, how much water to carry,
what the official alerts say, what the air and the coast are doing, how to find your way back,
and what to do when someone is in trouble.

It began as *Tempest* and keeps that name in its identifiers (`com.drbeardall.tempest`, the
`tempest-weather` slug and the repository), so nothing that depends on them changes.

**Status: a working prototype. It has not been run on a physical phone, has not been tested in the
field, and has not been reviewed by a clinician.** `docs/VEYENTRA_STATUS.md` says exactly what was
checked and what was not.

## What is in the repository

```text
packages/core/       The rules: forecast reading, clothing, sun and comfort windows, route time, water to
                     carry, air, alerts, coast, health check-in, navigation, the Guide, evidence register
packages/providers/  Adapters for Open-Meteo, the National Weather Service and NOAA tides; a recorded
                     snapshot; six demo scenarios
packages/app/        What is saved, which forecast is shown, and the plan model, shared by both apps
ui/                  The web screens (React), used by the web app and by the static preview
app/                 The web app (vinext / Next API). `/` is Veyentra; `/classic` is the old Tempest screen
preview/             A static build of the same screens, used for the shareable preview
mobile/              The iOS and Android app (Expo, React Native), on the same packages
design/reference/    The owner's four design boards, kept as reference art
public/scenes/       The app's pictures and small illustrated pieces, cut from those boards and enlarged
scripts/             build_reference_art.py (the pictures), gen-art.ts (drawn icons and diagrams), gen-recorded.py
docs/                Status, sources and the original build prompts
```

One set of rules drives every screen on every platform. A rule changed in `packages/core` changes
the web app, the preview and the phone app together, and the tests cover the rules directly.

## How it treats you

- **No single "safe" score.** Alerts, air, heat and cold, wind, UV, water, the coast and daylight
  are judged one at a time and shown side by side. A good reading in one never hides a warning in another.
- **A gap is never shown as good news.** A source that did not answer reads "No data" or "Could not
  be checked", never "Low", "None" or "Clear". Pollen has no source here, so its tile says so.
- **Official alerts are shown in the issuer's own words**, in full, and are never softened.
- **Water is an amount to carry, never an amount to drink.** There are no medication, insulin,
  supplement or fluid doses anywhere.
- **Health readings stay on the device.** Nothing is sent to a server. The phone app connects no
  language model at all; the web preview can re-word an answer only after you opt in, and never
  for symptoms, readings or emergencies.
- **Emergency help is one tap from every screen.**

## Run it

Requires Node.js 22.13 or later.

```bash
npm ci
npm run dev            # the web app
npm run preview:build  # the static preview, into preview/dist
```

```bash
cd mobile
npm ci
npm run start          # then i for the iOS Simulator, a for Android, or scan the code with Expo Go
```

## Check it

```bash
npm run lint           # the whole repository, phone app included
npm run typecheck      # packages and web screens
npm test               # 148 rule tests, then a production build and a rendered-page test
cd mobile && npm run typecheck && npx expo export --platform ios --platform android
```

## The pictures

Every picture in the app is the owner's own concept art. `design/reference/` holds the four design
boards; `scripts/build_reference_art.py` cuts the artwork out of them and enlarges it four times:
the walker on the ridge, the snow-capped peak, the trail, the surf, the smoke-filled forest, the
logo mark and the app icon, and the boards' small illustrated pieces (six glossy badges, four
painted items, six gold line icons). Mock screens are never cropped, and none of the boards'
invented numbers is used.

The pictures are shown at full colour whatever the weather. They are art, not a camera: the words,
icons and numbers on top carry the real conditions, and rain or snow is drawn over the picture
when it is falling. With every picture removed, each screen still reads the same.

`design/reference/README.md` is the audit: which piece came from which board, where it is used,
what was recreated instead of cropped, which mock values were discarded, what the boards ask for
that this build declines, and the licensing status the owner still has to confirm.

## Data

Forecast, air and marine data: [Open-Meteo](https://open-meteo.com/). Alerts: the U.S.
[National Weather Service](https://www.weather.gov/documentation/services-web-api). Tides:
[NOAA CO-OPS](https://api.tidesandcurrents.noaa.gov/api/prod/). Only documented public sources are
used; there are no private endpoints, tokens or paid services. Location is read only when you tap a
button that asks for it, and never in the background.

The health and first-aid wording follows the public guidance listed in the app under Settings, and
in `packages/core/src/evidence.ts`.
