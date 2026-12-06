import { z } from "zod";
import { clockTime } from "./recurrence";
import type { Reminder } from "./intelligence";
export const notificationSettingsSchema = z
  .object({
    dueSoon: z.boolean(),
    dueToday: z.boolean(),
    overdue: z.boolean(),
    priority: z.boolean(),
    plans: z.boolean(),
    reviews: z.boolean(),
    milestones: z.boolean(),
    recurrence: z.boolean(),
    browser: z.boolean(),
    quiet: z.boolean(),
    quietFrom: clockTime,
    quietUntil: clockTime,
    dailyReview: clockTime,
    weeklyReview: clockTime,
    weeklyDay: z.number().int().min(0).max(6),
  })
  .strict();
export type NotificationSettings = z.infer<typeof notificationSettingsSchema>;
export const defaultNotificationSettings: NotificationSettings = {
  dueSoon: true,
  dueToday: true,
  overdue: true,
  priority: true,
  plans: true,
  reviews: true,
  milestones: true,
  recurrence: true,
  browser: false,
  quiet: false,
  quietFrom: "22:00",
  quietUntil: "07:00",
  dailyReview: "18:00",
  weeklyReview: "17:00",
  weeklyDay: 5,
};
export interface NotificationEvent {
  id: string;
  logical_key: string;
  kind: Reminder["kind"];
  title: string;
  detail: string;
  href: string;
  task_id: string | null;
  project_id: string | null;
  milestone_id: string | null;
  plan_id: string | null;
  task_epoch: number | null;
  status: "pending" | "delivered" | "snoozed" | "dismissed" | "cancelled";
  score: number;
  scheduled_at: string;
  delivered_at: string | null;
  read_at: string | null;
  snoozed_until: string | null;
  browser_claimed_at: string | null;
  expires_at: string | null;
  created_at: string;
}
export function notificationReminder(e: NotificationEvent): Reminder {
  return {
    id: e.id,
    title: e.title,
    detail: e.detail,
    taskId: e.task_id ?? undefined,
    projectId: e.project_id ?? undefined,
    kind: e.kind,
    critical: e.kind === "overdue",
    score: e.score,
    href: e.href,
    readAt: e.read_at ?? undefined,
  };
}
export const notificationCommand = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("settings"),
      settings: notificationSettingsSchema,
    })
    .strict(),
  z.object({ action: z.enum(["read_all", "browser_claim"]) }).strict(),
  z.object({ action: z.enum(["read", "dismiss"]), id: z.uuid() }).strict(),
  z
    .object({
      action: z.literal("snooze"),
      id: z.uuid(),
      until: z.string().datetime({ offset: true }),
    })
    .strict(),
]);
