import * as Notifications from "expo-notifications";
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { WorkspaceData } from "@hamid/domain";
import { apiResponse } from "./api";
import { supabase } from "./supabase";
import { personalReminders, reminderChanges } from "../lib/reminder-plan";
let notificationWork: Promise<void> = Promise.resolve();
let deviceWork: Promise<unknown> = Promise.resolve();
let deviceEpoch = 0;
let lastRegisteredDevice: { userId: string; token: string; at: number } | null =
  null;
function serialDeviceWork<T>(work: () => Promise<T>): Promise<T> {
  const result = deviceWork.then(work, work);
  deviceWork = result.catch(() => {});
  return result;
}
function serialNotificationWork(work: () => Promise<void>) {
  const result = notificationWork.then(work, work);
  notificationWork = result.catch(() => {});
  return result;
}
export async function configureNotifications() {
  if (Platform.OS === "web") return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("personal-reminders", {
      name: "Personal reminders",
      importance: AndroidImportance.DEFAULT,
      sound: null,
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
  if (Platform.OS === "android")
    await Notifications.setNotificationChannelAsync("app-updates", {
      name: "App updates",
      importance: AndroidImportance.DEFAULT,
      sound: null,
      lockscreenVisibility: AndroidNotificationVisibility.PRIVATE,
    });
}
async function registerPush(
  data: WorkspaceData,
  devicePushToken?: Notifications.DevicePushToken,
) {
  const epoch = deviceEpoch;
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  // Expo supports Android emulators with Google Play services as well as phones.
  if (!projectId || Platform.OS === "web") return false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let token: string;
  try {
    token = (
      await Promise.race([
        Notifications.getExpoPushTokenAsync({ projectId, devicePushToken }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(
            () => reject(Error("Push registration timed out.")),
            25000,
          );
        }),
      ])
    ).data;
  } finally {
    clearTimeout(timer);
  }
  let installation = await SecureStore.getItemAsync("hamid-installation");
  if (!installation) {
    installation = Crypto.randomUUID();
    await SecureStore.setItemAsync("hamid-installation", installation);
  }
  const session = (await supabase.auth.getSession()).data.session;
  if (!data.identity || session?.user.id !== data.identity.userId) return false;
  return serialDeviceWork(async () => {
    if (epoch !== deviceEpoch) return false;
    const current = (await supabase.auth.getSession()).data.session;
    if (!current || current.user.id !== data.identity?.userId) return false;
    if (
      lastRegisteredDevice?.userId === current.user.id &&
      lastRegisteredDevice.token === token &&
      Date.now() - lastRegisteredDevice.at < 10 * 60000
    )
      return true;
    const response = await apiResponse(
      "/api/mobile/devices",
      {
        method: "POST",
        body: JSON.stringify({
          action: "register",
          installation,
          token,
          platform: Platform.OS,
        }),
        signal: AbortSignal.timeout(10000),
      },
      current.access_token,
    );
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw Error("The device registration service is unavailable.");
    const result: unknown = await response.json();
    if (
      !result ||
      typeof result !== "object" ||
      !("ok" in result) ||
      result.ok !== true
    )
      throw Error("The device registration was not confirmed.");
    lastRegisteredDevice = { userId: current.user.id, token, at: Date.now() };
    return true;
  });
}
export async function enableReminders(data: WorkspaceData): Promise<string> {
  await configureNotifications();
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted)
    throw Error(
      "Notifications are off. You can enable them from Android app settings.",
    );
  await schedulePersonalReminders(data);
  let registered: boolean;
  try {
    registered = await registerPush(data);
  } catch {
    return "Local reminders enabled. Remote registration could not finish. Check your connection and try again.";
  }
  return registered
    ? "Reminders and update alerts are enabled. Send a test notification to check delivery on this device."
    : "Local reminders enabled. Remote notifications will be available after push setup.";
}
export function watchPushTokenChanges(data: WorkspaceData) {
  if (Platform.OS === "web" || !data.identity) return () => {};
  let disposed = false;
  const update = async (devicePushToken?: Notifications.DevicePushToken) => {
    if (disposed || !(await Notifications.getPermissionsAsync()).granted)
      return;
    await registerPush(data, devicePushToken);
  };
  void update().catch(() => {});
  const subscription = Notifications.addPushTokenListener((token) => {
    // Reuse the emitted token: asking the native module for it emits this event again.
    void update(token).catch(() => {});
  });
  return () => {
    disposed = true;
    subscription.remove();
  };
}
export function schedulePersonalReminders(data: WorkspaceData) {
  return serialNotificationWork(() => scheduleReminders(data));
}
async function scheduleReminders(data: WorkspaceData) {
  if (Platform.OS === "web") return;
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return;
  await configureNotifications();
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  const now = Date.now();
  const desired = personalReminders(data, now);
  const changes = reminderChanges(
    existing.map((item) => ({
      identifier: item.identifier,
      at: item.content.data?.at,
      userId: item.content.data?.userId,
    })),
    desired,
    now,
  );
  for (const identifier of changes.cancel)
    await Notifications.cancelScheduledNotificationAsync(identifier);
  for (const entry of changes.schedule) {
    await Notifications.scheduleNotificationAsync({
      identifier: entry.identifier,
      content: {
        title: "HAMID OS",
        body: "You have a personal reminder. Open your private workspace to review it.",
        data: { href: entry.href, userId: entry.userId, at: entry.at },
        sound: false,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(entry.at),
        channelId: "personal-reminders",
      },
    });
  }
}
export async function removeDeviceRegistration(online = true) {
  if (Platform.OS === "web") return;
  // Invalidate slow token lookups before waiting for any pending registration.
  deviceEpoch++;
  lastRegisteredDevice = null;
  const installation = await SecureStore.getItemAsync("hamid-installation");
  await serialDeviceWork(async () => {
    if (installation && online)
      await apiResponse("/api/mobile/devices", {
        method: "POST",
        body: JSON.stringify({ action: "unregister", installation }),
        signal: AbortSignal.timeout(5000),
      }).catch(() => {});
  });
  await serialNotificationWork(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    Notifications.clearLastNotificationResponse();
  });
}
export function safeNotificationHref(href: unknown) {
  return typeof href === "string" &&
    /^\/(task\/[a-f0-9-]{36}|project\/[a-f0-9-]{36}|planner|notifications|updates)$/.test(
      href,
    )
    ? href
    : "/notifications";
}
export async function sendTestNotification(userId: string) {
  if (!(await Notifications.getPermissionsAsync()).granted)
    throw Error(
      "Allow notifications in Android app settings before sending a test.",
    );
  if (
    Platform.OS === "android" &&
    (await Notifications.getNotificationChannelAsync("personal-reminders"))
      ?.importance === AndroidImportance.NONE
  )
    throw Error(
      "Turn on the Personal reminders channel in Android notification settings.",
    );
  const installation = await SecureStore.getItemAsync("hamid-installation");
  if (!installation) throw Error("Enable device reminders first.");
  const testId = Crypto.randomUUID();
  let received!: () => void;
  let timeout!: ReturnType<typeof setTimeout>;
  const delivery = new Promise<void>((resolve, reject) => {
    received = resolve;
    timeout = setTimeout(
      () =>
        reject(
          Error(
            "The test has not arrived yet. Check Android notification settings and your connection, then try again.",
          ),
        ),
      25000,
    );
  });
  // Attach the rejection handler before the HTTP request so a slow request cannot leak it.
  void delivery.catch(() => {});
  const listener = Notifications.addNotificationReceivedListener(
    (notification) => {
      const data = notification.request.content.data;
      if (data?.testId === testId && data?.userId === userId) received();
    },
  );
  try {
    await apiResponse("/api/mobile/devices", {
      method: "POST",
      body: JSON.stringify({ action: "test", installation, testId }),
    });
    await delivery;
    return "Test notification received. Delivery works on this device.";
  } finally {
    clearTimeout(timeout);
    listener.remove();
  }
}
