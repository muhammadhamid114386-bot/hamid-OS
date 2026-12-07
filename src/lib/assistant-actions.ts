import { z } from "zod";
import { WorkspaceData, Task } from "./domain";
import { FOUNDER, validDate, scopedData } from "./intelligence";
import { calendarDate, clockTime, timeZone } from "./recurrence";
import { planDraftSchema } from "./planner";
import { businessActionSchema } from "./business/copilot-schema";
const date = z.string().refine(validDate, "Use a valid calendar date.");
const fields = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().max(1000),
  due: date,
  priority: z.enum(["Urgent", "High", "Medium", "Low"]),
  projectId: z.string().max(100),
});
export const actionSchema = z.discriminatedUnion("type", [
  businessActionSchema,
  z.object({ type: z.literal("create_task"), fields }),
  z.object({
    type: z.literal("update_task"),
    taskId: z.string(),
    fields: fields.partial().refine((v) => Object.keys(v).length > 0),
  }),
  z.object({ type: z.literal("complete_task"), taskId: z.string() }),
  z.object({
    type: z.literal("reschedule_task"),
    taskId: z.string(),
    due: date,
  }),
  z.object({ type: z.literal("open_project"), projectId: z.string() }),
  z.object({ type: z.literal("show_tasks") }),
  z.object({ type: z.literal("get_progress") }),
  z.object({
    type: z.literal("plan_day"),
    date: calendarDate,
    taskIds: z.array(z.string()).max(12),
    availableMinutes: z.number().int().min(15).max(1440).optional(),
  }),
  z.object({
    type: z.literal("breakdown_project"),
    projectId: z.string(),
    steps: z
      .array(
        z.object({
          title: z.string().trim().min(1).max(120),
          minutes: z.number().int().min(0).max(480),
          priority: z.enum(["Urgent", "High", "Medium", "Low"]),
          due: calendarDate.optional(),
        }),
      )
      .min(1)
      .max(6),
  }),
  z.object({
    type: z.literal("update_project_deadline"),
    projectId: z.string(),
    target: calendarDate,
  }),
  z.object({
    type: z.literal("update_milestone"),
    projectId: z.string(),
    milestoneId: z.string(),
    title: z.string().trim().min(1).max(180).optional(),
    due: calendarDate.optional(),
    done: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("create_recurrence"),
    title: z.string().trim().min(1).max(180),
    projectId: z.string(),
    frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
    interval: z.number().int().min(1).max(365).optional(),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
    monthDay: z.number().int().min(-1).max(31).optional(),
    monthPolicy: z.enum(["last_day", "skip"]).optional(),
    yearMonth: z.number().int().min(1).max(12).optional(),
    maxOccurrences: z.number().int().min(1).max(10000).optional(),
    catchUpDays: z.number().int().min(0).max(30).optional(),
    time: clockTime,
    timezone: timeZone.optional(),
    startsOn: calendarDate.optional(),
    endsOn: calendarDate.optional(),
  }),
]);
export const proposalSchema = z.object({
  businessRevision: z.number().int().nonnegative().optional(),
  businessPreview: z.string().max(3000).optional(),
  plan: planDraftSchema.optional(),
  acknowledgeAssumptions: z.boolean().optional(),
  enableRecurrence: z.boolean().optional(),
  baseRevision: z.number().int().nonnegative().optional(),
  id: z.string().min(1).max(120),
  workspaceId: z.union([z.uuid(), z.literal("hamid-personal")]),
  action: actionSchema,
});
export type Proposal = z.infer<typeof proposalSchema>;
export function validateTarget(proposal: Proposal, data: WorkspaceData) {
  const p = proposalSchema.parse(proposal),
    d = scopedData(data);
  if (p.workspaceId !== (data.identity ?? FOUNDER).workspaceId)
    throw Error("Unauthorized workspace.");
  if (
    data.identity &&
    p.baseRevision !== undefined &&
    p.baseRevision !== data.revision
  )
    throw Error(
      "Workspace changed. Ask for a fresh proposal before approving.",
    );
  const a = p.action;
  if ("taskId" in a && !d.tasks.some((t) => t.id === a.taskId))
    throw Error("This task is no longer available in your workspace.");
  if (
    "taskId" in a &&
    a.type === "complete_task" &&
    d.tasks.find((t) => t.id === a.taskId)?.status === "Done"
  )
    throw Error("This task is already complete.");
  const projectId =
    a.type === "create_task" || a.type === "update_task"
      ? a.fields.projectId
      : "projectId" in a
        ? a.projectId
        : undefined;
  if (projectId && !d.projects.some((p) => p.id === projectId))
    throw Error("This project is not authorized or no longer exists.");
  if (a.type === "plan_day") {
    if (
      new Set(a.taskIds).size !== a.taskIds.length ||
      a.taskIds.some(
        (id) =>
          !d.tasks.some(
            (t) => t.id === id && t.status !== "Done" && t.status !== "Blocked",
          ),
      )
    )
      throw Error("The plan references an unavailable task.");
    if (
      p.plan &&
      (p.plan.date !== a.date || p.plan.baseRevision !== p.baseRevision)
    )
      throw Error("Review a fresh plan before approving.");
  }
  if (a.type === "update_project_deadline") {
    const project = d.projects.find((p) => p.id === a.projectId);
    if (project?.start && a.target < project.start)
      throw Error("Project deadline must follow its start.");
  }
  if (a.type === "update_milestone") {
    const project = d.projects.find((p) => p.id === a.projectId);
    if (
      (a.milestoneId &&
        !project?.milestones.some((m) => m.id === a.milestoneId)) ||
      (!a.milestoneId && !a.title) ||
      (!a.title && !a.due && a.done === undefined)
    )
      throw Error(
        "Choose an existing milestone or give a new milestone a title.",
      );
  }
  if (a.type === "breakdown_project") {
    const titles = a.steps.map((s) => s.title.toLowerCase());
    if (
      new Set(titles).size !== titles.length ||
      d.tasks.some(
        (t) =>
          t.projectId === a.projectId && titles.includes(t.title.toLowerCase()),
      )
    )
      throw Error(
        "Some proposed tasks already exist. Review the breakdown titles.",
      );
  }
  return p;
}
export function applyAction(
  data: WorkspaceData,
  proposal: Proposal,
  now = new Date(),
): WorkspaceData {
  if (data.appliedActionIds?.includes(proposal.id)) return data;
  const p = validateTarget(proposal, data),
    a = p.action;
  if (a.type === "business_draft")
    throw Error("Business drafts require the authenticated business server.");
  data = {
    ...data,
    appliedActionIds: [...(data.appliedActionIds ?? []), p.id].slice(-500),
  };
  const id = data.identity ? z.uuid().parse(p.id) : `assistant-${p.id}`;
  if (a.type === "create_task") {
    if (data.tasks.some((t) => t.id === id)) return data;
    const project = data.projects.find((x) => x.id === a.fields.projectId);
    const task: Task = {
      ...a.fields,
      id,
      workspaceId: p.workspaceId,
      ownerId: (data.identity ?? FOUNDER).userId,
      category: project?.category ?? "Development",
      status: "To do",
      minutes: 30,
      tags: [],
      checklist: [],
      repeat: "Never",
      visibility: "personal",
    };
    return { ...data, tasks: [task, ...data.tasks] };
  }
  if (
    a.type === "update_task" ||
    a.type === "complete_task" ||
    a.type === "reschedule_task"
  )
    return {
      ...data,
      tasks: data.tasks.map((t) =>
        t.id !== a.taskId
          ? t
          : a.type === "complete_task"
            ? { ...t, status: "Done", completedAt: now.toISOString() }
            : a.type === "reschedule_task"
              ? { ...t, due: a.due, dueAt: undefined }
              : {
                  ...t,
                  ...a.fields,
                  dueAt: a.fields.due ? undefined : t.dueAt,
                },
      ),
    };
  if (a.type === "update_project_deadline")
    return {
      ...data,
      projects: data.projects.map((p) =>
        p.id === a.projectId ? { ...p, target: a.target } : p,
      ),
    };
  if (a.type === "update_milestone")
    return {
      ...data,
      projects: data.projects.map((project) =>
        project.id !== a.projectId
          ? project
          : {
              ...project,
              milestones: a.milestoneId
                ? project.milestones.map((m) =>
                    m.id === a.milestoneId
                      ? {
                          ...m,
                          ...(a.title ? { title: a.title } : {}),
                          ...(a.due ? { due: a.due } : {}),
                          ...(a.done !== undefined ? { done: a.done } : {}),
                        }
                      : m,
                  )
                : [
                    ...project.milestones,
                    {
                      id: crypto.randomUUID(),
                      title: a.title!,
                      done: a.done ?? false,
                      due: a.due,
                    },
                  ],
            },
      ),
    };
  if (a.type === "breakdown_project") {
    if (!p.acknowledgeAssumptions)
      throw Error("Review and confirm the estimated durations first.");
    const project = data.projects.find((x) => x.id === a.projectId)!;
    const tasks: Task[] = a.steps.map((step, i) => ({
      id: i === 0 ? id : crypto.randomUUID(),
      workspaceId: p.workspaceId,
      ownerId: (data.identity ?? FOUNDER).userId,
      title: step.title,
      description: "",
      projectId: a.projectId,
      status: "To do",
      priority: step.priority,
      due: step.due ?? "",
      minutes: step.minutes,
      category: project.category,
      tags: [],
      checklist: [],
      repeat: "Never",
      visibility: "personal",
    }));
    return { ...data, tasks: [...tasks, ...data.tasks] };
  }
  return data;
}
