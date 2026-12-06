import { z } from "zod";
import type { WorkspaceData } from "./domain";
import { validDate } from "./intelligence";
const date = z.string().refine((v) => !v || validDate(v));
const category = z.enum([
  "Development",
  "Design",
  "Client work",
  "Outreach",
  "Planning",
]);
const stamp = z.string().datetime({ offset: true }).optional();
const task = z.object({
  id: z.uuid(),
  title: z.string().trim().min(1).max(180),
  description: z.string().max(20000),
  projectId: z.union([z.uuid(), z.literal("")]),
  status: z.enum(["Backlog", "To do", "In progress", "Blocked", "Done"]),
  priority: z.enum(["Urgent", "High", "Medium", "Low"]),
  due: date,
  dueAt: stamp,
  minutes: z.number().int().min(0).max(1440),
  category,
  tags: z.array(z.string().max(80)).max(30),
  repeat: z.enum(["Never", "Daily", "Weekly"]),
  checklist: z
    .array(
      z.object({
        id: z.uuid(),
        title: z.string().trim().min(1).max(180),
        done: z.boolean(),
      }),
    )
    .max(100),
  completedAt: stamp,
  archivedAt: stamp,
});
const project = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(180),
  description: z.string().max(20000),
  category,
  status: z.enum(["Active", "Paused", "Completed"]),
  start: date,
  target: date,
  notes: z.string().max(50000),
  archivedAt: stamp,
  milestones: z
    .array(
      z.object({
        id: z.uuid(),
        title: z.string().trim().min(1).max(180),
        done: z.boolean(),
        due: date.optional(),
      }),
    )
    .max(100),
});
const goal = z.object({
  id: z.uuid(),
  name: z.string().trim().min(1).max(180),
  description: z.string().max(20000),
  category: z.enum(["Personal", "Professional"]),
  current: z.number().min(0),
  target: z.number().positive(),
  unit: z.string().trim().min(1).max(80),
  deadline: date,
});
const preference = z
  .object({
    mood: z
      .enum(["auto", "morning", "afternoon", "evening", "night"])
      .optional(),
    weather: z
      .enum([
        "live",
        "clear",
        "cloudy",
        "foggy",
        "rainy",
        "stormy",
        "cold",
        "snowy",
      ])
      .optional(),
    reducedMotion: z.boolean().optional(),
    intensity: z.number().min(0).max(100).optional(),
    capacity: z.number().int().min(1).max(16).optional(),
    workStart: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    workEnd: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .optional(),
    weekStart: z.enum(["Monday", "Sunday"]).optional(),
    defaultView: z.enum(["list", "board"]).optional(),
    reminders: z.boolean().optional(),
    fixedAtmosphere: z.boolean().optional(),
    effectsIntensity: z.number().min(0).max(100).optional(),
    speakBriefing: z.boolean().optional(),
    voiceGreeting: z.boolean().optional(),
    speechLanguage: z.enum(["en-PK", "ur-PK"]).optional(),
    speechVoice: z.string().max(160).optional(),
    speechRate: z.number().min(0.5).max(2).optional(),
    speechVolume: z.number().min(0).max(1).optional(),
    aiEnabled: z.boolean().optional(),
    detailedPlanning: z.boolean().optional(),
  })
  .strict();
const group = <T extends z.ZodType>(record: T) =>
  z.object({
    upsert: z
      .array(z.object({ record, expectedUpdatedAt: stamp }))
      .max(200)
      .default([]),
    delete: z
      .array(z.object({ id: z.uuid(), expectedUpdatedAt: stamp }))
      .max(200)
      .default([]),
  });
export const changesSchema = z
  .object({
    tasks: group(task).optional(),
    projects: group(project).optional(),
    goals: group(goal).optional(),
    preferences: preference.optional(),
    reminders: z
      .array(
        z.object({
          key: z.string().max(200),
          action: z.enum(["snooze", "dismiss"]),
          until: z.number().positive(),
        }),
      )
      .max(100)
      .optional(),
  })
  .strict();
export const commitSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    operation: z.uuid(),
    kind: z.enum(["edit", "import"]).default("edit"),
    changes: changesSchema,
  })
  .strict();
export function workspaceChanges(
  before: WorkspaceData,
  after: WorkspaceData,
): z.infer<typeof changesSchema> {
  const changes: Record<string, unknown> = {};
  for (const key of ["projects", "tasks", "goals"] as const) {
    const old = new Map(before[key].map((r) => [r.id, r]));
    const next = new Set(after[key].map((r) => r.id));
    const upsert = after[key]
      .filter((r) => JSON.stringify(r) !== JSON.stringify(old.get(r.id)))
      .map((record) => ({ record, expectedUpdatedAt: record.updatedAt }));
    const deleted = before[key]
      .filter((r) => !next.has(r.id))
      .map((r) => ({ id: r.id, expectedUpdatedAt: r.updatedAt }));
    if (upsert.length || deleted.length)
      changes[key] = { upsert, delete: deleted };
  }
  const preferences = Object.fromEntries(
    Object.entries(after.preferences).filter(
      ([k, v]) =>
        before.preferences[k as keyof WorkspaceData["preferences"]] !== v,
    ),
  );
  if (Object.keys(preferences).length) changes.preferences = preferences;
  const reminders = Object.entries(after.reminderState ?? {})
    .filter(
      ([k, v]) =>
        JSON.stringify(before.reminderState?.[k]) !== JSON.stringify(v),
    )
    .map(([key, v]) => ({ key, ...v }));
  if (reminders.length) changes.reminders = reminders;
  return changesSchema.parse(changes);
}
