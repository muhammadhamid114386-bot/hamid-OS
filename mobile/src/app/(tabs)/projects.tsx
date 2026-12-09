import { useState } from "react";
import { View, Pressable } from "react-native";
import { router } from "expo-router";
import { Plus, Layers } from "lucide-react-native";
import {
  Screen,
  Card,
  T,
  Field,
  IconButton,
  Empty,
  styles,
} from "../../components/ui";
import { useWorkspace } from "../../stores/workspace";
import { projectProgress } from "@hamid/domain";
import { colors, fonts } from "../../theme";
export default function Projects() {
  const store = useWorkspace(),
    [query, setQuery] = useState("");
  const projects =
    store.data?.projects.filter(
      (p) =>
        !p.archivedAt && p.name.toLowerCase().includes(query.toLowerCase()),
    ) ?? [];
  return (
    <Screen
      title="Projects"
      noBack
      subtitle="Keep the bigger picture close."
      onRefresh={() => void store.refresh()}
      refreshing={store.refreshing}
      action={
        <IconButton
          label="Add project"
          onPress={() =>
            router.push({
              pathname: "/project/edit/[id]",
              params: { id: "new" },
            })
          }
        >
          <Plus size={22} color={colors.accent} />
        </IconButton>
      }
    >
      <Field label="Find a project" value={query} onChangeText={setQuery} />
      {projects.map((p) => {
        const progress = projectProgress(store.data!.tasks, p.id);
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${p.name}, ${progress}% complete`}
            key={p.id}
            onPress={() =>
              router.push({ pathname: "/project/[id]", params: { id: p.id } })
            }
          >
            <Card>
              <View style={styles.row}>
                <Layers size={22} color={colors.accent} />
                <T style={[styles.title, { flex: 1 }]}>{p.name}</T>
                <T style={{ color: colors.secondary, fontSize: 12 }}>
                  {p.status}
                </T>
              </View>
              <T style={styles.caption}>{p.description || p.category}</T>
              <View style={styles.row}>
                <View
                  style={{
                    height: 9,
                    backgroundColor: colors.track,
                    borderRadius: 9,
                    flex: 1,
                    overflow: "hidden",
                  }}
                >
                  <View
                    style={{
                      height: 9,
                      width: `${progress}%`,
                      backgroundColor: colors.accent,
                    }}
                  />
                </View>
                <T style={{ fontFamily: fonts.semibold }}>{progress}%</T>
              </View>
              <T style={styles.caption}>
                {p.kind ?? "personal"} · {p.target || "No target date"}
              </T>
            </Card>
          </Pressable>
        );
      })}
      {!projects.length && (
        <Card>
          <Empty
            title="Your next project starts here."
            detail="Add a project to organize related tasks and milestones."
          />
        </Card>
      )}
    </Screen>
  );
}
