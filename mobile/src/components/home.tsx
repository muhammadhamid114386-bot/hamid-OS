import { useId, useEffect, useMemo } from "react";
import {
  View,
  Pressable,
  ScrollView,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
  Animated,
  useAnimatedValue,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import {
  Bell,
  CalendarDays,
  ChevronRight,
  Clock3,
  CircleCheck,
  Target,
  SquareCheck,
  Layers,
  Check,
  CloudSun,
  CloudRain,
  Snowflake,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudMoon,
  Sun,
  Moon,
  WifiOff,
  Plus,
} from "lucide-react-native";
import Svg, {
  Path,
  Defs,
  LinearGradient,
  Stop,
  Circle,
} from "react-native-svg";
import { LinearGradient as Gradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { useAppUpdates } from "../stores/app-updates";
import type { WorkspaceData, Task } from "@hamid/domain";
import type { CurrentWeather } from "@hamid/weather";
import { homeMetrics, greeting, taskContext } from "../lib/home-metrics";
import { T, Card, IconButton, Empty, styles as ui } from "./ui";
import { colors, fonts } from "../theme";

export function HamidBrandHeader({
  name,
  unread,
}: {
  name: string;
  unread: number;
}) {
  const appUpdate = useAppUpdates();
  const notifications = unread + (appUpdate.available ? 1 : 0);
  return (
    <View style={s.brandHeader}>
      <View style={s.brand}>
        <Image
          source={require("../../assets/brand/monogram-header.webp")}
          style={{ width: 42, height: 42, borderRadius: 11 }}
          contentFit="contain"
          accessibilityLabel="HAMID OS logo"
        />
        <T style={s.wordmark} maxFontSizeMultiplier={1.15}>
          HAMID OS
        </T>
      </View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <View>
          <IconButton
            label={
              notifications
                ? `Notifications, ${notifications} unread`
                : "Notifications"
            }
            onPress={() => router.push("/notifications")}
          >
            <Bell size={22} color={colors.text} strokeWidth={1.5} />
          </IconButton>
          {notifications > 0 && <View style={s.unread} />}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open profile"
          onPress={() => router.push("/profile")}
          style={({ pressed }) => [s.avatar, pressed && { opacity: 0.6 }]}
        >
          <T style={{ fontSize: 18, color: colors.text }}>
            {name.slice(0, 1).toUpperCase()}
          </T>
        </Pressable>
      </View>
    </View>
  );
}
export function WeatherCapsule({
  weather,
}: {
  weather: CurrentWeather | null;
}) {
  const { fontScale } = useWindowDimensions();
  const Icon =
    weather?.category === "rain"
      ? CloudRain
      : weather?.category === "snow"
        ? Snowflake
        : weather?.category === "fog"
          ? CloudFog
          : weather?.category === "storm"
            ? CloudLightning
            : weather?.category === "clear"
              ? weather.isDay
                ? Sun
                : Moon
              : weather?.category === "partly-cloudy"
                ? weather.isDay
                  ? CloudSun
                  : CloudMoon
                : Cloud;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        weather
          ? `Weather: ${Math.round(weather.temperatureC)} degrees, ${weather.location}${weather.isStale ? ", cached" : ""}`
          : "Weather unavailable. Open details"
      }
      onPress={() => router.push("/weather")}
    >
      <Gradient
        colors={["#294a60fa", "#102a3cfc"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[s.weather, fontScale > 1.2 && { width: 180 }]}
      >
        <Icon size={26} color={colors.bright} strokeWidth={1.4} />
        <View style={{ flex: 1 }}>
          <T
            style={{ fontSize: 17, fontFamily: fonts.semibold }}
            numberOfLines={1}
          >
            {weather ? `${Math.round(weather.temperatureC)}°C` : "—"}
          </T>
          <T
            style={{ fontSize: 12, color: colors.secondary }}
            numberOfLines={1}
          >
            {weather?.location ?? "Unavailable"}
          </T>
          {weather?.isStale && (
            <T style={{ fontSize: 9, color: colors.warning }}>Cached</T>
          )}
        </View>
        <ChevronRight size={17} color={colors.secondary} />
      </Gradient>
    </Pressable>
  );
}
export function GreetingSection({
  name,
  now,
  timezone,
  weather,
}: {
  name: string;
  now: Date;
  timezone: string;
  weather: CurrentWeather | null;
}) {
  const { width, fontScale } = useWindowDimensions(),
    stacked = width < 355 || fontScale > 1.2;
  return (
    <View style={{ gap: 8 }}>
      <T style={s.eyebrow}>HOME</T>
      <View
        style={[
          s.greetingRow,
          stacked && { flexDirection: "column", alignItems: "stretch" },
        ]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <T style={s.greeting}>{greeting(now, timezone)},</T>
          <T style={s.name}>{name}</T>
          <T style={s.subtitle}>Here’s your day at a glance.</T>
        </View>
        <View
          style={
            stacked
              ? { alignSelf: "flex-end", marginTop: 2 }
              : { marginTop: 16 }
          }
        >
          <WeatherCapsule weather={weather} />
        </View>
      </View>
    </View>
  );
}
function Arrow() {
  return (
    <View style={s.arrow}>
      <ChevronRight color={colors.text} size={20} strokeWidth={1.6} />
    </View>
  );
}
function curvePath(points: { x: number; y: number }[]) {
  const p = points.map((v) => ({ x: 12 + v.x * 276, y: 64 - v.y * 45 }));
  const all = [
    { x: 0, y: p[0]?.y ?? 64 },
    ...p,
    { x: 300, y: p.at(-1)?.y ?? 64 },
  ];
  return all.slice(1).reduce((path, point, i) => {
    const previous = all[i],
      middle = (previous.x + point.x) / 2;
    return (
      path +
      ` C${middle},${previous.y} ${middle},${point.y} ${point.x},${point.y}`
    );
  }, `M${all[0].x},${all[0].y}`);
}
export function IlluminatedDailyCurve({
  checkpoints,
  hasPlan,
}: {
  checkpoints: { x: number; y: number }[];
  hasPlan: boolean;
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, ""),
    path = curvePath(checkpoints);
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={
        hasPlan
          ? "Completion at approved focus-block checkpoints"
          : "No approved focus blocks. Neutral daily curve."
      }
      style={s.curve}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 300 82"
        preserveAspectRatio="none"
      >
        <Defs>
          <LinearGradient id={id + "line"} x1="0" y1="0" x2="1" y2="0">
            <Stop stopColor="#64bddc" stopOpacity=".1" />
            <Stop offset="0.35" stopColor="#a4efff" />
            <Stop offset="0.8" stopColor="#88deff" />
            <Stop offset="1" stopColor="#5ab5d8" stopOpacity=".15" />
          </LinearGradient>
          <LinearGradient id={id + "fill"} x1="0" y1="0" x2="0" y2="1">
            <Stop stopColor="#77dbff" stopOpacity=".18" />
            <Stop offset="1" stopColor="#77dbff" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Path d={path + " L300 82 L0 82 Z"} fill={`url(#${id}fill)`} />
        <Path
          d={path}
          stroke={`url(#${id}line)`}
          strokeWidth={8}
          strokeOpacity={0.08}
          fill="none"
        />
        <Path
          d={path}
          stroke={`url(#${id}line)`}
          strokeWidth={1.5}
          fill="none"
        />
        {checkpoints.slice(0, 5).map((p, i) => (
          <Circle
            key={i}
            cx={12 + p.x * 276}
            cy={64 - p.y * 45}
            r={hasPlan ? 3.5 : 2.5}
            fill="#a4efff"
            opacity={hasPlan ? 1 : 0.3}
          />
        ))}
      </Svg>
    </View>
  );
}
export function MyDayHeroCard({
  metrics,
}: {
  metrics: ReturnType<typeof homeMetrics>;
}) {
  const stats = [
    { label: "Focus blocks", value: metrics.blocks, Icon: Clock3 },
    { label: "Tasks", value: metrics.total, Icon: CircleCheck },
    { label: "Key goals", value: metrics.keyGoals, Icon: Target },
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`My Day. ${metrics.blocks} focus blocks, ${metrics.total} tasks, ${metrics.keyGoals} key goals. Open planner.`}
      onPress={() => router.push("/planner")}
      style={({ pressed }) => pressed && { opacity: 0.85 }}
    >
      <Card style={s.hero} testID="my-day-hero">
        <View style={s.cardHeader}>
          <View style={s.calendar}>
            <CalendarDays size={25} color={colors.bright} strokeWidth={1.6} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <T style={s.heroTitle}>My Day</T>
            <T style={s.cardSubtitle}>A focused plan for today</T>
          </View>
          <Arrow />
        </View>
        <IlluminatedDailyCurve
          checkpoints={metrics.checkpoints}
          hasPlan={metrics.hasPlan}
        />
        <View style={s.heroStats}>
          {stats.map((stat, i) => (
            <View style={[s.heroStat, i > 0 && s.statRule]} key={stat.label}>
              <stat.Icon size={19} color={colors.bright} strokeWidth={1.5} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <T style={s.statNumber}>{stat.value}</T>
                <T style={s.statLabel}>{stat.label}</T>
              </View>
            </View>
          ))}
        </View>
      </Card>
    </Pressable>
  );
}
function ProgressBar({ value }: { value: number }) {
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: value }}
      style={s.progressTrack}
    >
      <Gradient
        colors={["#58bbe5", "#a2ecff", "#60c9f0"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={{
          height: "100%",
          width: `${Math.max(0, Math.min(100, value))}%`,
          borderRadius: 9,
        }}
      />
    </View>
  );
}
export function TasksTodayCard({
  done,
  total,
  percent,
}: {
  done: number;
  total: number;
  percent: number;
}) {
  return (
    <Pressable
      style={{ flex: 1, minWidth: 0 }}
      onPress={() =>
        router.push({ pathname: "/tasks", params: { filter: "Today" } })
      }
      accessibilityRole="button"
      accessibilityLabel={`Tasks Today. ${done} of ${total} complete. ${percent} percent.`}
    >
      <Card style={s.kpi} testID="tasks-today-card">
        <View style={s.kpiHeader}>
          <SquareCheck size={21} color={colors.bright} />
          <T style={s.kpiTitle}>Tasks Today</T>
          <ChevronRight size={18} color={colors.secondary} />
        </View>
        <T style={s.kpiNumber}>
          {done}
          <T style={s.kpiDenominator}> / {total}</T>
        </T>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 9 }}>
          <View style={{ flex: 1 }}>
            <ProgressBar value={percent} />
          </View>
          <T style={s.percentage}>{percent}%</T>
        </View>
      </Card>
    </Pressable>
  );
}
export function ActiveProjectsCard({
  count,
  bars,
}: {
  count: number;
  bars: number[];
}) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <Pressable
      style={{ flex: 1, minWidth: 0 }}
      onPress={() => router.push("/projects")}
      accessibilityRole="button"
      accessibilityLabel={`${count} active projects. Open projects.`}
    >
      <Card style={s.kpi} testID="active-projects-card">
        <View style={s.kpiHeader}>
          <Layers size={21} color={colors.bright} />
          <T style={s.kpiTitle}>Active Projects</T>
          <ChevronRight size={18} color={colors.secondary} />
        </View>
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 6,
            flex: 1,
          }}
        >
          <T style={s.kpiNumber}>{count}</T>
          <Svg width={60} height={46} viewBox="0 0 60 46">
            <Defs>
              <LinearGradient id={id} x2="0" y2="1">
                <Stop stopColor="#a6f0ff" />
                <Stop offset="1" stopColor="#276080" />
              </LinearGradient>
            </Defs>
            {(bars.length ? bars : [0, 0, 0, 0]).map((v, i) => (
              <Path
                key={i}
                d={`M${8 + i * 14} 41 V${41 - Math.max(2, v * 0.34)}`}
                stroke={bars.length ? `url(#${id})` : colors.track}
                strokeWidth={6}
                strokeLinecap="round"
              />
            ))}
          </Svg>
        </View>
      </Card>
    </Pressable>
  );
}
export function PriorityTaskRow({
  task,
  data,
  today,
  onComplete,
  pending,
}: {
  task: Task;
  data: WorkspaceData;
  today: string;
  onComplete: (task: Task) => void;
  pending?: boolean;
}) {
  const label =
    task.due === today
      ? "Today"
      : task.due && task.due < today
        ? "Overdue"
        : task.due
          ? new Intl.DateTimeFormat("en", {
              month: "short",
              day: "numeric",
              timeZone: "UTC",
            }).format(new Date(task.due + "T12:00:00Z"))
          : "Anytime";
  return (
    <View style={s.priorityRow}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{
          checked: task.status === "Done",
          disabled: pending,
        }}
        accessibilityLabel={`Complete ${task.title}`}
        disabled={pending}
        onPress={() => onComplete(task)}
        style={s.checkTarget}
      >
        <View
          style={[
            s.checkbox,
            task.status === "Done" && { backgroundColor: colors.accent },
          ]}
        >
          {task.status === "Done" && <Check size={16} color={colors.deep} />}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Edit ${task.title}`}
        onPress={() =>
          router.push({ pathname: "/task/[id]", params: { id: task.id } })
        }
        style={{ flex: 1, minHeight: 50, justifyContent: "center", gap: 3 }}
      >
        <T style={s.taskTitle}>{task.title}</T>
        <T style={s.taskContext}>
          {pending ? "Pending sync" : taskContext(task, data)}
        </T>
      </Pressable>
      <T
        style={[
          ui.chip,
          label === "Overdue" && {
            color: colors.warning,
            backgroundColor: "#413a2b",
          },
        ]}
      >
        {label}
      </T>
    </View>
  );
}
export function PriorityListCard({
  metrics,
  data,
  onComplete,
  pendingIds,
}: {
  metrics: ReturnType<typeof homeMetrics>;
  data: WorkspaceData;
  onComplete: (task: Task) => void;
  pendingIds: string[];
}) {
  return (
    <Card testID="priorities-card">
      <View style={s.cardHeader}>
        <Target size={24} color={colors.bright} strokeWidth={1.7} />
        <T style={[ui.title, { flex: 1 }]}>Priorities</T>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="View all priorities"
          onPress={() => router.push("/tasks")}
          style={{
            minHeight: 44,
            flexDirection: "row",
            alignItems: "center",
            gap: 3,
          }}
        >
          <T style={s.cardSubtitle}>View all</T>
          <ChevronRight size={19} color={colors.secondary} />
        </Pressable>
      </View>
      <View>
        {metrics.priorities.map((task, i) => (
          <View
            key={task.id}
            style={
              i > 0
                ? { borderTopWidth: 1, borderTopColor: colors.separator }
                : {}
            }
          >
            <PriorityTaskRow
              task={task}
              data={data}
              today={metrics.today}
              onComplete={onComplete}
              pending={pendingIds.includes(task.id)}
            />
          </View>
        ))}
        {!metrics.priorities.length && (
          <Empty
            title="No priorities yet."
            detail="Choose your next meaningful step."
            action={
              <Pressable
                accessibilityRole="button"
                onPress={() =>
                  router.push({ pathname: "/task/[id]", params: { id: "new" } })
                }
                style={{
                  flexDirection: "row",
                  gap: 8,
                  alignItems: "center",
                  minHeight: 44,
                }}
              >
                <Plus color={colors.accent} size={18} />
                <T style={{ color: colors.accent }}>Add a task</T>
              </Pressable>
            }
          />
        )}
      </View>
    </Card>
  );
}
export function ProjectProgressCard({
  metrics,
}: {
  metrics: ReturnType<typeof homeMetrics>;
}) {
  const project = metrics.featured;
  return (
    <Card testID="project-progress-card">
      <View style={s.cardHeader}>
        <Layers size={24} color={colors.bright} />
        <T style={[ui.title, { flex: 1 }]}>Project Progress</T>
        <IconButton
          label={project ? "Open project" : "Add project"}
          onPress={() =>
            router.push(
              project
                ? { pathname: "/project/[id]", params: { id: project.id } }
                : { pathname: "/project/edit/[id]", params: { id: "new" } },
            )
          }
        >
          <ChevronRight size={20} color={colors.text} />
        </IconButton>
      </View>
      {project ? (
        <>
          <View
            style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}
          >
            <View style={{ flex: 1 }}>
              <T style={{ fontSize: 18, fontFamily: fonts.semibold }}>
                {project.name}
              </T>
              <T style={s.cardSubtitle}>
                {project.description || project.category}
              </T>
            </View>
            <T style={{ fontSize: 23, fontFamily: fonts.semibold }}>
              {metrics.progress}%
            </T>
          </View>
          <ProgressBar value={metrics.progress} />
        </>
      ) : (
        <Empty
          title="Your next project starts here."
          detail="Create a project to see its progress."
          action={
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                router.push({
                  pathname: "/project/edit/[id]",
                  params: { id: "new" },
                })
              }
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <T style={{ color: colors.accent }}>Add Project</T>
            </Pressable>
          }
        />
      )}
    </Card>
  );
}
export function DashboardSkeleton() {
  return (
    <View
      style={{ padding: 18, gap: 16 }}
      accessibilityLabel="Loading your dashboard"
    >
      {[180, 125, 150, 110].map((height, i) => (
        <Card key={i} style={{ minHeight: height }}>
          <View
            style={{
              height: 16,
              width: "45%",
              backgroundColor: colors.track,
              borderRadius: 4,
            }}
          />
          <View
            style={{
              height: 26,
              width: "70%",
              backgroundColor: "#1c394b",
              borderRadius: 4,
            }}
          />
        </Card>
      ))}
    </View>
  );
}
export function HomeDashboard({
  data,
  weather,
  now,
  onComplete,
  onRefresh,
  refreshing,
  pendingIds,
  offline,
  preview = false,
}: {
  data: WorkspaceData;
  weather: CurrentWeather | null;
  now: Date;
  onComplete: (task: Task) => void;
  onRefresh: () => void;
  refreshing: boolean;
  pendingIds: string[];
  offline: boolean;
  preview?: boolean;
}) {
  const insets = useSafeAreaInsets(),
    metrics = useMemo(() => homeMetrics(data, now), [data, now]),
    name = data.identity?.displayName?.trim() || "Founder";
  const reveal = useAnimatedValue(data.preferences.reducedMotion ? 1 : 0);
  useEffect(() => {
    Animated.timing(reveal, {
      toValue: 1,
      duration: data.preferences.reducedMotion ? 0 : 200,
      useNativeDriver: true,
    }).start();
  }, [reveal, data.preferences.reducedMotion]);
  return (
    <ScrollView
      testID="home-screen"
      contentContainerStyle={{
        paddingTop: insets.top + 12,
        paddingHorizontal: 18,
        paddingBottom: insets.bottom + 145,
        gap: 18,
      }}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.accent}
        />
      }
    >
      <HamidBrandHeader
        name={name}
        unread={data.intelligence?.unreadCount ?? 0}
      />
      {preview && (
        <T style={{ fontSize: 11, color: colors.warning }}>
          Design preview · sample data
        </T>
      )}
      {offline && (
        <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
          <WifiOff size={13} color={colors.secondary} />
          <T style={{ fontSize: 11, color: colors.secondary }}>
            Offline · encrypted personal cache
            {pendingIds.length ? " · " + pendingIds.length + " pending" : ""}
          </T>
        </View>
      )}
      <GreetingSection
        name={name}
        now={now}
        timezone={metrics.timezone}
        weather={weather}
      />
      <Animated.View
        style={{
          gap: 14,
          opacity: reveal,
          transform: [
            {
              translateY: reveal.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        }}
      >
        <MyDayHeroCard metrics={metrics} />
        <View style={{ flexDirection: "row", alignItems: "stretch", gap: 12 }}>
          <TasksTodayCard
            done={metrics.done}
            total={metrics.total}
            percent={metrics.percent}
          />
          <ActiveProjectsCard
            count={metrics.projects.length}
            bars={metrics.projectBars}
          />
        </View>
        <PriorityListCard
          metrics={metrics}
          data={data}
          onComplete={onComplete}
          pendingIds={pendingIds}
        />
        <ProjectProgressCard metrics={metrics} />
      </Animated.View>
    </ScrollView>
  );
}
const s = StyleSheet.create({
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 4,
  },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  wordmark: { fontSize: 16, fontFamily: fonts.semibold, letterSpacing: 2.2 },
  avatar: {
    width: 46,
    minHeight: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: "#93cce248",
    backgroundColor: "#2a4b60db",
    alignItems: "center",
    justifyContent: "center",
  },
  unread: {
    position: "absolute",
    top: 3,
    right: 4,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 2.2,
    fontFamily: fonts.medium,
    color: colors.secondary,
  },
  greetingRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  greeting: {
    fontSize: 27,
    fontFamily: fonts.light,
    letterSpacing: -0.7,
    lineHeight: 35,
  },
  name: {
    fontSize: 31,
    fontFamily: fonts.bold,
    letterSpacing: -0.6,
    lineHeight: 41,
  },
  subtitle: {
    fontSize: 12,
    color: colors.secondary,
    lineHeight: 21,
    marginTop: 2,
  },
  weather: {
    width: 152,
    minHeight: 54,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  hero: { gap: 0, padding: 16, paddingBottom: 15 },
  cardHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  calendar: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "#2d5065",
    borderWidth: 1,
    borderColor: "#96cee32b",
    alignItems: "center",
    justifyContent: "center",
  },
  heroTitle: { fontSize: 21, fontFamily: fonts.semibold, lineHeight: 29 },
  cardSubtitle: { fontSize: 12, color: colors.secondary, lineHeight: 19 },
  arrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#38556888",
  },
  curve: { height: 80, marginTop: 5, marginHorizontal: -4 },
  heroStats: { flexDirection: "row", paddingTop: 4 },
  heroStat: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    paddingHorizontal: 9,
  },
  statRule: { borderLeftWidth: 1, borderLeftColor: colors.separator },
  statNumber: { fontSize: 20, fontFamily: fonts.semibold, lineHeight: 25 },
  statLabel: { fontSize: 10, color: colors.secondary, lineHeight: 16 },
  kpi: { flex: 1, minHeight: 132, padding: 14, gap: 10 },
  kpiHeader: { flexDirection: "row", alignItems: "flex-start", gap: 7 },
  kpiTitle: { fontSize: 12, fontFamily: fonts.medium, flex: 1, lineHeight: 18 },
  kpiNumber: { fontSize: 32, fontFamily: fonts.semibold, lineHeight: 42 },
  kpiDenominator: { fontSize: 14, color: colors.secondary },
  percentage: { fontSize: 11, color: colors.secondary },
  progressTrack: {
    height: 10,
    borderRadius: 9,
    backgroundColor: colors.track,
    overflow: "hidden",
  },
  priorityRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 6,
    gap: 6,
  },
  checkTarget: {
    width: 44,
    minHeight: 48,
    alignItems: "flex-start",
    justifyContent: "center",
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.4,
    borderColor: "#b7cad5",
    alignItems: "center",
    justifyContent: "center",
  },
  taskTitle: { fontSize: 14, fontFamily: fonts.medium, lineHeight: 21 },
  taskContext: { fontSize: 11, color: colors.secondary, lineHeight: 17 },
});
