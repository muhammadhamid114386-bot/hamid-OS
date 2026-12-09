import * as Notifications from "expo-notifications";
import {
  AndroidImportance,
  AndroidNotificationVisibility,
} from "expo-notifications";
import * as Device from "expo-device";
import * as SecureStore from "expo-secure-store";
import * as Crypto from "expo-crypto";
import Constants from "expo-constants";
import { Platform } from "react-native";
import type { WorkspaceData } from "@hamid/domain";
import { api, apiResponse } from "./api";
import { supabase } from "./supabase";
import { personalReminders, reminderChanges } from "../lib/reminder-plan";
let notificationWork: Promise<void> = Promise.resolve();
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
}
async function registerPush(data: WorkspaceData) {
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;
  if (!projectId || !Device.isDevice) return false;
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  let installation = await SecureStore.getItemAsync("hamid-installation");
  if (!installation) {
    installation = Crypto.randomUUID();
    await SecureStore.setItemAsync("hamid-installation", installation);
  }
  const session = (await supabase.auth.getSession()).data.session;
  if (!data.identity || session?.user.id !== data.identity.userId) return false;
  await api(
    "/api/mobile/devices",
    {
      action: "register",
      installation,
      token,
      platform: Platform.OS,
    },
    session.access_token,
  );
  return true;
}
export async function enableReminders(data: WorkspaceData): Promise<string> {
  await configureNotifications();
  const permission = await Notifications.requestPermissionsAsync();
  if (!permission.granted)
    throw Error(
      "Notifications are off. You can enable them from Android app settings.",
    );
  await schedulePersonalReminders(data);
  const registered = await registerPush(data);
  return registered
    ? "Local reminders enabled. This device is also registered for remote notifications; delivery still needs verification."
    : "Local reminders enabled. Remote notifications will be available after push setup.";
}
export function watchPushTokenChanges(data: WorkspaceData) {
  if (Platform.OS === "web" || !data.identity || !Device.isDevice)
    return () => {};
  let disposed = false;
  const update = async () => {
    if (disposed || !(await Notifications.getPermissionsAsync()).granted)
      return;
    await registerPush(data);
  };
  void update().catch(() => {});
  const subscription = Notifications.addPushTokenListener(() => {
    void update().catch(() => {});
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
  const installation = await SecureStore.getItemAsync("hamid-installation");
  if (installation && online)
    await apiResponse("/api/mobile/devices", {
      method: "POST",
      body: JSON.stringify({ action: "unregister", installation }),
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  await serialNotificationWork(async () => {
    await Notifications.cancelAllScheduledNotificationsAsync();
    await Notifications.dismissAllNotificationsAsync();
    Notifications.clearLastNotificationResponse();
  });
}
export function safeNotificationHref(href: unknown) {
  return typeof href === "string" &&
    /^\/(task\/[a-f0-9-]{36}|project\/[a-f0-9-]{36}|planner|notifications)$/.test(
      href,
    )
    ? href
    : "/notifications";
}
