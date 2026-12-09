import { useState } from "react";
import { View, Pressable } from "react-native";
import * as Crypto from "expo-crypto";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  Empty,
  styles,
} from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import { colors } from "../theme";
import type { Goal } from "@hamid/domain";
import { localDay } from "../lib/home-metrics";
export default function Goals() {
  const store = useWorkspace(),
    [draft, setDraft] = useState<Goal | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <Screen
      title="Goals"
      subtitle="Keep the bigger picture close."
      action={
        <Button
          secondary
          onPress={() =>
            setDraft({
              id: Crypto.randomUUID(),
              name: "",
              description: "",
              category: "Professional",
              current: 0,
              target: 1,
              unit: "steps",
              deadline: localDay(store.now),
            })
          }
        >
          Add
        </Button>
      }
    >
      {store.data?.goals.map((goal) => (
        <Pressable
          key={goal.id}
          onPress={() => setDraft(goal)}
          accessibilityRole="button"
        >
          <Card>
            <T style={styles.title}>{goal.name}</T>
            <T>
              {goal.current} / {goal.target} {goal.unit}
            </T>
            <View
              style={{
                height: 8,
                backgroundColor: colors.track,
                borderRadius: 8,
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  height: 8,
                  backgroundColor: colors.accent,
                  width: `${Math.min(100, (goal.current / Math.max(1, goal.target)) * 100)}%`,
                }}
              />
            </View>
            <T style={styles.caption}>{goal.deadline || "No deadline"}</T>
          </Card>
        </Pressable>
      ))}
      {!store.data?.goals.length && (
        <Card>
          <Empty title="Your next goal starts here." />
        </Card>
      )}
      {draft && (
        <Card>
          <T style={styles.title}>Goal details</T>
          <Field
            label="Name"
            value={draft.name}
            onChangeText={(name) => setDraft({ ...draft, name })}
          />
          <Field
            label="Description"
            value={draft.description}
            onChangeText={(description) => setDraft({ ...draft, description })}
            multiline
          />
          <Field
            label="Current value"
            value={String(draft.current)}
            keyboardType="decimal-pad"
            onChangeText={(value) =>
              setDraft({ ...draft, current: Number(value) })
            }
          />
          <Field
            label="Target"
            value={String(draft.target)}
            keyboardType="decimal-pad"
            onChangeText={(value) =>
              setDraft({ ...draft, target: Number(value) })
            }
          />
          <Field
            label="Unit"
            value={draft.unit}
            onChangeText={(unit) => setDraft({ ...draft, unit })}
          />
          <Field
            label="Deadline · YYYY-MM-DD"
            value={draft.deadline}
            onChangeText={(deadline) => setDraft({ ...draft, deadline })}
          />
          <Message error>{error}</Message>
          <Button
            busy={busy}
            disabled={!store.online}
            onPress={() => {
              setBusy(true);
              setError("");
              void store
                .saveGoal(draft)
                .then(() => setDraft(null))
                .catch((e) => setError(e.message))
                .finally(() => setBusy(false));
            }}
          >
            Save goal
          </Button>
          <Button secondary onPress={() => setDraft(null)}>
            Cancel
          </Button>
        </Card>
      )}
    </Screen>
  );
}
