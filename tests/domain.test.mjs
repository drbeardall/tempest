import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMO_WEATHER, DEMO_WATER_INPUT, DEFAULT_PLACE, planWater, calibratedSweatRate,
  planGear, rankSunWindows, assessHealth, freshness, formatTemp, formatTime,
  aqiCategory, validatePlace, validateHistoryDates, summarizeHistory,
  normalizeWeather, fetchWeather, fetchAirQuality, fetchNwsAlerts, fetchHistory,
  searchPlaces, localGuide, isWeatherSnapshot, weatherFreshness,
} from '../core/index.ts';

const clone = value => structuredClone(value);
const close = (a, b) => assert.ok(Math.abs(a - b) < 0.00001, `${a} != ${b}`);
const now = Date.parse(DEMO_WEATHER.validAt);

const officialAlertFixture = () => ({
  place: { ...DEFAULT_PLACE }, status: 'available', source: 'NWS', sourceUrl: 'https://api.weather.gov/alerts', kind: 'official',
  fetchedAt: new Date(now).toISOString(), validAt: new Date(now).toISOString(), limitation: 'Coverage is limited.',
  alerts: [{ id: 'notice-1', title: 'Flood Warning', severity: 'Severe', urgency: 'Immediate', description: 'Flooding reported.', instruction: 'Move to higher ground. Do not cross floodwater.', startsAt: new Date(now - 60000).toISOString(), expiresAt: new Date(now + 3600000).toISOString(), sourceUrl: 'https://weather.gov/notice-1' }],
});
test('all local-guide topic branches retain active severe warning instructions and provenance', () => {
  const alerts = officialAlertFixture();
  for (const question of ['How much water to carry?', 'Use historical weather', 'Ocean outing', 'Choose my outfit', 'Traffic today', 'Blood pressure question']) {
    const answer = localGuide(question, { alerts }, now);
    assert.match(answer.answer, /^Official severe alert: Flood Warning/);
    assert.match(answer.actions[0], /Move to higher ground/);
    assert.match(answer.actions[0], /Expires: 2026-12-23T17:00:00.000Z/);
    assert.ok(answer.sources.includes('https://weather.gov/notice-1'));
  }
});
test('stale severe notices retain instructions with explicit unverified current status', () => {
  const alerts = officialAlertFixture(); alerts.fetchedAt = new Date(now - 16 * 60000).toISOString();
  const answer = localGuide('Water plan', { alerts }, now);
  assert.match(answer.answer, /^Previously retrieved; current status unverified severe alert/);
  assert.match(answer.limitations.join(' '), /Official alert retrieval is stale/);
});
test('expired severe notices are not presented as current', () => {
  const alerts = officialAlertFixture(); alerts.alerts[0].expiresAt = new Date(now).toISOString();
  const answer = localGuide('historical context', { alerts }, now);
  assert.ok(!answer.answer.includes('Official severe alert'));
  assert.match(answer.limitations.join(' '), /does not establish safety/);
});
test('future hazard onset does not erase an already-issued severe warning', () => {
  const alerts = officialAlertFixture(); alerts.alerts[0].startsAt = new Date(now + 60000).toISOString();
  const answer = localGuide('water plan', { alerts }, now);
  assert.match(answer.answer, /^Official upcoming severe alert/);
  assert.match(answer.actions[0], /Expected hazard onset: 2026-12-23T16:01:00.000Z/);
  assert.match(answer.actions[0], /Move to higher ground/);
});
test('unknown severe-warning expiry retains instructions with unverified status', () => {
  const alerts = officialAlertFixture(); alerts.alerts[0].expiresAt = 'unknown';
  const answer = localGuide('historical context', { alerts }, now);
  assert.match(answer.answer, /current status unverified severe alert/);
  assert.match(answer.answer, /Expires: not provided; verify/);
  assert.match(answer.answer, /Move to higher ground/);
});
test('mismatched and demo notice evidence cannot masquerade as local official status', () => {
  const mismatch = officialAlertFixture(); mismatch.place.latitude += 1;
  const answer = localGuide('water', { alerts: mismatch, weather: DEMO_WEATHER }, now);
  assert.ok(!answer.answer.includes('Official severe alert'));
  assert.match(answer.limitations.join(' '), /different location/);
  const demo = officialAlertFixture(); demo.kind = 'demo';
  assert.ok(!localGuide('water', { alerts: demo }, now).answer.includes('Official severe alert'));
});
test('water and history topic replies retain stale weather/air evidence warnings', () => {
  const weather = clone(DEMO_WEATHER); weather.kind = 'forecast'; weather.validAt = new Date(now - 2 * 3600000).toISOString();
  const air = { place: DEFAULT_PLACE, source: 'CAMS', sourceUrl: 'https://open-meteo.com', kind: 'forecast', fetchedAt: weather.validAt, validAt: weather.validAt, aqi: 80, pm25: 20, ozone: null, category: 'Moderate', scale: 'US AQI', limitation: 'Modeled.' };
  for (const q of ['Water plan', 'historical sample']) {
    const answer = localGuide(q, { weather, air }, now);
    assert.match(answer.actions.join(' '), /Weather evidence is stale/);
    assert.match(answer.actions.join(' '), /Air-quality evidence is stale/);
    assert.match(answer.limitations.join(' '), /Missing information is not an all-clear/);
  }
});

test('10.7-mile fixture: 6 hours, 3.75–4.95 L, five 1 L bottles, availability not intake', () => {
  const r = planWater(DEMO_WATER_INPUT);
  assert.equal(r.status, 'ready'); close(r.durationHours, 6); close(r.minLiters, 3.75); close(r.maxLiters, 4.95);
  close(r.carryHighLiters, 4.95); assert.equal(r.bottles, 5);
  assert.match(r.assumptions.join(' '), /hypothetical demonstration/);
  assert.match(r.warnings.join(' '), /not an instruction to drink/);
});
test('refill closure recalculates initial carry; longest leg determines bottle capacity', () => {
  const open = planWater({ ...DEMO_WATER_INPUT, refillStatus: 'verified', refillAtMile: 3 });
  const closed = planWater({ ...DEMO_WATER_INPUT, refillStatus: 'contaminated', refillAtMile: 3 });
  assert.ok(open.carryHighLiters < closed.carryHighLiters);
  assert.ok(open.capacityHighLiters > open.carryHighLiters);
  close(closed.carryHighLiters, 4.95);
  assert.match(closed.warnings.join(' '), /excluded/);
});
test('unverified water is not deducted', () => {
  close(planWater({ ...DEMO_WATER_INPUT, refillStatus: 'unverified', refillAtMile: 5.35 }).carryHighLiters, 4.95);
});
test('invalid refills rejected rather than shortening route', () => {
  for (const refillAtMile of [-1, 0, 10.7, 20, NaN]) assert.equal(planWater({ ...DEMO_WATER_INPUT, refillStatus: 'verified', refillAtMile }).status, 'needs-input');
});
test('restrictions and uncertainty suppress automated quantities', () => {
  for (const fluidRestriction of ['yes', 'unsure']) {
    const r = planWater({ ...DEMO_WATER_INPUT, fluidRestriction });
    assert.equal(r.status, 'restricted'); assert.equal(r.maxLiters, null); assert.equal(r.bottles, null);
  }
});
test('NaN, infinity, zero pace and inverted intervals are not silently coerced', () => {
  for (const patch of [{ paceMph: 0 }, { paceMph: NaN }, { distanceMiles: Infinity }, { rateLowLph: 0.8, rateHighLph: 0.5 }, { bottleL: -1 }]) assert.equal(planWater({ ...DEMO_WATER_INPUT, ...patch }).status, 'needs-input');
});
test('pace and duration change arithmetic without arbitrary body-weight coefficients', () => {
  const short = planWater({ ...DEMO_WATER_INPUT, distanceMiles: 5 });
  assert.ok(short.maxLiters < planWater(DEMO_WATER_INPUT).maxLiters);
  close(calibratedSweatRate(80, 79.5, 0.5, 0, 2), 0.5);
  assert.throws(() => calibratedSweatRate(80, 82, 0, 0, 2));
});
test('windy rain selects hands-free protection, preserves explicit lightning rule', () => {
  const w = clone(DEMO_WEATHER); w.current.gustKph = 50; w.current.precipMm = 2; w.current.code = 95;
  const gear = planGear(w, 'hike', 5);
  assert.ok(gear.some(g => g.id === 'shell')); assert.ok(gear.some(g => g.id === 'umbrella-caution'));
  assert.ok(!gear.some(g => g.id === 'umbrella')); assert.ok(gear.some(g => g.id === 'lightning'));
  assert.match(gear.find(g => g.id === 'phone').reason, /preserve glucose/);
});
test('water activity requires wearing life jacket; night plans include visibility', () => {
  const w = clone(DEMO_WEATHER); w.current.isDay = false;
  const gear = planGear(w, 'water', 2);
  assert.ok(gear.some(g => g.id === 'lifejacket' && g.category === 'wear'));
  assert.ok(gear.some(g => g.id === 'visibility'));
});
test('sun windows are daytime, contiguous, not past, not storms or beyond sunset', () => {
  const windows = rankSunWindows(DEMO_WEATHER, 90, now);
  assert.ok(windows.length > 0);
  for (const window of windows) {
    assert.ok(Date.parse(window.start) >= now);
    assert.ok(DEMO_WEATHER.days.some(d => Date.parse(d.sunrise) <= Date.parse(window.start) && Date.parse(d.sunset) >= Date.parse(window.end)));
    assert.equal(window.confidence, 'low');
  }
  const storm = clone(DEMO_WEATHER); storm.hours.forEach(h => { h.code = 95; });
  assert.deepEqual(rankSunWindows(storm, 60, now), []);
  assert.deepEqual(rankSunWindows(DEMO_WEATHER, -10, now), []);
});
test('gaps in hourly forecast cannot masquerade as contiguous windows', () => {
  const w = clone(DEMO_WEATHER); w.hours = w.hours.filter((_, i) => i % 2 === 0);
  assert.deepEqual(rankSunWindows(w, 90, now), []);
});
test('new sudden balance/dizziness triggers emergency even with normal BP', () => {
  for (const symptom of ['balance', 'dizziness', 'headache', 'visionChange']) {
    const r = assessHealth({ symptoms: [symptom], suddenOnset: true, systolic: 113, diastolic: 76 });
    assert.equal(r.severity, 'emergency'); assert.match(r.actions.join(' '), /Do not drive/);
  }
});
test('emergency symptoms survive missing or malformed readings', () => {
  for (const symptom of ['oneSidedWeakness', 'speechTrouble', 'confusion', 'chestPain', 'breathlessness', 'fainted']) {
    const r = assessHealth({ symptoms: [symptom], systolic: NaN, diastolic: -1 });
    assert.equal(r.severity, 'emergency'); assert.ok(r.errors.length > 0);
  }
});
test('severe BP uses OR, not AND; no wait before emergency symptoms', () => {
  assert.equal(assessHealth({ symptoms: [], systolic: 181, diastolic: 80 }).severity, 'urgent');
  assert.equal(assessHealth({ symptoms: [], systolic: 150, diastolic: 121 }).severity, 'urgent');
  assert.match(assessHealth({ symptoms: [], systolic: 181, diastolic: 80 }).actions.join(' '), /at least one minute/);
  assert.equal(assessHealth({ symptoms: ['chestPain'], systolic: 181, diastolic: 80 }).severity, 'emergency');
  assert.notEqual(assessHealth({ symptoms: [], systolic: 180, diastolic: 120 }).severity, 'urgent');
});
test('child/pregnancy adult BP classifier does not apply silently', () => {
  for (const patch of [{ adult: false }, { pregnant: true }]) {
    const r = assessHealth({ symptoms: [], systolic: 181, diastolic: 121, ...patch });
    assert.equal(r.severity, 'urgent');
    assert.match(r.actions.join(' '), patch.pregnant ? /maternity care team immediately/ : /not designed for children or pregnancy/);
  }
});
test('pregnancy/postpartum severe pressure uses inclusive 160 systolic OR 110 diastolic', () => {
  for (const [systolic, diastolic] of [[160, 90], [145, 110], [160, 110], [200, 100]]) {
    const r = assessHealth({ symptoms: [], pregnant: true, systolic, diastolic });
    assert.equal(r.severity, 'urgent');
    assert.match(r.actions.join(' '), /Seek urgent medical assessment now/);
    assert.match(r.actions.join(' '), /Do not wait hours/);
    assert.ok(r.sources.includes('https://www.cdc.gov/high-blood-pressure/about/high-blood-pressure-during-pregnancy.html'));
  }
  const below = assessHealth({ symptoms: [], pregnant: true, systolic: 159, diastolic: 109 });
  assert.equal(below.severity, 'caution');
  assert.match(below.actions.join(' '), /professional care plan/);
});
test('pregnancy branch cannot downgrade independently present emergency signs', () => {
  for (const symptom of ['chestPain', 'breathlessness', 'oneSidedWeakness', 'speechTrouble']) {
    assert.equal(assessHealth({ symptoms: [symptom], pregnant: true, systolic: 160, diastolic: 100 }).severity, 'emergency');
  }
  assert.equal(assessHealth({ symptoms: [], pregnant: true, systolic: 160, diastolic: 110, glucoseMgDl: 60, canSwallow: false }).severity, 'emergency');
});
test('pregnancy high-pressure and low-glucose findings both remain visible without adult carb dosing', () => {
  for (const glucoseMgDl of [54, 65]) {
    const r = assessHealth({ symptoms: [], pregnant: true, systolic: 160, diastolic: 110, glucoseMgDl, canSwallow: true });
    assert.equal(r.severity, 'urgent');
    assert.match(r.actions.join(' '), /low-glucose plan/);
    assert.match(r.actions.join(' '), /maternity care team immediately/);
    assert.doesNotMatch(r.actions.join(' '), /15 grams/);
  }
});
test('low glucose differentiation and no oral advice if cannot swallow', () => {
  assert.equal(assessHealth({ symptoms: [], glucoseMgDl: 54 }).severity, 'urgent');
  assert.equal(assessHealth({ symptoms: [], glucoseMgDl: 65 }).severity, 'urgent');
  const r = assessHealth({ symptoms: [], glucoseMgDl: 65, canSwallow: false });
  assert.equal(r.severity, 'emergency'); assert.match(r.actions.join(' '), /Do not give food or drink/);
  assert.notEqual(assessHealth({ symptoms: [], glucoseMgDl: 70 }).severity, 'urgent');
});
test('urine clues are not a diagnosis; cola urine plus marked muscle pain escalates', () => {
  const r = assessHealth({ symptoms: ['darkUrine'] });
  assert.match(r.actions.join(' '), /cannot diagnose/);
  assert.equal(assessHealth({ symptoms: ['colaUrine', 'musclePain'] }).severity, 'urgent');
});
test('negative checklist is no fitness clearance and balance tests are not suggested', () => {
  const r = assessHealth({ symptoms: [], systolic: 118, diastolic: 78 });
  assert.match(r.title, /cannot establish/);
  assert.doesNotMatch(r.title, /^healthy|^safe|^generally well/i);
  assert.match(assessHealth({ symptoms: ['balance'] }).actions.join(' '), /Avoid driving/);
});
test('freshness handles stale, future, invalid timestamp and boundary', () => {
  assert.equal(freshness(new Date(now - 90 * 60000).toISOString(), now), 'current');
  assert.equal(freshness(new Date(now - 91 * 60000).toISOString(), now), 'stale');
  assert.equal(freshness(new Date(now + 600000).toISOString(), now), 'unknown');
  assert.equal(freshness('not-a-date', now), 'unknown');
});
test('formatting converts units, handles unknowns and explicit timezone', () => {
  assert.equal(formatTemp(0, 'F'), '32°'); assert.equal(formatTemp(0, 'C'), '0°'); assert.equal(formatTemp(null), '—');
  assert.notEqual(formatTime('2026-12-23T16:00:00Z', 'America/Los_Angeles'), formatTime('2026-12-23T16:00:00Z', 'America/New_York'));
  assert.equal(formatTime('invalid'), 'Unknown time');
});
test('AQI boundaries and missing values remain distinct', () => {
  assert.equal(aqiCategory(null), 'Unavailable'); assert.equal(aqiCategory(-1), 'Unavailable');
  assert.equal(aqiCategory(50), 'Good'); assert.equal(aqiCategory(51), 'Moderate'); assert.equal(aqiCategory(151), 'Unhealthy');
});
test('place validation rejects invalid coordinates and oversized labels', () => {
  assert.throws(() => validatePlace({ ...DEFAULT_PLACE, latitude: 91 }));
  assert.throws(() => validatePlace({ ...DEFAULT_PLACE, longitude: NaN }));
  assert.throws(() => validatePlace({ ...DEFAULT_PLACE, label: 'x'.repeat(181) }));
});
test('historical date validation rejects future, reversed, imaginary or oversized periods', () => {
  validateHistoryDates('2025-01-01', '2025-12-31', now);
  for (const dates of [['2025-02-30', '2025-03-01'], ['2026-12-22', '2026-12-23'], ['2025-12-31', '2025-01-01'], ['2020-01-01', '2025-01-01']]) assert.throws(() => validateHistoryDates(...dates, now));
});
test('history summary shows coverage gaps and is not a prediction', () => {
  const r = summarizeHistory({ startDate: '2025-01-01', endDate: '2025-01-03', days: [{ highC: 10, lowC: 0, rainMm: 1, windKph: 20 }, { highC: null, lowC: 0, rainMm: null, windKph: null }, { highC: 20, lowC: 4, rainMm: 0, windKph: 30 }], limitation: 'Historical reanalysis, not current weather.' });
  assert.equal(r.sampleDays, 2); assert.equal(r.expectedDays, 3); assert.equal(r.coveragePct, 67); assert.equal(r.meanHighC, 15); assert.equal(r.rainSampleDays, 2);
  assert.match(r.label, /not a forecast/);
});

function forecastPayload() {
  const hours = DEMO_WEATHER.hours.slice(0, 3);
  const pairs = { temperature_2m: 'tempC', apparent_temperature: 'feelsLikeC', relative_humidity_2m: 'humidity', wind_speed_10m: 'windKph', wind_gusts_10m: 'gustKph', precipitation: 'precipMm', weather_code: 'code', pressure_msl: 'pressureHpa', uv_index: 'uv', cloud_cover: 'cloudPct', precipitation_probability: 'rainChance' };
  const hourly = { time: hours.map(h => Date.parse(h.time) / 1000), is_day: hours.map(h => +h.isDay) };
  const current = { time: now / 1000, is_day: 1 };
  for (const [api, model] of Object.entries(pairs)) { hourly[api] = hours.map(h => h[model]); current[api] = hours[0][model]; }
  return { timezone: 'America/Los_Angeles', current, hourly, daily: { time: [Date.parse('2026-12-23T08:00:00Z') / 1000], temperature_2m_max: [14], temperature_2m_min: [4], weather_code: [1], precipitation_probability_max: [10], sunrise: [Date.parse('2026-12-23T15:48:00Z') / 1000], sunset: [Date.parse('2026-12-24T00:31:00Z') / 1000], uv_index_max: [3] } };
}
test('provider normalization preserves UTC instants, date, modeled provenance and null UV', () => {
  const payload = forecastPayload(); payload.hourly.uv_index = [null, null, null];
  const w = normalizeWeather(payload, DEFAULT_PLACE, '2026-12-23T16:05:00Z');
  assert.equal(w.current.time, '2026-12-23T16:00:00.000Z'); assert.equal(w.days[0].date, '2026-12-23');
  assert.equal(w.kind, 'forecast'); assert.equal(w.current.uv, null); assert.equal(w.place.label, DEFAULT_PLACE.label);
});
test('normalization rejects malformed weather instead of showing zero/good', () => {
  const payload = forecastPayload(); payload.current.temperature_2m = null;
  assert.throws(() => normalizeWeather(payload, DEFAULT_PLACE));
  const invalid = forecastPayload(); invalid.timezone = 'Neverland/Nowhere';
  assert.throws(() => normalizeWeather(invalid, DEFAULT_PLACE));
});

test('weather adapter requests explicit units and UTC epoch timestamps', async t => {
  let requested;
  t.mock.method(globalThis, 'fetch', async url => { requested = new URL(url); return new Response(JSON.stringify(forecastPayload())); });
  const result = await fetchWeather(DEFAULT_PLACE);
  assert.equal(requested.hostname, 'api.open-meteo.com'); assert.equal(requested.searchParams.get('timeformat'), 'unixtime'); assert.equal(result.kind, 'forecast');
});
test('provider failure never falls back silently to demo', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 503 }));
  await assert.rejects(fetchWeather(DEFAULT_PLACE), /503/);
});
test('cancelled request never fetches', async t => {
  const controller = new AbortController(); controller.abort();
  const f = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Should not be called'); });
  await assert.rejects(fetchWeather(DEFAULT_PLACE, controller.signal), /cancelled/); assert.equal(f.mock.callCount(), 0);
});
test('air is labeled modeled and missing AQI is unavailable', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ current: { time: now / 1000, us_aqi: null, pm2_5: null, ozone: 30 } })));
  const result = await fetchAirQuality(DEFAULT_PLACE); assert.equal(result.kind, 'forecast'); assert.equal(result.aqi, null); assert.equal(result.category, 'Unavailable');
});
test('out-of-coverage NWS is not represented as no active hazards', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('', { status: 404 }));
  const result = await fetchNwsAlerts({ latitude: 51.5, longitude: 0, label: 'London' }); assert.equal(result.status, 'out-of-coverage'); assert.match(result.limitation, /No safety conclusion/);
});
test('NWS adapter preserves official instruction and filters expired alerts', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    if (String(url).includes('/points/')) return new Response(JSON.stringify({ properties: { forecastOffice: 'https://api.weather.gov/offices/PQR' } }));
    return new Response(JSON.stringify({ features: [{ properties: { id: 'a', event: 'High wind', severity: 'Severe', headline: 'Wind warning', description: 'Test advisory', instruction: 'Follow authority instructions.', effective: new Date().toISOString(), expires: new Date(Date.now() + 3600000).toISOString() } }, { properties: { id: 'old', expires: '2020-01-01T00:00:00Z' } }] }));
  });
  const result = await fetchNwsAlerts(DEFAULT_PLACE); assert.equal(result.alerts.length, 1); assert.equal(result.alerts[0].instruction, 'Follow authority instructions.');
});
test('history adapter requests selected past period, labels reanalysis, not forecast', async t => {
  let url;
  t.mock.method(globalThis, 'fetch', async value => { url = new URL(value); return new Response(JSON.stringify({ timezone: 'America/Los_Angeles', daily: { time: ['2025-01-01'], temperature_2m_max: [10], temperature_2m_min: [2], precipitation_sum: [1], wind_speed_10m_max: [20] } })); });
  const result = await fetchHistory(DEFAULT_PLACE, '2025-01-01', '2025-01-03');
  assert.equal(url.hostname, 'archive-api.open-meteo.com'); assert.equal(result.kind, 'historical'); assert.match(result.source, /reanalysis/);
});
test('geocoding handles no results without inventing a location', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ generationtime_ms: 1 })));
  assert.deepEqual(await searchPlaces('No Such City'), []); await assert.rejects(searchPlaces('x'));
});
test('guide labels local templates, refuses unknown crime prediction and medical dosing', () => {
  assert.equal(localGuide('What to wear?').mode, 'local');
  assert.match(localGuide('Is crime low here?').answer, /cannot predict/);
  assert.match(localGuide('insulin dose?').answer, /cannot diagnose/);
  assert.match(localGuide('What to wear?', { weather: DEMO_WEATHER }).answer, /illustrative demo/);
  assert.match(localGuide('Can I use history?').answer, /labeled historical/);
});

test('competing urgent findings cannot hide high-pressure neurological emergency', () => {
  const r = assessHealth({symptoms:['visionChange'],suddenOnset:false,systolic:190,diastolic:100,glucoseMgDl:54});
  assert.equal(r.severity,'emergency');
});
test('extreme out-of-range entries retain validation and urgent attention', () => {
  for (const input of [{systolic:350,diastolic:90},{systolic:150,diastolic:210},{glucoseMgDl:5}]) {
    const r = assessHealth({symptoms:[],...input});
    assert.equal(r.severity,'urgent'); assert.ok(r.errors.length);
  }
});

test('elevated adult pressure including exact severe-range boundary gets specific follow-up', () => {
  for(const [systolic,diastolic] of [[130,80],[170,105],[180,120]]) {
    const result=assessHealth({symptoms:[],systolic,diastolic});
    assert.equal(result.severity,'caution'); assert.match(result.actions.join(' '),/clinician review/);
  }
});

test('child-specific low-glucose advice does not prescribe an adult carbohydrate quantity', () => {
  const result=assessHealth({symptoms:[],adult:false,glucoseMgDl:65,canSwallow:true});
  assert.match(result.actions.join(' '),/child-specific/); assert.doesNotMatch(result.actions.join(' '),/15 grams/);
});
test('historical duplicate observations cannot inflate sample counts', async t => {
  t.mock.method(globalThis,'fetch',async()=>new Response(JSON.stringify({daily:{time:['2025-01-01','2025-01-01']}})));
  await assert.rejects(fetchHistory(DEFAULT_PLACE,'2025-01-01','2025-01-03'),/duplicate/);
});
test('explicit timezone display follows daylight-saving transition independently of device timezone', () => {
  const before=formatTime('2026-03-08T09:00:00Z','America/Los_Angeles');
  const after=formatTime('2026-03-08T10:00:00Z','America/Los_Angeles');
  assert.match(before,/1:00/); assert.match(after,/3:00/);
});

test('cache guard rejects malformed state rather than crashing the interface', () => {
  assert.equal(isWeatherSnapshot(DEMO_WEATHER),true);
  assert.equal(isWeatherSnapshot({...DEMO_WEATHER,hours:null}),false);
  assert.equal(isWeatherSnapshot({...DEMO_WEATHER,current:{...DEMO_WEATHER.current,tempC:NaN}}),false);
});
test('fresh retrieval does not make old current conditions fresh', () => {
  assert.equal(weatherFreshness({...DEMO_WEATHER,kind:'forecast',fetchedAt:new Date(now).toISOString(),validAt:new Date(now-6*3600000).toISOString()},now),'stale');
});
