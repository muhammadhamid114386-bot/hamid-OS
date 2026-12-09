import { View, Pressable, Alert } from "react-native";
import { router, type Href } from "expo-router";
import {
  CalendarDays,
  Target,
  Clock3,
  ChartNoAxesColumnIncreasing,
  BriefcaseBusiness,
  Bell,
  UserRound,
  RefreshCw,
  ShieldCheck,
  LogOut,
  ChevronRight,
  DownloadCloud,
} from "lucide-react-native";
import { Screen, Card, T, styles } from "../../components/ui";
import { useWorkspace } from "../../stores/workspace";
import { colors } from "../../theme";
export default function More() {
  const store = useWorkspace();
  const groups = [
    {
      name: "My Workspace",
      items: [
        { label: "My Day", path: "/planner", Icon: CalendarDays },
        { label: "Goals", path: "/goals", Icon: Target },
        { label: "Focus", path: "/focus", Icon: Clock3 },
        {
          label: "Analytics",
          path: "/analytics",
          Icon: ChartNoAxesColumnIncreasing,
        },
      ],
    },
    {
      name: "Business",
      items:
        store.data?.identity?.role === "founder"
          ? [
              {
                label: "Business OS",
                path: "/business/dashboard",
                Icon: BriefcaseBusiness,
              },
            ]
          : [],
    },
    {
      name: "System",
      items: [
        { label: "Profile & preferences", path: "/profile", Icon: UserRound },
        { label: "Notifications", path: "/notifications", Icon: Bell },
        { label: "Offline & sync", path: "/sync", Icon: RefreshCw },
        { label: "App updates", path: "/updates", Icon: DownloadCloud },
        {
          label: "Privacy & security",
          path: "/profile?section=security",
          Icon: ShieldCheck,
        },
      ],
    },
  ];
  return (
    <Screen title="More" noBack subtitle="Your private command center.">
      {groups
        .filter((g) => g.items.length)
        .map((group) => (
          <Card key={group.name}>
            <T style={styles.title}>{group.name}</T>
            {group.items.map((item, i) => (
              <Pressable
                key={item.label}
                accessibilityRole="button"
                onPress={() => router.push(item.path as Href)}
                style={({ pressed }) => [
                  {
                    flexDirection: "row",
                    minHeight: 50,
                    alignItems: "center",
                    gap: 12,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: colors.separator,
                  },
                  pressed && { opacity: 0.6 },
                ]}
              >
                <item.Icon size={21} color={colors.accent} />
                <T style={{ flex: 1 }}>{item.label}</T>
                <ChevronRight size={18} color={colors.muted} />
              </Pressable>
            ))}
          </Card>
        ))}
      <Card>
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            Alert.alert(
              "Sign out?",
              "This removes this device’s encrypted personal cache and unsynchronized drafts.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Sign out",
                  style: "destructive",
                  onPress: () => void store.signOut(),
                },
              ],
            )
          }
          style={styles.row}
        >
          <LogOut size={20} color={colors.danger} />
          <T style={{ color: colors.danger, minHeight: 44, lineHeight: 44 }}>
            Sign out
          </T>
        </Pressable>
      </Card>
      <View style={{ height: 8 }} />
    </Screen>
  );
}
