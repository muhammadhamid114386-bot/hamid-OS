import { useState } from "react";
import { View, Switch, Pressable } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import * as Crypto from "expo-crypto";
import { Check, Plus } from "lucide-react-native";
import { useWorkspace } from "../../stores/workspace";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  styles,
} from "../../components/ui";
import { Choice } from "../../components/choice";
import { STATUSES, CATEGORIES, type Task } from "@hamid/domain";
import {
  defaultRecurrence,
  calendarDate,
  recurrenceSchema,
  type RecurrenceConfig,
} from "@hamid/recurrence";
import { localDay } from "../../lib/home-metrics";
import { colors } from "../../theme";
export default function TaskEditor() {
  const { id, project } = useLocalSearchParams<{
      id: string;
      project?: string;
    }>(),
    store = useWorkspace(),
    data = store.data,
    old = data?.tasks.find((t) => t.id === id);
  const [task, setTask] = useState<Task>(
    () =>
      old ?? {
        id: Crypto.randomUUID(),
        workspaceId: data?.identity?.workspaceId ?? "",
        ownerId: data?.identity?.userId,
        title: "",
        description: "",
        projectId: project ?? "",
        status: "To do",
        priority: "Medium",
        due: localDay(store.now, data?.identity?.timezone),
        minutes: 30,
        category: "Planning",
        tags: [],
        checklist: [],
        repeat: "Never",
        visibility: "personal",
      },
  );
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [check, setCheck] = useState(""),
    [recurring, setRecurring] = useState(false),
    [config, setConfig] = useState<RecurrenceConfig>(() =>
      defaultRecurrence(task.due || localDay(store.now)),
    );
  const patch = (value: Partial<Task>) => setTask((t) => ({ ...t, ...value }));
  if (!data || (id !== "new" && !old))
    return (
      <Screen title="Task unavailable">
        <Card>
          <T>This task is not available to your workspace.</T>
        </Card>
      </Screen>
    );
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      if (!task.title.trim()) throw Error("Give your task a title.");
      if (task.due && !calendarDate.safeParse(task.due).success)
        throw Error("Use a valid due date: YYYY-MM-DD.");
      if (
        !Number.isInteger(task.minutes) ||
        task.minutes < 0 ||
        task.minutes > 1440
      )
        throw Error("Estimate between 0 and 1440 minutes.");
      if (recurring && id === "new") {
        await store.command("recurrence", {
          action: "create",
          id: Crypto.randomUUID(),
          projectId: task.projectId,
          enabled: true,
          config: recurrenceSchema.parse(config),
          template: {
            title: task.title.trim(),
            description: task.description,
            priority: task.priority,
            category: task.category,
            minutes: task.minutes,
            tags: task.tags,
            checklist: task.checklist.map((c) => c.title),
          },
        });
      } else
        await store.saveTask({
          ...task,
          title: task.title.trim(),
          completedAt:
            task.status === "Done"
              ? (task.completedAt ?? new Date().toISOString())
              : undefined,
        });
      router.back();
    } catch (e) {
      setError(e instanceof Error ? e.message : "The task could not be saved.");
    } finally {
      setBusy(false);
    }
  };
  const rule = data.intelligence?.rules.find(
    (r) => r.id === old?.recurrenceRuleId,
  );
  return (
    <Screen
      title={id === "new" ? "New task" : "Task details"}
      subtitle={
        store.online
          ? "Saved to your shared HAMID OS records."
          : "Eligible personal changes queue on this device."
      }
    >
      <Card>
        <Field
          label="Title"
          value={task.title}
          onChangeText={(title) => patch({ title })}
          maxLength={180}
        />
        <Field
          label="Notes"
          value={task.description}
          onChangeText={(description) => patch({ description })}
          multiline
        />
        <Choice
          label="Status"
          values={STATUSES}
          value={task.status}
          onChange={(status) => patch({ status })}
        />
        <Choice
          label="Priority"
          values={["Urgent", "High", "Medium", "Low"]}
          value={task.priority}
          onChange={(priority) => patch({ priority })}
        />
        <Field
          label="Due date · YYYY-MM-DD"
          value={task.due}
          onChangeText={(due) => patch({ due })}
          placeholder="No date"
          autoCapitalize="none"
        />
        <Field
          label="Estimated minutes"
          value={String(task.minutes)}
          onChangeText={(value) =>
            patch({ minutes: Number(value.replace(/[^0-9]/g, "")) })
          }
          keyboardType="number-pad"
        />
        <Choice
          label="Category"
          values={CATEGORIES}
          value={task.category}
          onChange={(category) => patch({ category })}
        />
        <T style={styles.label}>Project</T>
        <View style={{ gap: 7 }}>
          {[
            { id: "", name: "Personal task" },
            ...data.projects.filter((p) => !p.archivedAt),
          ].map((p) => (
            <Pressable
              key={p.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: task.projectId === p.id }}
              onPress={() => patch({ projectId: p.id })}
              style={{
                minHeight: 44,
                justifyContent: "center",
                padding: 10,
                borderRadius: 12,
                backgroundColor:
                  task.projectId === p.id ? "#2b5067" : "#0e2738",
              }}
            >
              <T>{p.name}</T>
            </Pressable>
          ))}
        </View>
      </Card>
      <Card>
        <T style={styles.title}>Checklist</T>
        {task.checklist.map((item) => (
          <View key={item.id} style={styles.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={item.title}
              accessibilityState={{ checked: item.done }}
              onPress={() =>
                patch({
                  checklist: task.checklist.map((c) =>
                    c.id === item.id ? { ...c, done: !c.done } : c,
                  ),
                })
              }
              style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
            >
              <Check
                size={20}
                color={item.done ? colors.accent : colors.track}
              />
            </Pressable>
            <T style={{ flex: 1 }}>{item.title}</T>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Remove " + item.title}
              onPress={() =>
                patch({
                  checklist: task.checklist.filter((c) => c.id !== item.id),
                })
              }
              style={{ minWidth: 44, minHeight: 44, justifyContent: "center" }}
            >
              <T style={{ color: colors.muted }}>Remove</T>
            </Pressable>
          </View>
        ))}
        <Field
          label="Add checklist item"
          value={check}
          onChangeText={setCheck}
        />
        <Button
          secondary
          disabled={!check.trim()}
          onPress={() => {
            patch({
              checklist: [
                ...task.checklist,
                { id: Crypto.randomUUID(), title: check.trim(), done: false },
              ],
            });
            setCheck("");
          }}
        >
          <View style={styles.row}>
            <Plus size={16} color={colors.accent} />
            <T>Add item</T>
          </View>
        </Button>
      </Card>
      {id === "new" && (
        <Card>
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <T>Recurring task</T>
              <T style={styles.caption}>
                Create a schedule through the existing recurrence engine.
              </T>
            </View>
            <Switch
              value={recurring}
              onValueChange={setRecurring}
              trackColor={{ true: "#4685a0" }}
            />
          </View>
          {recurring && (
            <>
              <Choice
                label="Frequency"
                values={["daily", "weekly", "monthly", "yearly"]}
                value={config.frequency}
                onChange={(frequency) =>
                  setConfig((c) => ({ ...c, frequency }))
                }
              />
              <Field
                label="Starts on"
                value={config.startsOn}
                onChangeText={(startsOn) =>
                  setConfig((c) => ({ ...c, startsOn }))
                }
              />
              <Field
                label="Time · HH:MM"
                value={config.time}
                onChangeText={(time) => setConfig((c) => ({ ...c, time }))}
              />
              <Field
                label="Every · interval"
                value={String(config.interval)}
                keyboardType="number-pad"
                onChangeText={(v) =>
                  setConfig((c) => ({ ...c, interval: Number(v) }))
                }
              />
              <T style={styles.caption}>
                Timezone {config.timezone}. Weekly schedules use Monday–Friday;
                monthly schedules use the selected start date’s day.
              </T>
            </>
          )}
        </Card>
      )}
      {rule && (
        <Card>
          <T style={styles.title}>Recurring series</T>
          <T style={styles.caption}>
            {rule.config.frequency} · {rule.config.timezone} ·{" "}
            {rule.enabled ? "Active" : "Paused"}
          </T>
          <Button
            secondary
            onPress={() =>
              void store
                .command("recurrence", {
                  action: rule.enabled ? "pause" : "resume",
                  id: rule.id,
                })
                .catch((e) => setError(e.message))
            }
          >
            {rule.enabled ? "Pause future occurrences" : "Resume schedule"}
          </Button>
          <Message>Editing this task changes this occurrence only.</Message>
        </Card>
      )}
      <Message error>{error}</Message>
      <Button busy={busy} onPress={() => void save()}>
        Save task
      </Button>
    </Screen>
  );
}
