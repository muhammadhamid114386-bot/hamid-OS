import type { Task, WorkspaceData } from "@hamid/domain";
import type { workspaceChanges } from "@hamid/workspace-changes";
export type Changes = ReturnType<typeof workspaceChanges>;
export type QueuedMutation = {
  id: string;
  userId: string;
  workspaceId: string;
  revision: number;
  changes: Changes;
  state: "pending" | "sending" | "conflict" | "failed";
  error?: string;
  createdAt: string;
};
export function eligibleOfflineTask(task: Task, data: WorkspaceData) {
  const project = data.projects.find((p) => p.id === task.projectId);
  return (
    task.visibility === "personal" &&
    (!task.ownerId || task.ownerId === data.identity?.userId) &&
    (!task.assigneeId || task.assigneeId === data.identity?.userId) &&
    !task.recurrenceRuleId &&
    !task.archivedAt &&
    (!project ||
      (!project.clientId &&
        project.kind !== "client" &&
        project.kind !== "team"))
  );
}
export function cacheSnapshot(data: WorkspaceData): WorkspaceData {
  const projects = data.projects.filter(
    (p) => p.kind !== "client" && p.kind !== "team" && !p.clientId,
  );
  const ids = new Set(projects.map((p) => p.id));
  const tasks = data.tasks.filter(
    (t) =>
      t.visibility === "personal" &&
      (!t.ownerId || t.ownerId === data.identity?.userId) &&
      (!t.projectId || ids.has(t.projectId)),
  );
  const taskIds = new Set(tasks.map((t) => t.id));
  return {
    ...data,
    projects,
    tasks,
    activity: [],
    intelligence: data.intelligence
      ? {
          ...data.intelligence,
          notifications: [],
          unreadCount: 0,
          workflows: [],
          workflowRuns: [],
          plans: data.intelligence.plans?.map((p) => ({
            ...p,
            blocks: p.blocks.filter((b) => !b.taskId || taskIds.has(b.taskId)),
          })),
          rules: data.intelligence.rules.filter(
            (r) => !r.project_id || ids.has(r.project_id),
          ),
        }
      : undefined,
  };
}
export function canRebase(op: QueuedMutation, data: WorkspaceData) {
  if (
    op.userId !== data.identity?.userId ||
    op.workspaceId !== data.identity?.workspaceId
  )
    return false;
  for (const group of ["tasks", "projects", "goals"] as const) {
    const entries = op.changes[group];
    if (!entries) continue;
    const records = data[group];
    for (const item of entries.upsert) {
      const current = records.find((r) => r.id === item.record.id);
      if (
        item.expectedUpdatedAt
          ? current?.updatedAt !== item.expectedUpdatedAt
          : !!current
      )
        return false;
    }
    for (const item of entries.delete)
      if (
        records.find((r) => r.id === item.id)?.updatedAt !==
        item.expectedUpdatedAt
      )
        return false;
  }
  return true;
}
export function overlayPending(
  data: WorkspaceData,
  ops: QueuedMutation[],
): WorkspaceData {
  let tasks = [...data.tasks];
  for (const op of ops) {
    if (
      op.userId !== data.identity?.userId ||
      op.workspaceId !== data.identity?.workspaceId ||
      !["pending", "sending"].includes(op.state)
    )
      continue;
    for (const item of op.changes.tasks?.upsert ?? []) {
      const prior = tasks.find((t) => t.id === item.record.id);
      const task = {
        ...prior,
        ...item.record,
        workspaceId: op.workspaceId,
        ownerId: op.userId,
        visibility: "personal",
        updatedAt: item.expectedUpdatedAt,
      } as Task;
      tasks = tasks.some((t) => t.id === task.id)
        ? tasks.map((t) => (t.id === task.id ? task : t))
        : [task, ...tasks];
    }
    const removed = new Set(op.changes.tasks?.delete.map((t) => t.id) ?? []);
    tasks = tasks.filter((t) => !removed.has(t.id));
  }
  return { ...data, tasks };
}
