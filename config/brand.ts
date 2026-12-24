/** Proposed Veyentra brand definition. Brand is presentation configuration only.
 * Do not change persisted keys, API endpoints, bundle IDs or safety logic during a rename.
 * "Veyentra" is a working name pending market and trademark clearance.
 */
export const BRAND = {
  id: "tempest", // stable internal identity; NOT displayed
  displayName: "Veyentra",
  spokenName: "Veyentra",
  legacyNames: ["Tempest", "WeatherWell", "Solaventra"] as const,
  tagline: "Know what's ahead. Go prepared.",
  descriptor: "Weather, Health & Outdoor Safety",
  shortDescription:
    "Weather-aware guidance for your day, your health, and your next adventure.",
  assets: {
    icon: "brand/app-icon",
    wordmark: "brand/wordmark",
    defaultHero: "atmosphere/dawn-ridge",
  },
  palette: {
    night: "#0B1726",
    mineralTeal: "#176B6A",
    sunrise: "#F2B760",
    fog: "#C9DCE5",
    smoke: "#78818B",
    paper: "#F7F5EE",
    danger: "#B53730",
    caution: "#945300",
  },
  externalLinks: {
    privacy: null,
    support: null,
    website: null,
  } as {
    privacy: string | null;
    support: string | null;
    website: string | null;
  },
} as const;

export type AppBrand = typeof BRAND;

/** Keep presentation references centralized for future localization. */
export function brandedTitle(section?: string): string {
  return section ? `${section} | ${BRAND.displayName}` : BRAND.displayName;
}
