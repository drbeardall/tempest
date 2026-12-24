/**
 * Home readiness: things worth doing at home before the weather arrives.
 * Suggestions only. The app does not control anything in the house.
 */
import { alertState } from "./alerts.ts";
import type { UserPrefs, World } from "./model.ts";
import { fmtHour, HOUR, relativeDay } from "./time.ts";
import { fmtPrecip, fmtSpeed, fmtTemp } from "./units.ts";
import { hoursBetween } from "./wx.ts";

export interface HomeTask {
  id: string;
  title: string;
  when: string;
  trigger: string;
  steps: string[];
  icon: string;
  sourceIds: string[];
}

export function homeReadiness(world: World, prefs: UserPrefs): HomeTask[] {
  const out: HomeTask[] = [];
  const w = world.weather;
  const zone = world.place.zone;
  const sys = prefs.units;
  if (!w) return out;
  const next = hoursBetween(w, world.now, world.now + 48 * HOUR);
  const at = (t: number) => `${relativeDay(t, world.now, zone)} around ${fmtHour(t, zone)}`;

  const coldest = next.reduce<(typeof next)[number] | null>((a, b) => (b.tempC != null && (a == null || (a.tempC as number) > b.tempC) ? b : a), null);
  if (coldest && coldest.tempC != null && coldest.tempC <= 0.5) {
    out.push({
      id: "frost",
      title: "Frost is coming",
      when: at(coldest.t),
      trigger: `Forecast low ${fmtTemp(coldest.tempC, sys)}`,
      steps: ["Bring in or cover tender plants.", "Bring pets inside.", "Disconnect and drain garden hoses.", "Allow extra time for a frosty windshield and slick steps."],
      icon: "frost",
      sourceIds: [w.prov.sourceId],
    });
  }

  const gustiest = next.reduce<(typeof next)[number] | null>((a, b) => (b.gustKmh != null && (a == null || (a.gustKmh as number) < b.gustKmh) ? b : a), null);
  if (gustiest && gustiest.gustKmh != null && gustiest.gustKmh >= 55) {
    out.push({
      id: "wind",
      title: "Strong wind",
      when: at(gustiest.t),
      trigger: `Forecast gusts to ${fmtSpeed(gustiest.gustKmh, sys)}`,
      steps: [
        "Tie down or bring in bins, furniture and decorations.",
        "Charge phones and a power bank now, in case the power goes out.",
        "Know where your flashlights are. Use them instead of candles.",
        "Park away from large trees if you can.",
        "If you use a generator, run it outdoors only, well away from windows. Check that your carbon monoxide alarm works.",
      ],
      icon: "wind",
      sourceIds: [w.prov.sourceId],
    });
  }

  const rainTotal = next.reduce((s, p) => s + (p.precipMm ?? 0), 0);
  if (rainTotal >= 20) {
    out.push({
      id: "rain",
      title: "Heavy rain over two days",
      when: "Next 48 hours",
      trigger: `About ${fmtPrecip(rainTotal, sys)} forecast`,
      steps: ["Clear leaves from gutters, downspouts and the nearest storm drain.", "Move anything that shouldn't get wet off the ground.", "Never drive through a flooded road."],
      icon: "rain",
      sourceIds: [w.prov.sourceId],
    });
  }

  const hottest = next.reduce<(typeof next)[number] | null>((a, b) => (b.apparentC != null && (a == null || (a.apparentC as number) < b.apparentC) ? b : a), null);
  if (hottest && hottest.apparentC != null && hottest.apparentC >= 32) {
    out.push({
      id: "heat",
      title: "A hot day",
      when: at(hottest.t),
      trigger: `Feels like ${fmtTemp(hottest.apparentC, sys)}`,
      steps: ["Close blinds on the sunny side early and air the house out at night.", "Check on older neighbors and anyone without air conditioning.", "Never leave people or pets in a parked car.", "Keep medicines within the temperatures on their labels."],
      icon: "thermo-hot",
      sourceIds: [w.prov.sourceId, "S21"],
    });
  }

  const aqiPeak = world.air ? Math.max(0, ...world.air.hourly.filter((a) => a.t >= world.now && a.t < world.now + 48 * HOUR).map((a) => a.usAqi ?? 0)) : 0;
  if (aqiPeak > 100) {
    out.push({
      id: "smoke",
      title: "Poor air on the way",
      when: "Next 48 hours",
      trigger: `Forecast AQI up to ${Math.round(aqiPeak)}`,
      steps: [
        "Keep windows and doors closed while the air is bad.",
        "Run a portable air cleaner in the room you use most, or set central air to recirculate with a MERV-13 or better filter.",
        "Skip frying, vacuuming, candles and wood fires indoors.",
        "If the house gets too hot with the windows shut, go somewhere with cooled, filtered air.",
      ],
      icon: "smoke",
      sourceIds: ["S14", world.air?.prov.sourceId ?? "S14"],
    });
  }

  const severe = world.alerts.alerts.filter((a) => alertState(a, world.now) !== "ended" && (a.severity === "Severe" || a.severity === "Extreme"));
  for (const a of severe) {
    out.unshift({
      id: `alert-${a.id}`,
      title: a.event,
      when: a.onset ? at(a.onset) : "Now",
      trigger: `${a.senderName}`,
      steps: a.instruction ? a.instruction.split(/\n\n+/).map((s) => s.replace(/\n/g, " ").trim()).filter(Boolean) : ["Follow the issuer's instructions."],
      icon: "alert",
      sourceIds: ["S40"],
    });
  }
  return out;
}
