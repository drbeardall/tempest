# Supplied reference boards and implemented interface

These four boards are the owner-supplied Veyentra visual specification. The December 30, 2026 rebuild follows their screen composition, imagery, proportions, controls and navy/teal/gold treatment. The app renders real controls and actual available data over the existing artwork. Illustrative readings in the boards are not live app data. See [the rebuild audit](../../docs/REFERENCE_UI_REBUILD.md) and [current implementation status](../../docs/VEYENTRA_STATUS.md).

| File | Size | What it shows |
| --- | --- | --- |
| `board-a-explore-guard-nav.png` | 1536×1024 | Today, Explore, Guard and Nav phones; app icon; palette; scene thumbnails; feature icons |
| `board-b-identity.png` | 1536×1024 | Today, Explore, Guard and Navigate phones; the wide brand banner; gold line feature icons |
| `board-c-everyday.png` | 1536×1024 | Map & Safety and Wellness phones; the tablet home screen; feature strip |
| `board-d-wellness.png` | 1536×1024 | Today, Health and Safety phones; feature list; glossy badges; privacy strip |

## Licensing status: to be confirmed by the owner

The boards were supplied by the owner as their own AI-generated concept art, and everything in
`public/scenes/` and `mobile/assets/scenes/` is cut from them. Nobody working on this build has
checked the terms of the tool that generated them. **Confirm ownership and licence before the app
or its pictures are distributed outside the team.** No trademark clearance is claimed for the name
"Veyentra" or for the mark.

The enlargement uses the RealSR ×4 model `models-DF2K_JPEG` from
[nihui/realsr-ncnn-vulkan](https://github.com/nihui/realsr-ncnn-vulkan) (repository under the MIT
licence, commit `b7f890e`), run on the CPU through the `ncnn` Python package. The model is a tool
used once at build time; it is not shipped.

## Exact-source scenery in the rebuilt interface

The primary scenery now displays regions of the **unmodified original boards**, using an SVG viewport in the web and native renderers. `reference-board-a.png` and `reference-board-b.png` are byte-for-byte copies of the corresponding files above. `packages/core/src/art/reference.ts` defines each decorative region in the original 1536 × 1024 coordinate system. No screen controls, sample readings or poster labels are embedded in those scene windows.

This change removes the flattened appearance introduced by the earlier enlargement step. The original small scenic regions can look soft when enlarged on a desktop; preserving the owner's photographic source takes precedence over inventing detail. The files are larger than the earlier crops (about 6 MB for both original boards), cached and reused across the scenes that reference them.

The earlier cropped/enlarged assets remain available for small illustrated pieces, legacy screens and fallback scenery. Their historical generation script is `scripts/build_reference_art.py`. That script was not rerun for this rebuild. The following asset tables document those retained files; current primary scene selection is governed by the shared reference-region map.

## Reference-to-production audit

### Scenery

Box is `x0, y0 – x1, y1` in board pixels. Size is the shipped picture after the ×4 enlargement and trim.

| Picture | From | Box | Size | Web | Phone | Used for |
| --- | --- | --- | --- | --- | --- | --- |
| `hiker-ridge` | A, left panel | 0,301 – 356,598 | 1424×1188 | 233 kB | 357 kB | Canby place card and secondary illustrative use |
| `hiker-hood` | B, brand banner | 0,540 – 350,812 | 1400×1088 | 227 kB | 342 kB | Guide and secondary illustrative use |
| `hiker-tall` | D, left panel | 0,640 – 330,1024 | 1200×1286 | 194 kB | 305 kB | Retained original artwork; no desktop rail or poster welcome |
| `sunset-hood` | B, Today phone | 397,101 – 633,180 | 944×276 | 28 kB | 47 kB | Compact Today weather scene from the actual reference phone |
| `trail-peak` | A, "Mountain / Trail" | 751,615 – 993,734 | 968×476 | 89 kB | 122 kB | The trail planner |
| `wave-curl` | A, "Coastal / Ocean" | 1012,615 – 1252,734 | 960×476 | 74 kB | 109 kB | The coast in calm conditions; the Newport card |
| `wave-rocks` | B, banner | 826,541 – 1108,673 | 1128×528 | 111 kB | 145 kB | The coast in rough conditions |
| `smoke-forest` | A, "Smoke / Air Quality" | 1269,615 – 1511,734 | 968×476 | 45 kB | 80 kB | Smoke and bad air, on a phone |
| `smoke-ridge` | B, banner | 752,678 – 1050,812 | 1168×520 | 48 kB | 92 kB | Smoke and bad air, on a wide screen |
| `vista-river` | view of `hiker-ridge` | its right part, no walker | 734×480 | 19 kB | 44 kB | Navigate; behind the compass |
| `hood-mist` | view of `hiker-hood` | its right part, no walker | 710×380 | 31 kB | 52 kB | Settings and secondary preparation context |

Each scenery picture also has a `-glow` copy, 64 px wide and blurred, under 1 kB. It is stretched
for optional atmospheric decoration. The rebuilt primary screens use solid navy backgrounds and compact scenic cards.

### Brand

| Piece | From | Box | Shipped as | Used for |
| --- | --- | --- | --- | --- |
| `mark` | D, logo top left | 92,14 – 352,104 | 425×174, clear ground, 36 kB | Compact brand header and loading mark |
| `icon` | A, "App Icon" | 316,630 – 482,797 | 256, 512 and 1024 px squares | App icon, favicon, and the mark on the light theme |

### Small illustrated pieces

All are lifted onto a clear ground and shipped at 176×176 (6 to 15 kB each).

| Pieces | From | What they are | Used for |
| --- | --- | --- | --- |
| `badge-plan`, `badge-health`, `badge-guard`, `badge-navigate`, `badge-guide`, `badge-help` | D, strip under the phones | Six glossy round badges | Illustrated action cards; no blocking welcome poster |
| `item-wear`, `item-umbrella`, `item-shoes`, `item-carry` | A, Today's Plan rows | Four painted objects | The Wear, Umbrella, Shoes and Carry rows of Today's plan (dark theme) |
| `glyph-coat`, `glyph-umbrella`, `glyph-sunglasses`, `glyph-bottle`, `glyph-compass`, `glyph-lifejacket` | B, "Core feature icons (original)" | Six gold line icons | In place of the drawn icon of the same thing, inside its lit square (dark theme) |

The item pictures and line icons are pale on clear, so the light theme keeps the app's drawn icons.

### Motifs recreated, not cropped

| On the boards | In the app |
| --- | --- |
| Dark teal glass cards with a lit edge | `ui/reference.css` plus scoped panel styles; native theme and card styles |
| Sunset behind and around the screens | The supplied scenic pictures in short weather, trail, smoke, coast and compass panels |
| Trajan-style capitals wordmark (boards A, B) | Marcellus wordmark, matching the refined serif versions of the boards |
| "Headline: Sora Bold, Interface: Inter" (board A) | Inter for compact working controls and main figures; Sora retained for secondary headings |
| Gold line icons in lit squares | The 118 drawn icons in `packages/core/src/art/icons.ts`, in the same squares, beside the six lifted ones |
| Today's Plan: Wear / Umbrella / Shoes / Carry, then Sun window / Wind / Precip | The same card, filled from the clothing and umbrella rules |
| Trail Planner: Distance / Gain / Est. time, "Water to carry" | The same card, from the route and water rules, with the range labelled as a planning range |
| AQI as one large number with a pill | The prominent AQI card on Guard, with an actual category ring and source time |
| Compass over a dusk landscape (board A) | A gold dial over `vista-river` |
| Round coloured action tiles (boards C, D) | The quick-action grid, wearing board D's own badges |
| Closing band: mountains at sunrise, wordmark, tagline (board C) | Compact Today weather scene from the actual reference phone |
| Left promotional panel: walker, logo, promise list | Kept as reference art; app opens directly into Today |

### Mock values discarded

The displayed temperature, AQI, water estimate, heading and health readings come from their actual source or explicit user input. New installations do not receive the reference board's 10.7-mile route or health readings. A 10.7-mile route exists only in automated tests until a user enters a route. There is no runtime demo selector or recorded-data fallback. The artwork itself is illustrative, not a photograph of current conditions.

## What the app does not take from them, and why

Each of these states something the app has no evidence for, so a protective version stands in.

| On the boards | In the app |
| --- | --- |
| Wellness score "82 of 100", "Generally well" | No score. The check-in lists red flags first, then what you report, with sources. |
| "Hydration 72%, on track", "Stay hydrated (goal ~2.8 L)" | No intake target. A fluid log if you want one, and water to *carry* for an outing. |
| "Crime risk: Low", "Safest route", traffic | Official traffic and public-safety source links; no fabricated crime score or route clearance. |
| "No active threats nearby", "Situational awareness: Normal" | "No official alerts found" with when and where it was checked, or "Could not be checked". |
| "BP 118/78 (Optimal)", "within your range → hydrate 8–12 oz" | Your reading and the category it falls in on the American Heart Association chart. No advice to drink. |
| "Pollen: Low" | Actual European model taxa where covered; explicit current-data unavailability elsewhere, including Canby. |
| "±25% uncertainty" on water | The range comes from the planning rate you choose, and says so. |
| Offline map "Downloaded ✓", route maps | Real consent-based online map, destination controls and map-app handoff. Offline download is not claimed. |

## Current visual composition

The web and native primary navigation is Today, Explore, Guard, Navigate and Health. Today pairs a short mountain/sunset strip with a large temperature, four illustrated gear rows, three forecast indicators and four compact environmental tiles. Explore pairs trail scenery and route statistics with a large water-planning card. Guard leads with smoke and wave scenes; Navigate leads with the compass; Health uses the six-tile symptom grid and actual measurement cards. Long entry forms and secondary explanations expand on demand.

The source boards remain the visual baseline. No new generated artwork or screenshot-of-an-app overlay was introduced during this rebuild. The new interface is independently rendered, keyboard accessible and connected to the existing source and device logic.

## Alt text and contrast

Every scenery picture has alt text in `SCENE_ALT` (`packages/core/src/art/photo.ts`); where a
picture is decoration behind words that already say everything, it is marked as decoration. Text
over a picture always sits on a dark scrim, and the pictures never carry information on their own:
with every picture removed, each screen still reads the same.

## Size budget

| | Files | Total |
| --- | --- | --- |
| `public/scenes/` (web) | 40 | 1.3 MB |
| `mobile/assets/scenes/` (phone) | 29 | 2.9 MB |

A phone opening Today uses board B for the exact scenic region, plus the mark and illustrated gear/action pieces. Explore and Guard reuse board A. The rebuilt composition removes the old full-height hiker hero and decorative footer. The small cropped-asset totals above exclude the two original-board copies now included for faithful scenery.
