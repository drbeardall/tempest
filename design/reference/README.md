# Design reference, and what was made from it

These four boards are the owner's own generated concept art for Veyentra. They are the visual
brief. They are not screenshots of a working app: every number, alert and reading on them is
invented, and none of those numbers is used anywhere.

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

## How the pictures are made

```bash
python3 scripts/build_reference_art.py --realsr /path/to/models-DF2K_JPEG
```

The script cuts each region below out of a board, enlarges it four times, and writes the web copy
(`public/scenes/*.webp`) and the phone copy (`mobile/assets/scenes/*.jpg` or `.png`). Without
`--realsr` it falls back to a plain Lanczos enlargement, which is softer. Only artwork is cut out.
No mock screen is ever cropped into the app.

## Reference-to-production audit

### Scenery

Box is `x0, y0 – x1, y1` in board pixels. Size is the shipped picture after the ×4 enlargement and trim.

| Picture | From | Box | Size | Web | Phone | Used for |
| --- | --- | --- | --- | --- | --- | --- |
| `hiker-ridge` | A, left panel | 0,301 – 356,598 | 1424×1188 | 233 kB | 357 kB | Today on a phone; the Canby card in Places |
| `hiker-hood` | B, brand banner | 0,540 – 350,812 | 1400×1088 | 227 kB | 342 kB | Today on a tablet or desktop; the Guide; the welcome on a wide screen |
| `hiker-tall` | D, left panel | 0,640 – 330,1024 | 1200×1286 | 194 kB | 305 kB | Health; the welcome; the desktop rail; the opening splash |
| `sunset-hood` | B, Today phone | 397,101 – 633,180 | 944×276 | 28 kB | 47 kB | The band at the foot of every screen |
| `trail-peak` | A, "Mountain / Trail" | 751,615 – 993,734 | 968×476 | 89 kB | 122 kB | The trail planner |
| `wave-curl` | A, "Coastal / Ocean" | 1012,615 – 1252,734 | 960×476 | 74 kB | 109 kB | The coast in calm conditions; the Newport card |
| `wave-rocks` | B, banner | 826,541 – 1108,673 | 1128×528 | 111 kB | 145 kB | The coast in rough conditions |
| `smoke-forest` | A, "Smoke / Air Quality" | 1269,615 – 1511,734 | 968×476 | 45 kB | 80 kB | Smoke and bad air, on a phone |
| `smoke-ridge` | B, banner | 752,678 – 1050,812 | 1168×520 | 48 kB | 92 kB | Smoke and bad air, on a wide screen |
| `vista-river` | view of `hiker-ridge` | its right part, no walker | 734×480 | 19 kB | 44 kB | Navigate; behind the compass |
| `hood-mist` | view of `hiker-hood` | its right part, no walker | 710×380 | 31 kB | 52 kB | Guard when neither coast nor smoke applies; Settings |

Each scenery picture also has a `-glow` copy, 64 px wide and blurred, under 1 kB. It is stretched
behind the cards of its screen so the glass sits on the picture's own colour.

### Brand

| Piece | From | Box | Shipped as | Used for |
| --- | --- | --- | --- | --- |
| `mark` | D, logo top left | 92,14 – 352,104 | 425×174, clear ground, 36 kB | Beside the wordmark; the welcome; the foot band |
| `icon` | A, "App Icon" | 316,630 – 482,797 | 256, 512 and 1024 px squares | App icon, favicon, and the mark on the light theme |

### Small illustrated pieces

All are lifted onto a clear ground and shipped at 176×176 (6 to 15 kB each).

| Pieces | From | What they are | Used for |
| --- | --- | --- | --- |
| `badge-plan`, `badge-health`, `badge-guard`, `badge-navigate`, `badge-guide`, `badge-help` | D, strip under the phones | Six glossy round badges | The six quick actions on Today; the welcome |
| `item-wear`, `item-umbrella`, `item-shoes`, `item-carry` | A, Today's Plan rows | Four painted objects | The Wear, Umbrella, Shoes and Carry rows of Today's plan (dark theme) |
| `glyph-coat`, `glyph-umbrella`, `glyph-sunglasses`, `glyph-bottle`, `glyph-compass`, `glyph-lifejacket` | B, "Core feature icons (original)" | Six gold line icons | In place of the drawn icon of the same thing, inside its lit square (dark theme) |

The item pictures and line icons are pale on clear, so the light theme keeps the app's drawn icons.

### Motifs recreated, not cropped

| On the boards | In the app |
| --- | --- |
| Dark teal glass cards with a lit edge | `--card`, `--card-line`, `--card-glow` in `ui/veyentra.css`; `cardStyle` in `mobile/src/kit.tsx` |
| Sunset behind and around the screens | The scenery pictures at full colour, and their glow behind every screen |
| Trajan-style capitals wordmark (boards A, B) | Marcellus in tracked capitals |
| "Headline: Sora Bold, Interface: Inter" (board A) | Sora for headlines and figures, Inter for the interface |
| Gold line icons in lit squares | The 118 drawn icons in `packages/core/src/art/icons.ts`, in the same squares, beside the six lifted ones |
| Today's Plan: Wear / Umbrella / Shoes / Carry, then Sun window / Wind / Precip | The same card, filled from the clothing and umbrella rules |
| Trail Planner: Distance / Gain / Est. time, "Water to carry" | The same card, from the route and water rules, with the range labelled as a planning range |
| AQI as one large number with a pill | The Air section of Guard |
| Compass over a dusk landscape (board A) | A gold dial over `vista-river` |
| Round coloured action tiles (boards C, D) | The quick-action grid, wearing board D's own badges |
| Closing band: mountains at sunrise, wordmark, tagline (board C) | The band at the foot of every screen |
| Left panel: walker, logo, promise list (boards C, D) | The first-run welcome |

### Mock values discarded

Nothing numeric or textual on the boards is used: not "58°", "AQI 148", "4.0–5.0 L", "10.7 mi",
"342° N", "113 / 76", "82 of 100", any alert text, place name, time or percentage. The 10.7-mile
route in the planner comes from the written specification, where it is defined as a test fixture,
and is labelled in the app as a hypothetical demonstration.

## What the app does not take from them, and why

Each of these states something the app has no evidence for, so a protective version stands in.

| On the boards | In the app |
| --- | --- |
| Wellness score "82 of 100", "Generally well" | No score. The check-in lists red flags first, then what you report, with sources. |
| "Hydration 72%, on track", "Stay hydrated (goal ~2.8 L)" | No intake target. A fluid log if you want one, and water to *carry* for an outing. |
| "Crime risk: Low", "Safest route", traffic | Not shown. There is no data source for them, and "low" would be a guess. |
| "No active threats nearby", "Situational awareness: Normal" | "No official alerts found" with when and where it was checked, or "Could not be checked". |
| "BP 118/78 (Optimal)", "within your range → hydrate 8–12 oz" | Your reading and the category it falls in on the American Heart Association chart. No advice to drink. |
| "Pollen: Low" | "No data": no pollen source covers this build. |
| "±25% uncertainty" on water | The range comes from the planning rate you choose, and says so. |
| Offline map "Downloaded ✓", route maps | Not built. The planner says there is no map and asks you to download one in your map app. |

## Scenery the boards do not contain

The owner's brief also lists pictures for cloud and rain, snow and cold, an evening city, spring
pollen and a clear sky. The boards hold none of these, and this build had no means of generating
new photographic art, so they do not exist yet. Until they do, the app shows the sunset pictures
above whatever the weather, says the conditions in words, icons and numbers, and draws rain or
snow over the picture when it is falling. A new picture dropped into `public/scenes/` and
`mobile/assets/scenes/` under a new key in `packages/core/src/art/photo.ts` is all it takes to add one.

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

A phone opening Today on the web loads one scenery picture (233 kB), the mark, and the small
pieces on screen; the other pictures load with the screens that use them.
