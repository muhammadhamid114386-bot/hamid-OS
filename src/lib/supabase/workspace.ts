import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, Json } from "./database.types";
import type {
  WorkspaceData,
  Task,
  Project,
  Goal,
  FocusSession,
  Activity,
} from "../domain";
import { dateKey } from "../domain";
import { defaultPreferences } from "../workspace-defaults";
import type { IntelligenceData } from "../intelligence-types";
import { WorkspaceError, type WorkspaceIdentity } from "./access";
type Row<K extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][K]["Row"];
type RawTask = Row<"tasks"> & { subtasks: Row<"subtasks">[] };
type RawProject = Row<"projects"> & { milestones: Row<"project_milestones">[] };
export type RawFocus = Row<"focus_sessions"> & { days: Record<string, number> };
type Snapshot = {
  revision: number;
  serverNow: string;
  tasks: RawTask[];
  projects: RawProject[];
  goals: Row<"goals">[];
  sessions: RawFocus[];
  activity: Row<"activity_events">[];
  preferences: Partial<WorkspaceData["preferences"]>;
  reminders: Row<"reminder_state">[];
  appliedActionIds: string[];
};
export function databaseError(error: {
  code?: string;
  message: string;
}): never {
  if (error.code === "40001")
    throw new WorkspaceError(
      "Changed on another device. Your draft is still open; refresh and review before saving again.",
      409,
      "conflict",
    );
  if (error.code === "42501")
    throw new WorkspaceError(
      "This workspace is not available to your account.",
      403,
      "membership",
    );
  if (["23514", "23503", "22023", "22P02", "23505"].includes(error.code ?? ""))
    throw new WorkspaceError(
      "The change could not be saved. Check the fields and linked records, then try again.",
      422,
      "validation",
    );
  throw new WorkspaceError(
    "The database could not be reached. Your draft has been kept; please retry.",
  );
}
export function mapFocus(rows: RawFocus[]): FocusSession[] {
  return rows.map((f) => ({
    id: f.id,
    source: f.source as FocusSession["source"],
    startedAt: f.started_at,
    endedAt: f.ended_at ?? undefined,
    date: f.recorded_date ?? dateKey(new Date(f.started_at)),
    minutes: Number(f.duration_seconds) / 60,
    durationSeconds: Number(f.duration_seconds),
    daySeconds: f.days,
    taskId: f.task_id ?? undefined,
    status: f.status as FocusSession["status"],
    plannedSeconds: f.planned_seconds,
    runningSince: f.running_since ?? undefined,
    leaseExpiresAt: f.lease_until ?? undefined,
  }));
}
export function mapActivity(rows: Row<"activity_events">[]): Activity[] {
  return rows.map((a) => ({
    id: a.id,
    at: a.created_at,
    kind:
      a.entity_type === "projects" || a.entity_type === "project_milestones"
        ? "project"
        : a.entity_type === "goals"
          ? "goal"
          : a.entity_type.startsWith("focus")
            ? "focus"
            : "task",
    text: `${String((a.metadata as Record<string, Json>)?.title ?? "Record")} ${a.action}`,
  }));
}
export async function loadWorkspace(
  client: SupabaseClient<Database>,
  identity: WorkspaceIdentity,
): Promise<WorkspaceData> {
  // Each task page uses one revision, so a concurrent write cannot create a mixed snapshot.
  for (let attempt = 0; attempt < 3; attempt++) {
    let first: Snapshot | undefined, after: string | undefined;
    const tasks: RawTask[] = [];
    let retry = false;
    do {
      const { data, error } = await client.rpc("hamid_workspace_snapshot", {
        p_workspace: identity.workspaceId,
        p_limit: 250,
        ...(after ? { p_after: after, p_revision: first!.revision } : {}),
      });
      if (error) {
        if (error.code === "40001") {
          retry = true;
          break;
        }
        databaseError(error);
      }
      const page = data as unknown as Snapshot;
      first ??= page;
      tasks.push(...page.tasks);
      after = page.tasks.length === 250 ? page.tasks.at(-1)!.id : undefined;
    } while (after);
    if (retry) continue;
    const s = first!;
    const extra = await client.rpc("hamid_intelligence_snapshot", {
      p_workspace: identity.workspaceId,
      p_revision: s.revision,
    });
    if (extra.error?.code === "40001") continue;
    if (extra.error) databaseError(extra.error);
    return {
      intelligence: extra.data as unknown as IntelligenceData,
      version: 1,
      identity,
      revision: s.revision,
      serverNow: s.serverNow,
      tasks: tasks.map((t) => ({
        id: t.id,
        workspaceId: t.workspace_id,
        ownerId: t.created_by,
        title: t.title,
        description: t.description,
        projectId: t.project_id ?? "",
        status: t.status as Task["status"],
        priority: t.priority as Task["priority"],
        due: t.due_date ?? "",
        dueAt: t.due_at ?? undefined,
        archivedAt: t.archived_at ?? undefined,
        recurrenceRuleId: t.recurrence_rule_id ?? undefined,
        occurrenceKey: t.occurrence_key ?? undefined,
        originalScheduledAt: t.original_scheduled_at ?? undefined,
        notificationEpoch: t.notification_epoch,
        minutes: t.estimated_minutes,
        category: t.category as Task["category"],
        tags: t.tags,
        repeat: t.repeat as Task["repeat"],
        visibility: "personal",
        updatedAt: t.updated_at,
        completedAt: t.completed_at ?? undefined,
        checklist: t.subtasks.map((c) => ({
          id: c.id,
          title: c.title,
          done: c.is_completed,
        })),
      })),
      projects: s.projects.map((p) => ({
        id: p.id,
        kind: p.kind as Project["kind"],
        clientId: p.client_id ?? undefined,
        quoteId: p.quote_id ?? undefined,
        workspaceId: p.workspace_id,
        name: p.name,
        description: p.description,
        category: p.category as Project["category"],
        status: p.status as Project["status"],
        start: p.start_date ?? "",
        target: p.target_date ?? "",
        notes: p.notes,
        updatedAt: p.updated_at,
        archivedAt: p.archived_at ?? undefined,
        milestones: p.milestones.map((m) => ({
          id: m.id,
          title: m.title,
          done: m.status === "Completed",
          due: m.due_date ?? undefined,
        })),
      })),
      goals: s.goals.map((g) => ({
        id: g.id,
        name: g.title,
        description: g.description,
        category: g.category as Goal["category"],
        current: Number(g.current_value),
        target: Number(g.target_value),
        unit: g.unit,
        deadline: g.target_date ?? "",
        updatedAt: g.updated_at,
      })),
      sessions: mapFocus(s.sessions),
      activity: mapActivity(s.activity),
      preferences: { ...defaultPreferences, ...s.preferences },
      reminderState: Object.fromEntries(
        s.reminders.map((r) => [
          r.reminder_key,
          {
            action: r.action as "snooze" | "dismiss",
            until: Date.parse(r.until_at),
          },
        ]),
      ),
      appliedActionIds: s.appliedActionIds,
    };
  }
  throw new WorkspaceError(
    "Workspace is changing on another device. Please try loading again.",
    409,
    "conflict",
  );
}
