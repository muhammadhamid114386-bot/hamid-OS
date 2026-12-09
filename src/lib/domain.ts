export type Status = "Backlog" | "To do" | "In progress" | "Blocked" | "Done";
export type Priority = "Urgent" | "High" | "Medium" | "Low";
export type Category =
  "Development" | "Design" | "Client work" | "Outreach" | "Planning";
export interface Task {
  notificationEpoch?: number;
  recurrenceRuleId?: string;
  occurrenceKey?: string;
  originalScheduledAt?: string;
  updatedAt?: string;
  dueAt?: string;
  archivedAt?: string;
  id: string;
  workspaceId: string;
  title: string;
  description: string;
  projectId: string;
  status: Status;
  priority: Priority;
  due: string;
  minutes: number;
  category: Category;
  tags: string[];
  checklist: { id: string; title: string; done: boolean }[];
  repeat: "Never" | "Daily" | "Weekly";
  completedAt?: string;
  assigneeId?: string;
  ownerId?: string;
  visibility: "personal" | "workspace";
}
export interface Project {
  kind?: "personal" | "internal" | "client" | "team";
  clientId?: string;
  quoteId?: string;
  updatedAt?: string;
  archivedAt?: string;
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  category: Category;
  status: "Active" | "Paused" | "Completed";
  start: string;
  target: string;
  notes: string;
  milestones: { title: string; done: boolean; id?: string; due?: string }[];
}
export interface Goal {
  updatedAt?: string;
  id: string;
  name: string;
  description: string;
  category: "Personal" | "Professional";
  current: number;
  target: number;
  unit: string;
  deadline: string;
}
export interface Activity {
  id: string;
  text: string;
  at: string;
  kind: "task" | "project" | "focus" | "goal";
}
export interface FocusSession {
  source?: "timer" | "legacy_import";
  startedAt?: string;
  endedAt?: string;
  durationSeconds?: number;
  daySeconds?: Record<string, number>;
  status?: "running" | "paused" | "completed" | "stopped";
  plannedSeconds?: number;
  runningSince?: string;
  leaseExpiresAt?: string;
  id: string;
  date: string;
  minutes: number;
  taskId?: string;
}
export interface Preferences {
  mood: "auto" | "morning" | "afternoon" | "evening" | "night";
  weather:
    | "live"
    | "clear"
    | "cloudy"
    | "foggy"
    | "rainy"
    | "stormy"
    | "cold"
    | "snowy";
  reducedMotion: boolean;
  intensity: number;
  capacity: number;
  workStart: string;
  workEnd: string;
  weekStart: "Monday" | "Sunday";
  defaultView: "list" | "board";
  reminders: boolean;
  fixedAtmosphere?: boolean;
  effectsIntensity?: number;
  speakBriefing?: boolean;
  voiceGreeting?: boolean;
  speechLanguage?: "en-PK" | "ur-PK";
  speechVoice?: string;
  speechRate?: number;
  speechVolume?: number;
  aiEnabled?: boolean;
  detailedPlanning?: boolean;
}
export interface WorkspaceData {
  intelligence?: import("./intelligence-types").IntelligenceData;
  identity?: {
    userId: string;
    workspaceId: string;
    displayName: string;
    workspaceName: string;
    email: string;
    role: "founder";
    timezone?: string;
  };
  revision?: number;
  serverNow?: string;
  reminderState?: Record<
    string,
    { until: number; action: "snooze" | "dismiss" }
  >;
  version: 1;
  appliedActionIds?: string[];
  tasks: Task[];
  projects: Project[];
  goals: Goal[];
  activity: Activity[];
  sessions: FocusSession[];
  preferences: Preferences;
}
export const STATUSES: Status[] = [
  "Backlog",
  "To do",
  "In progress",
  "Blocked",
  "Done",
];
export const CATEGORIES: Category[] = [
  "Development",
  "Design",
  "Client work",
  "Outreach",
  "Planning",
];
export function dateKey(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function shiftDate(date: string, days: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
export function dateLabel(
  date: string,
  options: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" },
) {
  if (!date || Number.isNaN(Date.parse(date))) return "No date";
  return new Intl.DateTimeFormat("en-US", {
    ...options,
    timeZone: "Asia/Karachi",
  }).format(new Date(date + "T12:00:00Z"));
}
export function hourInIslamabad(date = new Date()) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Karachi",
      hour: "2-digit",
      hourCycle: "h23",
    }).format(date),
  );
}
export const TIME_WINDOWS = {
  morning: 5,
  afternoon: 11,
  evening: 17,
  night: 20,
};
export function moodForHour(hour: number, windows = TIME_WINDOWS) {
  return hour >= windows.morning && hour < windows.afternoon
    ? "morning"
    : hour >= windows.afternoon && hour < windows.evening
      ? "afternoon"
      : hour >= windows.evening && hour < windows.night
        ? "evening"
        : "night";
}
export function projectProgress(tasks: Task[], id: string) {
  const items = tasks.filter((t) => t.projectId === id);
  return items.length
    ? Math.round(
        (items.filter((t) => t.status === "Done").length / items.length) * 100,
      )
    : 0;
}
export function priorities(tasks: Task[], today: string) {
  const rank = { Urgent: -1, High: 0, Medium: 1, Low: 2 };
  return tasks
    .filter((t) => t.status !== "Done" && t.status !== "Blocked")
    .sort(
      (a, b) =>
        (a.due && a.due <= today ? 0 : 1) - (b.due && b.due <= today ? 0 : 1) ||
        rank[a.priority] - rank[b.priority] ||
        a.due.localeCompare(b.due),
    );
}
export function weeklyData(tasks: Task[], today: string, offset = 0) {
  const d = new Date(today + "T12:00:00Z");
  const monday = shiftDate(today, -((d.getUTCDay() + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const date = shiftDate(monday, i);
    return {
      date,
      name: dateLabel(date, { weekday: "short" }),
      completed: tasks.filter(
        (t) =>
          t.status === "Done" &&
          t.completedAt &&
          dateKey(new Date(t.completedAt)) === date,
      ).length,
      planned: tasks.filter((t) => t.due === date).length,
    };
  });
}
export function distribution(tasks: Task[]) {
  return CATEGORIES.map((name, i) => ({
    name,
    value: tasks.filter((t) => t.category === name).length,
    fill: ["#a3dcf3", "#76b9d7", "#5088a3", "#365d74", "#b6cbd5"][i],
  })).filter((d) => d.value > 0);
}
export function relativeTime(at: string, now: number) {
  const minutes = Math.max(
    0,
    Math.floor((now - new Date(at).getTime()) / 60000),
  );
  return minutes < 1
    ? "Just now"
    : minutes < 60
      ? `${minutes}m ago`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)}h ago`
        : `${Math.floor(minutes / 1440)}d ago`;
}
export function canManageWorkspace(
  role: "founder" | "admin" | "member" | "viewer",
) {
  return role === "founder" || role === "admin";
}
