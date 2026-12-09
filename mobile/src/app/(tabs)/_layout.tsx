import { Tabs } from "expo-router/js-tabs";
import { router } from "expo-router";
import { FloatingBottomDock } from "../../components/bottom-dock";
import { useWorkspace } from "../../stores/workspace";
const destinations = {
  index: "/",
  tasks: "/tasks",
  projects: "/projects",
  more: "/more",
} as const;
export default function TabLayout() {
  const { data } = useWorkspace();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: "transparent" },
        tabBarHideOnKeyboard: true,
      }}
      tabBar={({ state }) => (
        <FloatingBottomDock
          selected={state.routes[state.index]?.name ?? "index"}
          onSelect={(name) => {
            if (name in destinations)
              router.navigate(destinations[name as keyof typeof destinations]);
          }}
          reducedMotion={data?.preferences.reducedMotion}
        />
      )}
    >
      <Tabs.Screen name="index" options={{ title: "Home" }} />
      <Tabs.Screen name="tasks" options={{ title: "Tasks" }} />
      <Tabs.Screen name="projects" options={{ title: "Projects" }} />
      <Tabs.Screen name="more" options={{ title: "More" }} />
    </Tabs>
  );
}
