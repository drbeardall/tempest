import type { ExpoConfig, ConfigContext } from "expo/config";
import { BRAND } from "../config/brand.ts";

/** Public build configuration only: never place secrets in EXPO_PUBLIC_* values. */
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: BRAND.displayName,
  slug: "tempest-weather",
  ios: {
    ...config.ios,
    bundleIdentifier: "com.drbeardall.tempest",
    infoPlist: {
      ...config.ios?.infoPlist,
      NSLocationWhenInUseUsageDescription: `${BRAND.displayName} uses a location you choose for weather and navigation. Location access is optional.`,
    },
  },
  android: { ...config.android, package: "com.drbeardall.tempest" },
  extra: {
    ...config.extra,
    ...(process.env.EXPO_PUBLIC_EAS_PROJECT_ID ? { eas: { projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID } } : {}),
  },
});
