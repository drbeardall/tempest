/**
 * Field cards: short, calm reference cards for the moments when reading is hard.
 * Signs first, then what to do, most important step first. Every line traces to
 * an entry in the evidence registry that was read on the date recorded there.
 *
 * These describe published public-health guidance. They are not a diagnosis and
 * they do not replace a clinician, a care plan or an emergency dispatcher.
 */
import { RESPIRATOR_LIMITS, SMOKE_CONTEXT } from "./air.ts";
import { RIP_ESCAPE_STEPS, SNEAKER_WAVE_FACTS } from "./coast.ts";
import { CROSSING_PROMPT, LOST_IF_DANGEROUS, LOST_SIGNALS, LOST_STEPS, LOST_TELL_RESPONDERS, NO_TRAIN_DETECTION } from "./nav.ts";
import { LIGHTNING_RULES } from "./safety.ts";

export type CardId =
  | "heat-stroke"
  | "heat-exhaustion"
  | "hypothermia"
  | "frostbite"
  | "stroke"
  | "heart-attack"
  | "low-glucose"
  | "rip-current"
  | "sneaker-waves"
  | "cold-water"
  | "life-jacket"
  | "lightning"
  | "lost"
  | "smoke"
  | "water-advisories"
  | "algae"
  | "crossing"
  | "dehydration";

export interface FieldCard {
  id: CardId;
  title: string;
  /** One line under the title. */
  summary: string;
  group: "Emergencies" | "Heat and cold" | "Water and coast" | "On the trail" | "Air and water quality";
  /** True when the first action is to call 911. */
  call911: boolean;
  icon: string;
  /** Diagram to show with the card, by diagram id. */
  diagram?: "rip-current" | "sneaker-wave" | "lightning-shelter" | "cooling-points" | "life-jacket" | "cold-water" | "whistle" | "fifteen" | "layers" | "bearing";
  sections: { heading: string; items: string[]; ordered?: boolean }[];
  notes: string[];
  sourceIds: string[];
}

export const FIELD_CARDS: FieldCard[] = [
  {
    id: "heat-stroke",
    title: "Heat stroke",
    summary: "A medical emergency. Cool the person while help is on the way.",
    group: "Emergencies",
    call911: true,
    icon: "thermo-hot",
    diagram: "cooling-points",
    sections: [
      { heading: "Signs", items: ["Confusion, altered behavior or slurred speech", "Passing out", "Hot, dry skin, or heavy sweating", "Seizures", "A very high body temperature"] },
      {
        heading: "What to do",
        ordered: true,
        items: [
          "Call 911.",
          "Stay with the person until help arrives.",
          "Move them to a shaded, cool place and remove outer clothing.",
          "Cool them fast: a cold water or ice bath if you can. Otherwise wet the skin, lay cold wet cloths on it, or soak their clothing with cool water.",
          "Put cold wet cloths or ice on the head, neck, armpits and groin.",
          "Move air around them to speed cooling.",
        ],
      },
    ],
    notes: ["Skin can be dry or soaked. Sweating does not rule heat stroke out."],
    sourceIds: ["S21"],
  },
  {
    id: "heat-exhaustion",
    title: "Heat exhaustion",
    summary: "Stop, cool down and get checked. It can turn into heat stroke.",
    group: "Heat and cold",
    call911: false,
    icon: "sweat",
    sections: [
      { heading: "Signs", items: ["Headache, nausea or dizziness", "Weakness or irritability", "Thirst and heavy sweating", "Raised body temperature", "Passing less urine than usual"] },
      {
        heading: "What to do",
        ordered: true,
        items: [
          "Get out of the heat.",
          "Have the person evaluated at a clinic or emergency room. If that isn't possible, call 911.",
          "Stay with them.",
          "Remove unneeded clothing, including shoes and socks.",
          "Cool them with cold compresses, or have them wash their head, face and neck with cold water.",
          "Offer frequent small sips of cool water.",
        ],
      },
    ],
    notes: ["Confusion, slurred speech, passing out or a seizure means treat it as heat stroke: call 911."],
    sourceIds: ["S21"],
  },
  {
    id: "hypothermia",
    title: "Hypothermia",
    summary: "Dangerous cooling of the body. It happens above freezing too, especially when wet.",
    group: "Heat and cold",
    call911: false,
    icon: "thermo-cold",
    diagram: "layers",
    sections: [
      { heading: "Signs in adults", items: ["Shivering", "Exhaustion or drowsiness", "Confusion or memory loss", "Fumbling hands", "Slurred speech"] },
      { heading: "Signs in babies", items: ["Bright red, cold skin", "Very low energy"] },
      {
        heading: "What to do",
        ordered: true,
        items: [
          "Get medical attention right away. A body temperature below 95°F is an emergency.",
          "Get the person into a warm room or shelter.",
          "Remove any wet clothing.",
          "Warm the center of the body first (chest, neck, head and groin) with an electric blanket, or skin to skin under dry layers.",
          "Warm drinks can help someone who is awake. No alcohol. Never give drinks to someone who is unconscious.",
          "Once they are warmer, keep them dry and wrap the head and neck.",
        ],
      },
      { heading: "If they are unconscious or seem to have no pulse", ordered: true, items: ["Call 911.", "Handle them gently.", "Start CPR, even if they appear dead, and keep going until they respond or help arrives. Keep warming them."] },
    ],
    notes: ["Hypothermia is a medical emergency, not something to sleep off."],
    sourceIds: ["S49"],
  },
  {
    id: "frostbite",
    title: "Frostbite",
    summary: "Skin and tissue freezing, most often fingers, toes, nose and ears.",
    group: "Heat and cold",
    call911: false,
    icon: "frost",
    sections: [
      { heading: "Signs", items: ["Redness or pain can come first", "White or grayish-yellow skin", "Skin that feels unusually firm or waxy", "Numbness"] },
      { heading: "What to do", ordered: true, items: ["Seek medical care.", "Check for hypothermia too. It is the more serious of the two and needs emergency care.", "Get into a warm room as soon as you can."] },
      {
        heading: "Until you can be seen",
        items: [
          "Don't walk on frostbitten feet or toes unless you have to.",
          "Don't rub the area with snow or massage it.",
          "Soak it in warm water, comfortable to skin that isn't affected. Never hot. No water? Use body heat, such as fingers in an armpit.",
          "No heating pads, heat lamps, stoves, fireplaces or radiators: numb skin burns easily.",
        ],
      },
    ],
    notes: ["A numb area can be frostbitten without your noticing. Look, don't just feel."],
    sourceIds: ["S50", "S49"],
  },
  {
    id: "stroke",
    title: "Stroke signs",
    summary: "Sudden changes. Minutes matter: call 911.",
    group: "Emergencies",
    call911: true,
    icon: "think",
    sections: [
      {
        heading: "Any of these, suddenly",
        items: ["Numbness or weakness in the face, arm or leg, especially on one side", "Confusion, or trouble speaking or understanding", "Trouble seeing in one or both eyes", "Trouble walking, dizziness, or loss of balance", "A severe headache with no known cause"],
      },
      { heading: "What to do", ordered: true, items: ["Call 911 right away.", "Note the time the first sign appeared. Responders will ask."] },
    ],
    notes: ["Don't wait to see whether it passes, and don't drive yourself."],
    sourceIds: ["S46"],
  },
  {
    id: "heart-attack",
    title: "Heart attack signs",
    summary: "Call 911. Don't wait it out.",
    group: "Emergencies",
    call911: true,
    icon: "heart",
    sections: [
      {
        heading: "Signs",
        items: [
          "Chest pain or discomfort, in the center or left side, that lasts more than a few minutes or comes and goes",
          "Feeling weak, light-headed or faint, sometimes with a cold sweat",
          "Pain or discomfort in the jaw, neck or back",
          "Pain or discomfort in one or both arms or shoulders",
          "Shortness of breath",
        ],
      },
      { heading: "Other signs", items: ["Unusual or unexplained tiredness", "Nausea or vomiting"] },
      { heading: "What to do", ordered: true, items: ["Call 911 right away, for yourself or for someone else.", "If they collapse and someone trained is there, CPR or a defibrillator can help until responders arrive."] },
    ],
    notes: ["The sooner treatment starts, the less heart muscle is damaged.", "The other signs are more common in women."],
    sourceIds: ["S52"],
  },
  {
    id: "low-glucose",
    title: "Low blood sugar",
    summary: "For people who manage diabetes. Your own care plan comes first.",
    group: "Emergencies",
    call911: false,
    icon: "glucose",
    diagram: "fifteen",
    sections: [
      { heading: "Signs", items: ["Fast heartbeat, shaking or sweating", "Nervousness, irritability or confusion", "Dizziness", "Hunger"] },
      {
        heading: "If the person is awake and can swallow",
        ordered: true,
        items: [
          "Have 15 grams of fast-acting carbohydrate: 4 oz of juice or regular soda, 3–4 glucose tablets, or a tablespoon of sugar or honey.",
          "Wait 15 minutes, then check again.",
          "Still below 70 mg/dL? Repeat.",
          "Once back in range, eat a snack or meal.",
        ],
      },
      { heading: "If they are not awake, or can't swallow", ordered: true, items: ["Call 911.", "Don't give food or drink by mouth.", "If glucagon was prescribed and someone trained is there, they can use it as its instructions say."] },
    ],
    notes: ["Children often need less than 15 grams: follow the child's plan.", "Some people don't feel their lows. A reading matters even without symptoms.", "Water does not treat low blood sugar."],
    sourceIds: ["S16", "S17"],
  },
  {
    id: "rip-current",
    title: "Caught in a rip current",
    summary: "It pulls you out, not under. Don't fight it.",
    group: "Water and coast",
    call911: false,
    icon: "wave",
    diagram: "rip-current",
    sections: [{ heading: "What to do", ordered: true, items: RIP_ESCAPE_STEPS }],
    notes: ["A low rip-current forecast is not no risk. They form near jetties, piers and reefs in any conditions.", "Swim at beaches with lifeguards when you can, and never alone."],
    sourceIds: ["S53", "S30"],
  },
  {
    id: "sneaker-waves",
    title: "Sneaker waves",
    summary: "The Oregon coast's quiet killer. No forecast gives a probability for one.",
    group: "Water and coast",
    call911: false,
    icon: "wave",
    diagram: "sneaker-wave",
    sections: [{ heading: "What to know", items: SNEAKER_WAVE_FACTS }],
    notes: ["A calm-looking ocean is not evidence of safety. Watch for at least 20 minutes before you trust a beach."],
    sourceIds: ["S29"],
  },
  {
    id: "cold-water",
    title: "Cold water",
    summary: "Warm air says nothing about the water.",
    group: "Water and coast",
    call911: false,
    icon: "thermo-cold",
    diagram: "cold-water",
    sections: [
      { heading: "What to know", items: ["Cold shock is as severe in 50–60°F water as in near-freezing water.", "The danger is the first two to three minutes: gasping and losing control of your breathing.", "Always wear a life jacket.", "Dress for the water temperature, not the air.", "Leave a float plan with someone on shore."] },
      { heading: "If you go in", ordered: true, items: ["Stay calm and get your breathing under control.", "Get out of the water as quickly as you can.", "If you can't, keep still to hold heat: knees to chest, or huddle with others."] },
    ],
    notes: [],
    sourceIds: ["S28"],
  },
  {
    id: "life-jacket",
    title: "Life jackets",
    summary: "Worn and snug. Packed is not worn.",
    group: "Water and coast",
    call911: false,
    icon: "life-jacket",
    diagram: "life-jacket",
    sections: [{ heading: "Check the fit", ordered: true, items: ["Check the label for your weight and chest size.", "Fasten every buckle and zip.", "Have someone lift it at the shoulders. It should not ride up past your chin or ears.", "Children's sizes go by weight. An adult jacket will not work for a child."] }],
    notes: ["Wear it the whole time you're underway."],
    sourceIds: ["S27"],
  },
  {
    id: "lightning",
    title: "Thunder and lightning",
    summary: "If you can hear thunder, you are close enough to be struck.",
    group: "On the trail",
    call911: false,
    icon: "storm",
    diagram: "lightning-shelter",
    sections: [{ heading: "What to do", items: LIGHTNING_RULES }],
    notes: ["If someone is struck: call 911. They carry no charge and are safe to touch. Start CPR if they aren't breathing and use an AED if there is one."],
    sourceIds: ["S37"],
  },
  {
    id: "lost",
    title: "Lost or unsure",
    summary: "Stop first. Most people who stay put are found.",
    group: "On the trail",
    call911: false,
    icon: "compass",
    diagram: "whistle",
    sections: [
      { heading: "S.T.O.P.", ordered: true, items: LOST_STEPS.map((s) => `${s.title}. ${s.text}`) },
      { heading: "Signal", items: LOST_SIGNALS },
      { heading: "Tell responders", items: LOST_TELL_RESPONDERS },
    ],
    notes: [LOST_IF_DANGEROUS],
    sourceIds: ["S23", "S51"],
  },
  {
    id: "smoke",
    title: "Wildfire smoke",
    summary: "The fine particles are what hurt. Less time and less effort outside both help.",
    group: "Air and water quality",
    call911: false,
    icon: "smoke",
    sections: [
      { heading: "Lower your exposure", items: ["Shorten outdoor time and ease the effort when the AQI climbs.", "Indoors, keep one room clean: windows shut, a portable air cleaner running.", "Avoid adding indoor smoke: no candles, no frying, no vacuuming."] },
      { heading: "Masks", items: RESPIRATOR_LIMITS },
    ],
    notes: [SMOKE_CONTEXT, "Trouble breathing, chest pain or a racing heart in smoke needs medical help now."],
    sourceIds: ["S14", "S15", "S55"],
  },
  {
    id: "water-advisories",
    title: "Drinking water advisories",
    summary: "Three notices that sound alike and mean different things.",
    group: "Air and water quality",
    call911: false,
    icon: "drop",
    sections: [
      { heading: "Boil water", items: ["The concern is germs.", "Bring water to a rolling boil for 1 minute (3 minutes above 6,500 feet) before you drink it, or use bottled water."] },
      { heading: "Do not drink", items: ["The concern is chemicals or toxins.", "Boiling does NOT make it safe.", "Use bottled water for anything you swallow."] },
      { heading: "Do not use", items: ["No contact at all: not for washing or bathing either.", "Use bottled water for everything."] },
    ],
    notes: ["Follow the issuing utility's own instructions: they name what the problem is and what to do about it.", "Camping filters and boiling are no answer to fuel, chemicals or algal toxins."],
    sourceIds: ["S34"],
  },
  {
    id: "algae",
    title: "Harmful algal blooms",
    summary: "When in doubt, stay out. Dogs are at the greatest risk.",
    group: "Air and water quality",
    call911: false,
    icon: "drop",
    sections: [
      { heading: "Stay out if the water", items: ["Looks discolored, scummy or like spilled paint", "Has mats or foam on the surface", "Smells bad"] },
      { heading: "If you or a pet touched it", ordered: true, items: ["Rinse off with clean water right away.", "Don't let pets lick their fur.", "For symptoms in people, call Poison Control at 1-800-222-1222 or your doctor.", "For a pet, call a veterinarian at once. Animals can die within hours."] },
    ],
    notes: ["Boiling does not remove algal toxins, and camping filters are not a reliable answer. Don't refill from a bloom."],
    sourceIds: ["S36"],
  },
  {
    id: "crossing",
    title: "Railroad crossings",
    summary: "A reminder to look up. This app cannot detect a train.",
    group: "On the trail",
    call911: false,
    icon: "train",
    sections: [
      { heading: "At the tracks", ordered: true, items: CROSSING_PROMPT },
      { heading: "Worth knowing", items: ["A freight train at 55 mph can need more than a mile to stop.", "Stay at least 15 feet back from the rails.", "Trains run at any time, in either direction."] },
    ],
    notes: [NO_TRAIN_DETECTION],
    sourceIds: ["S26"],
  },
  {
    id: "dehydration",
    title: "Dehydration, and drinking too much",
    summary: "Both are real. Thirst and urine color tell you more than a quota.",
    group: "Heat and cold",
    call911: false,
    icon: "bottle",
    sections: [
      { heading: "Signs of dehydration", items: ["Thirst", "Dark yellow, strong-smelling urine, or passing less than usual", "Feeling dizzy, light-headed or tired", "A dry mouth"] },
      { heading: "Get emergency help for", items: ["Confusion or being hard to wake", "Fast breathing", "Cold or blotchy skin"] },
      { heading: "Don't overdo it", items: ["For work in the heat, NIOSH suggests about a cup (8 oz) every 15–20 minutes, and not more than 6 cups in an hour.", "Sweating for several hours? Food or a drink with electrolytes replaces what water can't."] },
    ],
    notes: ["On a fluid restriction from your clinician, your plan overrides everything on this card."],
    sourceIds: ["S19", "S06", "S21"],
  },
];

export function fieldCard(id: string): FieldCard | undefined {
  return FIELD_CARDS.find((c) => c.id === id);
}
