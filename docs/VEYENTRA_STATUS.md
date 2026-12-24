# Veyentra: status of this build

Written 2026-12-23. Branch `feature/veyentra-app`, built on `feature/veyentra-master-design-spec`.
The branch is local: nothing has been pushed, and the live site has not been touched.

**In one line: a working prototype on three platforms that passes its own tests, and that nobody
has yet run on a phone, used outdoors, or reviewed as a clinician.**

## What is built

| Part | Where | What it is |
| --- | --- | --- |
| The rules | `packages/core` | Forecast reading, clothing and umbrella, sun and comfort windows, route time, water to carry, packing, air, official alerts, coast and water, home, health check-in, navigation, the Guide and its guard, 16 safety rules, 18 field cards, 11 red-flag questions, 118 drawn icons, 10 safety diagrams, and a register of 55 sources |
| The data | `packages/providers` | Adapters for Open-Meteo (forecast, air, marine), the National Weather Service (alerts) and NOAA CO-OPS (tides); a recorded snapshot for Canby and Newport taken 2026-12-23 at 6:09 PM Pacific; six labelled demo scenarios |
| Shared app state | `packages/app` | What is saved, which forecast is shown, and the plan model |
| Web app | `app/`, `ui/` | Veyentra at `/`; the earlier Tempest screen kept at `/classic` |
| Static preview | `preview/` | The same screens as a static site, working from the recorded snapshot |
| Phone app | `mobile/` | Expo 57 and React Native 0.86, on the same packages |

Screens on every platform: a first-run welcome, Today, Plan, Guard, Navigate, Health, the Guide and
Settings, with sheets for places and demos, emergency help, each alert, each finding, each item of
clothing and each field card.

## What was checked on 2026-12-23, and the result

| Check | Result |
| --- | --- |
| `npm run lint` (whole repository, phone app included) | Exit 0, no problems |
| `npm run typecheck` (packages and web screens) | Exit 0 |
| `npm test` | 148 of 148 rule tests pass; the production build completes; the rendered-page test passes |
| `cd mobile && npm run typecheck` | Exit 0 |
| `cd mobile && npx expo export --platform ios --platform android --platform web` | Exit 0; iOS and Android Hermes bundles of 2.2 MB each, and a web bundle |
| `npm run preview:build` | Builds |
| `npm ci` for the root and for `mobile/`, in a scratch copy | Both lockfiles install cleanly |
| Preview in the real artifact viewer | Renders with no console errors: the welcome, then Today |

Looked at in headless Chrome, as screenshots:

- The preview at 320, 360, 390, 820 and 1440 pixels wide, dark and light, and Today at the largest text size.
- Every screen of the production web app (`vinext start`) at 390 wide, and Today at 1440. This caught
  two faults the preview could not show, both fixed: the host page's image reset undid the logo's
  size, and the classic screen's bare `footer` rule leaked into the new foot band.
- The phone app through its React Native web export at 390 wide: the welcome, Today and Navigate.
- The preview with every picture blocked: the drawn sky takes the hero's place, the small pieces
  fall back to drawn icons, and the welcome and Today read the same.

## What was not checked

- **No simulator, emulator or physical device.** The iOS and Android bundles compile. Nobody has
  seen them run. Location, the compass, speech, the share sheet, safe-area insets and fonts on a
  real device are untested.
- **No live data.** The machine this was built on cannot reach the weather services. The live path
  is covered only by unit tests with recorded responses and a stand-in for the network. Its first
  run on a real connection has not happened.
- **No field validation** of any figure: route time, water to carry, sun and comfort windows.
- **No clinical review.** See below.
- **Accessibility was built for but not tested with people or assistive technology.** The lint
  rules for it pass and labels, roles, focus order, text scaling and reduced motion were written
  deliberately. No screen reader, switch or keyboard-only pass was done, and contrast was judged
  by eye, not measured.
- The preview's speech, re-wording and file-download features were declared to the viewer but not exercised in it.
- The CI workflow was edited and has not run.
- Performance was not measured.

## Evidence and clinical review

The register in `packages/core/src/evidence.ts` holds 55 sources. 36 were re-read against the
live page on 2026-12-23 and carry that date. The other 19 are listed from the written
specification and have not been re-read; the app says which is which under Settings.

The review state shipped in the app is `development-only: not clinically reviewed`. Before anyone
relies on it, a clinician needs to review at least: the red-flag list and what each one routes to;
the blood-pressure categories and the two thresholds above 180/120; the low-glucose steps; the
heat and cold first-aid wording; how dizziness and balance loss are handled; the planning rates
behind "water to carry"; and all 18 field cards.

## Limits of this build

- **Pictures.** Every picture is cut from the owner's four design boards and enlarged four times,
  so they are soft when seen large. The boards hold no scenery for rain, snow, a city evening,
  spring pollen or a clear sky, and this build had no means of generating new photographic art, so
  the sunset pictures stand behind every forecast and the words, icons and a drawn rain or snow
  overlay carry the conditions. Ownership and licence of the boards are for the owner to confirm
  before distribution. `design/reference/README.md` is the full audit.
- **Not connected, and shown as not connected, never as a good reading:** maps and routing, push
  notifications, wearables and sensors, pollen, rip-current forecasts, heat-stress (WBGT) data, and
  water-quality monitoring outside its season.
- **The Guide.** The phone app connects no language model. The web preview can re-word an answer
  only after you opt in, and never for symptoms, readings or emergencies.
- **The 10.7-mile route** in the planner is the specification's test fixture, labelled as a
  hypothetical demonstration.
- **Declined on purpose:** a wellness score, a hydration percentage or intake goal, a crime or
  threat rating, "safest route", and any statement that something is safe. Each would reassure
  without evidence.
- **Identifiers are unchanged:** `com.drbeardall.tempest`, the `tempest-weather` slug and scheme,
  and the saved-data key.

## Privacy

Everything a person enters into Veyentra stays on the device: browser storage on the web, app
storage on the phone. The Veyentra screens use no account, keep no server copy and carry no analytics. Location is read only when a button
that asks for it is tapped, as a single fix, rounded to four decimal places, and sent only to the
weather sources.

## Documents

The specification lists many separate documents. This build consolidates them into four places:
`README.md`, this file, `design/reference/README.md` (the picture audit and asset manifest), and
the evidence register in code. Not written: a per-provider licensing matrix, and operations and
incident-response runbooks. Those belong with a decision to launch.

## Known, and not from this work

When the production build is served locally, the Geist font files requested by the original
layout return 404. They belong to the classic screen. The Veyentra screens bundle their own fonts
(Inter, Sora, Marcellus) and are unaffected.
