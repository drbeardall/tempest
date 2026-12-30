# Live environmental providers

The app starts with unavailable values and requests real provider responses. It does not load a recording, invented scenario, sample pollen count, simulated battery level or personal crime score when a request fails. A selected named place is a real location to query, not an assertion about the user's location.

## Connected data

| Channel | Connected provider | What the value means | Important coverage limit |
| --- | --- | --- | --- |
| Weather | Open-Meteo Forecast API | Model forecast, including a model value for the current valid time | Grid-cell conditions can differ from a trail or street |
| Air quality | CAMS through Open-Meteo | Modeled US-scale AQI and pollutants, with valid time | This is not a nearby air-monitor measurement |
| Pollen | CAMS European pollen forecast through Open-Meteo | Alder, birch, grass, mugwort, olive and ragweed concentrations in grains/m³ | European regional model only; experimental forecast, not station measurement or clinical severity |
| Official alerts | US National Weather Service | Official alerts returned for the requested point | Connected US coverage only; incomplete point/zone coverage and outages are explicit |
| Offshore waves | Open-Meteo Marine API | Ocean model wave/swell context | Connected for explicitly coastal places; not beach run-up, a sneaker-wave probability or permission to enter water |
| Tides | NOAA CO-OPS | Astronomical high/low predictions for a configured nearby station and MLLW datum | Four Oregon stations currently configured; excludes storm surge and local access hazards |

Documentation, attribution, access conditions, coverage, integration status and review date are in [`src/registry.ts`](src/registry.ts). All connections listed above use public keyless endpoints. The Open-Meteo hosted free service has noncommercial/prototype terms and usage limits; this repository does **not** promise unlimited free commercial hosting. Review provider terms before operating a public commercial service. Registration, licensing or paid services are never enabled automatically.

Official references include [Open-Meteo weather](https://open-meteo.com/en/docs), [air and pollen](https://open-meteo.com/en/docs/air-quality-api), [marine](https://open-meteo.com/en/docs/marine-weather-api), [hosted service terms](https://open-meteo.com/en/terms), [CAMS European forecast dataset](https://ads.atmosphere.copernicus.eu/datasets/cams-europe-air-quality-forecasts?tab=overview), [NWS API](https://www.weather.gov/documentation/services-web-api) and [NOAA tide API](https://api.tidesandcurrents.noaa.gov/api/prod/).

## US pollen and historical data

The connected pollen model covers approximately 25°W–45°E and 30°N–72°N. A geographic check avoids issuing a regional request for a US place. Missing model hours, missing species and negative/invalid values stay unknown. Returned numeric zero is retained as zero; it is never inferred from a missing field. Forecast hours are matched to their valid hour, and a future value is never presented as a current reading.

For Canby, Newport and other US places, the app reports the connected pollen source as out of coverage. It links to [AAAAI National Allergy Bureau reports](https://pollen.aaaai.org/), whose data redistribution requires the applicable permissions. There is no unauthorized scraping adapter. Provider reports must keep their measurement dates; a nearby station is not a personal exposure measurement.

The [CDC historical pollen dataset](https://data.cdc.gov/National-Center-for-Environmental-Health/Historical-Averages-of-Pollen-Season-Timing-and-Co/7xz4-qgju) offers seasonal averages for selected US sites and years. It is a historical reference link in this build, **not an imported dataset or today's pollen count**. History can support seasonal context when clearly dated, but cannot fill a live missing value or establish that a location is safe today.

## Official links that are not live adapters

- Oregon TripCheck road data is not configured. ODOT publishes free data, but API enrollment and a subscription key are required. The app does not fabricate traffic speeds or route ETA.
- Portland reported-crime history is a delayed historical reference for its jurisdiction. It cannot predict individual crime, characterize Canby's current conditions or certify a safest route.
- Oregon beach-water notices are an official-page link with a dated manual reference. Reopening the app does not refresh that reference. The usual monitoring schedule is context; current monitoring and advisory status remain unverified until checked with the authority.
- No water-quality absence is converted into “safe to drink” or “safe to swim.”

## Selective refresh contract

```ts
loadWorld(place, { fetch, now, timeoutMs }, signal, {
  sources: ["weather", "alerts"],
  previous: previousWorld,
});
```

Omitting `sources` requests all connected source types. Sources request independently; one failure does not remove another source's valid response. A previous world is eligible only for the same place ID and coordinates and only when it is not a recording or invented scenario.

When a refresh fails, the prior successful value is retained with its original provenance and marked stale. A failed official-alert refresh retains old notices and explains that additions or cancellations may be missing. It never turns the failure into an empty successful “no alerts” result. `sourceChecks` records each source's last attempt, last successful check, status and error. Checks that discover a source is outside its coverage are local capability results, not successful network measurements.

`ageWorld(world, now)` ages snapshots without changing their retrieval or valid timestamps. Request cancellation invalidates the latest request ID so a delayed response cannot overwrite a later location selection. Requests have a timeout and one short jittered retry for transient failures; ordinary permanent HTTP 4xx responses are not repeatedly retried.

## Refresh and power policy

The shared policy is in `packages/app/src/refresh.ts`. The following minutes are **app configuration**, not provider update schedules, delivery guarantees or formal rate-limit grants.

| Source | Balanced default | Minimum selectable interval |
| --- | ---: | ---: |
| Weather | 15 | 5 |
| Air | 30 | 10 |
| Pollen | 60 | 30 |
| Official alerts | 5 | 1 |
| Marine | 30 | 15 |
| Tides | 360 | 60 |

Active, Balanced, Saver and Manual presets are available. Custom intervals are validated and clamped to the app floor and a maximum of 24 hours. Manual refresh respects the per-source floor to avoid rapid repeat requests. Automated foreground checks pause when offline or in the background; resuming produces one due batch, not one request for every missed interval.

If a current supported battery reading indicates low power mode, or at most 20% charge while not charging, adaptive refresh lengthens non-alert intervals. It leaves the configured official-alert interval unchanged while the app is active. This is not an operating-system background notification service, and it does not override system battery settings.

`packages/core/src/power.ts` accepts real `PowerSample` readings. Unavailable APIs remain unknown. A drain summary requires a recent sequence of at least three samples over ten minutes without charging, long gaps or upward jumps. The output is observed whole-device percentage points per hour; it is **not** a battery-hours prediction or a measure of this app's energy use.

## Time, units and provenance

`retrievedAt` means when this app downloaded the response. `validAt` means the time represented by the value. `issuedAt` is used only when the source actually supplies an issue/update time. `validUntil` is the end of the returned horizon. Fetching an old current value again cannot make that value current. Future-as-current data, expired horizons and invalid timestamps are rejected or marked stale.

Official notice sets use the last successful check for feed freshness; each alert retains its sent, onset, expiry and end times. An older issue date alone does not erase an active official notice. At the same time, an outdated successful check cannot prove there are no newly issued notices.

Pollen units are validated before normalization. Missing concentrations remain `null`. All six taxa stay separately labeled; no universal “low allergy risk” band or fabricated composite score is derived.

## User-initiated public data export

`worldSnapshotManifest(world)` returns the `veyentra.public-data-snapshot.v1` export: normalized public responses, source manifest, timestamps, coverage gaps and the provider registry. The export excludes health records, preference state, credentials and route history. Exact place coordinates are excluded unless `includeCoordinates: true` is explicitly requested. Provenance request URLs are replaced with catalog documentation URLs so coordinate-bearing query strings cannot bypass that choice. A place name, broad region and time zone remain visible.

Water records are included only when marked as official and not user reports. An export preserves the original dates and does not become a current monitoring service by being downloaded later.

## Verification

Deterministic fixtures live under `packages/providers/tests/fixtures`; the production provider entry does not export them. Fixtures exercise failures and hazards reproducibly but are not reachable as a user mode.

```sh
npm run test:unit
npx tsc -p packages/tsconfig.json
node --experimental-strip-types packages/providers/scripts/live-smoke.ts
```

The last command makes a small set of actual public provider requests for named public sample places, writes `docs/evidence/live-providers-YYYY-MM-DD.json`, and records real HTTP status, normalization results, source timestamps and coverage. It never loads those results into the app. Canby tests weather, air, NWS and the US pollen coverage gap; Paris tests the regional pollen adapter; Newport tests marine and tides. Provider availability, browser CORS, native device permissions and future quotas remain separate from this one-time Node verification.
