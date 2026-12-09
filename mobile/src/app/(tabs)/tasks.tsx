import { useState } from "react";
import {
  FlatList,
  View,
  Pressable,
  ScrollView,
  TextInput,
  StyleSheet,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Plus, Search, Check } from "lucide-react-native";
import { useWorkspace } from "../../stores/workspace";
import {
  T,
  Card,
  IconButton,
  Empty,
  Message,
  styles as ui,
} from "../../components/ui";
import { localDay, taskContext } from "../../lib/home-metrics";
import { colors, fonts } from "../../theme";
const filters = ["Today", "Upcoming", "Overdue", "All", "Completed"] as const;
export default function Tasks() {
  const store = useWorkspace(),
    insets = useSafeAreaInsets(),
    params = useLocalSearchParams<{ filter?: string; project?: string }>();
  const [filter, setFilter] = useState(params.filter ?? "Today"),
    [query, setQuery] = useState("");
  const data = store.data,
    today = localDay(store.now, data?.identity?.timezone),
    pending = new Set(
      store.ops
        .filter((o) => ["pending", "sending"].includes(o.state))
        .flatMap((o) => o.changes.tasks?.upsert.map((t) => t.record.id) ?? []),
    );
  const tasks = (data?.tasks ?? [])
    .filter(
      (t) =>
        !t.archivedAt &&
        (!params.project || t.projectId === params.project) &&
        t.title.toLowerCase().includes(query.toLowerCase()) &&
        (filter === "Completed"
          ? t.status === "Done"
          : t.status !== "Done" &&
            (filter === "All" ||
              (filter === "Today" && t.due === today) ||
              (filter === "Upcoming" && t.due > today) ||
              (filter === "Overdue" && !!t.due && t.due < today))),
    )
    .sort(
      (a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title),
    );
  return (
    <FlatList
      testID="tasks-list"
      data={tasks}
      keyExtractor={(t) => t.id}
      contentContainerStyle={{
        paddingTop: insets.top + 18,
        paddingHorizontal: 18,
        paddingBottom: insets.bottom + 126,
        gap: 12,
      }}
      refreshing={store.refreshing}
      onRefresh={() => void store.refresh()}
      ListHeaderComponent={
        <View style={{ gap: 16, marginBottom: 5 }}>
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <T style={ui.pageTitle}>Tasks</T>
              <T style={ui.caption}>
                {params.project ? "Project tasks" : "One clear next step."}
              </T>
            </View>
            <IconButton
              label="Add task"
              onPress={() =>
                router.push({
                  pathname: "/task/[id]",
                  params: { id: "new", project: params.project ?? "" },
                })
              }
            >
              <Plus size={23} color={colors.accent} />
            </IconButton>
          </View>
          <View style={[ui.input, ui.row]}>
            <Search size={18} color={colors.muted} />
            <TextInput
              accessibilityLabel="Search tasks"
              value={query}
              onChangeText={setQuery}
              placeholder="Find a task…"
              placeholderTextColor={colors.muted}
              style={{
                flex: 1,
                color: colors.text,
                fontFamily: fonts.regular,
                fontSize: 14,
              }}
            />
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 7 }}
          >
            {filters.map((value) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ selected: filter === value }}
                onPress={() => setFilter(value)}
                style={[
                  s.filter,
                  filter === value && { backgroundColor: "#31566b" },
                ]}
              >
                <T
                  style={{
                    fontSize: 12,
                    color: filter === value ? colors.accent : colors.secondary,
                  }}
                >
                  {value}
                </T>
              </Pressable>
            ))}
          </ScrollView>
          {!store.online && (
            <Message>
              Offline · eligible personal changes are queued securely.
            </Message>
          )}
          {!!store.error && <Message error>{store.error}</Message>}
        </View>
      }
      ListEmptyComponent={
        <Card>
          <Empty
            title={query ? "No matching tasks." : "A little room to focus."}
            detail="Add a task or choose another view."
          />
        </Card>
      }
      renderItem={({ item: task }) => (
        <Card style={{ padding: 12, gap: 8 }}>
          <View style={ui.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={
                (task.status === "Done" ? "Reopen " : "Complete ") + task.title
              }
              accessibilityState={{
                checked: task.status === "Done",
                disabled: pending.has(task.id),
              }}
              disabled={pending.has(task.id)}
              onPress={() =>
                void store
                  .completeTask(task)
                  .catch((e) => store.notice(e.message))
              }
              style={{
                width: 44,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <View
                style={[
                  s.checkbox,
                  task.status === "Done" && { backgroundColor: colors.accent },
                ]}
              >
                {task.status === "Done" && (
                  <Check size={15} color={colors.deep} />
                )}
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Edit " + task.title}
              onPress={() =>
                router.push({ pathname: "/task/[id]", params: { id: task.id } })
              }
              style={{
                flex: 1,
                minHeight: 50,
                justifyContent: "center",
                gap: 4,
              }}
            >
              <T style={{ fontSize: 15, fontFamily: fonts.medium }}>
                {task.title}
              </T>
              <T style={ui.caption}>
                {data ? taskContext(task, data) : task.priority}
              </T>
              <T style={{ fontSize: 11, color: colors.muted }}>
                {task.due || "No due date"} ·{" "}
                {pending.has(task.id) ? "Pending sync" : task.status}
              </T>
            </Pressable>
          </View>
        </Card>
      )}
    />
  );
}
const s = StyleSheet.create({
  filter: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 18,
    backgroundColor: "rgba(16,42,59,.9)",
    justifyContent: "center",
  },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 5,
    borderWidth: 1.4,
    borderColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
});
