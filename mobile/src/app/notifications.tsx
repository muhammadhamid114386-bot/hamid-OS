import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, type Href } from "expo-router";
import {
  Screen,
  Card,
  T,
  Button,
  Message,
  Empty,
  styles,
} from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import {
  enableReminders,
  safeNotificationHref,
  sendTestNotification,
} from "../services/notifications";
import { useAppUpdates } from "../stores/app-updates";
import { colors } from "../theme";
export default function Notifications() {
  const update = useAppUpdates();
  const store = useWorkspace(),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  const events =
    store.data?.intelligence?.notifications?.filter(
      (e) => e.status !== "cancelled" && e.status !== "dismissed",
    ) ?? [];
  return (
    <Screen
      title="Notifications"
      subtitle="Private reminders, kept in context."
      onRefresh={() => void store.refresh()}
      refreshing={store.refreshing}
    >
      <Card>
        <T>Device reminders</T>
        <Message>
          Notification previews hide task, client and financial details.
        </Message>
        <Button
          secondary
          busy={busy}
          disabled={!store.online || store.preview}
          onPress={() => {
            if (!store.data) return;
            setBusy(true);
            const next = {
              ...store.data,
              preferences: { ...store.data.preferences, reminders: true },
            };
            void enableReminders(next)
              .then(async (result) => {
                if (!store.data?.preferences.reminders)
                  await store.commit(next);
                return result;
              })
              .then(setMessage)
              .catch((e) => setMessage(e.message))
              .finally(() => setBusy(false));
          }}
        >
          Enable device reminders
        </Button>
        <Message>{message}</Message>
        <Button
          secondary
          busy={busy}
          disabled={!store.online || store.preview || !store.session}
          onPress={() => {
            if (!store.session) return;
            setBusy(true);
            setMessage("Sending a test notification…");
            void sendTestNotification(store.session.user.id)
              .then(setMessage)
              .catch((e) => setMessage(e.message))
              .finally(() => setBusy(false));
          }}
        >
          Send test notification
        </Button>
        <Button
          secondary
          disabled={!store.online}
          onPress={() =>
            void store
              .command("notifications", { action: "read_all" })
              .catch((e) => setMessage(e.message))
          }
        >
          Mark all read
        </Button>
      </Card>
      {update.announcement && (
        <Card>
          <T style={styles.title}>
            {update.available ? "App update available" : "Latest app update"}
          </T>
          <T style={styles.caption}>
            HAMID OS {update.announcement.version} ·{" "}
            {new Date(update.announcement.createdAt).toLocaleDateString()}
          </T>
          <Button secondary onPress={() => router.push("/updates")}>
            View app update
          </Button>
        </Card>
      )}
      {events.map((event) => (
        <Card key={event.id}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!event.read_at)
                void store
                  .command("notifications", { action: "read", id: event.id })
                  .catch(() => {});
              const path = event.task_id
                ? "/task/" + event.task_id
                : event.project_id
                  ? "/project/" + event.project_id
                  : safeNotificationHref(event.href);
              router.push(path as Href);
            }}
            style={{ gap: 7, minHeight: 48 }}
          >
            <View style={styles.row}>
              {!event.read_at && (
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: colors.accent,
                  }}
                />
              )}
              <T style={[styles.title, { flex: 1 }]}>{event.title}</T>
            </View>
            <T style={styles.caption}>{event.detail}</T>
            <T style={styles.caption}>
              {new Date(event.scheduled_at).toLocaleString()}
            </T>
          </Pressable>
          <View style={styles.row}>
            <Button
              secondary
              disabled={!store.online}
              onPress={() =>
                void store
                  .command("notifications", {
                    action: "snooze",
                    id: event.id,
                    until: new Date(Date.now() + 3600000).toISOString(),
                  })
                  .catch((e) => setMessage(e.message))
              }
            >
              Snooze 1h
            </Button>
            <Button
              secondary
              disabled={!store.online}
              onPress={() =>
                void store
                  .command("notifications", { action: "dismiss", id: event.id })
                  .catch((e) => setMessage(e.message))
              }
            >
              Dismiss
            </Button>
          </View>
        </Card>
      ))}
      {!events.length && !update.announcement && (
        <Card>
          <Empty
            title="You’re up to date."
            detail="New reminders appear here when your workspace generates them."
          />
        </Card>
      )}
    </Screen>
  );
}
