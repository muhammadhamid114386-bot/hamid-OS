import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { Check } from "lucide-react-native";
import { useWorkspace } from "../../stores/workspace";
import { projectProgress } from "@hamid/domain";
import { Screen, Card, T, Button, styles, Empty } from "../../components/ui";
import { colors } from "../../theme";
export default function ProjectDetail() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    store = useWorkspace(),
    project = store.data?.projects.find((p) => p.id === id);
  if (!project || !store.data)
    return (
      <Screen title="Project unavailable">
        <Card>
          <T>This project is not accessible to your account.</T>
        </Card>
      </Screen>
    );
  const tasks = store.data.tasks.filter(
      (t) => t.projectId === id && !t.archivedAt,
    ),
    progress = projectProgress(tasks, id);
  return (
    <Screen
      title={project.name}
      subtitle={`${project.status} · ${project.category}`}
      action={
        <Button
          secondary
          onPress={() =>
            router.push({ pathname: "/project/edit/[id]", params: { id } })
          }
        >
          Edit
        </Button>
      }
    >
      <Card>
        <T style={{ fontSize: 31 }}>{progress}%</T>
        <View
          style={{
            height: 11,
            backgroundColor: colors.track,
            borderRadius: 10,
            overflow: "hidden",
          }}
        >
          <View
            style={{
              height: 11,
              width: `${progress}%`,
              backgroundColor: colors.accent,
            }}
          />
        </View>
        <T>{project.description || "No description yet."}</T>
        <T style={styles.caption}>Target: {project.target || "Not set"}</T>
      </Card>
      <Card>
        <T style={styles.title}>Milestones</T>
        {project.milestones.map((m, i) => (
          <View key={m.id ?? i} style={styles.row}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={"Complete milestone " + m.title}
              accessibilityState={{ checked: m.done }}
              onPress={() =>
                void store
                  .saveProject({
                    ...project,
                    milestones: project.milestones.map((item, index) =>
                      index === i ? { ...item, done: !m.done } : item,
                    ),
                  })
                  .catch((e) => store.notice(e.message))
              }
              style={{ width: 44, minHeight: 48, justifyContent: "center" }}
            >
              <Check size={20} color={m.done ? colors.accent : colors.track} />
            </Pressable>
            <View style={{ flex: 1 }}>
              <T>{m.title}</T>
              <T style={styles.caption}>{m.due || "No due date"}</T>
            </View>
          </View>
        ))}
        {!project.milestones.length && (
          <Empty
            title="No milestones yet."
            detail="Add them from Edit project."
          />
        )}
      </Card>
      <Card>
        <View style={styles.row}>
          <T style={[styles.title, { flex: 1 }]}>Related tasks</T>
          <Button
            secondary
            onPress={() =>
              router.push({
                pathname: "/tasks",
                params: { project: id, filter: "All" },
              })
            }
          >
            View all
          </Button>
        </View>
        {tasks.slice(0, 8).map((t) => (
          <Pressable
            key={t.id}
            onPress={() =>
              router.push({ pathname: "/task/[id]", params: { id: t.id } })
            }
            style={{ minHeight: 48, gap: 4, justifyContent: "center" }}
          >
            <T>{t.title}</T>
            <T style={styles.caption}>
              {t.status} · {t.due || "No due date"}
            </T>
          </Pressable>
        ))}
        {!tasks.length && <Empty title="No related tasks." />}
        <Button
          secondary
          onPress={() =>
            router.push({
              pathname: "/task/[id]",
              params: { id: "new", project: id },
            })
          }
        >
          Add task
        </Button>
      </Card>
      {!!project.notes && (
        <Card>
          <T style={styles.title}>Notes</T>
          <T>{project.notes}</T>
        </Card>
      )}
      <Card>
        <T style={styles.title}>Recent activity</T>
        {store.data.activity
          .filter(
            (a) =>
              a.text.includes(project.name) ||
              tasks.some((t) => a.text.includes(t.title)),
          )
          .slice(0, 5)
          .map((a) => (
            <T key={a.id} style={styles.caption}>
              {a.text}
            </T>
          ))}
      </Card>
    </Screen>
  );
}
