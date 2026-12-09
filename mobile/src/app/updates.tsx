import { useEffect, useState } from "react";
import { Alert, Linking, Platform } from "react-native";
import * as Application from "expo-application";
import * as Updates from "expo-updates";
import { Card, Screen, T, Button, Message, styles } from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import { api } from "../services/api";
import {
  newerAndroidBuild,
  releaseSchema,
  restartBlock,
  type AppRelease,
} from "../lib/app-update";
import { softwareRelease } from "../lib/software-release";

export default function AppUpdates() {
  const store = useWorkspace();
  const update = Updates.useUpdates();
  const [latest, setLatest] = useState<AppRelease | null>(null);
  const [nativeLoading, setNativeLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const enabled = Updates.isEnabled && !__DEV__ && !store.preview;
  const working =
    busy || update.isChecking || update.isDownloading || update.isRestarting;
  const newerBuild =
    Platform.OS === "android" &&
    newerAndroidBuild(Application.nativeBuildVersion, latest);
  const blocked = restartBlock(
    store.ops.length,
    !!store.data?.sessions.some((session) => session.status === "running"),
  );

  useEffect(() => {
    let active = true;
    if (store.online && !store.preview)
      void api<unknown>("/api/mobile/release")
        .then((value) => {
          if (active) setLatest(releaseSchema.parse(value).android);
        })
        .catch(() => {
          if (active)
            setError(
              "The Android install link could not be loaded. Try checking again.",
            );
        })
        .finally(() => {
          if (active) setNativeLoading(false);
        });
    return () => {
      active = false;
    };
  }, [store.online, store.preview]);

  const check = async () => {
    if (!store.online || store.preview) return;
    setBusy(true);
    setError("");
    setMessage("Checking for updates…");
    const [native, compatible] = await Promise.allSettled([
      api<unknown>("/api/mobile/release").then(
        (value) => releaseSchema.parse(value).android,
      ),
      enabled ? Updates.checkForUpdateAsync() : Promise.resolve(null),
    ]);
    if (native.status === "fulfilled") setLatest(native.value);
    if (compatible.status === "fulfilled" && compatible.value) {
      if (compatible.value.isAvailable || compatible.value.isRollBackToEmbedded)
        setMessage(
          "A compatible update is available. Download it when you’re ready.",
        );
      else setMessage("You have the latest compatible improvements.");
    } else if (!enabled) {
      setMessage("Use the installed Android release for automatic updates.");
    } else {
      setMessage("");
      setError(
        "Updates could not be checked. Your installed app is still available; try again when connected.",
      );
    }
    if (native.status === "rejected" && compatible.status === "rejected")
      setError(
        "Connection unavailable. Try checking again when you’re online.",
      );
    else if (native.status === "rejected")
      setError(
        "Android releases could not be loaded. Try checking again shortly.",
      );
    setBusy(false);
  };
  const download = async () => {
    setBusy(true);
    setError("");
    setMessage("Downloading improvements…");
    try {
      const result = await Updates.fetchUpdateAsync();
      setMessage(
        result.isNew || result.isRollBackToEmbedded
          ? "Update downloaded. Restart when your work is saved, or open the app again later."
          : "You have the latest compatible improvements.",
      );
    } catch {
      setMessage("");
      setError(
        "The download did not finish. You can keep using the app and try again.",
      );
    } finally {
      setBusy(false);
    }
  };
  const restart = () => {
    if (blocked) {
      setError(blocked);
      return;
    }
    Alert.alert(
      "Restart to update?",
      "Save any open work first. Your saved workspace and encrypted personal cache will stay on this device.",
      [
        { text: "Later", style: "cancel" },
        {
          text: "Restart",
          onPress: () => {
            setBusy(true);
            void Updates.reloadAsync().catch(() => {
              setBusy(false);
              setError(
                "Restart did not finish. Close and reopen the app to apply the downloaded update.",
              );
            });
          },
        },
      ],
    );
  };
  return (
    <Screen
      title="App updates"
      subtitle="Small improvements, delivered quietly."
    >
      <Card>
        <T style={styles.title}>
          HAMID OS {Application.nativeApplicationVersion ?? "Development"}
        </T>
        <T style={styles.caption}>{softwareRelease}</T>
        <Message>
          Compatible improvements download in the background when the app opens
          and apply on a later launch. Your work stays open while you use the
          app.
        </Message>
        {!store.online && (
          <Message>
            Connect to check for new updates. Downloaded improvements can still
            apply on the next launch.
          </Message>
        )}
        <Button
          secondary
          onPress={() => void check()}
          busy={working}
          disabled={!store.online || store.preview}
        >
          Check for updates
        </Button>
        {enabled && update.isUpdateAvailable && !update.isUpdatePending && (
          <Button
            onPress={() => void download()}
            busy={working}
            disabled={!store.online}
          >
            Download update
          </Button>
        )}
        {enabled && update.isUpdatePending && (
          <>
            <Message>
              An update is ready. Restart now or keep working and apply it on
              your next launch.
            </Message>
            <Button onPress={restart} busy={working} disabled={!!blocked}>
              Restart to update
            </Button>
            {!!blocked && <Message>{blocked}</Message>}
          </>
        )}
        <Message>{message}</Message>
        <Message error>{error}</Message>
      </Card>
      {Platform.OS === "android" && (
        <Card>
          <T style={styles.title}>
            {newerBuild
              ? `Android ${latest?.version} is available`
              : "Android app releases"}
          </T>
          <Message>
            Larger Android changes come through your private Firebase install
            page. Sign in with your invited Google account; Android will ask you
            to confirm installation.
          </Message>
          <Button
            secondary
            disabled={!store.online || store.preview || !latest}
            onPress={() => {
              const url =
                latest?.installUrl ??
                "https://appdistribution.firebase.google.com";
              void Linking.openURL(url).catch(() =>
                setError(
                  "The install page could not open. Try again from your browser.",
                ),
              );
            }}
          >
            {newerBuild
              ? "Update Android app"
              : latest
                ? "Open private install page"
                : nativeLoading
                  ? "Loading install link…"
                  : "Install link unavailable"}
          </Button>
        </Card>
      )}
    </Screen>
  );
}
