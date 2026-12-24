# Shared Veyentra domain

`index.ts` is framework-neutral TypeScript shared by the web and Expo clients. It uses only standard JavaScript, `fetch`, `AbortController`, and `Intl`; it does not access browser storage, request device permission, or send notifications. Persisted objects should pass `isWeatherSnapshot` before use.

## Units and provenance

- Temperature: °C internally; `formatTemp` formats °F or °C.
- Wind: km/h. Rain: mm. Pressure: hPa. AQI: explicitly US AQI.
- Provider times: UTC ISO instants, rendered with the returned IANA time zone.
- `kind` distinguishes forecast, historical, official, observed and demonstration data. Current Open-Meteo and CAMS fields are modeled, **not local instrument measurements**.
- `fetchedAt` and `validAt` remain different. `weatherFreshness` checks both. Demo data is never automatically substituted for a failed request.
- History requests explicitly select ERA5 reanalysis. Historical aggregates are context, not forecasts or a method of estimating an individual's crime/health/surf risk.

## Public adapters

- `fetchWeather`: Open-Meteo forecast (7 days; validates units, fields and timestamps).
- `searchPlaces`: Open-Meteo geocoding.
- `fetchAirQuality`: CAMS modeled air via Open-Meteo, not AirNow observations.
- `fetchNwsAlerts`: validates U.S. NWS point coverage, then reads active official alerts. A successful empty result is not a safety clearance.
- `fetchHistory`: up to 367 days, end at least 7 days in the past. Validates dates, preserves missing samples and rejects duplicates.

All adapter HTTP calls time out after 15 seconds and honor the caller's abort signal. UI callers own request sequencing, cache lifecycle and privacy controls. API licensing, commercial eligibility, coverage and attribution must be checked for the intended deployment. No paid key or private Apple endpoint is included.

## Calculations and limitations

- Water quantities are packing availability calculated from explicit duration/rate/reserve assumptions, never a forced consumption target. Restrictions and uncertainty disable automatic quantities. Verified refill means user confirmation, not independent certification; contamination invalidates it.
- Clothing and sun ranking are transparent product heuristics, not validated safety scores. Surface conditions and official warnings require separate checks. Sun windows use hourly model resolution and cannot claim minute-precise sunshine.
- The health check-in gives conservative educational escalation. New sudden neurological symptoms have priority over routine measurements. A normal reading/negative checklist gives no fitness clearance. No diagnosis, drug dosage or device monitoring is implemented. Professional clinical/regulatory review is still required before releasing personalized medical decision support.
- `localGuide` is a deterministic template guide. It does not pretend to be a generative AI service. It refuses to invent real-time traffic, individual crime predictions, pollution clearance or vital signs.

## Verification

Run `node --experimental-strip-types --test tests/domain.test.mjs` on Node 22.13+ (verified locally on Node 24). The suite covers meaningful arithmetic, contamination/refill conflicts, clinical escalation precedence, abnormal inputs, missing data, source coverage, DST, cache validation and network failures using mocked HTTP.

Live adapter smoke checks were also performed during development: forecast, modeled air, NWS point/alerts, geocoding and seven historical days responded successfully. These checks verify integration at that moment; they do not guarantee continuing availability or field accuracy. Keep runtime error handling.
