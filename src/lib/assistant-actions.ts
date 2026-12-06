import { z } from "zod";
import { WorkspaceData, Task } from "./domain";
import { FOUNDER, validDate, scopedData } from "./intelligence";
const date = z.string().refine(validDate, "Use a valid calendar date.");
const fields = z.object({
  title: z.string().trim().min(1).max(180),
  description: z.string().max(1000),
  due: date,
  priority: z.enum(["High", "Medium", "Low"]),
  projectId: z.string().min(1).max(100),
});
export const actionSchema = z.discriminatedUnion("type", [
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
]);
export const proposalSchema = z.object({
  id: z.string().min(1).max(120),
  workspaceId: z.literal("hamid-personal"),
  action: actionSchema,
});
export type Proposal = z.infer<typeof proposalSchema>;
export function validateTarget(proposal: Proposal, data: WorkspaceData) {
  const p = proposalSchema.parse(proposal),
    d = scopedData(data);
  if (p.workspaceId !== FOUNDER.workspaceId)
    throw Error("Unauthorized workspace.");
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
      : a.type === "open_project"
        ? a.projectId
        : undefined;
  if (projectId && !d.projects.some((p) => p.id === projectId))
    throw Error("This project is not authorized or no longer exists.");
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
  data = {
    ...data,
    appliedActionIds: [...(data.appliedActionIds ?? []), p.id].slice(-500),
  };
  const id = `assistant-${p.id}`;
  if (a.type === "create_task") {
    if (data.tasks.some((t) => t.id === id)) return data;
    const project = data.projects.find((x) => x.id === a.fields.projectId)!;
    const task: Task = {
      ...a.fields,
      id,
      workspaceId: p.workspaceId,
      ownerId: FOUNDER.userId,
      category: project.category,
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
              ? { ...t, due: a.due }
              : { ...t, ...a.fields },
      ),
    };
  return data;
}
