import type { WorkspaceData, Task } from "@hamid/domain";
import type { CurrentWeather } from "@hamid/weather";
import { localDay } from "../lib/home-metrics";
const id = (n: number) =>
  "00000000-0000-4000-8000-" + String(n).padStart(12, "0");
export function designFixture(): {
  data: WorkspaceData;
  weather: CurrentWeather;
} {
  if (!__DEV__)
    throw Error("Design fixtures are unavailable in release builds.");
  const now = new Date(),
    today = localDay(now);
  const tasks: Task[] = Array.from({ length: 12 }, (_, i) => ({
    id: id(i + 1),
    workspaceId: id(99),
    ownerId: id(98),
    title:
      i === 8
        ? "Finalize launch plan"
        : i === 9
          ? "Review design updates"
          : "Preview task " + (i + 1),
    description: "Isolated development fixture",
    projectId: id(31 + (i % 3)),
    status: i < 8 ? "Done" : "To do",
    priority: i < 10 ? "High" : "Medium",
    due: today,
    minutes: 45,
    category: "Development",
    tags: [],
    checklist: [],
    repeat: "Never",
    visibility: "personal",
    ...(i < 8 ? { completedAt: now.toISOString() } : {}),
  }));
  return {
    data: {
      version: 1,
      revision: 1,
      serverNow: now.toISOString(),
      identity: {
        userId: id(98),
        workspaceId: id(99),
        displayName: "Hamid",
        workspaceName: "Design preview",
        email: "preview@example.invalid",
        role: "founder",
        timezone: "Asia/Karachi",
      },
      tasks,
      projects: Array.from({ length: 3 }, (_, i) => ({
        id: id(31 + i),
        workspaceId: id(99),
        name: ["Launch", "Product", "Operations"][i],
        description: "Preview project · sample data",
        category: "Development",
        kind: "personal",
        status: "Active",
        start: today,
        target: today,
        notes: "",
        milestones: [],
      })),
      goals: [1, 2].map((n) => ({
        id: id(50 + n),
        name: "Preview goal " + n,
        description: "Sample data",
        category: "Professional",
        current: 1,
        target: 5,
        unit: "steps",
        deadline: today,
      })),
      activity: [],
      sessions: [],
      preferences: {
        mood: "auto",
        weather: "live",
        reducedMotion: true,
        intensity: 85,
        capacity: 6,
        workStart: "09:00",
        workEnd: "18:00",
        weekStart: "Monday",
        defaultView: "list",
        reminders: true,
      },
      intelligence: {
        rules: [],
        traits: {},
        unreadCount: 1,
        plans: [
          {
            id: id(70),
            date: today,
            revision: 1,
            timezone: "Asia/Karachi",
            capacity: 300,
            updatedAt: now.toISOString(),
            blocks: [0, 1, 2].map((n) => ({
              id: id(71 + n),
              taskId: id(n + 1),
              title: "Preview focus " + (n + 1),
              kind: "task",
              start:
                today +
                "T" +
                String(9 + n * 2).padStart(2, "0") +
                ":00:00+05:00",
              end:
                today +
                "T" +
                String(10 + n * 2).padStart(2, "0") +
                ":00:00+05:00",
              locked: false,
            })),
          },
        ],
      },
    },
    weather: {
      location: "Pine Valley",
      timezone: "Asia/Karachi",
      temperatureC: 6,
      feelsLikeC: 5,
      conditionCode: 1003,
      conditionText: "Partly cloudy",
      category: "partly-cloudy",
      humidity: 50,
      windKph: 5,
      cloudCover: 40,
      precipitationMm: 0,
      isDay: true,
      observedAt: now.toISOString(),
      fetchedAt: now.toISOString(),
      source: "weatherapi",
      isStale: false,
    },
  };
}
