/**
 * Evidence registry. Every substantive rule and every piece of health or safety
 * wording points at an entry here. `checked` is the date a person or agent last
 * read the source and confirmed the fact as used. Nothing here has been reviewed by
 * a clinician: CLINICAL_REVIEW_STATE says so in the app, and docs/VEYENTRA_STATUS.md
 * says what that review still has to cover.
 */

export interface EvidenceSource {
  id: string;
  title: string;
  publisher: string;
  url: string;
  /** What this app uses it for. */
  supports: string;
  /** ISO date the fact was last checked against the source, or null if not checked. */
  checked: string | null;
  /** Context that limits how far the source can be stretched. */
  limits?: string;
}

export const EVIDENCE_VERSION = "2026.12.23";
export const CLINICAL_REVIEW_STATE = "development-only: not clinically reviewed";

const C = "2026-12-23";

export const EVIDENCE: EvidenceSource[] = [
  { id: "S01", title: "WeatherKit", publisher: "Apple", url: "https://developer.apple.com/weatherkit/", supports: "Candidate licensed provider. Not connected.", checked: null },
  { id: "S02", title: "WeatherAttribution", publisher: "Apple", url: "https://developer.apple.com/documentation/weatherkit/weatherattribution", supports: "Attribution rules if WeatherKit is connected.", checked: null },
  { id: "S03", title: "Fluid Replacement for the Physically Active (2017)", publisher: "National Athletic Trainers' Association", url: "https://www.nata.org/sites/default/files/2025-08/fluid_replacement_for_the_physically_active.pdf", supports: "Field sweat-loss approximation (mass change + intake − urine).", checked: null, limits: "Athletic settings. A practical approximation, not a diagnostic test." },
  { id: "S04", title: "Expanded prediction equations of human sweat loss and water needs (2009)", publisher: "Gonzalez et al., J Appl Physiol", url: "https://pubmed.ncbi.nlm.nih.gov/19407259/", supports: "Candidate sweat-loss model. Not adopted: coefficients and validity range not yet evaluated.", checked: null },
  { id: "S05", title: "Outdoor WBGT calculator", publisher: "OSHA", url: "https://www.osha.gov/heat-exposure/wbgt-calculator", supports: "WBGT is distinct from heat index and wet-bulb temperature. Not computed by this app.", checked: null },
  { id: "S06", title: "Heat stress recommendations", publisher: "NIOSH (CDC)", url: "https://www.cdc.gov/niosh/heat-stress/recommendations/index.html", supports: "Hot-work drinking guidance: 1 cup (8 oz) every 15–20 min for moderate activity under 2 hours; no more than 6 cups an hour; acclimatize over 7–14 days.", checked: C, limits: "Occupational hot work. Not a universal all-day drinking schedule." },
  { id: "S07", title: "Fluid replacement statement overview", publisher: "NATA", url: "https://www.nata.org/press-release/nata-publishes-new-fluid-replacement-physically-active-position-statement-journal-athletic-training", supports: "Avoid both dehydration and over-consumption.", checked: null },
  { id: "S08", title: "Fluid management in kidney disease", publisher: "National Kidney Foundation", url: "https://www.kidney.org/news-stories/dos-and-don-ts-fluid-management-kidney-disease", supports: "Prescribed fluid limits are kept; the app never raises them.", checked: null },
  { id: "S09", title: "Tips to stay safe in the sun: sunscreen and sunglasses", publisher: "FDA", url: "https://www.fda.gov/consumers/consumer-updates/tips-stay-safe-sun-sunscreen-sunglasses", supports: "Sunglasses: look for UV400 or 100% UV protection; dark tint does not indicate UV protection; wraparound frames cover more.", checked: C },
  { id: "S10", title: "Nonprescription sunglasses guidance", publisher: "FDA", url: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-document-nonprescription-sunglasses-guidance-industry", supports: "Impact resistance and UV labeling are separate properties.", checked: null },
  { id: "S11", title: "Sunscreen FAQs", publisher: "American Academy of Dermatology", url: "https://www.aad.org/media/stats-sunscreen", supports: "Broad-spectrum, water-resistant, SPF 30 or higher; about 1 oz for an adult; apply 15 min before; reapply every 2 hours and after swimming or sweating.", checked: C },
  { id: "S12", title: "Your Feet and Diabetes", publisher: "CDC", url: "https://www.cdc.gov/diabetes/diabetes-complications/diabetes-and-your-feet.html", supports: "Daily foot checks, well-fitting shoes and socks, never barefoot; nerve damage can hide pain.", checked: C },
  { id: "S13", title: "Ten Essentials", publisher: "National Park Service", url: "https://www.nps.gov/articles/10essentials.htm", supports: "Packing categories: navigation, sun protection, extra clothing, illumination, first aid, fire, repair kit, nutrition, hydration, emergency shelter.", checked: C },
  { id: "S14", title: "When Smoke is in the Air", publisher: "AirNow (EPA)", url: "https://www.airnow.gov/wildfires/when-smoke-is-in-the-air/", supports: "Smoke: limit outdoor exertion; cloth masks do not protect; N95 respirators can; clean-air room.", checked: C },
  { id: "S15", title: "Wildland Fire Smoke", publisher: "NIOSH (CDC)", url: "https://www.cdc.gov/niosh/outdoor-workers/about/wildfire-smoke.html", supports: "N95 respirators reduce particle exposure, do not protect against gases such as carbon monoxide, need a face seal, and add heat burden.", checked: C },
  { id: "S16", title: "Low Blood Sugar (Hypoglycemia)", publisher: "CDC", url: "https://www.cdc.gov/diabetes/about/low-blood-sugar-hypoglycemia.html", supports: "Low blood sugar is below 70 mg/dL; symptoms; some people have no symptoms.", checked: C },
  { id: "S17", title: "Treatment of Low Blood Sugar", publisher: "CDC", url: "https://www.cdc.gov/diabetes/treatment/treatment-low-blood-sugar-hypoglycemia.html", supports: "15-15 rule for a reading below 70 mg/dL when awake and able to swallow; severely low is below 55 mg/dL; young children may need less.", checked: C, limits: "Adults. Individual care plans and children need their own guidance." },
  { id: "S18", title: "Managing Diabetes in the Heat", publisher: "CDC", url: "https://www.cdc.gov/diabetes/articles/managing-diabetes-in-the-heat.html", supports: "Protect insulin, meters, pumps and strips from heat; do not put insulin directly on ice or a gel pack.", checked: C },
  { id: "S19", title: "Dehydration", publisher: "NHS", url: "https://www.nhs.uk/conditions/dehydration/", supports: "Possible signs: thirst, dark yellow strong-smelling urine, urinating less, dizziness, tiredness, dry mouth.", checked: C },
  { id: "S20", title: "Urine: abnormal color", publisher: "MedlinePlus", url: "https://medlineplus.gov/ency/article/003139.htm", supports: "Foods, vitamins and medicines also change urine color.", checked: null },
  { id: "S21", title: "Heat-related Illnesses", publisher: "NIOSH (CDC)", url: "https://www.cdc.gov/niosh/heat-stress/about/illnesses.html", supports: "Heat stroke, heat exhaustion, rhabdomyolysis, heat syncope and heat cramps: symptoms and first aid.", checked: C, limits: "Written for workers; first aid wording reused for general outdoor activity pending clinical review." },
  { id: "S22", title: "CLHeading", publisher: "Apple", url: "https://developer.apple.com/documentation/corelocation/clheading", supports: "Negative heading accuracy means the heading is invalid.", checked: null },
  { id: "S23", title: "If You Get Lost", publisher: "US Forest Service", url: "https://www.fs.usda.gov/visit/know-before-you-go/if-you-get-lost", supports: "S.T.O.P.: stop, think, observe, plan; stay put at nightfall, if injured, or near exhaustion.", checked: C },
  { id: "S24", title: "Recommended Dexcom G7 iPhone settings", publisher: "Dexcom", url: "https://www.dexcom.com/en-us/faqs/what-are-the-recommended-dexcom-g7-iphone-settings", supports: "Low Power Mode may stop the G7 app running in the background and delay alerts; keep Bluetooth and notifications on.", checked: C, limits: "One device. Other medical devices have their own instructions." },
  { id: "S25", title: "Responding to audio route changes", publisher: "Apple", url: "https://developer.apple.com/documentation/avfaudio/responding-to-audio-route-changes", supports: "A connected audio route does not prove a device is being worn.", checked: null },
  { id: "S26", title: "Track safety basics", publisher: "Operation Lifesaver", url: "https://oli.org/safety-near-trains/track-safety-basics", supports: "Cross only at designated crossings; trains are quieter and faster than expected; no headphones near tracks; stay 15 feet back.", checked: C },
  { id: "S27", title: "Wearing your life jacket", publisher: "US Coast Guard", url: "https://uscgboating.org/recreational-boaters/life-jacket-wear-wearing-your-life-jacket.php", supports: "Wear it whenever underway; check label weight and chest size; it should not rise above the chin or ears.", checked: C },
  { id: "S28", title: "Cold Water Hazards and Safety", publisher: "National Weather Service", url: "https://www.weather.gov/safety/coldwater", supports: "Cold shock can be as severe at 50–60°F as at 35°F; warm air does not mean warm water; wear a life jacket; dress for the water temperature.", checked: C },
  { id: "S29", title: "Sneaker waves, high waves and log rolls", publisher: "National Weather Service", url: "https://www.weather.gov/safety/ripcurrent-waves", supports: "Sneaker waves arrive after 10–20 minute lulls and can run more than 150 feet up the beach; never turn your back on the ocean; stay off logs.", checked: C },
  { id: "S30", title: "Surf zone forecast: rip current risk", publisher: "National Weather Service", url: "https://www.weather.gov/safety/ripcurrent-forecasts", supports: "Low, moderate and high rip current risk definitions; low risk is not no risk.", checked: C },
  { id: "S31", title: "National rip-current forecast model", publisher: "NOAA", url: "https://oceanservice.noaa.gov/news/apr21/rip-current-forecast.html", supports: "A rip-current probability is not a sneaker-wave or drowning probability.", checked: null },
  { id: "S32", title: "Current beach monitoring conditions", publisher: "Oregon Health Authority", url: "https://www.oregon.gov/oha/ph/healthyenvironments/recreation/beachwaterquality/pages/status.aspx", supports: "Oregon ocean beaches are monitored mid-May to mid-September. The page states the 2026 season has ended and lists every beach as not monitored.", checked: C, limits: "Read from a stored copy dated 2026-11-09." },
  { id: "S33", title: "Safely visiting oceans, lakes and rivers", publisher: "CDC", url: "https://www.cdc.gov/healthy-swimming/safety/how-to-safely-visit-oceans-lakes-and-rivers.html", supports: "Check advisories; stay out of cloudy, discolored or smelly water and away from draining pipes; cover wounds; don't swallow the water.", checked: C },
  { id: "S34", title: "Drinking water advisories", publisher: "CDC", url: "https://www.cdc.gov/water-emergency/about/drinking-water-advisories-an-overview.html", supports: "Boil-water (germs): rolling boil 1 minute, 3 minutes above 6,500 ft. Do-not-drink (chemicals or toxins): boiling does not make it safe. Do-not-use: no contact.", checked: C },
  { id: "S35", title: "Shellfish biotoxin closures", publisher: "Oregon Department of Agriculture", url: "https://www.oregon.gov/oda/food-safety/shellfish/pages/shellfish-closures.aspx", supports: "Shellfish harvest closures are separate from beach access and swimming advisories.", checked: null },
  { id: "S36", title: "Harmful Algal Blooms and Your Health", publisher: "CDC", url: "https://www.cdc.gov/harmful-algal-blooms/about/index.html", supports: "Stay out of discolored, scummy or bad-smelling water; keep pets out; rinse after contact; Poison Control 1-800-222-1222.", checked: C },
  { id: "S37", title: "Lightning safety", publisher: "National Park Service", url: "https://www.nps.gov/articles/lightning-safety.htm", supports: "Safe shelter is an enclosed building or hard-top vehicle. Tents, picnic shelters and porches are not. Wait 30 minutes after the last thunder.", checked: C },
  { id: "S38", title: "General Wellness: Policy for Low Risk Devices", publisher: "FDA", url: "https://www.fda.gov/regulatory-information/search-fda-guidance-documents/general-wellness-policy-low-risk-devices", supports: "Regulatory boundary between wellness and disease-related functions. Each module needs its own assessment.", checked: null },
  { id: "S39", title: "Cyanobacteria and treatment limitations", publisher: "Oregon DEQ", url: "https://deqblog.com/2022/07/08/cyanohabs/", supports: "Camping filters and boiling are not a reliable answer to cyanotoxins.", checked: null },
  { id: "S40", title: "NWS API", publisher: "National Weather Service", url: "https://www.weather.gov/documentation/services-web-api", supports: "Official US alerts by point. Connected.", checked: C },
  { id: "S41", title: "AirNow API", publisher: "EPA AirNow", url: "https://docs.airnowapi.org/webservices", supports: "Monitor-based AQI. Needs a key. Not connected.", checked: null },
  { id: "S42", title: "CO-OPS Data API", publisher: "NOAA", url: "https://api.tidesandcurrents.noaa.gov/api/prod/", supports: "Tide predictions by station and datum. Connected.", checked: C },
  { id: "S43", title: "Water Data APIs", publisher: "USGS", url: "https://api.waterdata.usgs.gov/", supports: "River gauges. Not connected.", checked: null },
  { id: "S44", title: "Pedestrian visibility and distraction", publisher: "NHTSA", url: "https://www.nhtsa.gov/stay-vigilant-pedestrians-and-children", supports: "Be visible at night; no guarantee a driver sees you.", checked: null },
  { id: "S45", title: "Understanding Blood Pressure Readings", publisher: "American Heart Association", url: "https://www.heart.org/en/health-topics/high-blood-pressure/understanding-blood-pressure-readings", supports: "Adult categories: normal, elevated, stage 1, stage 2, severe hypertension, hypertensive emergency (above 180 and/or 120 with symptoms: call 911).", checked: C, limits: "Adults, office-style readings. A single home reading is not a diagnosis." },
  { id: "S46", title: "Signs and Symptoms of Stroke", publisher: "CDC", url: "https://www.cdc.gov/stroke/signs-symptoms/", supports: "Sudden numbness or weakness on one side, confusion or trouble speaking, trouble seeing, trouble walking with dizziness or loss of balance, severe headache: call 911.", checked: C },
  { id: "S47", title: "AQI Basics", publisher: "AirNow (EPA)", url: "https://www.airnow.gov/aqi/aqi-basics/", supports: "US AQI categories and index ranges.", checked: C },
  { id: "S48", title: "UV Index Scale", publisher: "EPA", url: "https://www.epa.gov/sunsafety/uv-index-1", supports: "UV index categories: 0–2 low, 3–5 moderate, 6–7 high, 8–10 very high, 11+ extreme.", checked: C },
  { id: "S49", title: "Preventing Hypothermia", publisher: "CDC", url: "https://www.cdc.gov/winter-weather/prevention/index.html", supports: "Adult warning signs: shivering, exhaustion, confusion, fumbling hands, memory loss, slurred speech, drowsiness. Get medical attention, warm shelter, remove wet clothing, warm under dry layers.", checked: C },
  { id: "S50", title: "Preventing Frostbite", publisher: "CDC", url: "https://www.cdc.gov/winter-weather/prevention/preventing-frostbite.html", supports: "Signs: white or grayish-yellow skin, unusually firm or waxy skin, numbness.", checked: C },
  { id: "S51", title: "Outdoor Emergency Plan", publisher: "National Park Service", url: "https://www.nps.gov/articles/gtgemergencyplan.htm", supports: "Whistle in threes; tell 911 your coordinates, trail name, last known location, landmarks and clothing colors.", checked: C },
  { id: "S52", title: "About heart attack symptoms, risk, and recovery", publisher: "CDC", url: "https://www.cdc.gov/heart-disease/about/heart-attack.html", supports: "Chest pain or discomfort; pain in jaw, neck, back, arms or shoulders; feeling weak, light-headed or faint; shortness of breath; other signs such as unusual tiredness and nausea: call 911 immediately. Faster treatment limits damage to the heart muscle.", checked: C },
  { id: "S53", title: "Rip currents: how to escape", publisher: "National Weather Service", url: "https://www.weather.gov/safety/ripcurrent-surviving", supports: "Stay calm, don't fight the current, swim across it following the shoreline, then back to shore; if you can't escape, float; wave and yell.", checked: C },
  { id: "S54", title: "988 Suicide & Crisis Lifeline", publisher: "SAMHSA", url: "https://988lifeline.org/", supports: "Call or text 988 in the United States.", checked: null, limits: "United States only." },
  { id: "S55", title: "Air Quality Guide for Particle Pollution (EPA-452/F-23-002)", publisher: "AirNow (EPA)", url: "https://www.airnow.gov/sites/default/files/2023-03/air-quality-guide-for-particle-pollution_0.pdf", supports: "What to do at each AQI category, for sensitive groups and for everyone else.", checked: C },
];

const BY_ID = new Map(EVIDENCE.map((e) => [e.id, e]));

export function evidence(id: string): EvidenceSource | undefined {
  return BY_ID.get(id);
}

/** Rule and heuristic versions. A heuristic is always labeled as one. */
export const RULES = {
  "H-CLOTH-1": { version: "0.3.0", kind: "heuristic", title: "Clothing bands by apparent temperature, effort and wind" },
  "H-UMB-1": { version: "0.2.0", kind: "heuristic", title: "Umbrella suitability by gusts and hands-free need" },
  "H-SUN-1": { version: "0.2.0", kind: "heuristic", title: "Sun likelihood from forecast cloud cover and rain chance" },
  "H-COMFORT-1": { version: "0.2.0", kind: "heuristic", title: "Walking comfort from apparent temperature, wind and rain" },
  "H-PACE-1": { version: "0.2.0", kind: "heuristic", title: "Route time: Naismith-style ascent allowance, used only when pace excludes terrain" },
  "R-HYDRATE-1": { version: "0.4.0", kind: "rule", title: "Water to carry = planning rate × leg time + one explicit reserve" },
  "R-REFILL-1": { version: "0.2.0", kind: "rule", title: "A refill under advisory, closed, seasonal, unverified or inaccessible is removed from the plan" },
  "R-AQI-1": { version: "0.2.0", kind: "rule", title: "AQI category actions follow the AirNow particle pollution guide" },
  "R-ALERT-1": { version: "0.2.0", kind: "rule", title: "Official alerts outrank comfort and are never downgraded" },
  "R-WATER-1": { version: "0.3.0", kind: "rule", title: "Water-quality status vocabulary and activity scope" },
  "R-COAST-1": { version: "0.2.0", kind: "rule", title: "Coastal hazards shown as separate panels; no invented probabilities" },
  "R-REDFLAG-1": { version: "0.3.0", kind: "rule", title: "Red-flag symptoms route to emergency content before anything else" },
  "R-BP-1": { version: "0.1.0", kind: "rule", title: "Blood pressure reading categories (AHA)" },
  "R-GLUCOSE-1": { version: "0.2.0", kind: "rule", title: "Glucose reading handling: units, staleness, low-reading education" },
  "R-LIGHTNING-1": { version: "0.1.0", kind: "rule", title: "Thunder forecast removes umbrella and tent as shelter" },
  "R-GUIDE-1": { version: "0.3.0", kind: "rule", title: "Guide answers are built from engine output; AI text is checked before display" },
} as const;

export type RuleId = keyof typeof RULES;
