# Veyentra design assets and UX evidence

This folder preserves supplied concept imagery and separates it from original application artwork and screenshots captured from the running implementation.

## Visual direction

Veyentra uses a deep navy foundation, mineral teal accents, restrained warm sunrise tones, generous spacing, readable source labels, and clear card hierarchy. The principal action should be understandable before opening a detailed explanation. Uncertainty, stale data, and urgent guidance must remain readable in the same visual system; polish must never hide an error or turn unknown conditions into reassurance.

Presentation branding is configured in [`config/brand.ts`](../config/brand.ts). The working name **Veyentra** has not received trademark clearance. Stable app identifiers and stored-data keys are independent of the visible name.

## Original generated application artwork

| Asset | Web copy | Native copy | Intended use |
| --- | --- | --- | --- |
| Landscape | [`public/art/landscape.png`](../public/art/landscape.png) | [`mobile/assets/landscape.png`](../mobile/assets/landscape.png) | Atmospheric background; not a photograph of the selected location or a weather measurement |
| App icon | [`public/art/app-icon.png`](../public/art/app-icon.png) | [`mobile/assets/app-icon.png`](../mobile/assets/app-icon.png) | Navy/teal mountain contour and warm sunrise; no text or medical/safety certification claim |

These PNGs are original image-tool outputs copied unchanged into the application. The square icon's actual dimensions are **1254 × 1254**. Do not describe original artwork as a store-approved icon; platform-specific exports, masks, padding, and distribution checks belong in the release asset workflow. Preserve the originals for future exports.

## Supplied concept references

| File | Role |
| --- | --- |
| [`reference/veyentra-concept-board-01.png`](reference/veyentra-concept-board-01.png) | Supplied visual composition and outdoor-app direction |
| [`reference/veyentra-concept-board-02.png`](reference/veyentra-concept-board-02.png) | Alternate supplied composition/presentation reference |
| [`reference/veyentra-everyday-safety.png`](reference/veyentra-everyday-safety.png) | Supplied everyday-awareness UI concept |
| [`reference/veyentra-wellness-concept.png`](reference/veyentra-wellness-concept.png) | Supplied wellness UI concept |
| [`reference/veyentra-outdoor-showcase.png`](reference/veyentra-outdoor-showcase.png) | Supplied outdoor safety showcase |
| [`reference/veyentra-outdoor-design-board.png`](reference/veyentra-outdoor-design-board.png) | Supplied outdoor safety board |

**The concept boards are not screenshots of verified working features.** Embedded mock BP/glucose readings, exact hydration levels, crime probabilities, safety scores, incident markers, route lines, sensor claims, or medical clearance are deprecated as functional product guidance. Reuse composition, tone, color, and appropriate artwork; rebuild controls and evidence labels from actual application state.

Never insert a concept screenshot into a live dashboard where its numbers could be mistaken for the user's measurements. Public showcases must identify concepts and distinguish them from implementation captures.

## Real implementation screenshots

The following files were captured from the running web application. They use dark presentation and explicitly labeled demonstration weather. No personal health readings were entered. The phone captures are responsive browser views, not proof of behavior on installed native devices.

| Capture | Viewport | What it shows |
| --- | --- | --- |
| [`screenshots/desktop-today.png`](screenshots/desktop-today.png) | 1440 × 1050 | Desktop Today, labeled example weather, landscape artwork, preparation cards |
| [`screenshots/phone-today.png`](screenshots/phone-today.png) | 390 × 844 | Phone-width Today view |
| [`screenshots/phone-plan.png`](screenshots/phone-plan.png) | 390 × 844 | Phone-width Plan view |
| [`screenshots/phone-health.png`](screenshots/phone-health.png) | 390 × 844 | Phone-width Health check-in with no readings supplied |

Record actual interaction checks, browser configuration, failures, and limitations in [the verification report](../docs/VERIFICATION.md). A screenshot is visual evidence for its captured state; it does not prove complete accessibility, all widths, physical-device sensors, or notification delivery. Future captures belong under `design/screenshots/`; link only files that actually exist and never substitute a generated mockup for runtime evidence.

## UX implementation requirements

- Keep emergency title and initial action above long forms on every screen size; preserve keyboard/screen-reader behavior.
- Make loading, empty, stale, unavailable, out-of-coverage, denied-permission, and offline states explicit. Source age and uncertainty are part of the design.
- Distinguish selected-location weather, examples, current manual readings, history, and planning assumptions in text and presentation.
- Make the next useful action clear: check conditions, adjust a plan, review an official notice, or obtain professional help where the supported rule requires it.
- Give preparation cards reasons. Keep calculations in expandable detail without hiding severe guidance.
- Test narrow screens, large text, focus, touch targets, contrast, themes, reduced motion, and expansion. Record what was actually exercised.
- Do not communicate severity only through color, add green health clearance, or animate a claim that an unconnected sensor/feed works.
- Keep native five-tab and web eight-view structures appropriate to their platforms; share rules rather than forcing identical layout.

See the [Claude implementation directive](../docs/CLAUDE_CODE_IMPLEMENTATION.md), [feature matrix](../docs/FEATURE_STATUS.md), and [clinical/public safety review](../docs/CLINICAL_AND_PUBLIC_SAFETY_REVIEW.md) for implementation and evidence contracts.
