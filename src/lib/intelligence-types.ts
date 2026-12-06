import { z } from "zod";
import {
  calendarDate,
  recurrenceSchema,
  recurrenceTemplateSchema,
} from "./recurrence";
import type { RecurrenceRule } from "./recurrence";
const id = z.uuid();
export const recurrenceCommand = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("create"),
      id,
      projectId: z.union([id, z.literal("")]),
      config: recurrenceSchema,
      template: recurrenceTemplateSchema,
      enabled: z.boolean(),
    })
    .strict(),
  z.object({ action: z.enum(["pause", "resume", "stop"]), id }).strict(),
  z
    .object({
      action: z.literal("replace_future"),
      id,
      replacementId: id,
      projectId: z.union([id, z.literal("")]),
      config: recurrenceSchema,
      template: recurrenceTemplateSchema,
    })
    .strict(),
  z
    .object({
      action: z.literal("exception"),
      id,
      date: calendarDate,
      kind: z.enum(["skip", "reschedule"]),
      at: z.string().datetime({ offset: true }).optional(),
    })
    .strict()
    .refine((r) => r.kind !== "reschedule" || !!r.at),
]);
export interface IntelligenceData {
  health?: {
    enabled: boolean;
    recurrence: boolean;
    reminders: boolean;
    workflows: boolean;
    lastRunAt: string | null;
    lastStatus: string | null;
    errors: number | null;
    failedSchedules: number;
    failedWorkflows: number;
  };
  reflections?: import("./productivity").DailyReflection[];
  focusHours?: { date: string; hour: number; seconds: number }[];
  milestoneCompletions?: { id: string; at: string }[];
  workflows?: import("./workflows").WorkflowRule[];
  workflowRuns?: import("./workflows").WorkflowRun[];
  notifications?: import("./notifications").NotificationEvent[];
  notificationSettings?: import("./notifications").NotificationSettings;
  unreadCount?: number;
  browserBatch?: string[];
  rules: RecurrenceRule[];
  planningSettings?: import("./planner").PlanningSettings;
  plans?: import("./planner").DailyPlan[];
  traits?: Record<
    string,
    { pinned: boolean; needsReview: boolean; milestoneId?: string }
  >;
}
export const intelligenceCommandSchema = z
  .object({
    revision: z.number().int().nonnegative(),
    operation: id,
    command: z.unknown(),
  })
  .strict();
