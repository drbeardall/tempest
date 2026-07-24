import { StatusBar } from "expo-status-bar";
import * as Location from "expo-location";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";

type Forecast = {
  timezone: string;
  current: {
    time: string;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    pressure_msl: number;
    wind_speed_10m: number;
    wind_gusts_10m: number;
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: number[];
    weather_code: number[];
  };
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};

const CONDITIONS: Record<number, [string, string]> = {
  0: ["Clear", "☀"],
  1: ["Mostly clear", "🌤"],
  2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁"],
  45: ["Fog", "≋"],
  48: ["Freezing fog", "≋"],
  51: ["Light drizzle", "🌦"],
  53: ["Drizzle", "🌦"],
  55: ["Heavy drizzle", "🌧"],
  61: ["Light rain", "🌦"],
  63: ["Rain", "🌧"],
  65: ["Heavy rain", "🌧"],
  71: ["Light snow", "🌨"],
  73: ["Snow", "❄"],
  75: ["Heavy snow", "❄"],
  80: ["Light showers", "🌦"],
  81: ["Showers", "🌧"],
  82: ["Heavy showers", "⛈"],
  85: ["Snow showers", "🌨"],
  86: ["Heavy snow showers", "❄"],
  95: ["Thunderstorms", "⛈"],
  96: ["Storms with hail", "⛈"],
  99: ["Severe storms", "⛈"],
};

const CANBY = { latitude: 45.2629, longitude: -122.6926, label: "Canby, Oregon" };

function condition(code: number) {
  return CONDITIONS[code] ?? ["Variable conditions", "◌"];
}

function fahrenheit(celsius: number) {
  return celsius * 9 / 5 + 32;
}

function degree(celsius: number, unit: "F" | "C") {
  return `${Math.round(unit === "F" ? fahrenheit(celsius) : celsius)}°`;
}

function hour(value: string) {
  return new Intl.DateTimeFormat(undefined, { hour: "numeric" }).format(new Date(value));
}

function moonPhase() {
  const cycle = 29.530588853;
  const knownNewMoon = Date.UTC(2000, 0, 6, 18, 14);
  const age = ((((Date.now() - knownNewMoon) / 86400000) % cycle) + cycle) % cycle;
  const fraction = age / cycle;
  const illumination = Math.round((1 - Math.cos(fraction * Math.PI * 2)) * 50);
  if (fraction < .03 || fraction >= .97) return ["🌑", "New moon", illumination];
  if (fraction < .22) return ["🌒", "Waxing crescent", illumination];
  if (fraction < .28) return ["🌓", "First quarter", illumination];
  if (fraction < .47) return ["🌔", "Waxing gibbous", illumination];
  if (fraction < .53) return ["🌕", "Full moon", illumination];
  if (fraction < .72) return ["🌖", "Waning gibbous", illumination];
  if (fraction < .78) return ["🌗", "Last quarter", illumination];
  return ["🌘", "Waning crescent", illumination];
}

async function fetchForecast(latitude: number, longitude: number) {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    timezone: "auto",
    current: "temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,pressure_msl,wind_speed_10m,wind_gusts_10m",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    forecast_days: "10",
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
  if (!response.ok) throw new Error("Weather service unavailable");
  return response.json() as Promise<Forecast>;
}

export default function App() {
  const scheme = useColorScheme();
  const [forecast, setForecast] = useState<Forecast | null>(null);
  const [place, setPlace] = useState(CANBY);
  const [unit, setUnit] = useState<"F" | "C">("F");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const moon = useMemo(() => moonPhase(), []);

  const load = useCallback(async (latitude = place.latitude, longitude = place.longitude) => {
    setLoading(true);
    setError("");
    try {
      setForecast(await fetchForecast(latitude, longitude));
    } catch {
      setError("Live weather is temporarily unavailable.");
    } finally {
      setLoading(false);
    }
  }, [place.latitude, place.longitude]);

  useEffect(() => {
    fetchForecast(CANBY.latitude, CANBY.longitude)
      .then(setForecast)
      .catch(() => setError("Live weather is temporarily unavailable."))
      .finally(() => setLoading(false));
  }, []);

  const locate = async () => {
    const permission = await Location.requestForegroundPermissionsAsync();
    if (!permission.granted) {
      setError("Location was not shared. Canby remains selected.");
      return;
    }
    const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
    const [address] = await Location.reverseGeocodeAsync(position.coords);
    const label = [address?.name, address?.city, address?.region].filter(Boolean).join(", ");
    const next = {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      label: label || "Current location",
    };
    setPlace(next);
    await load(next.latitude, next.longitude);
  };

  const current = forecast?.current;
  const now = condition(current?.weather_code ?? 2);
  const hourlyStart = forecast
    ? Math.max(0, forecast.hourly.time.findIndex((value) => new Date(value) >= new Date(forecast.current.time)))
    : 0;
  const peakRain = forecast
    ? Math.max(...forecast.hourly.precipitation_probability.slice(hourlyStart, hourlyStart + 12))
    : 0;
  const reminder = peakRain >= 60
    ? "Take a rain jacket. Rain is likely during the next 12 hours."
    : peakRain >= 35
      ? "Keep a compact umbrella nearby for a possible shower."
      : "No rain gear needed soon.";

  return (
    <LinearGradient
      colors={scheme === "light" ? ["#174858", "#0b2832", "#06161e"] : ["#0d3948", "#071d27", "#041117"]}
      style={styles.background}
    >
      <SafeAreaView style={styles.safe}>
        <StatusBar style="light" />
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={<RefreshControl refreshing={loading} onRefresh={() => load()} tintColor="#91f3d1" />}
        >
          <View style={styles.header}>
            <View style={styles.brand}><Text style={styles.brandMark}>T</Text><Text style={styles.brandText}>Tempest</Text></View>
            <Pressable accessibilityRole="button" onPress={() => setUnit(unit === "F" ? "C" : "F")} style={styles.unit}>
              <Text style={styles.unitText}>°{unit}</Text>
            </Pressable>
          </View>

          <Pressable accessibilityRole="button" onPress={locate} style={styles.locationButton}>
            <View style={styles.locationDot} />
            <Text style={styles.locationText}>{place.label}</Text>
            <Text style={styles.locationAction}>Use precise location</Text>
          </Pressable>

          {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
          {loading && !forecast ? <ActivityIndicator color="#91f3d1" size="large" style={styles.loader} /> : null}

          {current && forecast ? (
            <>
              <View style={styles.hero}>
                <Text style={styles.conditionIcon}>{now[1]}</Text>
                <View>
                  <Text style={styles.temperature}>{degree(current.temperature_2m, unit)}</Text>
                  <Text style={styles.condition}>{now[0]}</Text>
                </View>
              </View>

              <View style={styles.quickFacts}>
                <View><Text style={styles.factLabel}>Feels like</Text><Text style={styles.factValue}>{degree(current.apparent_temperature, unit)}</Text></View>
                <View><Text style={styles.factLabel}>Wind</Text><Text style={styles.factValue}>{Math.round(current.wind_speed_10m * .621371)} mph</Text></View>
                <View><Text style={styles.factLabel}>Humidity</Text><Text style={styles.factValue}>{current.relative_humidity_2m}%</Text></View>
              </View>

              <Text style={styles.summary}>
                {now[0]} now. Today reaches {degree(forecast.daily.temperature_2m_max[0] ?? current.temperature_2m, unit)} with a low near {degree(forecast.daily.temperature_2m_min[0] ?? current.temperature_2m, unit)}.
              </Text>

              <View style={styles.reminder}>
                <Text style={styles.reminderArrow}>↗</Text>
                <View style={styles.reminderCopy}><Text style={styles.reminderLabel}>Before you go</Text><Text style={styles.reminderText}>{reminder}</Text></View>
              </View>

              <View style={styles.panel}>
                <Text style={styles.eyebrow}>NEXT 12 HOURS</Text>
                <Text style={styles.panelTitle}>The day, at a glance</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hourly}>
                  {forecast.hourly.time.slice(hourlyStart, hourlyStart + 12).map((value, offset) => {
                    const index = hourlyStart + offset;
                    return (
                      <View style={styles.hourCard} key={value}>
                        <Text style={styles.hourTime}>{offset === 0 ? "Now" : hour(value)}</Text>
                        <Text style={styles.hourIcon}>{condition(forecast.hourly.weather_code[index] ?? 0)[1]}</Text>
                        <Text style={styles.hourTemp}>{degree(forecast.hourly.temperature_2m[index] ?? 0, unit)}</Text>
                        <Text style={styles.hourRain}>{forecast.hourly.precipitation_probability[index] ?? 0}%</Text>
                      </View>
                    );
                  })}
                </ScrollView>
              </View>

              <View style={styles.metricGrid}>
                <View style={styles.metricCard}>
                  <Text style={styles.eyebrow}>BAROMETER</Text>
                  <Text style={styles.metricValue}>{Math.round(current.pressure_msl)} <Text style={styles.metricUnit}>hPa</Text></Text>
                  <Text style={styles.metricNote}>Provider pressure · device sensor adapter follows.</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.eyebrow}>MOON</Text>
                  <View style={styles.moonRow}><Text style={styles.moon}>{moon[0]}</Text><View><Text style={styles.metricValue}>{moon[2]}%</Text><Text style={styles.metricNote}>{moon[1]}</Text></View></View>
                </View>
              </View>

              <View style={styles.panel}>
                <Text style={styles.eyebrow}>10-DAY OUTLOOK</Text>
                <Text style={styles.panelTitle}>What comes next</Text>
                {forecast.daily.time.map((date, index) => (
                  <View key={date} style={styles.dayRow}>
                    <Text style={styles.dayName}>{index === 0 ? "Today" : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(`${date}T12:00:00`))}</Text>
                    <Text style={styles.dayIcon}>{condition(forecast.daily.weather_code[index] ?? 0)[1]}</Text>
                    <Text style={styles.dayRain}>{forecast.daily.precipitation_probability_max[index] ?? 0}%</Text>
                    <Text style={styles.dayTemps}><Text style={styles.dayHigh}>{degree(forecast.daily.temperature_2m_max[index] ?? 0, unit)}</Text>  {degree(forecast.daily.temperature_2m_min[index] ?? 0, unit)}</Text>
                  </View>
                ))}
              </View>
            </>
          ) : null}

          <Text style={styles.attribution}>Forecast demonstration: Open-Meteo · Local time: {forecast?.timezone ?? "—"}</Text>
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  background: { flex: 1 },
  safe: { flex: 1 },
  content: { padding: 20, paddingBottom: 56, gap: 18 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 34, height: 34, textAlign: "center", paddingTop: 6, borderRadius: 17, overflow: "hidden", backgroundColor: "#91f3d1", color: "#09242a", fontSize: 16, fontWeight: "800" },
  brandText: { color: "#edf7f7", fontSize: 18, fontWeight: "800", letterSpacing: -.4 },
  unit: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, borderColor: "rgba(230,248,246,.18)", alignItems: "center", justifyContent: "center", backgroundColor: "rgba(5,22,29,.3)" },
  unitText: { color: "#edf7f7", fontWeight: "700" },
  locationButton: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "rgba(230,248,246,.12)" },
  locationDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#91f3d1" },
  locationText: { flex: 1, color: "#edf7f7", fontSize: 15, fontWeight: "600" },
  locationAction: { color: "#91f3d1", fontSize: 11 },
  error: { padding: 12, color: "#ffd1c8", backgroundColor: "rgba(120,37,31,.35)", borderRadius: 12 },
  loader: { marginVertical: 80 },
  hero: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 20 },
  conditionIcon: { width: 78, height: 78, textAlign: "center", paddingTop: 16, borderRadius: 39, overflow: "hidden", fontSize: 35, backgroundColor: "rgba(220,245,242,.08)" },
  temperature: { color: "#edf7f7", fontSize: 94, lineHeight: 94, fontWeight: "200", letterSpacing: -8 },
  condition: { color: "#d2e5e5", fontSize: 18 },
  quickFacts: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6 },
  factLabel: { color: "#91aeb1", fontSize: 10, textTransform: "uppercase", letterSpacing: 1 },
  factValue: { color: "#edf7f7", fontSize: 15, fontWeight: "700", marginTop: 4 },
  summary: { color: "#edf7f7", fontFamily: "serif", fontSize: 26, lineHeight: 36, letterSpacing: -.7, marginVertical: 8 },
  reminder: { flexDirection: "row", alignItems: "center", padding: 12, gap: 11, borderWidth: 1, borderColor: "rgba(145,243,209,.22)", borderRadius: 16, backgroundColor: "rgba(15,57,60,.42)" },
  reminderArrow: { width: 38, height: 38, textAlign: "center", paddingTop: 7, overflow: "hidden", borderRadius: 19, backgroundColor: "#91f3d1", color: "#09242a", fontSize: 18, fontWeight: "800" },
  reminderCopy: { flex: 1 },
  reminderLabel: { color: "#91f3d1", fontSize: 9, letterSpacing: 1.3, textTransform: "uppercase" },
  reminderText: { color: "#edf7f7", fontSize: 13, fontWeight: "600", marginTop: 3, lineHeight: 18 },
  panel: { padding: 18, borderWidth: 1, borderColor: "rgba(230,248,246,.13)", borderRadius: 24, backgroundColor: "rgba(7,27,35,.64)" },
  eyebrow: { color: "#91f3d1", fontSize: 10, letterSpacing: 1.6, fontWeight: "800" },
  panelTitle: { color: "#edf7f7", fontFamily: "serif", fontSize: 24, marginTop: 6, marginBottom: 16 },
  hourly: { gap: 8 },
  hourCard: { width: 68, alignItems: "center", gap: 7, paddingVertical: 10, borderRadius: 14, backgroundColor: "rgba(255,255,255,.025)" },
  hourTime: { color: "#91aeb1", fontSize: 11 },
  hourIcon: { fontSize: 23 },
  hourTemp: { color: "#edf7f7", fontSize: 16, fontWeight: "700" },
  hourRain: { color: "#5bd2dc", fontSize: 10 },
  metricGrid: { flexDirection: "row", gap: 12 },
  metricCard: { flex: 1, minHeight: 150, padding: 16, borderWidth: 1, borderColor: "rgba(230,248,246,.13)", borderRadius: 22, backgroundColor: "rgba(7,27,35,.64)" },
  metricValue: { color: "#edf7f7", fontSize: 28, fontWeight: "300", marginTop: 22, letterSpacing: -1.4 },
  metricUnit: { color: "#91aeb1", fontSize: 11 },
  metricNote: { color: "#91aeb1", fontSize: 10, lineHeight: 15, marginTop: 8 },
  moonRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  moon: { fontSize: 42, marginTop: 16 },
  dayRow: { minHeight: 48, flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: "rgba(230,248,246,.08)" },
  dayName: { width: 62, color: "#edf7f7", fontSize: 13, fontWeight: "700" },
  dayIcon: { flex: 1, fontSize: 20 },
  dayRain: { width: 42, color: "#5bd2dc", fontSize: 12 },
  dayTemps: { width: 72, color: "#91aeb1", fontSize: 13, textAlign: "right" },
  dayHigh: { color: "#edf7f7", fontWeight: "800" },
  attribution: { color: "#718f93", fontSize: 10, lineHeight: 15, textAlign: "center", marginTop: 8 },
});
