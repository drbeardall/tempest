"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type WeatherData = {
  latitude: number;
  longitude: number;
  timezone: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    precipitation: number;
    weather_code: number;
    pressure_msl: number;
    wind_speed_10m: number;
    wind_gusts_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    precipitation: number[];
    weather_code: number[];
    pressure_msl: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    precipitation_sum: number[];
    sunrise: string[];
    sunset: string[];
  };
};

type TideEvent = { t: string; v: string; type: "H" | "L" };
type View = "Today" | "Timeline" | "Map" | "Health" | "Storms";

const weatherCodes: Record<number, { label: string; icon: string; scene: string }> = {
  0: { label: "Clear", icon: "☀", scene: "clear" },
  1: { label: "Mostly clear", icon: "🌤", scene: "clear" },
  2: { label: "Partly cloudy", icon: "⛅", scene: "cloudy" },
  3: { label: "Overcast", icon: "☁", scene: "cloudy" },
  45: { label: "Fog", icon: "≋", scene: "fog" },
  48: { label: "Freezing fog", icon: "≋", scene: "fog" },
  51: { label: "Light drizzle", icon: "🌦", scene: "drizzle" },
  53: { label: "Drizzle", icon: "🌦", scene: "drizzle" },
  55: { label: "Heavy drizzle", icon: "🌧", scene: "rain" },
  56: { label: "Freezing drizzle", icon: "🌧", scene: "rain" },
  57: { label: "Heavy freezing drizzle", icon: "🌧", scene: "rain" },
  61: { label: "Light rain", icon: "🌦", scene: "drizzle" },
  63: { label: "Rain", icon: "🌧", scene: "rain" },
  65: { label: "Heavy rain", icon: "🌧", scene: "downpour" },
  66: { label: "Freezing rain", icon: "🌧", scene: "rain" },
  67: { label: "Heavy freezing rain", icon: "🌧", scene: "downpour" },
  71: { label: "Light snow", icon: "🌨", scene: "snow" },
  73: { label: "Snow", icon: "❄", scene: "snow" },
  75: { label: "Heavy snow", icon: "❄", scene: "snow" },
  77: { label: "Snow grains", icon: "❄", scene: "snow" },
  80: { label: "Light showers", icon: "🌦", scene: "drizzle" },
  81: { label: "Showers", icon: "🌧", scene: "rain" },
  82: { label: "Violent showers", icon: "⛈", scene: "downpour" },
  85: { label: "Snow showers", icon: "🌨", scene: "snow" },
  86: { label: "Heavy snow showers", icon: "❄", scene: "snow" },
  95: { label: "Thunderstorms", icon: "⛈", scene: "storm" },
  96: { label: "Storms with hail", icon: "⛈", scene: "storm" },
  99: { label: "Severe storms with hail", icon: "⛈", scene: "storm" },
};

const defaults = {
  latitude: 45.2629,
  longitude: -122.6926,
  shortPlace: "Canby, Oregon",
  exactPlace: "Canby, Oregon",
};

function condition(code: number) {
  return weatherCodes[code] ?? { label: "Variable conditions", icon: "◌", scene: "cloudy" };
}

function f(c: number) {
  return c * 9 / 5 + 32;
}

function temp(c: number, unit: "F" | "C") {
  return `${Math.round(unit === "F" ? f(c) : c)}°`;
}

function hour(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(value));
}

function day(value: string, index: number) {
  if (index === 0) return "Today";
  return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${value}T12:00:00`));
}

function moonPhase(date = new Date()) {
  const lunarCycle = 29.530588853;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const days = (date.getTime() - knownNewMoon) / 86400000;
  const age = ((days % lunarCycle) + lunarCycle) % lunarCycle;
  const fraction = age / lunarCycle;
  const illumination = Math.round((1 - Math.cos(fraction * Math.PI * 2)) / 2 * 100);
  if (fraction < 0.03 || fraction >= 0.97) return { name: "New moon", icon: "🌑", illumination, age };
  if (fraction < 0.22) return { name: "Waxing crescent", icon: "🌒", illumination, age };
  if (fraction < 0.28) return { name: "First quarter", icon: "🌓", illumination, age };
  if (fraction < 0.47) return { name: "Waxing gibbous", icon: "🌔", illumination, age };
  if (fraction < 0.53) return { name: "Full moon", icon: "🌕", illumination, age };
  if (fraction < 0.72) return { name: "Waning gibbous", icon: "🌖", illumination, age };
  if (fraction < 0.78) return { name: "Last quarter", icon: "🌗", illumination, age };
  return { name: "Waning crescent", icon: "🌘", illumination, age };
}

function summary(data: WeatherData) {
  const now = data.current;
  const rain = data.hourly.precipitation_probability.slice(0, 12);
  const start = rain.findIndex((value) => value >= 45);
  const high = data.daily.temperature_2m_max[0];
  const low = data.daily.temperature_2m_min[0];
  const base = `${condition(now.weather_code).label} now, with a high near ${Math.round(f(high))}° and a low near ${Math.round(f(low))}°.`;
  if (start >= 0) {
    return `${base} Rain becomes likely around ${hour(data.hourly.time[start])}.`;
  }
  return `${base} No meaningful rain signal in the next 12 hours.`;
}

function takeWithYou(data: WeatherData) {
  const peakRain = Math.max(...data.hourly.precipitation_probability.slice(0, 12));
  const gustMph = data.current.wind_gusts_10m * 0.621371;
  if (peakRain >= 60 && gustMph >= 25) return "Take a rain jacket. Gusty wind may make an umbrella awkward.";
  if (peakRain >= 45) return "Keep an umbrella nearby—showers are possible during your day.";
  if (f(data.current.temperature_2m) < 50) return "A light coat will make the cool air more comfortable.";
  return "No rain gear needed soon. Sunglasses may be the useful choice.";
}

async function fetchWeather(latitude: number, longitude: number) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
    current: [
      "temperature_2m", "relative_humidity_2m", "apparent_temperature", "precipitation",
      "weather_code", "pressure_msl", "wind_speed_10m", "wind_gusts_10m",
    ].join(","),
    hourly: [
      "temperature_2m", "precipitation_probability", "precipitation", "weather_code", "pressure_msl",
    ].join(","),
    daily: [
      "weather_code", "temperature_2m_max", "temperature_2m_min",
      "precipitation_probability_max", "precipitation_sum", "sunrise", "sunset",
    ].join(","),
    forecast_days: "10",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error("Forecast provider unavailable");
  return response.json() as Promise<WeatherData>;
}

function WeatherScene({ scene }: { scene: string }) {
  return (
    <div className={`weather-scene scene-${scene}`} aria-hidden="true">
      <div className="sun-or-moon" />
      <div className="cloud cloud-one" />
      <div className="cloud cloud-two" />
      <div className="rain-layer rain-back" />
      <div className="rain-layer rain-front" />
      <div className="fog-layer fog-one" />
      <div className="fog-layer fog-two" />
      <div className="horizon" />
    </div>
  );
}

export default function TempestApp() {
  const [view, setView] = useState<View>("Today");
  const [unit, setUnit] = useState<"F" | "C">("F");
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [tides, setTides] = useState<TideEvent[]>([]);
  const [place, setPlace] = useState(defaults);
  const [showExact, setShowExact] = useState(false);
  const [loading, setLoading] = useState(true);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const moon = useMemo(() => moonPhase(), []);

  const loadWeather = useCallback(async (latitude: number, longitude: number) => {
    setLoading(true);
    setError("");
    try {
      setWeather(await fetchWeather(latitude, longitude));
    } catch {
      setError("Live weather is temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather(defaults.latitude, defaults.longitude)
      .then(setWeather)
      .catch(() => setError("Live weather is temporarily unavailable. Please try again."))
      .finally(() => setLoading(false));
    const tideUrl = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?date=today&range=48&station=9435380&product=predictions&datum=MLLW&time_zone=lst_ldt&interval=hilo&units=english&application=tempest&format=json";
    fetch(tideUrl)
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data) => {
        if (data && typeof data === "object" && "predictions" in data && Array.isArray(data.predictions)) {
          setTides(data.predictions.filter((event): event is TideEvent => event && typeof event.t === "string" && typeof event.v === "string" && ["H", "L"].includes(event.type)));
        } else setTides([]);
      })
      .catch(() => setTides([]));
  }, []);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError("This browser does not provide location access.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const latitude = Number(coords.latitude.toFixed(5));
      const longitude = Number(coords.longitude.toFixed(5));
      let nextPlace = {
        latitude,
        longitude,
        shortPlace: "Current location",
        exactPlace: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`,
      };
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
          { headers: { Accept: "application/json" } },
        );
        if (response.ok) {
          const result = await response.json() as {
            display_name?: string;
            address?: { city?: string; town?: string; village?: string; suburb?: string; state?: string; road?: string; house_number?: string };
          };
          const city = result.address?.city ?? result.address?.town ?? result.address?.village ?? result.address?.suburb;
          const state = result.address?.state;
          nextPlace = {
            ...nextPlace,
            shortPlace: [city, state].filter(Boolean).join(", ") || "Current location",
            exactPlace: result.display_name ?? nextPlace.exactPlace,
          };
        }
      } catch {
        // Coordinates remain available if reverse geocoding is unavailable.
      }
      setPlace(nextPlace);
      await loadWeather(latitude, longitude);
      setLocating(false);
    }, () => {
      setLocating(false);
      setError("Location was not shared. Showing Canby, Oregon instead.");
    }, { enableHighAccuracy: true, timeout: 12000 });
  };

  const current = weather?.current;
  const currentCondition = condition(current?.weather_code ?? 2);
  const hourlyIndices = weather ? weather.hourly.time
    .map((time, index) => ({ time, index }))
    .filter(({ time }) => new Date(time) >= new Date(weather.current.time))
    .slice(0, 12) : [];

  return (
    <main className="tempest-shell">
      <WeatherScene scene={currentCondition.scene} />

      <header className="topbar">
        <a className="brand" href="#" aria-label="Tempest home">
          <span className="brand-mark">T</span>
          <span>Tempest</span>
        </a>
        <nav className="desktop-nav" aria-label="Primary">
          {(["Today", "Timeline", "Map", "Health", "Storms"] as View[]).map((item) => (
            <button className={view === item ? "active" : ""} key={item} onClick={() => setView(item)}>{item}</button>
          ))}
        </nav>
        <div className="header-actions">
          <button className="unit-toggle" onClick={() => setUnit(unit === "F" ? "C" : "F")} aria-label="Change temperature unit">
            °{unit}
          </button>
          <button className="location-button" onClick={useMyLocation} disabled={locating}>
            <span className="location-dot" />
            {locating ? "Locating…" : "Use my location"}
          </button>
        </div>
      </header>

      <section className="content">
        {view === "Today" && (
          <>
            <section className="hero" aria-labelledby="current-heading">
              <div className="place-row">
                <div>
                  <p className="eyebrow">Live conditions</p>
                  <h1 id="current-heading">{showExact ? place.exactPlace : place.shortPlace}</h1>
                </div>
                <label className="privacy-switch">
                  <input type="checkbox" checked={showExact} onChange={(event) => setShowExact(event.target.checked)} />
                  <span>Exact place</span>
                </label>
              </div>

              {loading && <div className="loading-state">Reading the sky…</div>}
              {error && <div className="error-banner" role="alert">{error}</div>}
              {current && (
                <div className="current-grid">
                  <div className="temperature-block">
                    <span className="condition-icon" aria-hidden="true">{currentCondition.icon}</span>
                    <div>
                      <div className="temperature">{temp(current.temperature_2m, unit)}</div>
                      <div className="condition-label">{currentCondition.label}</div>
                    </div>
                  </div>
                  <div className="now-details">
                    <div><span>Feels like</span><strong>{temp(current.apparent_temperature, unit)}</strong></div>
                    <div><span>Wind</span><strong>{Math.round(current.wind_speed_10m * 0.621371)} mph</strong></div>
                    <div><span>Humidity</span><strong>{current.relative_humidity_2m}%</strong></div>
                  </div>
                </div>
              )}

              {weather && (
                <>
                  <p className="weather-summary">{summary(weather)}</p>
                  <div className="take-card">
                    <span className="take-icon">↗</span>
                    <div><span>Before you go</span><strong>{takeWithYou(weather)}</strong></div>
                  </div>
                </>
              )}
            </section>

            {weather && (
              <section className="hourly-panel panel" aria-labelledby="hourly-title">
                <div className="panel-heading">
                  <div><p className="eyebrow">Next 12 hours</p><h2 id="hourly-title">The day, at a glance</h2></div>
                  <span className="freshness">Updated {hour(weather.current.time)}</span>
                </div>
                <div className="hourly-scroll">
                  {hourlyIndices.map(({ time: timeValue, index }, position) => (
                    <article className="hour-card" key={timeValue}>
                      <span>{position === 0 ? "Now" : hour(timeValue)}</span>
                      <b aria-hidden="true">{condition(weather.hourly.weather_code[index]).icon}</b>
                      <strong>{temp(weather.hourly.temperature_2m[index], unit)}</strong>
                      <small>{weather.hourly.precipitation_probability[index]}% rain</small>
                      <i style={{ height: `${Math.max(3, weather.hourly.precipitation_probability[index] * 0.36)}px` }} />
                    </article>
                  ))}
                </div>
              </section>
            )}

            <section className="insight-grid">
              <article className="panel metric-card pressure-card">
                <div className="metric-top"><span className="metric-icon">◴</span><span>Barometer</span></div>
                <div className="metric-value">{current ? Math.round(current.pressure_msl) : "—"} <small>hPa</small></div>
                <p>{weather && weather.hourly.pressure_msl[5] < weather.hourly.pressure_msl[0] ? "Falling gently" : "Steady to rising"} over the next six hours.</p>
                <div className="sparkline" aria-hidden="true">
                  {weather?.hourly.pressure_msl.slice(0, 12).map((value, index, values) => {
                    const min = Math.min(...values); const max = Math.max(...values);
                    return <span key={index} style={{ height: `${16 + ((value - min) / Math.max(1, max - min)) * 30}px` }} />;
                  })}
                </div>
                <small className="source">Forecast pressure · Open-Meteo</small>
              </article>

              <article className="panel metric-card pollen-card">
                <div className="metric-top"><span className="metric-icon">✣</span><span>Allergies</span></div>
                <div className="pollen-status"><strong>Not assessed</strong><span>No pollen feed connected</span></div>
                <p>Pollen forecasts require a separately configured, licensed provider. This prototype has no pollen measurements.</p>
                <div className="pollen-bars" aria-label="Pollen categories awaiting live provider">
                  <span>Tree — unknown</span>
                  <span>Grass — unknown</span>
                  <span>Weed — unknown</span>
                </div>
                <small className="source">No medical diagnosis · Live key not configured</small>
              </article>

              <article className="panel metric-card moon-card">
                <div className="metric-top"><span className="metric-icon">◐</span><span>Moon</span></div>
                <div className="moon-layout">
                  <span className="moon-glyph" aria-hidden="true">{moon.icon}</span>
                  <div><div className="metric-value moon-value">{moon.illumination}%</div><strong>{moon.name}</strong></div>
                </div>
                <p>Moon age {moon.age.toFixed(1)} days. Phase is calculated for today—not a recycled full-moon icon.</p>
                <small className="source">Local astronomical calculation</small>
              </article>

              <article className="panel metric-card tide-card">
                <div className="metric-top"><span className="metric-icon">≋</span><span>Oregon coast tides</span></div>
                <div className="tide-pair">
                  {tides.slice(0, 2).map((tide) => (
                    <div key={tide.t}>
                      <span>{tide.type === "H" ? "High" : "Low"}</span>
                      <strong>{new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(new Date(tide.t.replace(" ", "T")))}</strong>
                      <small>{Number(tide.v).toFixed(1)} ft</small>
                    </div>
                  ))}
                  {!tides.length && <p>Tide service is temporarily unavailable.</p>}
                </div>
                <p>Predictions use MLLW at South Beach, Oregon. Confirm local conditions before coastal activities.</p>
                <small className="source">NOAA CO-OPS · Station 9435380</small>
              </article>
            </section>

            {weather && (
              <section className="panel daily-panel">
                <div className="panel-heading">
                  <div><p className="eyebrow">10-day outlook</p><h2>What comes next</h2></div>
                  <span className="freshness">Local time · {weather.timezone}</span>
                </div>
                <div className="daily-list">
                  {weather.daily.time.map((date, index) => (
                    <div className="daily-row" key={date}>
                      <strong>{day(date, index)}</strong>
                      <span className="daily-condition"><b>{condition(weather.daily.weather_code[index]).icon}</b>{condition(weather.daily.weather_code[index]).label}</span>
                      <span className="rain-chance">{weather.daily.precipitation_probability_max[index]}%</span>
                      <span className="temperature-range"><b>{temp(weather.daily.temperature_2m_max[index], unit)}</b><em>{temp(weather.daily.temperature_2m_min[index], unit)}</em></span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {view === "Timeline" && weather && (
          <section className="view-panel panel">
            <p className="eyebrow">48-hour timeline</p>
            <h1>Temperature and rain</h1>
            <p className="view-lede">A synchronized forecast that makes changes visible without hiding uncertainty.</p>
            <div className="timeline-chart">
              {weather.hourly.time.slice(0, 48).map((timeValue, index) => (
                <div key={timeValue} title={`${hour(timeValue)} · ${temp(weather.hourly.temperature_2m[index], unit)} · ${weather.hourly.precipitation_probability[index]}% rain`}>
                  <i style={{ height: `${Math.max(8, weather.hourly.precipitation_probability[index])}%` }} />
                  {index % 6 === 0 && <span>{hour(timeValue)}</span>}
                </div>
              ))}
            </div>
          </section>
        )}

        {view === "Map" && (
          <section className="view-panel map-panel panel">
            <div className="map-copy">
              <p className="eyebrow">Weather map</p><h1>See the atmosphere move</h1>
              <p className="view-lede">Radar, forecast precipitation, temperature, wind, smoke, pollen, alerts, and storm tracks are designed as switchable sourced layers.</p>
              <div className="layer-pills">{["Radar", "Temperature", "Wind", "Smoke", "Alerts"].map((layer, index) => <button className={index === 0 ? "selected" : ""} key={layer}>{layer}</button>)}</div>
            </div>
            <div className="map-art" aria-label="Map preview centered on northwest Oregon">
              <div className="radar-sweep" /><div className="map-pin">●<span>{place.shortPlace}</span></div>
              <span className="map-label label-portland">Portland</span><span className="map-label label-salem">Salem</span><span className="map-label label-coast">Pacific Ocean</span>
              <div className="map-legend">Light <i /> Heavy</div>
            </div>
          </section>
        )}

        {view === "Health" && (
          <section className="view-panel panel">
            <p className="eyebrow">Outdoor health</p><h1>Know what is in the air</h1>
            <p className="view-lede">Pollen by plant, AQI, smoke, UV, and personal thresholds live together without confusing pollen with pollution.</p>
            <div className="feature-cards">
              <div><span>Tree pollen</span><strong>Not connected</strong><p>Supports oak, alder, birch, maple, pine, and more by region.</p></div>
              <div><span>Air quality</span><strong>Not connected in this legacy view</strong><p>PM2.5, PM10, ozone, smoke, and sensitive-group guidance.</p></div>
              <div><span>Your sensitivities</span><strong>Future capability</strong><p>Personal threshold monitoring is not implemented here.</p></div>
            </div>
          </section>
        )}

        {view === "Storms" && (
          <section className="view-panel storm-panel panel">
            <p className="eyebrow">Storm Center</p><h1>Official tracks, without the drama</h1>
            <p className="view-lede">Named storms, advisory times, forecast cones, wind radii, watches, warnings, and distance from saved places—sourced from official agencies.</p>
            <div className="storm-empty">
              <div className="storm-orbit"><i /><i /><i /></div>
              <div><strong>No storm-tracking feed connected</strong><p>This is a concept panel. Open the official source for current tracks, cones and advisories.</p><a href="https://www.nhc.noaa.gov/cyclones/" target="_blank" rel="noreferrer">Open official NHC Storm Center ↗</a></div>
            </div>
          </section>
        )}
      </section>

      <footer>
        <div><strong>Tempest</strong><span>Your atmosphere, made legible.</span></div>
        <p>Forecast demonstration uses Open-Meteo. Tide predictions use NOAA CO-OPS. Provider attribution and freshness remain visible by design.</p>
      </footer>

      <nav className="mobile-nav" aria-label="Primary mobile navigation">
        {(["Today", "Timeline", "Map", "Health", "Storms"] as View[]).map((item) => (
          <button className={view === item ? "active" : ""} key={item} onClick={() => setView(item)}>
            <span aria-hidden="true">{item === "Today" ? "◉" : item === "Timeline" ? "⌁" : item === "Map" ? "⌖" : item === "Health" ? "✣" : "◎"}</span>{item}
          </button>
        ))}
      </nav>
    </main>
  );
}
