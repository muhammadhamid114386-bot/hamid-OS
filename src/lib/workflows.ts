import { z } from "zod";
import { clockTime, timeZone } from "./recurrence";
export const workflowTriggers = [
  "business_lead_created",
  "business_lead_followup_due",
  "business_quote_issued",
  "business_quote_expiring",
  "business_quote_accepted",
  "business_invoice_issued",
  "business_invoice_due",
  "business_invoice_overdue",
  "business_payment_confirmed",
  "business_project_completed",
  "business_retainer_due",
  "task_created",
  "task_completed",
  "task_reopened",
  "status_changed",
  "due_soon",
  "overdue",
  "milestone_completed",
  "project_progress",
  "schedule_daily",
  "schedule_weekly",
  "recurring_generated",
] as const;
export const workflowActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("invoice_draft") }).strict(),
  z
    .object({
      type: z.literal("payment_followup"),
      message: z.string().trim().min(1).max(1000),
    })
    .strict(),
  z
    .object({
      type: z.literal("notify"),
      message: z.string().trim().min(1).max(180),
    })
    .strict(),
  z.object({ type: z.literal("flag"), needsReview: z.boolean() }).strict(),
  z
    .object({
      type: z.literal("follow_up"),
      title: z.string().trim().min(1).max(180),
      minutes: z.number().int().min(0).max(480),
      priority: z.enum(["Urgent", "High", "Medium", "Low"]),
      category: z.enum([
        "Development",
        "Design",
        "Client work",
        "Outreach",
        "Planning",
      ]),
      projectId: z.union([z.uuid(), z.literal("")]).optional(),
      dueInDays: z.number().int().min(0).max(30).optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal("status"),
      status: z.enum(["To do", "In progress", "Blocked"]),
      confirmed: z.literal(true),
    })
    .strict(),
  z.object({ type: z.enum(["review", "planning"]) }).strict(),
]);
export const workflowConfigSchema = z
  .object({
    trigger: z.enum(workflowTriggers),
    conditions: z
      .object({
        priority: z.enum(["Urgent", "High", "Medium", "Low"]).optional(),
        projectId: z.uuid().optional(),
        status: z
          .enum(["Backlog", "To do", "In progress", "Blocked", "Done"])
          .optional(),
        overdue: z.boolean().optional(),
        milestoneReady: z.boolean().optional(),
        dueWithinMinutes: z.number().int().min(15).max(2880).optional(),
      })
      .strict(),
    actions: z.array(workflowActionSchema).min(1).max(3),
    time: clockTime,
    timezone: timeZone,
    weekday: z.number().int().min(0).max(6),
    threshold: z.number().int().min(1).max(100),
    toStatus: z.enum([
      "Any",
      "Backlog",
      "To do",
      "In progress",
      "Blocked",
      "Done",
    ]),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (
      (v.trigger.startsWith("business_") ||
        [
          "milestone_completed",
          "project_progress",
          "schedule_daily",
          "schedule_weekly",
        ].includes(v.trigger)) &&
      (v.actions.some((a) => ["flag", "status"].includes(a.type)) ||
        Object.keys(v.conditions).some((k) => k !== "projectId"))
    )
      ctx.addIssue({
        code: "custom",
        message: "Task conditions and task edits need a task trigger",
      });
    if (
      v.actions.some(
        (a) =>
          (a.type === "invoice_draft" &&
            v.trigger !== "business_quote_accepted") ||
          (a.type === "payment_followup" &&
            !["business_invoice_due", "business_invoice_overdue"].includes(
              v.trigger,
            )),
      )
    )
      ctx.addIssue({
        code: "custom",
        message: "Choose a matching business trigger for this draft action",
      });
  });
export type WorkflowConfig = z.infer<typeof workflowConfigSchema>;
export interface WorkflowRule {
  id: string;
  name: string;
  config: WorkflowConfig;
  enabled: boolean;
  activated_at: string;
  updated_at: string;
  created_at: string;
}
export interface WorkflowRun {
  id: string;
  rule_id: string;
  source_key: string;
  status: "running" | "completed" | "skipped" | "failed";
  attempts: number;
  reason: string | null;
  started_at: string;
  finished_at: string | null;
  retry_at: string | null;
  trigger_kind: string;
  action_count: number;
  actions?: { action_type: string; status: string; result_id: string | null }[];
}
export function workflowReason(reason: string | null) {
  if (!reason) return "";
  return (
    (
      {
        condition_not_met_or_source_changed:
          "Conditions did not match, or the source changed.",
        "23503": "A linked project or record is unavailable.",
        "54000": "The daily follow-up limit was reached.",
        "22023": "Review the rule configuration.",
        "23514": "The action did not pass validation.",
        "42501": "Workspace access is no longer available.",
      } as Record<string, string>
    )[reason] ?? "The action could not be saved. Review this rule."
  );
}
export const defaultWorkflow: WorkflowConfig = {
  trigger: "task_completed",
  conditions: {},
  actions: [
    { type: "notify", message: "Task completed. Review the next step." },
  ],
  time: "18:00",
  timezone: "Asia/Karachi",
  weekday: 5,
  threshold: 75,
  toStatus: "Any",
};
export function describeWorkflow(
  c: WorkflowConfig,
  projects: Record<string, string> = {},
) {
  const conditions = Object.entries(c.conditions)
    .filter(([, v]) => v !== undefined)
    .map(
      ([k, v]) =>
        `${({ priority: "priority", projectId: "project", status: "status", overdue: "overdue", milestoneReady: "milestone ready", dueWithinMinutes: "due within minutes" } as Record<string, string>)[k]}: ${k === "projectId" ? (projects[String(v)] ?? "selected project") : String(v)}`,
    );
  const schedule = c.trigger.startsWith("schedule_")
    ? ` at ${c.time} (${c.timezone})${c.trigger === "schedule_weekly" ? " on " + ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][c.weekday] : ""}`
    : c.trigger === "project_progress"
      ? ` crosses ${c.threshold}%`
      : c.trigger === "status_changed" && c.toStatus !== "Any"
        ? ` to ${c.toStatus}`
        : "";
  const actions = c.actions.map((a) =>
    a.type === "notify"
      ? `notify “${a.message}”`
      : a.type === "follow_up"
        ? `create “${a.title}” (${a.minutes} min, ${a.priority}, ${a.category}; ${a.projectId === undefined ? "source project" : a.projectId ? (projects[a.projectId] ?? "selected project") : "unassigned"}; ${a.dueInDays === undefined ? "no deadline" : "due in " + a.dueInDays + " days"})`
        : a.type === "status"
          ? `set an incomplete task to ${a.status}`
          : a.type === "flag"
            ? `${a.needsReview ? "add task to" : "remove task from"} review list`
            : `send ${a.type} reminder`,
  );
  return `When ${c.trigger.replaceAll("_", " ")}${schedule}${conditions.length ? ", if " + conditions.join(", ") : ""}, then ${actions.join("; ")}.`;
}
export const workflowCommand = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("save"),
      id: z.uuid(),
      name: z.string().trim().min(1).max(100),
      config: workflowConfigSchema,
      enabled: z.boolean(),
      confirmed: z.boolean(),
    })
    .strict()
    .refine((c) => !c.enabled || c.confirmed),
  z
    .object({
      action: z.literal("set_enabled"),
      id: z.uuid(),
      enabled: z.boolean(),
      confirmed: z.boolean(),
    })
    .strict()
    .refine((c) => !c.enabled || c.confirmed),
]);
