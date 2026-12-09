import { useState } from "react";
import { View, Switch, Alert } from "react-native";
import { router } from "expo-router";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  styles,
} from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import { Choice } from "../components/choice";
import { supabase } from "../services/supabase";
export default function Profile() {
  const store = useWorkspace(),
    data = store.data;
  const [name, setName] = useState(data?.identity?.displayName ?? ""),
    [timezone, setTimezone] = useState(
      data?.identity?.timezone ?? "Asia/Karachi",
    ),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false);
  if (!data) return <Screen title="Profile" />;
  const preference = async (patch: Partial<typeof data.preferences>) => {
    try {
      await store.commit({
        ...data,
        preferences: { ...data.preferences, ...patch },
      });
      setMessage("Preferences saved.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Save failed.");
    }
  };
  return (
    <Screen title="Profile & preferences" subtitle={data.identity?.email}>
      <Card>
        <Field label="Display name" value={name} onChangeText={setName} />
        <Field
          label="Timezone · IANA name"
          value={timezone}
          onChangeText={setTimezone}
        />
        <Button
          busy={busy}
          disabled={!store.online}
          onPress={() => {
            setBusy(true);
            void (async () => {
              if (!name.trim()) throw Error("Enter your display name.");
              new Intl.DateTimeFormat("en", { timeZone: timezone }).format();
              const result = await supabase
                .from("profiles")
                .update({ display_name: name.trim(), timezone })
                .eq("id", data.identity!.userId);
              if (result.error) throw result.error;
              await store.refresh();
              setMessage("Profile saved.");
            })()
              .catch((e) => setMessage(e.message))
              .finally(() => setBusy(false));
          }}
        >
          Save profile
        </Button>
      </Card>
      <Card>
        <T style={styles.title}>App updates</T>
        <Message>
          Check for improvements or open your private Android install page.
        </Message>
        <Button secondary onPress={() => router.push("/updates")}>
          Manage app updates
        </Button>
      </Card>
      <Card>
        <T style={styles.title}>Appearance & voice</T>
        <View style={styles.row}>
          <T style={{ flex: 1 }}>Reduce motion</T>
          <Switch
            value={data.preferences.reducedMotion}
            onValueChange={(reducedMotion) =>
              void preference({ reducedMotion })
            }
          />
        </View>
        <View style={styles.row}>
          <T style={{ flex: 1 }}>Personal reminders</T>
          <Switch
            value={data.preferences.reminders}
            onValueChange={(reminders) => void preference({ reminders })}
          />
        </View>
        <View style={styles.row}>
          <T style={{ flex: 1 }}>Gemini assistant</T>
          <Switch
            value={data.preferences.aiEnabled !== false}
            onValueChange={(aiEnabled) => void preference({ aiEnabled })}
          />
        </View>
        <Choice
          label="Speech language"
          values={["en-PK", "ur-PK"]}
          value={data.preferences.speechLanguage ?? "en-PK"}
          onChange={(speechLanguage) => void preference({ speechLanguage })}
        />
        <Message>
          Server voice uses the existing ElevenLabs young male voice when
          available. Device speech is an explicit fallback.
        </Message>
        <Button secondary onPress={() => router.push("/weather")}>
          Weather location & details
        </Button>
      </Card>
      <Card>
        <T style={styles.title}>Privacy & security</T>
        <Message>
          Sessions stay in encrypted device storage. Personal cached records and
          the offline queue use SQLCipher with a key held in the device
          keychain. Financial records are online-only.
        </Message>
        <Message>
          Offline access expires after 7 days without an authorized server
          check. Membership revocation clears cached content at the next online
          verification.
        </Message>
        <Button secondary onPress={() => router.push("/sync")}>
          Review pending changes
        </Button>
        <Button secondary onPress={() => router.push("/auth/reset")}>
          Change password
        </Button>
        <Button
          secondary
          destructive
          onPress={() =>
            Alert.alert(
              "Clear this device and sign out?",
              "Unsynchronized drafts will be removed. Server records will stay unchanged.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Sign out",
                  style: "destructive",
                  onPress: () => void store.signOut(),
                },
              ],
            )
          }
        >
          Clear device & sign out
        </Button>
      </Card>
      <Message>{message}</Message>
    </Screen>
  );
}
