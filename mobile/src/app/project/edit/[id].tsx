import { useState } from "react";
import { useLocalSearchParams, router } from "expo-router";
import * as Crypto from "expo-crypto";
import type { Project } from "@hamid/domain";
import { CATEGORIES } from "@hamid/domain";
import { calendarDate } from "@hamid/recurrence";
import { useWorkspace } from "../../../stores/workspace";
import {
  Screen,
  Card,
  T,
  Field,
  Button,
  Message,
  styles,
} from "../../../components/ui";
import { Choice } from "../../../components/choice";
import { localDay } from "../../../lib/home-metrics";
export default function ProjectEditor() {
  const { id } = useLocalSearchParams<{ id: string }>(),
    store = useWorkspace(),
    old = store.data?.projects.find((p) => p.id === id);
  const [project, setProject] = useState<Project>(
      () =>
        old ?? {
          id: Crypto.randomUUID(),
          workspaceId: store.data?.identity?.workspaceId ?? "",
          kind: "personal",
          name: "",
          description: "",
          category: "Development",
          status: "Active",
          start: localDay(store.now),
          target: "",
          notes: "",
          milestones: [],
        },
    ),
    [milestone, setMilestone] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const patch = (p: Partial<Project>) =>
    setProject((value) => ({ ...value, ...p }));
  if (id !== "new" && !old) return <Screen title="Project unavailable" />;
  return (
    <Screen title={old ? "Edit project" : "New project"}>
      <Card>
        <Field
          label="Project name"
          value={project.name}
          onChangeText={(name) => patch({ name })}
        />
        <Field
          label="Description"
          multiline
          value={project.description}
          onChangeText={(description) => patch({ description })}
        />
        <Choice
          label="Status"
          value={project.status}
          values={["Active", "Paused", "Completed"]}
          onChange={(status) => patch({ status })}
        />
        <Choice
          label="Category"
          value={project.category}
          values={CATEGORIES}
          onChange={(category) => patch({ category })}
        />
        <Field
          label="Start · YYYY-MM-DD"
          value={project.start}
          onChangeText={(start) => patch({ start })}
        />
        <Field
          label="Target · YYYY-MM-DD"
          value={project.target}
          onChangeText={(target) => patch({ target })}
        />
        <Field
          label="Notes"
          multiline
          value={project.notes}
          onChangeText={(notes) => patch({ notes })}
        />
      </Card>
      <Card>
        <T style={styles.title}>Milestones</T>
        {project.milestones.map((m, index) => (
          <Field
            key={m.id ?? index}
            label={"Milestone " + (index + 1)}
            value={m.title}
            onChangeText={(title) =>
              patch({
                milestones: project.milestones.map((item, i) =>
                  i === index ? { ...item, title } : item,
                ),
              })
            }
          />
        ))}
        <Field
          label="New milestone"
          value={milestone}
          onChangeText={setMilestone}
        />
        <Button
          secondary
          disabled={!milestone.trim()}
          onPress={() => {
            patch({
              milestones: [
                ...project.milestones,
                {
                  id: Crypto.randomUUID(),
                  title: milestone.trim(),
                  done: false,
                },
              ],
            });
            setMilestone("");
          }}
        >
          Add milestone
        </Button>
      </Card>
      <Message error>{error}</Message>
      <Button
        busy={busy}
        disabled={!store.online}
        onPress={() => {
          setBusy(true);
          setError("");
          void (async () => {
            if (!project.name.trim()) throw Error("Enter a project name.");
            for (const date of [project.start, project.target])
              if (date && !calendarDate.safeParse(date).success)
                throw Error("Use valid dates: YYYY-MM-DD.");
            await store.saveProject({ ...project, name: project.name.trim() });
            router.back();
          })()
            .catch((e) => setError(e.message))
            .finally(() => setBusy(false));
        }}
      >
        Save project
      </Button>
      {!store.online && (
        <Message>Project changes require a connection.</Message>
      )}
    </Screen>
  );
}
