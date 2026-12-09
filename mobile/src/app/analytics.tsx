import { View } from "react-native";
import { Screen, Card, T, styles } from "../components/ui";
import { useWorkspace } from "../stores/workspace";
import { focusMinutes } from "@hamid/focus-time";
import { shiftDate } from "@hamid/domain";
import { localDay } from "../lib/home-metrics";
import { colors } from "../theme";
export default function Analytics() {
  const store = useWorkspace(),
    data = store.data,
    today = localDay(store.now, data?.identity?.timezone);
  if (!data)
    return (
      <Screen title="Analytics">
        <T>Connect to load your workspace.</T>
      </Screen>
    );
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDate(today, i - 6);
    return {
      day,
      done: data.tasks.filter(
        (t) =>
          t.status === "Done" &&
          t.completedAt &&
          localDay(new Date(t.completedAt), data.identity?.timezone) === day,
      ).length,
      focus: focusMinutes(data.sessions, day),
    };
  });
  const max = Math.max(1, ...days.map((d) => d.done));
  return (
    <Screen
      title="Analytics"
      subtitle="Measured work, kept separate from the plan."
    >
      <Card>
        <T style={styles.title}>Last 7 days</T>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <T style={{ fontSize: 30 }}>
              {days.reduce((n, d) => n + d.done, 0)}
            </T>
            <T style={styles.caption}>Tasks completed</T>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <T style={{ fontSize: 30 }}>
              {Math.round(days.reduce((n, d) => n + d.focus, 0))}m
            </T>
            <T style={styles.caption}>Measured focus</T>
          </View>
        </View>
      </Card>
      <Card>
        <T style={styles.title}>Daily completion</T>
        {days.map((d) => (
          <View key={d.day} style={styles.row}>
            <T style={[styles.caption, { width: 72 }]}>{d.day.slice(5)}</T>
            <View
              style={{
                height: 8,
                flex: 1,
                backgroundColor: colors.track,
                borderRadius: 8,
              }}
            >
              <View
                style={{
                  height: 8,
                  width: `${(d.done / max) * 100}%`,
                  backgroundColor: colors.accent,
                  borderRadius: 8,
                }}
              />
            </View>
            <T>{d.done}</T>
          </View>
        ))}
      </Card>
      <Card>
        <T style={styles.title}>Focus by day</T>
        {days.map((d) => (
          <View key={d.day} style={styles.row}>
            <T style={[styles.caption, { flex: 1 }]}>{d.day}</T>
            <T>{Math.round(d.focus)} min</T>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
