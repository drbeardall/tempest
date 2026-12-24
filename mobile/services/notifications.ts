import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import { BRAND } from "../../config/brand";
import { isConfiguredProjectId, reminderSeconds } from "./notification-policy";

const CHANNEL = "veyentra-preparation";
const REMINDER_ID = "veyentra-preparation-reminder";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureNotificationPermission(): Promise<void> {
  if (Platform.OS === "web") throw new Error("Use the native iPhone or Android app for local reminders.");
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: "Preparation reminders",
      importance: Notifications.AndroidImportance.DEFAULT,
      sound: null,
      vibrationPattern: [0, 180],
      description: "Optional reminders you schedule. These are not emergency or live hazard warnings.",
    });
  }
  let permission = await Notifications.getPermissionsAsync();
  if (!permission.granted && permission.canAskAgain) permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error("Notifications are not allowed. You can change this in device settings.");
}

/** One reminder per installation, replaced intentionally; no background weather monitoring. */
export async function schedulePreparationReminder(minutes: number): Promise<string> {
  const seconds = reminderSeconds(minutes);
  await ensureNotificationPermission();
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
  return Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: "Your preparation check",
      body: "Review current conditions, your layers, water plan, charged phone and backup power before leaving.",
      data: { screen: "Plan" },
      sound: false,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds,
      repeats: false,
      ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}),
    },
  });
}

export async function scheduleTestNotification(): Promise<string> {
  await ensureNotificationPermission();
  return Notifications.scheduleNotificationAsync({
    content: {
      title: `${BRAND.displayName} notification test`,
      body: "This tests local notification permission only. It does not confirm remote delivery or hazard monitoring.",
      sound: false,
      data: { screen: "Guide" },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, repeats: false, ...(Platform.OS === "android" ? { channelId: CHANNEL } : {}) },
  });
}

export async function cancelPreparationReminder(): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID);
}

/** Obtain a token only for an explicitly configured EAS project. Never log or publicly show it. */
export async function getConfiguredPushToken(): Promise<string> {
  const projectId = Constants.easConfig?.projectId ?? Constants.expoConfig?.extra?.eas?.projectId;
  if (!isConfiguredProjectId(projectId)) {
    throw new Error("Remote push is not configured. Link your own Expo project and configure APNs/FCM credentials first.");
  }
  await ensureNotificationPermission();
  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
