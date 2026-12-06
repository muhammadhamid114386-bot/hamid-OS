import { z } from "zod";
import { WorkspaceData } from "@/lib/domain";
const key = "hamid-os.workspace.v1";
const category = z.enum([
  "Development",
  "Design",
  "Client work",
  "Outreach",
  "Planning",
]);
export const workspaceSchema: z.ZodType<WorkspaceData> = z.object({
  version: z.literal(1),
  appliedActionIds: z.array(z.string()).max(500).default([]),
  tasks: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      title: z.string(),
      description: z.string(),
      projectId: z.string(),
      status: z.enum(["Backlog", "To do", "In progress", "Blocked", "Done"]),
      priority: z.enum(["Urgent", "High", "Medium", "Low"]),
      due: z.string(),
      minutes: z.number().nonnegative(),
      category,
      tags: z.array(z.string()),
      checklist: z.array(
        z.object({ id: z.string(), title: z.string(), done: z.boolean() }),
      ),
      repeat: z.enum(["Never", "Daily", "Weekly"]),
      completedAt: z.string().optional(),
      assigneeId: z.string().optional(),
      ownerId: z.string().optional(),
      visibility: z.enum(["personal", "workspace"]),
    }),
  ),
  projects: z.array(
    z.object({
      id: z.string(),
      workspaceId: z.string(),
      name: z.string(),
      description: z.string(),
      category,
      status: z.enum(["Active", "Paused", "Completed"]),
      start: z.string(),
      target: z.string(),
      notes: z.string(),
      milestones: z.array(
        z.object({
          title: z.string(),
          done: z.boolean(),
          id: z.string().optional(),
          due: z.string().optional(),
        }),
      ),
    }),
  ),
  goals: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      description: z.string(),
      category: z.enum(["Personal", "Professional"]),
      current: z.number().nonnegative(),
      target: z.number().positive(),
      unit: z.string(),
      deadline: z.string(),
    }),
  ),
  sessions: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      minutes: z.number().nonnegative(),
      taskId: z.string().optional(),
    }),
  ),
  activity: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      at: z.string(),
      kind: z.enum(["task", "project", "focus", "goal"]),
    }),
  ),
  preferences: z.object({
    mood: z.enum(["auto", "morning", "afternoon", "evening", "night"]),
    weather: z.enum([
      "live",
      "clear",
      "cloudy",
      "foggy",
      "rainy",
      "stormy",
      "cold",
      "snowy",
    ]),
    reducedMotion: z.boolean(),
    intensity: z.number(),
    capacity: z.number(),
    workStart: z.string(),
    workEnd: z.string(),
    weekStart: z.enum(["Monday", "Sunday"]),
    defaultView: z.enum(["list", "board"]),
    reminders: z.boolean(),
    fixedAtmosphere: z.boolean().default(false),
    effectsIntensity: z.number().min(0).max(100).default(35),
    speakBriefing: z.boolean().default(true),
    voiceGreeting: z.boolean().default(true),
    speechLanguage: z.enum(["en-PK", "ur-PK"]).default("en-PK"),
    speechVoice: z.string().default(""),
    speechRate: z.number().min(0.5).max(2).default(1),
    speechVolume: z.number().min(0).max(1).default(0.8),
    aiEnabled: z.boolean().default(true),
    detailedPlanning: z.boolean().default(false),
  }),
});
export interface WorkspaceRepository {
  load(): WorkspaceData | null;
  save(data: WorkspaceData): void;
  clear(): void;
}
export const localRepository: WorkspaceRepository = {
  load() {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = workspaceSchema.safeParse(JSON.parse(raw));
    if (!parsed.success) throw new Error("Saved workspace could not be read.");
    return parsed.data as WorkspaceData;
  },
  save(data) {
    localStorage.setItem(key, JSON.stringify(data));
  },
  clear() {
    localStorage.removeItem(key);
  },
};
