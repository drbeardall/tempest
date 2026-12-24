/** Veyentra shared domain. SI units internally; explicit provenance and conservative unknown states. */
export type Place = { latitude: number; longitude: number; label: string };
export type DataKind = 'forecast' | 'historical' | 'observed' | 'official' | 'demo';
export type Evidence = { source: string; sourceUrl: string; kind: DataKind; fetchedAt: string; validAt: string };
export type CurrentConditions = {
  time: string; tempC: number; feelsLikeC: number; humidity: number;
  windKph: number; gustKph: number; precipMm: number; code: number;
  uv: number | null; cloudPct: number | null; isDay: boolean; pressureHpa: number;
};
export type HourlyConditions = CurrentConditions & { rainChance: number | null };
export type DailyConditions = { date: string; highC: number; lowC: number; code: number; rainChance: number | null; sunrise: string; sunset: string; uvMax: number | null };
export type WeatherSnapshot = Evidence & { place: Place; timezone: string; current: CurrentConditions; hours: HourlyConditions[]; days: DailyConditions[] };
export type AirQualitySnapshot = Evidence & { place: Place; aqi: number | null; pm25: number | null; ozone: number | null; category: string; scale: 'US AQI'; limitation: string };
export type OfficialAlert = { id: string; title: string; severity: string; urgency: string; description: string; instruction: string; startsAt: string; expiresAt: string; sourceUrl: string };
export type AlertSnapshot = Evidence & { place: Place; status: 'available' | 'out-of-coverage'; alerts: OfficialAlert[]; limitation: string };
export type HistoricalDay = { date: string; highC: number | null; lowC: number | null; rainMm: number | null; windKph: number | null };
export type HistorySnapshot = Evidence & { place: Place; timezone: string; startDate: string; endDate: string; days: HistoricalDay[]; limitation: string };
export type HistorySummary = { sampleDays: number; expectedDays: number; coveragePct: number; meanHighC: number | null; meanLowC: number | null; wetDays: number; rainSampleDays: number; maximumWindKph: number | null; label: string; caveat: string };

export const DEFAULT_PLACE: Place = { latitude: 45.2629, longitude: -122.6926, label: 'Canby, Oregon' };
export const RULE_VERSION = 'veyentra-planning-2026-12-23-v1';
export const SOURCES = {
  weather: 'https://open-meteo.com/en/docs',
  air: 'https://open-meteo.com/en/docs/air-quality-api',
  history: 'https://open-meteo.com/en/docs/historical-weather-api',
  alerts: 'https://www.weather.gov/documentation/services-web-api',
  stroke: 'https://www.cdc.gov/stroke/signs-symptoms/',
  bloodPressure: 'https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings/when-to-call-911-for-high-blood-pressure',
  pregnancyPressure: 'https://www.cdc.gov/high-blood-pressure/about/high-blood-pressure-during-pregnancy.html',
  glucose: 'https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html',
  water: 'https://www.nata.org/sites/default/files/2025-08/fluid_replacement_for_the_physically_active.pdf',
  waterAdvisories: 'https://www.cdc.gov/water-emergency/about/drinking-water-advisories-an-overview.html',
  preparedness: 'https://www.nps.gov/articles/10essentials.htm',
} as const;

function finite(value: unknown, min = -Infinity, max = Infinity): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}
function numberOrNull(value: unknown, min = -Infinity, max = Infinity): number | null { return finite(value, min, max) ? value : null; }
function requiredNumber(value: unknown, name: string, min = -Infinity, max = Infinity): number {
  if (!finite(value, min, max)) throw new Error(`Provider returned an invalid or missing ${name}.`);
  return value;
}
function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Provider response is not an object.');
  return value as Record<string, unknown>;
}
function list(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function isoEpoch(value: unknown): string {
  return new Date(requiredNumber(value, 'timestamp', 0, 4102444800) * 1000).toISOString();
}
function safeText(value: unknown, fallback = ''): string { return typeof value === 'string' ? value.slice(0, 16000) : fallback; }
export function validatePlace(place: Place): void {
  if (!finite(place.latitude, -90, 90) || !finite(place.longitude, -180, 180) || typeof place.label !== 'string' || place.label.length > 180) throw new Error('Enter a valid location.');
}
export function formatTemp(celsius: number | null | undefined, unit: 'F' | 'C' = 'F'): string {
  if (!finite(celsius)) return '—';
  return `${Math.round(unit === 'F' ? celsius * 9 / 5 + 32 : celsius)}°`;
}
export function formatTime(iso: string, timezone = 'America/Los_Angeles'): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return 'Unknown time';
  try { return new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(date); }
  catch { return date.toISOString().slice(11, 16) + ' UTC'; }
}
export function conditionLabel(code: number): string {
  if (code === 0) return 'Clear sky'; if (code === 1) return 'Mostly clear'; if (code === 2) return 'Partly cloudy';
  if (code === 3) return 'Overcast'; if (code === 45 || code === 48) return 'Fog';
  if ([51, 53, 55].includes(code)) return 'Drizzle'; if ([56, 57, 66, 67].includes(code)) return 'Freezing precipitation';
  if ([61, 63, 65, 80, 81, 82].includes(code)) return 'Rain'; if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if ([95, 96, 99].includes(code)) return 'Thunderstorms'; return 'Conditions unavailable';
}
export function freshness(timestamp: string, now = Date.now(), maxAgeMinutes = 90): 'current' | 'stale' | 'unknown' {
  const t = Date.parse(timestamp);
  if (!finite(t) || !finite(now) || !finite(maxAgeMinutes, 0) || t > now + 5 * 60000) return 'unknown';
  return now - t > maxAgeMinutes * 60000 ? 'stale' : 'current';
}

/** Adapter HTTP wrapper with bounded timeout, abort propagation, and no ambient credentials. */
async function getJson(url: string, signal?: AbortSignal): Promise<unknown> {
  if (signal?.aborted) throw new Error('Request cancelled.');
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: { Accept: 'application/json' }, credentials: 'omit' });
    if (!response.ok) throw new Error(`Provider unavailable (HTTP ${response.status}).`);
    return await response.json();
  } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
}

function hourFromProvider(row: Record<string, unknown>): HourlyConditions {
  return {
    time: isoEpoch(row.time), tempC: requiredNumber(row.temperature_2m, 'temperature', -100, 70),
    feelsLikeC: requiredNumber(row.apparent_temperature, 'apparent temperature', -120, 100),
    humidity: requiredNumber(row.relative_humidity_2m, 'humidity', 0, 100), windKph: requiredNumber(row.wind_speed_10m, 'wind speed', 0, 500),
    gustKph: requiredNumber(row.wind_gusts_10m, 'wind gust', 0, 500), precipMm: requiredNumber(row.precipitation, 'precipitation', 0, 1000),
    code: requiredNumber(row.weather_code, 'weather code', 0, 99), uv: numberOrNull(row.uv_index, 0, 40), cloudPct: numberOrNull(row.cloud_cover, 0, 100),
    isDay: row.is_day === 1, pressureHpa: requiredNumber(row.pressure_msl, 'pressure', 750, 1150), rainChance: numberOrNull(row.precipitation_probability, 0, 100),
  };
}
export function normalizeWeather(raw: unknown, place: Place, fetchedAt = new Date().toISOString()): WeatherSnapshot {
  validatePlace(place);
  const data = object(raw), hourly = object(data.hourly), daily = object(data.daily), current = object(data.current);
  const timezone = safeText(data.timezone, 'UTC');
  try { new Intl.DateTimeFormat('en-US', { timeZone: timezone }).format(); } catch { throw new Error('Provider timezone is invalid.'); }
  const times = list(hourly.time);
  if (!times.length || times.length > 800) throw new Error('Provider hourly timeline is missing or oversized.');
  const hours = times.map((time, i) => {
    const row: Record<string, unknown> = { time };
    for (const [key, values] of Object.entries(hourly)) if (key !== 'time') row[key] = list(values)[i];
    return hourFromProvider(row);
  });
  const currentAt = isoEpoch(current.time);
  const nowHour = hours.find(h => Math.abs(Date.parse(h.time) - Date.parse(currentAt)) < 3600000);
  const currentRow = { ...current, uv_index: nowHour?.uv, cloud_cover: current.cloud_cover ?? nowHour?.cloudPct };
  const days = list(daily.time).map((time, i): DailyConditions => {
    const dayTime = isoEpoch(time);
    // Daily keys label the provider's local-day aggregation; hourly instants remain UTC ISO.
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(dayTime));
    return { date, highC: requiredNumber(list(daily.temperature_2m_max)[i], 'daily high', -100, 70), lowC: requiredNumber(list(daily.temperature_2m_min)[i], 'daily low', -100, 70), code: requiredNumber(list(daily.weather_code)[i], 'daily code', 0, 99), rainChance: numberOrNull(list(daily.precipitation_probability_max)[i], 0, 100), sunrise: list(daily.sunrise)[i] == null ? '' : isoEpoch(list(daily.sunrise)[i]), sunset: list(daily.sunset)[i] == null ? '' : isoEpoch(list(daily.sunset)[i]), uvMax: numberOrNull(list(daily.uv_index_max)[i], 0, 40) };
  });
  if (!days.length) throw new Error('Provider daily forecast is missing.');
  return { place: { ...place }, timezone, source: 'Open-Meteo', sourceUrl: SOURCES.weather, kind: 'forecast', fetchedAt, validAt: currentAt, current: hourFromProvider(currentRow), hours, days };
}
export async function fetchWeather(place: Place, signal?: AbortSignal): Promise<WeatherSnapshot> {
  validatePlace(place);
  const base = 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,precipitation,weather_code,pressure_msl,cloud_cover,is_day';
  const params = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), timezone: 'auto', timeformat: 'unixtime', temperature_unit: 'celsius', wind_speed_unit: 'kmh', current: base, hourly: base + ',precipitation_probability,uv_index', daily: 'temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max,sunrise,sunset,uv_index_max', forecast_days: '7' });
  return normalizeWeather(await getJson(`https://api.open-meteo.com/v1/forecast?${params}`, signal), place);
}
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<Place[]> {
  const q = query.trim(); if (q.length < 2 || q.length > 100) throw new Error('Enter 2–100 characters to search.');
  const data = object(await getJson(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: q, count: '8', language: 'en', format: 'json' })}`, signal));
  return list(data.results).flatMap(value => {
    const row = object(value);
    if (!finite(row.latitude, -90, 90) || !finite(row.longitude, -180, 180)) return [];
    const label = [safeText(row.name), safeText(row.admin1), safeText(row.country)].filter(Boolean).join(', ');
    return [{ latitude: row.latitude, longitude: row.longitude, label }];
  });
}
export function aqiCategory(aqi: number | null): string {
  if (!finite(aqi, 0, 1000)) return 'Unavailable';
  if (aqi <= 50) return 'Good'; if (aqi <= 100) return 'Moderate'; if (aqi <= 150) return 'Unhealthy for sensitive groups';
  if (aqi <= 200) return 'Unhealthy'; if (aqi <= 300) return 'Very unhealthy'; return 'Hazardous';
}
export async function fetchAirQuality(place: Place, signal?: AbortSignal): Promise<AirQualitySnapshot> {
  validatePlace(place);
  const params = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), current: 'us_aqi,pm2_5,ozone', timezone: 'auto', timeformat: 'unixtime' });
  const data = object(await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?${params}`, signal)), cur = object(data.current);
  const aqi = numberOrNull(cur.us_aqi, 0, 1000);
  return { place: { ...place }, source: 'CAMS via Open-Meteo', sourceUrl: SOURCES.air, kind: 'forecast', fetchedAt: new Date().toISOString(), validAt: isoEpoch(cur.time), aqi, pm25: numberOrNull(cur.pm2_5, 0, 10000), ozone: numberOrNull(cur.ozone, 0, 10000), category: aqiCategory(aqi), scale: 'US AQI', limitation: 'Modeled air quality, not a nearby monitor or personal exposure measurement. Smoke plumes and local conditions may differ.' };
}
export async function fetchNwsAlerts(place: Place, signal?: AbortSignal): Promise<AlertSnapshot> {
  validatePlace(place);
  const now = new Date().toISOString();
  try {
    const point = object(await getJson(`https://api.weather.gov/points/${place.latitude.toFixed(4)},${place.longitude.toFixed(4)}`, signal));
    if (!object(point.properties).forecastOffice) throw new Error('NWS point coverage could not be established.');
  } catch (error) {
    if (error instanceof Error && error.message.includes('HTTP 404')) return { place: { ...place }, source: 'U.S. National Weather Service', sourceUrl: SOURCES.alerts, kind: 'official', fetchedAt: now, validAt: now, status: 'out-of-coverage', alerts: [], limitation: 'NWS point coverage is unavailable here. Use the local official warning authority. No safety conclusion can be drawn.' };
    throw error;
  }
  const data = object(await getJson(`https://api.weather.gov/alerts/active?${new URLSearchParams({ point: `${place.latitude},${place.longitude}` })}`, signal));
  if (!Array.isArray(data.features)) throw new Error('Official alert coverage is unavailable.');
  const alerts = data.features.flatMap((value): OfficialAlert[] => {
    const row = object(value), p = object(row.properties); const expiresAt = safeText(p.ends, safeText(p.expires));
    if (expiresAt && Date.parse(expiresAt) < Date.now()) return [];
    return [{ id: safeText(p.id, safeText(row.id)), title: safeText(p.headline, safeText(p.event, 'Official weather alert')), severity: safeText(p.severity, 'Unknown'), urgency: safeText(p.urgency, 'Unknown'), description: safeText(p.description), instruction: safeText(p.instruction, 'Read the issuing authority’s full instructions.'), startsAt: safeText(p.onset, safeText(p.effective)), expiresAt, sourceUrl: typeof p['@id'] === 'string' && p['@id'].startsWith('https://api.weather.gov/') ? p['@id'] : 'https://www.weather.gov/' }];
  });
  return { place: { ...place }, source: 'U.S. National Weather Service', sourceUrl: SOURCES.alerts, kind: 'official', fetchedAt: now, validAt: safeText(data.updated, now), status: 'available', alerts, limitation: 'U.S. NWS coverage only. No returned alerts does not establish safe conditions or cover every local hazard. Delivery can be delayed.' };
}
export function validateHistoryDates(startDate: string, endDate: string, now = Date.now()): void {
  const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s + 'T00:00:00Z').toISOString().slice(0, 10) === s;
  if (!validDate(startDate) || !validDate(endDate)) throw new Error('Enter valid ISO calendar dates.');
  const start = Date.parse(startDate), end = Date.parse(endDate);
  if (start > end || end - start > 366 * 86400000 || start < Date.UTC(1940, 0, 1)) throw new Error('Select an ordered historical period of up to 367 days since 1940.');
  if (end > now - 7 * 86400000) throw new Error('Select an end date at least seven days ago for the archive, not the forecast.');
}
export async function fetchHistory(place: Place, startDate: string, endDate: string, signal?: AbortSignal): Promise<HistorySnapshot> {
  validatePlace(place); validateHistoryDates(startDate, endDate);
  const params = new URLSearchParams({ latitude: String(place.latitude), longitude: String(place.longitude), start_date: startDate, end_date: endDate, timezone: 'auto', models: 'era5', daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max', temperature_unit: 'celsius', wind_speed_unit: 'kmh' });
  const data = object(await getJson(`https://archive-api.open-meteo.com/v1/archive?${params}`, signal)), daily = object(data.daily);
  const days = list(daily.time).map((time, i): HistoricalDay => ({ date: safeText(time), highC: numberOrNull(list(daily.temperature_2m_max)[i], -100, 70), lowC: numberOrNull(list(daily.temperature_2m_min)[i], -100, 70), rainMm: numberOrNull(list(daily.precipitation_sum)[i], 0, 1000), windKph: numberOrNull(list(daily.wind_speed_10m_max)[i], 0, 500) }));
  if (!days.length) throw new Error('No historical samples returned.');
  const uniqueDates = new Set(days.map(d => d.date));
  if (uniqueDates.size !== days.length || days.some(d => !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.date < startDate || d.date > endDate)) throw new Error('Historical response has duplicate or out-of-period dates.');
  return { place: { ...place }, timezone: safeText(data.timezone, 'UTC'), source: 'ERA5 reanalysis via Open-Meteo', sourceUrl: SOURCES.history, kind: 'historical', fetchedAt: new Date().toISOString(), validAt: endDate + 'T00:00:00Z', startDate, endDate, days, limitation: 'Historical modeled reanalysis, not an observation at your route. Past conditions do not predict a specific day, crime, illness, pollution clearance, or personal safety.' };
}
export function summarizeHistory(history: HistorySnapshot): HistorySummary {
  const usable = history.days.filter(d => finite(d.highC) && finite(d.lowC));
  const expectedDays = Math.max(0, Math.round((Date.parse(history.endDate) - Date.parse(history.startDate)) / 86400000) + 1);
  const average = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const winds = history.days.flatMap(d => finite(d.windKph) ? [d.windKph] : []);
  return { sampleDays: usable.length, expectedDays, coveragePct: expectedDays ? Math.min(100, Math.round(usable.length / expectedDays * 100)) : 0, meanHighC: average(usable.map(d => d.highC as number)), meanLowC: average(usable.map(d => d.lowC as number)), wetDays: history.days.filter(d => finite(d.rainMm) && d.rainMm > 0.1).length, rainSampleDays: history.days.filter(d => finite(d.rainMm)).length, maximumWindKph: winds.length ? Math.max(...winds) : null, label: 'Historical context · not a forecast', caveat: history.limitation };
}

export type WaterInput = {
  distanceMiles: number; paceMph: number; breaksHours: number;
  rateLowLph: number; rateHighLph: number; reserveL: number; bottleL: number;
  fluidRestriction: 'no' | 'yes' | 'unsure'; rateBasis: 'example' | 'calibrated' | 'chosen';
  refillStatus?: 'none' | 'verified' | 'closed' | 'contaminated' | 'unverified'; refillAtMile?: number;
};
export type WaterPlan = {
  status: 'ready' | 'restricted' | 'needs-input'; durationHours: number | null;
  minLiters: number | null; maxLiters: number | null; carryLowLiters: number | null; carryHighLiters: number | null;
  capacityLowLiters: number | null; capacityHighLiters: number | null;
  waterWeightKg: number | null; bottles: number | null; assumptions: string[]; warnings: string[];
};
export const DEMO_WATER_INPUT: WaterInput = { distanceMiles: 10.7, paceMph: 2, breaksHours: 0.65, rateLowLph: 0.5, rateHighLph: 0.7, reserveL: 0.75, bottleL: 1, fluidRestriction: 'no', rateBasis: 'example', refillStatus: 'none' };
export function planWater(input: WaterInput): WaterPlan {
  const result: WaterPlan = { status: 'needs-input', durationHours: null, minLiters: null, maxLiters: null, carryLowLiters: null, carryHighLiters: null, capacityLowLiters: null, capacityHighLiters: null, waterWeightKg: null, bottles: null, assumptions: [], warnings: ['Packing quantity is availability, not an instruction to drink it all.'] };
  const rules: [unknown, number, number, string][] = [[input.distanceMiles, 0.1, 200, 'Distance'], [input.paceMph, 0.1, 15, 'Pace'], [input.breaksHours, 0, 48, 'Break duration'], [input.rateLowLph, 0.1, 2, 'Lower planning rate'], [input.rateHighLph, 0.1, 2, 'Upper planning rate'], [input.reserveL, 0, 20, 'Reserve'], [input.bottleL, 0.05, 10, 'Bottle capacity']];
  for (const [value, min, max, label] of rules) if (!finite(value, min, max)) result.warnings.push(`${label} is missing or outside the calculator’s supported range.`);
  if (input.rateLowLph > input.rateHighLph) result.warnings.push('Lower planning rate must not exceed upper planning rate.');
  if (!['example', 'calibrated', 'chosen'].includes(input.rateBasis)) result.warnings.push('Select the evidence basis for the planning range.');
  if (!['no', 'yes', 'unsure'].includes(input.fluidRestriction)) result.warnings.push('Choose a fluid-plan status.');
  if (result.warnings.length > 1) return result;
  result.durationHours = input.distanceMiles / input.paceMph + input.breaksHours;
  if (input.fluidRestriction !== 'no') {
    result.status = 'restricted'; result.warnings.push('Follow your clinician-directed fluid plan. Automatic quantities are paused when a restriction is present or uncertain. Plan cooling, rest, water access, and a suitable route with your care team.'); return result;
  }
  const firstLegMiles = input.refillStatus === 'verified' ? input.refillAtMile : input.distanceMiles;
  if (input.refillStatus === 'verified' && (!finite(firstLegMiles, 0.01, input.distanceMiles - 0.01))) {
    result.warnings.push('An accepted refill needs a valid distance along the route.'); return result;
  }
  const firstLeg = firstLegMiles as number;
  const firstLegHours = result.durationHours * firstLeg / input.distanceMiles;
  const longestLegHours = input.refillStatus === 'verified' ? result.durationHours * Math.max(firstLeg, input.distanceMiles - firstLeg) / input.distanceMiles : result.durationHours;
  result.status = 'ready';
  result.minLiters = result.durationHours * input.rateLowLph + input.reserveL;
  result.maxLiters = result.durationHours * input.rateHighLph + input.reserveL;
  result.carryLowLiters = firstLegHours * input.rateLowLph + input.reserveL;
  result.carryHighLiters = firstLegHours * input.rateHighLph + input.reserveL;
  result.capacityLowLiters = longestLegHours * input.rateLowLph + input.reserveL;
  result.capacityHighLiters = longestLegHours * input.rateHighLph + input.reserveL;
  result.waterWeightKg = result.carryHighLiters;
  result.bottles = Math.ceil(result.capacityHighLiters / input.bottleL);
  result.assumptions = [
    `${input.distanceMiles} mi ÷ ${input.paceMph} mph + ${input.breaksHours} h breaks = ${result.durationHours.toFixed(2)} h. Terrain and stops must be reflected in your inputs.`,
    `${input.rateLowLph}–${input.rateHighLph} L/h is ${input.rateBasis === 'example' ? 'a hypothetical demonstration range, not a personal recommendation' : input.rateBasis === 'calibrated' ? 'your entered comparable-outing calibration; the app has not independently verified it' : 'your selected packing assumption, not a measured fluid requirement'}.`,
    `${input.reserveL} L reserve is counted once. For refill legs, breaks are allocated in proportion to distance.`,
    'Water mass is approximately 1 kg per liter; container weight is additional. Bottle count covers the longest leg.',
  ];
  if (input.refillStatus === 'verified') result.assumptions.push('Refill accepted solely on your confirmation. Check opening, access, potability and current advisories before departure.');
  else result.assumptions.push('No refill is deducted; carry availability for the whole route.');
  if (input.refillStatus === 'closed' || input.refillStatus === 'contaminated') result.warnings.push('Refill excluded because it is closed or affected by contamination. Reassess route length and carrying load.');
  if (input.refillStatus === 'unverified') result.warnings.push('Unverified refill excluded; a map marker does not establish potability.');
  result.warnings.push('Weather, body size, and distance alone cannot determine an exact individual intake. Compare with a shorter route, cooler start, and reliable water access.');
  return result;
}
export function calibratedSweatRate(preKg: number, postKg: number, fluidL: number, urineL: number, durationHours: number): number {
  if (![preKg, postKg].every(v => finite(v, 20, 350)) || !finite(fluidL, 0, 30) || !finite(urineL, 0, 30) || !finite(durationHours, 0.1, 24)) throw new Error('Check measurement units and ranges.');
  const loss = preKg - postKg + fluidL - urineL;
  const rate = loss / durationHours;
  if (loss < 0 || rate > 3) throw new Error('Measurements are inconsistent or outside the supported calibration range.');
  return rate;
}

export type Activity = 'walk' | 'hike' | 'run' | 'commute' | 'water' | 'beach';
export type GearItem = { id: string; name: string; reason: string; category: 'wear' | 'carry' | 'check' };
export function planGear(weather: WeatherSnapshot, activity: Activity = 'walk', durationHours = 2): GearItem[] {
  const duration = finite(durationHours, 0.1, 48) ? durationHours : 2;
  const future = weather.hours.filter(h => Date.parse(h.time) >= Date.parse(weather.validAt) && Date.parse(h.time) < Date.parse(weather.validAt) + duration * 3600000);
  const c = weather.current, minTemp = Math.min(c.feelsLikeC, ...future.map(h => h.feelsLikeC));
  const rain = Math.max(c.precipMm > 0 ? 100 : 0, ...future.map(h => h.rainChance ?? 0));
  const gust = Math.max(c.gustKph, ...future.map(h => h.gustKph));
  const uv = Math.max(c.uv ?? 0, ...future.map(h => h.uv ?? 0));
  const gear: GearItem[] = [];
  const add = (id: string, name: string, reason: string, category: GearItem['category'] = 'carry') => gear.push({ id, name, reason, category });
  if (minTemp <= 5) add('coat', 'Warm coat, hat & gloves', 'Cool apparent temperatures during this outing; adjust layers to exertion and rest stops.', 'wear');
  else if (minTemp <= 15) add('layer', 'Light insulating layer', 'A removable layer helps with the cooler part of your outing.', 'wear');
  else add('breathable', 'Light, breathable layers', 'Adjust clothing and shade to comfort; avoid trapping heat during exertion.', 'wear');
  if (rain >= 30) {
    add('shell', 'Rain shell & dry essentials', 'Rain is possible in the selected forecast interval. Keep a dry layer protected.');
    if (gust < 30 && ['walk', 'commute'].includes(activity)) add('umbrella', 'Optional umbrella', 'Forecast gusts are modest; keep hands free where needed. An umbrella is not lightning shelter.');
    else add('umbrella-caution', 'Prefer hands-free rain protection', 'Wind or activity may make an umbrella impractical.');
  }
  if (uv >= 3 || c.isDay) add('sun', 'UV-rated sunglasses, hat & skin coverage', 'Use UV400 / 100% UVA–UVB eyewear, shade, and label-directed broad-spectrum SPF 30+ protection. Dark lenses alone do not prove UV protection.', 'wear');
  const shoe = activity === 'hike' ? 'Trail-appropriate shoes & spare socks' : activity === 'water' ? 'Activity-appropriate water footwear' : 'Comfortable, well-fitting footwear';
  add('footwear', shoe, 'Match tread and fit to the actual surface. Check for hot spots; a weather app cannot verify shoe fit.', 'wear');
  add('water', 'Drinking water & route plan', 'Confirm time outside, carrying capacity, and water access; use the separate packing calculator.');
  add('phone', 'Charged phone, power bank & cable', 'Use compatible battery-saving settings; preserve glucose-device, hearing-device and other essential alerts.');
  if (activity === 'hike' || duration >= 3) {
    add('navigation', 'Offline map, compass & whistle', 'Confirm downloads and position accuracy; a compass bearing does not establish a traversable route.');
    add('essentials', 'Food, first aid & emergency shelter', 'Choose supplies appropriate for remoteness, conditions and your personal plan.');
  }
  if (future.some(h => !h.isDay) || !c.isDay || duration >= 4) add('visibility', 'Headlamp & reflective gear', 'Prepare for a delayed return; the phone flashlight should not be your only light.');
  if (activity === 'water') add('lifejacket', 'Wear a fitted, approved life jacket', 'Check water temperature, wind, currents, and your craft. Carrying a life jacket is not the same as wearing it.', 'wear');
  if (activity === 'water' || activity === 'beach') add('coast', 'Check official surf & water advisories', 'Sneaker waves, rip currents, tides and pollution are different hazards; calm-looking water is not a clearance.', 'check');
  if ([95, 96, 99].includes(c.code) || future.some(h => [95, 96, 99].includes(h.code))) add('lightning', 'Change plans for thunderstorm risk', 'Seek a substantial building or enclosed hard-topped vehicle. Neither an umbrella nor a tent is adequate lightning shelter.', 'check');
  if (weatherFreshness(weather) !== 'current' && weather.kind !== 'demo') add('freshness', 'Refresh conditions before departure', 'This forecast is stale or its timestamp is unknown.', 'check');
  return gear;
}
export type SunWindow = { start: string; end: string; score: number; confidence: 'low' | 'medium'; reasons: string[]; cautions: string[] };
export function rankSunWindows(weather: WeatherSnapshot, durationMinutes = 60, now = Date.now()): SunWindow[] {
  if (!finite(durationMinutes, 20, 180) || !finite(now)) return [];
  const slots = Math.ceil(durationMinutes / 60), result: SunWindow[] = [];
  const hours = weather.hours.filter(h => Date.parse(h.time) >= now);
  for (let i = 0; i <= hours.length - slots; i++) {
    const group = hours.slice(i, i + slots), first = group[0]; if (!first) continue;
    if (group.some((h, j) => !h.isDay || [95, 96, 99].includes(h.code) || Date.parse(h.time) !== Date.parse(first.time) + j * 3600000)) continue;
    const endTime = Date.parse(first.time) + durationMinutes * 60000;
    const solarDay = weather.days.find(d => Date.parse(d.sunrise) <= Date.parse(first.time) && Date.parse(d.sunset) >= Date.parse(first.time));
    if (solarDay && Date.parse(solarDay.sunset) < endTime) continue;
    const missing = group.some(h => h.cloudPct === null || h.rainChance === null) || !solarDay;
    // Transparent comfort heuristic; this is NOT a probability or safety score.
    const score = Math.round(group.reduce((n, h) => n + Math.max(0, 100 - (h.cloudPct ?? 75) * 0.5 - (h.rainChance ?? 50) * 0.4 - Math.min(20, h.precipMm * 10) - ([45, 48].includes(h.code) ? 20 : 0)), 0) / group.length);
    if (score < 35) continue;
    const maxUv = Math.max(...group.map(h => h.uv ?? 0));
    const stale = weatherFreshness(weather, now) !== 'current';
    result.push({ start: first.time, end: new Date(Date.parse(first.time) + durationMinutes * 60000).toISOString(), score, confidence: missing || stale || weather.kind === 'demo' ? 'low' : 'medium', reasons: ['Daylight forecast interval', 'Ranked from cloud cover, rain and fog; not a safety probability.', `Hourly forecast resolution; ${durationMinutes}-minute boundaries are planning estimates.`], cautions: [maxUv >= 3 ? 'UV protection advisable.' : 'UV still requires attention; exposure differs by person.', ...(missing ? ['Some forecast fields are missing.'] : []), ...(stale ? ['Forecast freshness requires review.'] : []), ...(weather.kind === 'demo' ? ['Illustrative demo only.'] : [])] });
  }
  const selected: SunWindow[] = [];
  for (const window of result.sort((a, b) => b.score - a.score || Date.parse(a.start) - Date.parse(b.start))) {
    if (!selected.some(other => Date.parse(window.start) < Date.parse(other.end) && Date.parse(window.end) > Date.parse(other.start))) selected.push(window);
    if (selected.length >= 4) break;
  }
  return selected;
}

export type HealthSymptom = 'dizziness' | 'balance' | 'headache' | 'oneSidedWeakness' | 'visionChange' | 'speechTrouble' | 'chestPain' | 'breathlessness' | 'fainted' | 'confusion' | 'darkUrine' | 'colaUrine' | 'musclePain';
export const HEALTH_SYMPTOMS: { id: HealthSymptom; label: string }[] = [
  { id: 'dizziness', label: 'Dizziness / lightheadedness' }, { id: 'balance', label: 'New balance or walking difficulty' },
  { id: 'headache', label: 'Severe or unusual headache' }, { id: 'oneSidedWeakness', label: 'One-sided weakness or numbness' },
  { id: 'visionChange', label: 'New vision change' }, { id: 'speechTrouble', label: 'Trouble speaking' },
  { id: 'chestPain', label: 'Chest pain' }, { id: 'breathlessness', label: 'Severe breathing difficulty' },
  { id: 'fainted', label: 'Fainted / lost consciousness' }, { id: 'confusion', label: 'New confusion' },
  { id: 'darkUrine', label: 'Darker urine' }, { id: 'colaUrine', label: 'Tea- or cola-colored urine' }, { id: 'musclePain', label: 'Marked muscle pain / weakness' },
];
export type HealthInput = { symptoms: HealthSymptom[]; suddenOnset?: boolean; systolic?: number; diastolic?: number; glucoseMgDl?: number; adult?: boolean; pregnant?: boolean; canSwallow?: boolean };
export type HealthAdvice = { severity: 'emergency' | 'urgent' | 'caution' | 'info'; title: string; actions: string[]; sources: string[]; errors: string[]; disclaimer: string };
export function assessHealth(input: HealthInput): HealthAdvice {
  const symptoms = Array.isArray(input.symptoms) ? input.symptoms : [];
  const has = (s: HealthSymptom) => symptoms.includes(s);
  const result: HealthAdvice = { severity: 'info', title: 'A check-in cannot establish that you are well or safe to go', actions: ['Use measured readings and your care plan. Seek help for new, worsening or concerning symptoms.'], sources: [], errors: [], disclaimer: 'Educational decision support, not a diagnosis, fitness clearance, medical-device alarm or substitute for professional care. No automated emergency contact is made.' };
  if (input.systolic !== undefined && !finite(input.systolic, 40, 300)) result.errors.push('Check systolic pressure and mmHg units.');
  if (input.diastolic !== undefined && !finite(input.diastolic, 20, 200)) result.errors.push('Check diastolic pressure and mmHg units.');
  if ((input.systolic === undefined) !== (input.diastolic === undefined)) result.errors.push('Enter both blood-pressure values for a paired reading.');
  if (finite(input.systolic) && finite(input.diastolic) && input.systolic <= input.diastolic) result.errors.push('Systolic pressure should exceed diastolic pressure; check the reading.');
  if (input.glucoseMgDl !== undefined && !finite(input.glucoseMgDl, 10, 1000)) result.errors.push('Check glucose measurement and mg/dL units.');
  const stroke = has('oneSidedWeakness') || has('speechTrouble') || has('confusion') || (input.suddenOnset && ['dizziness', 'balance', 'visionChange', 'headache'].some(s => has(s as HealthSymptom)));
  const acute = has('chestPain') || has('breathlessness') || has('fainted');
  // Preserve emergency clues even when a value is outside device/calculator bounds.
  const severeGlucose = finite(input.glucoseMgDl, 0) && input.glucoseMgDl < 55;
  const measuredLow = finite(input.glucoseMgDl, 0) && input.glucoseMgDl < 70;
  const adultEligible = input.adult !== false && input.pregnant !== true;
  // The UI's pregnant flag also covers recent postpartum. Adult crisis thresholds do not apply to this group.
  const pregnancyHighPressure = input.pregnant === true && ((finite(input.systolic, 0) && input.systolic >= 160) || (finite(input.diastolic, 0) && input.diastolic >= 110));
  const pregnancyAction = 'Seek urgent medical assessment now. Contact your maternity care team immediately; if you cannot reach them promptly or have severe symptoms, call emergency services. Do not wait hours for another reading or change medication on this app’s advice.';
  const highPressure = (finite(input.systolic, 0) && input.systolic > 180) || (finite(input.diastolic, 0) && input.diastolic > 120);
  const highPressureEmergency = highPressure && (has('visionChange') || has('oneSidedWeakness') || has('speechTrouble') || has('headache'));
  if (stroke || acute || highPressureEmergency || (measuredLow && input.canSwallow === false)) {
    result.severity = 'emergency'; result.title = 'Seek emergency help now';
    result.actions = ['Call your local emergency number (911 in the U.S.). Do not drive yourself.', 'Stop the activity and get help from someone nearby. Do not wait for another reading or finish this questionnaire.', ...(stroke ? ['Sudden new balance, walking, speech, vision or one-sided symptoms can be signs of stroke, even if they improve. Note when symptoms began.'] : []), ...(input.canSwallow === false ? ['Do not give food or drink to someone who is unconscious or cannot safely swallow. Follow prescribed rescue instructions and emergency-dispatch guidance.'] : [])];
    result.sources = [SOURCES.stroke, ...(highPressureEmergency ? [SOURCES.bloodPressure] : []), ...(measuredLow ? [SOURCES.glucose] : [])]; return result;
  }
  if (severeGlucose) {
    result.severity = 'urgent'; result.title = 'Very low measured glucose needs immediate attention';
    result.actions = [...(result.errors.length ? ['The entry may be outside the device range or entered incorrectly; verify immediately with your device and personal plan without delaying help for symptoms.'] : []), 'Stop activity and follow your prescribed low-glucose plan immediately. Have someone stay with you.', 'If you cannot safely swallow, become confused, faint or need assistance, call emergency services. Use prescribed rescue medication only according to its instructions.', 'Do not drive. A glucose device’s own alarms and clinician plan take precedence.', ...(pregnancyHighPressure ? [pregnancyAction] : [])]; result.sources = [SOURCES.glucose, ...(pregnancyHighPressure ? [SOURCES.pregnancyPressure] : [])]; return result;
  }
  if (pregnancyHighPressure) {
    result.severity = 'urgent'; result.title = 'Severely elevated pressure during pregnancy or postpartum';
    result.actions = [pregnancyAction, 'The entered pressure meets a severe pregnancy/postpartum warning threshold. A symptom-free check-in does not rule out an urgent problem.', ...(measuredLow ? ['The entered glucose is also low. Stop activity and follow your pregnancy-specific low-glucose plan now; get help if you cannot treat it safely.'] : [])];
    result.sources = [SOURCES.pregnancyPressure, ...(measuredLow ? [SOURCES.glucose] : [])]; return result;
  }
  if (highPressure) {
    if (!adultEligible) { result.severity = 'urgent'; result.title = 'Very high entered pressure needs prompt professional assessment'; result.actions = ['Check the measurement and contact your care team promptly. This general adult classifier is not designed for children or pregnancy; do not use its thresholds to rule out urgent problems.', 'Emergency symptoms require emergency services; do not delay for repeated measurements.']; result.sources = [SOURCES.bloodPressure]; return result; }
    if (has('visionChange') || has('oneSidedWeakness') || has('speechTrouble')) { result.severity = 'emergency'; result.title = 'Very high pressure with concerning symptoms'; result.actions = ['Call emergency services now. Do not wait for a repeat reading or drive yourself.']; }
    else { result.severity = 'urgent'; result.title = 'Very high entered blood pressure'; result.actions = [...(result.errors.length ? ['Some entered values need verification. An extreme entry must not be dismissed as harmless; check the cuff reading and units promptly.'] : []), 'If you have no emergency symptoms, wait at least one minute and measure again with a suitable cuff.', 'If the reading remains above 180 systolic or above 120 diastolic, contact a healthcare professional immediately.', 'If chest pain, breathing difficulty, weakness, vision or speech change occurs, call emergency services. Do not change medication on this app’s advice.']; }
    result.sources = [SOURCES.bloodPressure]; return result;
  }
  if (has('colaUrine') && has('musclePain')) { result.severity = 'urgent'; result.title = 'Obtain prompt medical assessment'; result.actions = ['Stop exercise. Tea- or cola-colored urine with marked muscle pain or weakness needs urgent assessment; do not treat it as a routine hydration reminder.']; result.sources = ['https://www.cdc.gov/niosh/heat-stress/about/illnesses.html']; return result; }
  if (measuredLow) { result.severity = 'urgent'; result.title = 'Low measured glucose'; result.actions = ['Stop activity and follow your personal low-glucose plan now.', adultEligible ? 'For many adults able to swallow, CDC describes 15 grams of fast-acting carbohydrate and rechecking in 15 minutes. Individual plans can differ.' : 'Use the child-specific or pregnancy-specific care plan and contact the caregiver or healthcare team. Adult carbohydrate amounts must not be automatically applied.', 'If symptoms worsen or you cannot treat the low safely, seek emergency help. Do not drive.']; result.sources = [SOURCES.glucose]; return result; }
  const elevatedAdultPressure = adultEligible && ((finite(input.systolic, 40, 300) && input.systolic >= 130) || (finite(input.diastolic, 20, 200) && input.diastolic >= 80));
  if (symptoms.length || result.errors.length || !adultEligible || elevatedAdultPressure) {
    result.severity = 'caution'; result.title = 'Pause and assess how you feel'; result.actions = [];
    if (has('dizziness') || has('balance')) result.actions.push('Sit or lie somewhere safe. Avoid driving, ladders, water activities and unsupported balance tests while dizzy or unsteady. New or persistent symptoms need clinical assessment.');
    if (has('darkUrine')) result.actions.push('Darker urine can be a hydration clue, but foods, vitamins and medicines can change color. Follow any prescribed fluid limit; urine color alone cannot diagnose dehydration.');
    if (!adultEligible) result.actions.push('This general adult blood-pressure decision support is not designed for children or pregnancy. Use the appropriate professional care plan.');
    if (elevatedAdultPressure) result.actions.push('The entered pressure is above the usual adult range. Repeat with correct cuff technique, record readings, and arrange clinician review if elevated readings persist. A single reading is not a diagnosis; do not change medication on this app’s advice.');
    result.actions.push('If symptoms started suddenly, become severe, or include neurological change, chest pain or breathing difficulty, seek emergency help.');
    result.sources = [SOURCES.stroke, SOURCES.bloodPressure];
  }
  return result;
}
export const healthCheckIn = assessHealth;

export type GuideContext = { weather?: WeatherSnapshot | null; water?: WaterPlan | null; air?: AirQualitySnapshot | null; alerts?: AlertSnapshot | null };
export type GuideAnswer = { answer: string; actions: string[]; sources: string[]; mode: 'local'; limitations: string[] };
function guideFromQuestion(question: string, context: GuideContext): GuideAnswer {
  const q = question.toLowerCase().slice(0, 4000);
  const base: GuideAnswer = { answer: '', actions: [], sources: [], mode: 'local', limitations: ['Local rule-based guide. This reply does not use a generative AI model or independently retrieve live information.'] };
  if (/\b(insulin|dose|diagnos|blood pressure|dizz|balance|glucose|chest pain)\w*/.test(q)) { base.answer = 'Use the Health check-in for measured readings and symptom red flags. I cannot diagnose a condition or choose a medication dose.'; base.actions = ['For sudden neurological symptoms, chest pain, severe breathing difficulty, or collapse, call local emergency services and do not drive.', 'Follow your clinician’s plan and preserve device alarms.']; base.sources = [SOURCES.stroke, SOURCES.bloodPressure]; return base; }
  if (/crime|criminal|safe route|traffic/.test(q)) { base.answer = 'I cannot predict individual victimization or certify a route as safe. Traffic and public-safety feeds are not connected in this build.'; base.actions = ['Check official transport and local public-safety notices.', 'Historical reported incidents need dates, reporting coverage, and context; they are not a current threat detector.', 'Stay aware at crossings; a phone cannot reliably detect an approaching train through vibration.']; return base; }
  if (/water|hydrat|drink|bottle/.test(q)) {
    if (context.water?.status === 'ready') base.answer = `Under your entered packing assumptions, initial water availability is ${context.water.carryLowLiters?.toFixed(2)}–${context.water.carryHighLiters?.toFixed(2)} liters. This is not a prescribed intake.`;
    else base.answer = context.water?.status === 'restricted' ? 'Your clinician-directed fluid plan takes priority. Automatic packing quantities are paused while a fluid restriction is present or uncertain.' : 'Open Plan and confirm distance, pace, breaks, applicable planning-rate range, refill access, and fluid-plan status before calculating water to carry.';
    base.actions = ['Check water advisories and access before counting a refill.', 'Use a shorter route or cooler start if carrying needs are impractical.']; base.sources = [SOURCES.water, SOURCES.waterAdvisories]; return base;
  }
  if (/histor|past|predict|climat/.test(q)) { base.answer = 'History can add context when forecasts are unavailable, but it must remain labeled historical. Use the History view to retrieve a dated reanalysis sample.'; base.actions = ['Inspect sample dates, counts, coverage and source.', 'Never substitute a historical pattern for current medical readings, water clearance, surf warnings, or an individual crime prediction.']; base.sources = [SOURCES.history]; return base; }
  if (/ocean|wave|beach|pollut|river|life jacket/.test(q)) { base.answer = 'Check official surf, tide, water-contact and pollution advisories before a coastal or water outing. This guide cannot certify water safety or provide a sneaker-wave probability.'; base.actions = ['Wear an appropriate fitted life jacket for on-water activities.', 'Keep an escape route from the surf, and distinguish rip currents, sneaker waves and cold-water risk.', 'No advisory returned does not establish that water is safe or monitored.']; base.sources = ['https://www.weather.gov/safety/ripcurrent-waves', SOURCES.waterAdvisories]; return base; }
  if (context.weather) {
    const w = context.weather, prefix = w.kind === 'demo' ? 'In the illustrative demo' : `In the ${freshness(w.fetchedAt) === 'current' ? 'retrieved' : 'stale/unknown-age'} forecast`;
    base.answer = `${prefix} for ${w.place.label}: ${conditionLabel(w.current.code).toLowerCase()}, ${formatTemp(w.current.tempC)}F, feeling like ${formatTemp(w.current.feelsLikeC)}F. Check the timestamp and alerts before planning.`;
    base.actions = planGear(w).slice(0, 4).map(g => `${g.name}: ${g.reason}`); base.sources = [w.sourceUrl];
  } else { base.answer = 'Choose a location or explicitly open the demo to build a weather-aware plan. I will not invent conditions when a feed is unavailable.'; base.actions = ['Plan your time outside, layers, water access and communication.', 'Use official warnings and a backup plan.']; }
  return base;
}

/** Evidence and warning precedence applies to every topic, including early water/history replies. */
export function localGuide(question: string, context: GuideContext = {}, now = Date.now()): GuideAnswer {
  const base = guideFromQuestion(question, context), priority: string[] = [], warnings: string[] = [];
  const { weather, alerts, air } = context;
  if (weather?.kind === 'demo') warnings.push('Weather shown is illustrative demo data, not current conditions.');
  else if (weather && weatherFreshness(weather, now) !== 'current') warnings.push(`Weather evidence is stale or its timestamp is uncertain (retrieved ${weather.fetchedAt}; valid ${weather.validAt}). Refresh before using weather-based suggestions.`);
  if (!air) base.limitations.push('Air quality is unavailable in this reply.');
  else if (air.kind === 'demo') warnings.push('Air-quality evidence is demonstration data, not a current reading.');
  else if (freshness(air.fetchedAt, now, 90) !== 'current' || freshness(air.validAt, now, 90) !== 'current') warnings.push(`Air-quality evidence is stale or uncertain (valid ${air.validAt}); refresh the source before relying on it.`);
  if (!alerts) base.limitations.push('Official alert status is unavailable in this reply. Missing information is not an all-clear.');
  else if (alerts.status !== 'available') warnings.push('Official alerts are unavailable for this location or outside the connected feed’s coverage. Consult the relevant authority.');
  else if (alerts.kind === 'demo') warnings.push('Demonstration alerts do not establish the current official warning status.');
  else {
    const samePlace = !weather || (Math.abs(alerts.place.latitude - weather.place.latitude) < 0.02 && Math.abs(alerts.place.longitude - weather.place.longitude) < 0.02);
    const currentFeed = freshness(alerts.fetchedAt, now, 15) === 'current';
    if (!samePlace) warnings.push('The retrieved alert feed is for a different location. Refresh notices for the selected place.');
    else {
      if (!currentFeed) warnings.push(`Official alert retrieval is stale or uncertain (retrieved ${alerts.fetchedAt}). Refresh; warning status may have changed.`);
      for (const alert of alerts.alerts) {
        if (!['severe', 'extreme'].includes(alert.severity.toLowerCase())) continue;
        const starts = Date.parse(alert.startsAt), expires = Date.parse(alert.expiresAt);
        if (Number.isFinite(expires) && expires <= now) continue;
        // NWS onset is the expected hazard start, not when an issued warning first becomes effective.
        const upcoming = Number.isFinite(starts) && starts > now;
        const verifiedTime = Number.isFinite(starts) && Number.isFinite(expires) && Number.isFinite(now);
        const prefix = currentFeed && verifiedTime ? 'Official' : 'Previously retrieved; current status unverified';
        priority.push(`${prefix} ${upcoming ? 'upcoming ' : ''}${alert.severity.toLowerCase()} alert: ${alert.title}. ${alert.instruction || 'Read and follow the issuing authority’s full instructions now.'} ${upcoming ? `Expected hazard onset: ${alert.startsAt}. ` : ''}Source: ${alert.sourceUrl || alerts.sourceUrl}. Expires: ${Number.isFinite(expires) ? alert.expiresAt : 'not provided; verify with the issuer'}.`);
        base.sources.push(alert.sourceUrl || alerts.sourceUrl);
      }
    }
    base.limitations.push('Alert coverage and availability are limited. No alert returned does not establish safety.');
  }
  if (priority.length) base.answer = `${priority.join('\n\n')}\n\n${base.answer}`;
  base.actions = [...priority, ...warnings, ...base.actions];
  base.limitations = [...new Set([...warnings, ...base.limitations])];
  base.sources = [...new Set(base.sources)];
  return base;
}

/** Stable, visibly labeled test fixture. It is never silently substituted for failed live data. */
const demoBase = Date.parse('2026-12-23T16:00:00Z');
const demoHours: HourlyConditions[] = Array.from({ length: 48 }, (_, i) => {
  const localHour = (8 + i) % 24, daytime = localHour >= 8 && localHour < 17;
  const tempC = Math.round((7 + Math.sin((localHour - 7) / 24 * Math.PI * 2) * 7) * 10) / 10;
  return { time: new Date(demoBase + i * 3600000).toISOString(), tempC, feelsLikeC: tempC - 1, humidity: 68, windKph: 10 + i % 8, gustKph: 18 + i % 12, precipMm: i >= 20 && i < 25 ? 0.5 : 0, code: i >= 20 && i < 25 ? 61 : daytime ? 1 : 0, uv: daytime ? Math.max(0, 3 - Math.abs(localHour - 12) * 0.6) : 0, cloudPct: i >= 20 && i < 25 ? 85 : 20 + i % 20, isDay: daytime, pressureHpa: 1018, rainChance: i >= 20 && i < 25 ? 65 : 10 };
});
export const DEMO_WEATHER: WeatherSnapshot = {
  place: { ...DEFAULT_PLACE }, timezone: 'America/Los_Angeles', source: 'Illustrative Veyentra fixture', sourceUrl: SOURCES.weather, kind: 'demo', fetchedAt: new Date(demoBase).toISOString(), validAt: new Date(demoBase).toISOString(), current: { ...demoHours[0]! }, hours: demoHours,
  days: Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${23 + i}`, highC: 14 - i % 3, lowC: 4 + i % 2, code: i === 1 ? 61 : 1, rainChance: i === 1 ? 65 : 15, sunrise: new Date(Date.UTC(2026, 11, 23 + i, 15, 48)).toISOString(), sunset: new Date(Date.UTC(2026, 11, 24 + i, 0, 31)).toISOString(), uvMax: 3 })),
};

/** Guards persisted/cache input. A TypeScript cast is not validation of stored JSON. */
export function isWeatherSnapshot(value: unknown): value is WeatherSnapshot {
  try {
    const v = object(value), p = object(v.place), c = object(v.current);
    validatePlace({ latitude: p.latitude as number, longitude: p.longitude as number, label: p.label as string });
    if (!['forecast', 'demo'].includes(String(v.kind)) || typeof v.timezone !== 'string' || !Number.isFinite(Date.parse(String(v.fetchedAt))) || !Number.isFinite(Date.parse(String(v.validAt))) || !Array.isArray(v.hours) || !Array.isArray(v.days) || v.hours.length < 1 || v.hours.length > 800 || v.days.length < 1 || v.days.length > 16) return false;
    new Intl.DateTimeFormat('en-US', { timeZone: v.timezone }).format();
    const validCondition = (r: Record<string, unknown>) => Number.isFinite(Date.parse(String(r.time))) && finite(r.tempC, -100, 70) && finite(r.feelsLikeC, -120, 100) && finite(r.humidity, 0, 100) && finite(r.windKph, 0, 500) && finite(r.gustKph, 0, 500) && finite(r.precipMm, 0, 1000) && finite(r.pressureHpa, 750, 1150) && finite(r.code, 0, 99) && typeof r.isDay === 'boolean' && (r.uv === null || finite(r.uv, 0, 40)) && (r.cloudPct === null || finite(r.cloudPct, 0, 100));
    if (!validCondition(c) || !v.hours.every(h => { const r = object(h); return validCondition(r) && (r.rainChance === null || finite(r.rainChance, 0, 100)); })) return false;
    if (!v.days.every(d => { const r = object(d); return typeof r.date === 'string' && finite(r.highC, -100, 70) && finite(r.lowC, -100, 70) && typeof r.sunrise === 'string' && typeof r.sunset === 'string' && finite(r.code, 0, 99); })) return false;
    return typeof v.source === 'string' && typeof v.sourceUrl === 'string' && /^https:\/\//.test(v.sourceUrl);
  } catch { return false; }
}
export function weatherFreshness(weather: WeatherSnapshot, now = Date.now()): 'current' | 'stale' | 'unknown' {
  if (weather.kind === 'demo') return 'unknown';
  const retrieved = freshness(weather.fetchedAt, now), valid = freshness(weather.validAt, now);
  if (retrieved === 'unknown' || valid === 'unknown') return 'unknown';
  return retrieved === 'stale' || valid === 'stale' ? 'stale' : 'current';
}
