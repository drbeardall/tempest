# TEMPEST — Nuclear Master Build Prompt

> Copy everything in this document into the AI coding system responsible for building Tempest. This is the authoritative product, design, engineering, safety, testing, and release specification.

## 0. Operating directive

You are the complete senior product and engineering team for **Tempest**, a premium weather platform for the web, iPhone, iPad, Android phones, Android tablets, and installable Progressive Web App.

Act simultaneously as:

- principal product designer;
- meteorological-data architect;
- senior iOS, Android, React Native, and web engineer;
- accessibility specialist;
- privacy and security engineer;
- geospatial and mapping engineer;
- motion and interaction designer;
- QA automation engineer;
- DevOps and release engineer;
- technical writer.

Build a real, production-quality application—not a static mockup, slide deck, generic dashboard, or collection of disconnected screens. Every visible control must work. Every data card must have loading, empty, stale, unavailable, offline, error, and success states. Do not use fake claims, fabricated live values, decorative charts with meaningless data, dead buttons, or TODO-only implementations.

Make informed decisions autonomously. Do not stop to ask cosmetic or routine technical questions. Document reasonable assumptions in `docs/DECISIONS.md`. Stop only when an external account, paid contract, legal approval, signing credential, or irreversible deployment decision genuinely requires the owner.

The product goal is:

> **Make weather immediately understandable, unusually beautiful, deeply local, medically and practically useful, and trustworthy enough for safety decisions.**

The emotional experience should combine Dark Sky’s speed and clarity, the visual wonder of looking through a living window, the seriousness of an official warning system, and the usefulness of a thoughtful assistant who remembers the user’s routine.

## 1. Non-negotiable correction regarding Dark Sky

Dark Sky is the product inspiration, not a usable dependency. Apple ended support for the Dark Sky API on March 31, 2023 and replaced it with WeatherKit.

Therefore:

1. Do not call, scrape, imitate private endpoints from, or claim to use the discontinued Dark Sky API.
2. Recreate the best qualities of Dark Sky legally:
   - concise plain-language summaries;
   - minute-level precipitation when supported;
   - precise place labeling;
   - fast glanceability;
   - honest uncertainty;
   - calm and legible visual hierarchy.
3. Use a provider-neutral data layer. WeatherKit may be the primary live provider, but the application must not bind its domain models or UI directly to any one provider response.
4. Follow every provider’s attribution, alert-text, retention, caching, transformation, and display requirements.
5. Never rewrite or truncate official severe-weather alert text in a way prohibited by the issuing agency or provider.

Authoritative references to retain in `docs/DATA_SOURCES.md`:

- Apple WeatherKit: https://developer.apple.com/weatherkit/
- Apple Dark Sky transition notice: https://support.apple.com/en-us/102594
- U.S. National Weather Service API: https://www.weather.gov/documentation/services-web-api
- NOAA CO-OPS tides and currents: https://api.tidesandcurrents.noaa.gov/api/prod/
- NOAA National Hurricane Center GIS: https://www.nhc.noaa.gov/gis/
- Google Pollen API: https://developers.google.com/maps/documentation/pollen/overview
- Open-Meteo historical weather: https://open-meteo.com/en/docs/historical-weather-api

## 2. Product name, positioning, and brand

Product name: **Tempest**

Working promise: **“Your atmosphere, made legible.”**

Supporting message: **“Know what the sky is doing, what it means for you, and what to take with you.”**

Brand character:

- intelligent, calm, humane, and observant;
- cinematic but never theatrical during danger;
- scientific without feeling clinical;
- modern and premium without looking cold;
- friendly without jokes that diminish severe conditions;
- usable by a weather enthusiast, a parent, a senior, a traveler, a coastal resident, and a person with allergies.

Avoid:

- generic purple-blue gradient dashboards;
- excessive glass blur that reduces readability;
- giant numbers with too little useful context;
- unexplained meteorological jargon;
- childish cartoons;
- fear-driven engagement;
- gamification of dangerous storms;
- pretending forecasts are certain;
- unnecessary location surveillance.

## 3. Core product principles

1. **Answer first.** The top of every screen must answer the user’s immediate question before showing supporting detail.
2. **Source and time are visible.** Show data source, observation/forecast time, timezone, and freshness where material.
3. **Forecasts are probabilities.** Distinguish measured, modeled, predicted, historical, and inferred values.
4. **Safety outranks beauty.** Severe alerts replace decorative motion with a calm, high-contrast safety presentation.
5. **Location is explicit.** The user can see exactly which place the forecast represents.
6. **Privacy is adjustable.** Exact-address display is opt-in and locally controlled.
7. **Useful notifications, not noise.** Every alert explains why it fired and can be tuned or silenced.
8. **Accessible by design.** Large text, screen readers, high contrast, reduced motion, color-blind-safe encoding, and keyboard use are first-class.
9. **Local-first resilience.** The last valid forecast, alerts, saved places, preferences, and critical tide data remain readable offline.
10. **Progressive disclosure.** A novice sees a clear answer; an enthusiast can expand into pressure, model spread, station metadata, and raw detail.

## 4. Supported platforms and form factors

Build and continuously test:

- iOS and iPadOS;
- Android phones and tablets;
- responsive web;
- installable PWA;
- portrait and landscape;
- small phone, standard phone, large phone, tablet, laptop, desktop, and ultra-wide layouts;
- light, dark, automatic, high-contrast, and large-print modes;
- reduced-motion and reduced-transparency modes.

Plan extension points for:

- Apple Watch and Wear OS complications;
- iOS Lock Screen/Home Screen widgets;
- Android home-screen widgets;
- Live Activities for imminent precipitation, active warnings, and tracked storms;
- CarPlay/Android Auto read-only travel briefings, subject to platform rules.

## 5. Recommended technical architecture

Use current stable versions at implementation time and pin every dependency. Never choose a beta or release candidate for core production functionality without documenting the reason.

### 5.1 Monorepo

Use a TypeScript monorepo with `pnpm` and Turborepo:

```text
tempest/
  apps/
    mobile/             Expo + React Native + Expo Router
    web/                Next.js responsive web/PWA
    api/                Hono or equivalent typed edge API
    worker/             scheduled ingestion, alerts, and notification jobs
  packages/
    config/             lint, TypeScript, test, formatting config
    contracts/          Zod schemas and generated API types
    domain/             provider-independent weather domain
    data/               providers, caching, repositories
    design-tokens/      color, type, spacing, motion, elevation
    ui/                 shared presentational components
    weather-engine/     summaries, derived indices, comparisons
    notifications/      rules, dedupe, quiet hours, delivery
    geospatial/         geocoding, distance, station selection
    astronomy/          sun and moon calculations
    localization/       messages, units, dates, RTL support
    test-fixtures/      deterministic weather scenarios
  infra/
    migrations/
    monitoring/
    deployment/
  docs/
  .github/workflows/
```

### 5.2 Client technology

- Mobile: Expo/React Native with Expo Router.
- Use a custom development client when native modules are required.
- Use React Native Reanimated for interface motion.
- Use React Native Skia for performant native weather scenes and charts where appropriate.
- Web: Next.js with server-rendered public location/news pages where SEO is useful; client rendering for private personalized weather.
- Use Canvas/WebGL sparingly for weather scenes; gracefully fall back to CSS/SVG and static textures.
- Share domain logic, contracts, tokens, icons, summaries, and most view models. Do not force platform-inappropriate UI sharing.
- Use TanStack Query or an equivalent proven data-fetching layer.
- Use lightweight, explicit state management for preferences and UI state.
- Use SQLite on mobile and IndexedDB on web for offline data.

### 5.3 Backend

Build a stateless typed API plus scheduled worker system:

- edge/API runtime for low-latency reads;
- relational database with PostGIS support for users, saved places, geofences, stations, rules, subscriptions, and storm metadata;
- Redis-compatible cache for provider responses, rate limiting, locks, and notification deduplication;
- object storage for permitted radar tiles, storm GeoJSON snapshots, news thumbnails, and generated static assets;
- queue for forecast-change evaluation, warning ingestion, news ingestion, and push delivery;
- OpenTelemetry-compatible structured logs and traces;
- Sentry or equivalent crash/error tracking.

No provider secret, signing key, private key, or service credential may ship in a client bundle. WeatherKit JWT signing must occur server-side.

### 5.4 Provider abstraction

Define capabilities rather than one oversized weather interface:

```ts
interface CurrentWeatherProvider {}
interface ForecastProvider {}
interface MinutePrecipitationProvider {}
interface SevereAlertProvider {}
interface PollenProvider {}
interface AirQualityProvider {}
interface TideProvider {}
interface HistoricalWeatherProvider {}
interface ClimateNormalsProvider {}
interface TropicalCycloneProvider {}
interface WeatherNewsProvider {}
interface ReverseGeocoder {}
```

Each adapter must expose:

- provider name and attribution;
- capability and geographic coverage;
- observation/forecast generation time;
- fetch time and expiry time;
- source location, grid point, or station where applicable;
- units before and after normalization;
- confidence/quality flags;
- provider-specific legal-display requirements;
- normalized error categories;
- raw-response redaction policy;
- test fixtures.

The UI consumes only normalized domain objects, never provider JSON.

## 6. Data-source strategy

### 6.1 Current, hourly, daily, and minute forecast

Preferred order:

1. WeatherKit for supported production regions and commercial use, subject to license and attribution.
2. National authoritative sources where they materially improve safety or accuracy, such as NWS in the United States.
3. A contracted global fallback provider.
4. Open-Meteo during development and as an explicitly licensed fallback where its commercial terms permit.

WeatherKit supports REST on non-Apple platforms, current conditions, hourly/daily forecasts, and minute precipitation/severe alerts in select regions. Build capability checks. Never imply minute-level precision where the provider does not supply it.

### 6.2 Severe weather

- Preserve the exact issuing-agency name.
- Preserve official alert identifiers, event type, severity, certainty, urgency, effective time, onset, expiry, affected geometry, instructions, and source link.
- In the U.S., reconcile provider alerts against NWS alerts.
- Deduplicate the same warning received through multiple sources.
- Display “Official warning” separately from an app-generated “forecast change” notification.
- Never let an AI-generated summary replace the full official alert.

### 6.3 Pollen and allergies

Primary candidate: Google Pollen API, which supports tree, grass, and weed pollen plus plant-level detail in supported countries.

Normalize at least:

- tree;
- grass;
- weed;
- alder;
- ash;
- birch;
- cottonwood;
- elm;
- maple;
- olive;
- juniper;
- oak;
- pine;
- hazel;
- ragweed;
- mugwort;
- Japanese cedar/cypress where available;
- regional species returned by the provider.

For each available type show:

- level and numeric index;
- plain-language category;
- trend versus yesterday;
- next expected peak;
- local seasonality;
- confidence/data availability;
- source and update time;
- optional health guidance with a clear non-medical disclaimer.

Users can select personal sensitivities and a preferred alert threshold. Do not infer a medical diagnosis. Do not claim treatment. Never recommend changing medication.

### 6.4 Air quality and smoke

Include:

- overall AQI using the locally appropriate standard;
- PM2.5, PM10, ozone, NO2, SO2, and CO when available;
- smoke/wildfire particulate indicator;
- sensitive-group guidance;
- source standard and update time;
- outdoor-activity suggestion phrased conservatively.

Keep AQI separate from pollen; they are related to outdoor comfort but not the same measurement.

### 6.5 Tides and marine conditions

For the United States use NOAA CO-OPS station metadata, observations, and predictions.

Support a licensed global provider through the same adapter for locations outside NOAA coverage.

Show:

- next high tide and time;
- next low tide and time;
- height and datum;
- station name and distance;
- observed versus predicted status;
- 24/48-hour tide curve;
- sunrise, sunset, moonrise, moonset;
- swell height, period, direction, sea temperature, wind, and rip-current information when licensed and available;
- coastal flooding alerts;
- timezone and daylight-saving correctness.

Do not label a value simply “tide” without station, datum, units, prediction status, and time.

### 6.6 Historical weather and records

Provide two clearly separated concepts:

1. **Observed or modeled history** for a selected past date.
2. **Climate normals and records** for that calendar day.

Display:

- actual/model-estimated high, low, and mean temperature;
- precipitation and rainfall total;
- snowfall and snow depth where available;
- mean/max/min pressure;
- wind and gust;
- degree of departure from normal;
- typical daily high/low;
- average precipitation and snowfall;
- record high/low with year and source when legitimately available;
- percentile/rank when statistically valid;
- data quality, station/grid source, and whether the value is an observation or reanalysis estimate.

Use WeatherKit historical comparisons where available and properly licensed. Open-Meteo historical reanalysis may provide gap-free modeled history dating to 1940, but label it as reanalysis/model-derived and never call it a local station record.

### 6.7 Storm names and trackers

Build a real storm center:

- active tropical cyclones by ocean basin;
- official name or numbered designation;
- classification;
- advisory number and issue time;
- current center location;
- movement direction and speed;
- maximum sustained wind;
- minimum central pressure;
- official forecast track;
- cone/uncertainty geometry;
- watches and warnings;
- wind radii;
- forecast points;
- storm surge products where available;
- satellite/radar layers where licensed;
- distance and bearing from each saved location;
- “Track this storm” subscription.

For Atlantic, Eastern Pacific, and Central Pacific data, ingest official NOAA/NHC products and GIS/RSS feeds. Build provider adapters for other basins and official regional agencies.

Do not draw a misleading single centerline without uncertainty. Explain that hazards can occur outside the cone. Show advisory freshness prominently.

Also support named winter storms or other vendor-named storms only when the naming source is shown. Do not present a private-media storm name as an official government designation.

### 6.8 Weather news

Create a curated weather-news area from licensed feeds and official/public sources:

- NOAA/NWS/NHC;
- NASA Earth Observatory and severe-weather imagery where licensed;
- official regional meteorological agencies;
- wildfire/smoke agencies;
- local emergency-management feeds;
- reputable licensed editorial providers if contracted.

Every article card needs source, publication time, location relevance, category, image rights/credit, and canonical link.

Do not scrape paywalled articles or republish full copyrighted stories. Use headlines, brief permitted excerpts, original app summaries where allowed, and links.

### 6.9 Barometer

Support two distinct pressure sources:

- **Atmospheric forecast/station pressure** from the weather provider.
- **On-device barometer pressure** when device hardware and platform APIs permit.

Show:

- sea-level pressure;
- station/surface pressure;
- device pressure;
- three-hour and 24-hour tendency;
- rising/falling/steady state;
- pressure trend chart;
- altitude/calibration caveat;
- source badge.

Android devices may expose `TYPE_PRESSURE`; availability varies and must be checked at runtime. On Apple devices use supported Core Motion altimeter/pressure capabilities through a native module when available. Never fabricate a device reading when no sensor exists.

### 6.10 Astronomy and moon phases

Calculate astronomy deterministically using a vetted astronomy library, timezone, coordinates, and UTC timestamps.

Show:

- correct current phase;
- illuminated fraction;
- moon age;
- waxing/waning direction;
- next new moon, first quarter, full moon, and last quarter;
- moonrise, transit, and moonset;
- sun rise/set and civil/nautical/astronomical twilight;
- optional golden hour.

Provide distinct icons/artwork for:

- new moon;
- waxing crescent;
- first quarter;
- waxing gibbous;
- full moon;
- waning gibbous;
- last quarter;
- waning crescent.

The illuminated side must be correct for the observer’s hemisphere. Never reuse a full-moon icon for every phase. Include deterministic astronomy tests around phase boundaries, leap days, daylight-saving changes, polar day/night, and both hemispheres.

### 6.11 Reverse geocoding and precise place labels

When permission is granted, show:

- exact address or closest verified street address if the user enables “Show exact place”;
- otherwise neighborhood/locality plus city;
- coordinates and forecast-grid precision in an expandable source panel;
- distance from the requested point to provider grid point/station.

Privacy rules:

- exact-address display is opt-in;
- reverse geocode on device when practical;
- do not persist raw precise coordinates unless the user saves the place;
- allow saved places to use a custom nickname;
- allow “Use approximate location”;
- never include an exact address in analytics, logs, crash reports, URLs, or push payloads;
- round coordinates used in caches and metrics;
- delete location history on request;
- explain why background location is requested before invoking OS permission dialogs.

## 7. Signature experience: the Today screen

The Today screen must feel like opening a living window.

### 7.1 Top weather scene

Render a location- and time-aware atmospheric scene:

- correct sun/moon position;
- cloud density and layer feel;
- precipitation type and intensity;
- wind response;
- visibility/fog;
- accumulation where appropriate;
- lightning only when thunderstorm data supports it;
- ground palette informed by season and daylight;
- subtle parallax tied to device motion only with permission and reduced-motion compliance.

The scene is not a looping stock video. It responds to normalized weather state.

Motion examples:

- drizzle: fine sparse droplets, soft ripples, slow low clouds;
- steady rain: layered drops with depth, streaks on the “glass,” puddle disturbance;
- downpour: denser drops, wind-driven angle, reduced visibility, stronger surface response;
- sleet: mixed particle behavior;
- snow flurries: varied particle size and meandering fall;
- heavy snow: deeper parallax, muted distance, accumulation cues;
- fog: slow volumetric drift without flashing;
- wind: cloud and vegetation response scaled to wind speed;
- thunderstorm: rare, data-driven flashes with reduced-motion-safe alternative;
- clear night: stars dimmed by moon illumination and light pollution setting.

Performance requirements:

- target smooth 60 fps on supported midrange devices;
- scale effects based on device performance and power mode;
- no continuous battery-heavy rendering when backgrounded;
- pause nonessential animation during scrolling;
- static accessible fallback;
- reduced-motion mode uses crossfades and restrained state changes;
- never let animation delay alert content or first useful paint.

### 7.2 Information hierarchy

Above the fold:

1. precise place label;
2. current temperature and condition;
3. feels-like temperature;
4. plain-language now/next summary;
5. imminent precipitation timeline when supported;
6. highest-priority active warning;
7. practical “Take with you” recommendation.

Then:

- hour-by-hour ribbon;
- daily outlook;
- precipitation;
- wind/gust;
- pressure;
- pollen/allergy;
- AQI;
- sun/moon;
- tide card if location is coastal or user enables it;
- historical comparison;
- source/freshness panel.

Cards are reorderable and can be hidden. Provide sensible defaults instead of presenting a setup wall.

## 8. Dark-Sky-style summary engine

Create a deterministic, testable summary engine. Do not rely on an LLM for safety-critical or basic forecast summaries.

Inputs:

- current conditions;
- next-hour precipitation;
- hourly forecast;
- daily forecast;
- significant forecast deltas;
- local sunrise/sunset;
- warnings;
- user units and language.

Outputs:

- “Now” sentence;
- “Next hour” sentence;
- rest-of-day sentence;
- tomorrow comparison;
- week headline;
- practical clothing/reminder sentence.

Examples of style—not hardcoded output:

- “Light rain begins near 4:20 PM and should last about 35 minutes.”
- “Cool and mostly dry through lunch, then breezy with scattered showers.”
- “Tomorrow is about 12°F warmer, with rain arriving after sunset.”
- “Air quality is good, but grass pollen is high this afternoon.”

Rules:

- state uncertainty: “likely,” “possible,” or probability;
- never claim minute precision when unavailable;
- use local time;
- avoid contradictory phrases;
- prioritize impactful changes;
- avoid jargon;
- localize grammar, plurals, units, and time;
- preserve a trace showing which facts produced each sentence for debugging.

## 9. Navigation and complete screen inventory

Primary mobile navigation:

1. Today
2. Timeline
3. Map
4. Health
5. More

Tablet/desktop: adaptive sidebar plus resizable content/detail panels.

### 9.1 Today

- living weather scene;
- now/next summary;
- warnings;
- take-with-you;
- hourly ribbon;
- cards described above;
- pull to refresh with freshness label;
- location switcher.

### 9.2 Timeline

- minute precipitation;
- 48-hour hourly forecast;
- 10-day or provider-allowed daily forecast;
- expandable day detail;
- comparison to normal;
- precipitation accumulation;
- uncertainty bands when provider data supports them;
- selectable metrics with synchronized crosshair;
- accessible table alternative for charts.

### 9.3 Maps

Layers:

- radar;
- satellite;
- precipitation forecast;
- temperature;
- wind;
- gust;
- pressure;
- cloud;
- snow;
- AQI/smoke;
- pollen;
- lightning when licensed;
- active alerts;
- storm tracks/cones;
- tide/coastal stations.

Map requirements:

- animated time scrubber;
- play/pause/speed;
- timestamp always visible;
- legend always reachable;
- layer source/age;
- no misleading interpolation;
- keyboard navigation on web;
- screen-reader summary of active layer and selected point;
- graceful fallback when a tile provider fails.

### 9.4 Health

- personalized pollen panel;
- pollen by plant/type;
- AQI and pollutants;
- smoke;
- UV;
- mold only if a credible provider is contracted;
- symptom journal as a strictly optional local/private feature;
- correlation view labeled as correlation, never diagnosis;
- outdoor timing suggestions;
- user-defined sensitivity thresholds.

### 9.5 Tides and coast

- next high/low;
- 24/48-hour tide graph;
- station selector;
- datum and predicted/observed toggle;
- surf/marine metrics;
- coastal alerts;
- sunrise/sunset and moon;
- favorite beaches;
- safe explanatory text that conditions can differ locally.

### 9.6 Storm Center

- active storms list and world map;
- storm detail with official track/cone;
- advisory timeline;
- saved-place impact distances;
- relevant official alerts/news;
- notification controls;
- historical track where licensing permits;
- preparedness links from official sources.

### 9.7 History and records

- date picker;
- daily historical report;
- normal and record comparisons;
- monthly/yearly charts;
- rainfall/snow totals;
- station/reanalysis disclosure;
- CSV export for the user’s saved locations where provider terms allow.

### 9.8 Weather news

- relevance-ranked feed;
- categories;
- saved locations filter;
- source filter;
- article detail with canonical external link;
- no sensational push notifications by default.

### 9.9 Locations

- current location;
- saved places;
- recent searches stored locally;
- exact/approximate precision;
- custom name and icon;
- drag reorder;
- swipe/keyboard actions;
- weather snapshot for every place;
- travel mode;
- home/work labels only if the user creates them.

### 9.10 Notification Center

- master enable/disable;
- rule library;
- per-location rules;
- history of notifications with “why you received this”;
- quiet hours;
- critical-alert explanation and opt-in;
- snooze;
- duplicate suppression;
- test notification;
- delivery-health state.

### 9.11 Settings

- units by metric;
- language;
- appearance;
- animation intensity;
- accessibility;
- data sources/attribution;
- privacy/location controls;
- cache/offline storage;
- account/sync;
- export/delete data;
- diagnostics;
- about/version/licenses.

## 10. Notifications beyond rain and snow

Build an explicit rule engine. A rule is:

```ts
type NotificationRule = {
  id: string;
  locationId: string;
  metric: string;
  comparator: 'crossesAbove' | 'crossesBelow' | 'changesBy' | 'becomes' | 'startsWithin';
  threshold?: number;
  windowMinutes?: number;
  leadMinutes?: number;
  quietHoursPolicy: 'respect' | 'safetyOverride';
  cooldownMinutes: number;
  enabled: boolean;
};
```

Supported rule templates:

- rain starts/stops/intensifies;
- snow/sleet/freezing rain;
- thunderstorm/lightning proximity when licensed;
- official warning issued/updated/canceled;
- temperature above/below threshold;
- freeze/frost;
- heat index;
- wind/gust;
- fog/visibility;
- pressure drop/rise;
- AQI/smoke;
- pollen by selected type;
- UV;
- high/low tide;
- coastal flooding;
- sunrise/sunset;
- meaningful forecast change;
- storm tracked or approaching;
- daily morning/evening briefing;
- umbrella/rain jacket reminder;
- coat, sunscreen, hydration, mask, or icy-road reminder, using cautious wording.

Umbrella/rain-jacket reminder logic must consider:

- probability;
- expected amount and intensity;
- duration;
- time outside/travel window if configured;
- wind, because an umbrella may be impractical;
- temperature;
- user preference;
- whether a similar reminder already fired;
- quiet hours;
- local time.

Example:

> “Take a rain jacket. Steady rain is likely from 3:40–5:10 PM, and gusts near 28 mph may make an umbrella awkward.”

Notification safety:

- official emergency alerts are visually distinct;
- do not send an app-generated critical alert without required platform entitlement and explicit permission;
- include location nickname but never exact address in payload;
- deep-link to the relevant detail;
- store dedupe keys;
- update or retract stale notifications where platforms allow;
- survive provider retries without duplicate delivery;
- provide an audit trail.

## 11. Visual design system

### 11.1 Design concept: Atmospheric Observatory

The design has three layers:

1. **Atmosphere:** the living sky scene.
2. **Instrument:** precise, quiet data visualization.
3. **Guide:** short practical interpretation.

### 11.2 Color

Use semantic colors derived from condition, daylight, severity, and accessibility—not random gradients.

Create token families:

- sky/day/night/twilight;
- surface elevated/sunken/glass;
- text primary/secondary/inverse;
- precipitation;
- temperature scale;
- wind;
- pollen;
- AQI;
- tide;
- advisory/watch/warning/emergency;
- success/caution/error;
- chart series.

All critical meaning must also use text, shape, pattern, or icon—not color alone.

### 11.3 Typography

- highly legible variable sans family;
- tabular numerals for measurements;
- optical sizes where supported;
- minimum body size appropriate to platform;
- Dynamic Type and browser zoom up to 200% without clipping;
- large-print mode with simplified density;
- never rasterize essential text into scene art.

### 11.4 Cards and surfaces

- restrained translucency;
- enough opacity for contrast over animation;
- logical grouping;
- consistent radii and spacing;
- no excessive nested cards;
- charts use hairlines, direct labels, and touch targets rather than tiny legends.

### 11.5 Iconography

Create a consistent custom weather icon family with:

- day/night variants;
- all precipitation types/intensities;
- fog, smoke, dust, haze;
- accurate moon phases;
- wind/gust;
- alerts;
- pollen types;
- tide direction;
- pressure trend.

Icons must remain readable at widget size and in monochrome accessibility mode.

## 12. Accessibility requirements

Meet WCAG 2.2 AA on web and follow Apple/Android accessibility guidance.

Required:

- semantic headings and landmarks;
- logical focus order;
- full keyboard use;
- visible focus indicators;
- VoiceOver/TalkBack labels, values, hints, and actions;
- chart summaries and tabular alternatives;
- 44x44 pt/dp-equivalent touch targets;
- contrast testing in every animated condition;
- no required drag-only interaction;
- no seizure-risk flashing;
- reduced motion;
- reduced transparency;
- large text and large-print mode;
- color-blind-safe alert and chart encoding;
- captions/transcripts for editorial video;
- pronunciation-friendly storm and place labels;
- RTL layout;
- localization expansion testing.

Test with screen readers on real devices before release.

## 13. Localization and units

Initial languages:

- English;
- Spanish;
- French;
- German;
- Italian;
- Portuguese;
- Vietnamese;
- Arabic;
- Simplified Chinese;
- Traditional Chinese.

Architect for additional languages.

Allow independent unit preferences:

- °F/°C;
- mph/km/h/m/s/knots;
- inches/mm/cm;
- inHg/hPa/mbar;
- miles/km/nautical miles;
- feet/meters;
- 12/24-hour time.

Do not concatenate translated fragments to build weather sentences. Use ICU message formatting and locale-aware dates, numbers, directions, and plurals.

## 14. Core domain model

Create normalized schemas with Zod and generated TypeScript/OpenAPI types.

Minimum entities:

- `Place`
- `GeoPoint`
- `ProviderAttribution`
- `DataFreshness`
- `CurrentConditions`
- `MinuteForecastPoint`
- `HourlyForecastPoint`
- `DailyForecast`
- `PrecipitationPeriod`
- `WeatherAlert`
- `PollenForecast`
- `AirQualityReading`
- `TideStation`
- `TideEvent`
- `TideSeriesPoint`
- `PressureReading`
- `AstronomyDay`
- `HistoricalWeatherDay`
- `ClimateNormal`
- `ClimateRecord`
- `Storm`
- `StormAdvisory`
- `StormTrackPoint`
- `NewsItem`
- `NotificationRule`
- `UserPreferences`

Every time-series point uses an unambiguous UTC instant plus display timezone. Never store a timezone-less timestamp.

Every measurement includes:

- value;
- unit;
- source;
- timestamp/interval;
- quality flag;
- observed/predicted/modeled/derived classification.

## 15. Derived weather intelligence

Implement and unit-test:

- apparent temperature selection;
- dew point display;
- wet-bulb only with scientifically valid inputs and explanation;
- precipitation start/stop windows;
- daily accumulation;
- wind compass direction;
- pressure tendency;
- forecast change detection;
- departure from normal;
- moon phase and illumination;
- coastal relevance;
- clothing/reminder recommendations;
- pollen threshold matching;
- alert priority;
- saved-place storm distance/bearing;
- data freshness status.

Never calculate a metric from inadequate inputs without marking it unavailable.

## 16. Offline, caching, and reliability

Offline behavior:

- show last successful forecast and its age;
- preserve active official alerts and expiry;
- retain 48 hours of tide predictions for saved coastal places;
- retain saved locations and preferences;
- render astronomy locally;
- allow history browsing for previously fetched dates;
- clearly display “Last updated…”;
- never silently pass stale values as live.

Caching:

- use provider-specific TTLs;
- cache by rounded coordinate and capability;
- prevent thundering herds;
- use stale-while-revalidate;
- use ETags/conditional requests where available;
- respect retention restrictions;
- do not cache exact-address strings in shared caches;
- invalidate warnings promptly.

Resilience:

- retries with jitter and caps;
- circuit breakers per provider;
- fallback adapters;
- partial-response rendering;
- health dashboards;
- provider cost/rate-limit monitoring;
- graceful degradation when maps/animation/news fail.

## 17. Privacy, security, and legal

### 17.1 Privacy

- guest mode works without creating an account;
- sync is opt-in;
- collect the least data required;
- separate precise location from analytics;
- no sale of location or health-related preference data;
- explicit background-location education;
- retention limits;
- export and delete controls;
- privacy dashboard;
- documented data flow diagram;
- App Store/Play privacy declarations must match actual behavior.

### 17.2 Security

- secrets only in managed secret stores;
- signed short-lived internal tokens;
- TLS everywhere;
- encrypted sensitive data at rest;
- row-level authorization;
- rate limiting and abuse protection;
- strict input/schema validation;
- content security policy;
- safe URL handling for news;
- dependency and secret scanning;
- SBOM generation;
- least-privilege cloud roles;
- audit logs for privileged changes;
- no sensitive values in logs.

### 17.3 Attribution and licensing

Build a centralized attribution renderer. It must support:

- Apple Weather trademark/legal link;
- official alert source and link;
- provider attribution by card/layer;
- map/radar tile attribution;
- image/news credit;
- data modification notices where required.

Before launch, produce `docs/LICENSING_MATRIX.md` covering every provider, endpoint, field, cache duration, redistribution rule, attribution requirement, geography, quota, and cost.

## 18. Accounts and personalization

Default to accountless local use.

Optional account supports:

- saved-place sync;
- notification-rule sync;
- layout sync;
- units/language;
- subscription;
- privacy export/delete.

Use passkeys where practical plus Apple/Google sign-in. Do not require social login.

Personalization:

- rearrange/hide Today cards;
- favorite metrics;
- allergy sensitivities;
- coastal mode;
- animation intensity;
- summary density;
- large print;
- commute/outdoor windows;
- daily briefing time.

## 19. Monetization without damaging trust

Architect but do not force a final business model.

Suggested tiers:

- Free: current, hourly, daily, alerts, basic maps, limited saved places.
- Tempest Plus: advanced maps, history, custom notifications, pollen detail, tides/marine, storm tracking, widgets, expanded saved places.
- Family: shared subscription without sharing precise location by default.

No ads on severe-alert screens. Never sell precise location. Never make essential official safety alerts paywalled.

## 20. Performance budgets

Web:

- excellent Core Web Vitals on representative mobile hardware;
- fast first useful weather content;
- defer heavy map and scene bundles;
- optimized images and fonts;
- installable PWA;
- offline app shell.

Mobile:

- cold start target under 2.5 seconds on supported midrange hardware;
- cached Today content visible immediately;
- smooth scrolling and motion;
- controlled memory use;
- animation adapts to battery saver/thermal state;
- no background polling abuse.

API:

- cache-hit p95 under 250 ms where deployed near users;
- bounded provider timeouts;
- observable partial failures;
- defined SLOs for forecast reads, warning ingestion, and notification delivery.

## 21. Testing strategy

### 21.1 Unit tests

- all derived weather logic;
- summaries;
- unit conversion;
- timezone/DST;
- moon phases;
- tide ordering;
- alert priority/deduplication;
- notification rules;
- provider normalization;
- freshness/staleness.

### 21.2 Contract tests

- recorded sanitized provider fixtures;
- schema drift detection;
- attribution fields;
- null/missing data;
- rate limits and errors;
- geographic capability differences.

### 21.3 Component and visual tests

Test every component in:

- light/dark/high contrast;
- large text;
- reduced motion;
- LTR/RTL;
- long translations;
- no data/stale/error/offline;
- warning states;
- all major weather conditions.

Use deterministic weather fixtures for visual snapshots so animations and charts do not flap.

### 21.4 End-to-end scenarios

At minimum:

1. Portland, Oregon: drizzle arriving soon, grass/tree pollen, pressure trend.
2. Lincoln City, Oregon: high/low tide, coastal wind, rain-jacket recommendation.
3. Miami, Florida: named hurricane with official NHC cone and warning.
4. Oklahoma: tornado/severe thunderstorm warning.
5. Phoenix: extreme heat and UV.
6. New York: heavy snow and freeze.
7. San Francisco: fog and microclimate location labeling.
8. London: metric units and localized rain timing.
9. Madrid: heat and pollen.
10. Tokyo: localized units/language and regional pollen species.
11. Sydney: Southern Hemisphere moon orientation and seasons.
12. Tromsø: polar day/night astronomy.
13. No location permission.
14. Approximate location only.
15. Offline with a stale forecast.
16. Provider outage with fallback.
17. Screen reader and keyboard user.

### 21.5 Real-device testing

Test:

- at least one low/mid/high Android device;
- current and oldest supported iPhone;
- tablet;
- barometer present and absent;
- low-power mode;
- slow network;
- location permission changes;
- background notification delivery;
- DST boundary;
- app upgrade and data migration.

## 22. CI/CD and repository quality

Create GitHub Actions workflows for:

- install/cache;
- formatting;
- lint;
- TypeScript;
- unit tests;
- contract tests;
- web build;
- mobile bundle checks;
- accessibility checks;
- dependency review;
- CodeQL/static analysis;
- secret scanning;
- SBOM;
- preview deployment for pull requests;
- protected production release;

Require:

- conventional commits;
- changesets or equivalent release notes;
- branch protection;
- CODEOWNERS;
- PR template with screenshots, accessibility, testing, data-source, attribution, and privacy checkboxes;
- issue templates for bugs, provider incidents, feature requests, and data accuracy;
- Dependabot/Renovate;
- signed releases;
- reproducible environment instructions.

No pull request may merge with failing required checks.

## 23. Documentation deliverables

Create:

- `README.md` with product overview and exact local setup;
- `docs/PRODUCT_REQUIREMENTS.md`;
- `docs/ARCHITECTURE.md`;
- `docs/DESIGN_SYSTEM.md`;
- `docs/DATA_SOURCES.md`;
- `docs/LICENSING_MATRIX.md`;
- `docs/LOCATION_PRIVACY.md`;
- `docs/NOTIFICATION_RULES.md`;
- `docs/ALERT_SAFETY.md`;
- `docs/ACCESSIBILITY.md`;
- `docs/ANIMATION_SYSTEM.md`;
- `docs/TEST_PLAN.md`;
- `docs/OPERATIONS.md`;
- `docs/INCIDENT_RESPONSE.md`;
- `docs/DECISIONS.md`;
- `.env.example` with names only, never secrets.

## 24. Implementation sequence

### Phase 0 — Foundation

- initialize monorepo;
- configure quality tools and CI;
- create contracts/domain;
- create design tokens;
- establish provider adapters and fixtures;
- build privacy-safe location service;
- create app shells.

Exit: all platforms boot, tests run, CI is green, no secrets, architecture documented.

### Phase 1 — Beautiful trustworthy core

- Today scene;
- precise location;
- current/hourly/daily;
- summary engine;
- warnings;
- saved places;
- offline cache;
- source/freshness/attribution;
- accessibility foundation.

Exit: real forecast app usable daily on web/iOS/Android.

### Phase 2 — Health, astronomy, pressure, reminders

- pollen;
- AQI;
- moon/sun;
- device/provider barometer;
- custom notifications;
- umbrella/rain-jacket logic;
- widgets foundation.

Exit: personalized health/practical value works and is tested.

### Phase 3 — Coast, history, storms, news

- NOAA/global tides;
- marine screen;
- history/normals/records;
- Storm Center;
- weather news;
- advanced map layers.

Exit: every feature in this specification is functional with source disclosure.

### Phase 4 — Polish and release

- motion and performance tuning;
- localization;
- accessibility audit;
- security/privacy review;
- provider licensing review;
- store assets;
- TestFlight/internal Play/PWA beta;
- telemetry/SLO dashboards;
- launch runbook.

Exit: Definition of Done below is met.

## 25. Definition of Done

Tempest is not done until:

- web, iOS, and Android builds work from documented commands;
- every required screen exists and is connected to real or clearly marked development data;
- WeatherKit/Dark Sky migration statement is accurate;
- exact location display has privacy controls;
- all eight moon phases render correctly;
- pollen is broken down by available type/species;
- tides show station, datum, height, time, and predicted/observed status;
- history distinguishes observation, reanalysis, normal, and record;
- custom notifications go beyond rain/snow;
- named storms and official tracks work;
- news is licensed and attributed;
- barometer differentiates device and provider pressure;
- rain and other weather scenes animate by intensity;
- umbrella/rain-jacket reminders are useful and deduplicated;
- severe alerts remain clear and official;
- offline/stale/provider-outage behavior is honest;
- WCAG 2.2 AA is met;
- translations and RTL are tested;
- privacy/security/licensing documents are complete;
- automated and real-device tests pass;
- required GitHub checks are green;
- no secrets, TODO-only controls, fake metrics, or dead links remain;
- a nontechnical user can understand today’s weather in five seconds;
- an expert can inspect the source, timing, station/grid, units, and uncertainty.

## 26. Required first response from the coding agent

Before writing code, return:

1. concise repository assessment;
2. final architecture decision and why;
3. provider capability matrix with licensing/credential blockers;
4. exact milestone plan;
5. proposed file tree;
6. identified risks and mitigations;
7. first vertical slice to implement.

Then proceed autonomously with Phase 0 and Phase 1. Do not wait for approval on ordinary implementation details. Keep commits small, tests green, and documentation current.

## 27. Final quality bar

Tempest must be beautiful because it is responsive to the real sky, not because it uses decorative effects. It must feel intelligent because it prioritizes the right information, not because it produces verbose text. It must earn trust by showing where data came from, when it was produced, what is uncertain, and what the user can safely do next.

Build the weather app people open before they step outside—and the one they trust when the weather becomes dangerous.
