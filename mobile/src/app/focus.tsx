import { useEffect, useState } from "react";
import { View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import type { WorkspaceData } from "@hamid/domain";
import { api } from "../services/api";
import { useWorkspace } from "../stores/workspace";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  styles,
} from "../components/ui";
import { Select } from "../components/select";
export default function Focus() {
  const store = useWorkspace(),
    params = useLocalSearchParams<{ task?: string }>(),
    [minutes, setMinutes] = useState("25"),
    [task, setTask] = useState(params.task ?? ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [clock, setClock] = useState(() => Date.now());
  const session = store.data?.sessions.find((s) =>
    ["running", "paused"].includes(s.status ?? ""),
  );
  const refresh = store.refresh,
    online = store.online;
  useEffect(() => {
    const interval = setInterval(() => setClock(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);
  useEffect(() => {
    if (session?.status !== "running" || !online) return;
    const timer = setInterval(
      () =>
        void api("/api/focus", {
          action: "heartbeat",
          session: session.id,
          operation: Crypto.randomUUID(),
        })
          .then(() => refresh())
          .catch((e) => setError(e.message)),
      45000,
    );
    return () => clearInterval(timer);
  }, [session?.id, session?.status, online, refresh]);
  const elapsed =
      (session?.durationSeconds ?? 0) +
      (session?.status === "running" && session.runningSince
        ? Math.max(
            0,
            Math.min(
              clock,
              Date.parse(
                session.leaseExpiresAt ?? new Date(clock).toISOString(),
              ),
            ) - Date.parse(session.runningSince),
          ) / 1000
        : 0),
    remaining = Math.max(
      0,
      (session?.plannedSeconds ?? Number(minutes) * 60) - elapsed,
    );
  const command = async (action: string) => {
    setBusy(true);
    setError("");
    try {
      if (store.preview)
        throw Error("Focus tracking requires a real authorized account.");
      await api<WorkspaceData>("/api/focus", {
        action,
        operation: Crypto.randomUUID(),
        ...(session
          ? { session: session.id }
          : { planned: Number(minutes) * 60, ...(task ? { task } : {}) }),
      });
      await store.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Focus request failed.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen title="Focus" subtitle="One task, a little room to think.">
      <Card>
        <T
          style={{
            fontSize: 48,
            textAlign: "center",
            fontVariant: ["tabular-nums"],
          }}
        >
          {String(Math.floor(remaining / 60)).padStart(2, "0")}:
          {String(Math.floor(remaining % 60)).padStart(2, "0")}
        </T>
        <T style={[styles.caption, { textAlign: "center" }]}>
          {session?.status ?? "Ready when you are"}
        </T>
        {!session && (
          <>
            <Field
              label="Focus minutes"
              value={minutes}
              onChangeText={setMinutes}
              keyboardType="number-pad"
            />
            <Select
              label="Task"
              value={task}
              options={[
                { value: "", label: "Unlinked focus session" },
                ...(store.data?.tasks
                  .filter((t) => t.status !== "Done" && !t.archivedAt)
                  .slice(0, 6)
                  .map((t) => ({ value: t.id, label: t.title })) ?? []),
              ]}
              onChange={setTask}
            />
            <T style={styles.caption}>
              {store.data?.tasks.find((t) => t.id === task)?.title ??
                "Unlinked focus session"}
            </T>
          </>
        )}
        {session ? (
          <View style={{ gap: 10 }}>
            <Button
              busy={busy}
              disabled={!store.online}
              onPress={() =>
                void command(session.status === "running" ? "pause" : "resume")
              }
            >
              {session.status === "running" ? "Pause" : "Resume"}
            </Button>
            <Button
              secondary
              busy={busy}
              disabled={!store.online}
              onPress={() => void command("stop")}
            >
              Finish session
            </Button>
          </View>
        ) : (
          <Button
            disabled={
              !store.online || Number(minutes) < 1 || Number(minutes) > 120
            }
            busy={busy}
            onPress={() => void command("start")}
          >
            Begin focus
          </Button>
        )}
        <Message error>{error}</Message>
        <Message>
          Time is measured by the server. A lost connection lets the lease
          expire; offline time is never invented.
        </Message>
      </Card>
    </Screen>
  );
}
