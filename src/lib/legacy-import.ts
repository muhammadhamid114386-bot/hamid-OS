import { createSeed } from "@/data/seed";
import { workspaceSchema } from "@/data/repository";
import { type WorkspaceData, shiftDate } from "./domain";
import { validDate } from "./intelligence";
type Kind = "tasks" | "projects" | "goals" | "sessions";
export type ImportRow = {
  key: string;
  kind: Kind;
  id: string;
  title: string;
  classification: "sample" | "edited" | "created" | "review";
};
const stable = (v: unknown): string =>
  JSON.stringify(v, (_, value) =>
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(
          Object.entries(value).sort(([a], [b]) => a.localeCompare(b)),
        )
      : value,
  );
export function legacyPreview(value: unknown) {
  const data = workspaceSchema.parse(value);
  const votes = new Map<string, number>();
  for (const t of data.tasks) {
    const i = Number(t.id.match(/^task-(\d+)$/)?.[1]) - 1;
    if (!Number.isInteger(i) || i < 0 || i > 31 || !validDate(t.due)) continue;
    const offset =
      i === 4 || i === 12 ? 0 : i % 8 >= 4 ? -(i % 4) : (i % 4) - 1;
    const anchor = shiftDate(t.due, -offset);
    votes.set(anchor, (votes.get(anchor) ?? 0) + 1);
  }
  const anchor = [...votes].sort((a, b) => b[1] - a[1])[0];
  const seed =
    anchor && anchor[1] >= 4
      ? createSeed(new Date(anchor[0] + "T12:00:00+05:00"))
      : null;
  const rows: ImportRow[] = [];
  for (const kind of ["tasks", "projects", "goals", "sessions"] as const) {
    for (const record of data[kind]) {
      const original = seed?.[kind].find((r) => r.id === record.id);
      const seeded = /^(task-\d+|project-\d+|goal-\d+|session-\d+)$/.test(
        record.id,
      );
      rows.push({
        key: `${kind}:${record.id}`,
        kind,
        id: record.id,
        title:
          "title" in record
            ? record.title
            : "name" in record
              ? record.name
              : `${record.date} · ${record.minutes} minutes`,
        classification: original
          ? stable(record) === stable(original)
            ? "sample"
            : "edited"
          : seeded
            ? "review"
            : "created",
      });
    }
  }
  return { data, rows };
}
export async function importId(workspace: string, kind: string, id: string) {
  const namespace = Uint8Array.from(
    workspace.replaceAll("-", "").match(/../g)!,
    (x) => parseInt(x, 16),
  );
  const name = new TextEncoder().encode(`hamid-os-legacy-v1:${kind}:${id}`),
    input = new Uint8Array(namespace.length + name.length);
  input.set(namespace);
  input.set(name, namespace.length);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-1", input));
  digest[6] = (digest[6] & 15) | 80;
  digest[8] = (digest[8] & 63) | 128;
  const h = [...digest.slice(0, 16)]
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
export async function prepareLegacyImport(
  legacy: WorkspaceData,
  keys: string[],
  identity: NonNullable<WorkspaceData["identity"]>,
) {
  const selected = new Set(keys),
    projectIds = new Set(
      legacy.projects
        .filter((p) => selected.has(`projects:${p.id}`))
        .map((p) => p.id),
    );
  const tasks = legacy.tasks.filter((t) => selected.has(`tasks:${t.id}`));
  for (const t of tasks)
    if (t.projectId && legacy.projects.some((p) => p.id === t.projectId))
      projectIds.add(t.projectId);
  const projects = await Promise.all(
    legacy.projects
      .filter((p) => projectIds.has(p.id))
      .map(async (p) => ({
        ...p,
        id: await importId(identity.workspaceId, "project", p.id),
        workspaceId: identity.workspaceId,
        updatedAt: undefined,
        milestones: await Promise.all(
          p.milestones.map(async (m, i) => ({
            ...m,
            id: await importId(
              identity.workspaceId,
              "milestone",
              p.id + ":" + (m.id ?? i),
            ),
          })),
        ),
      })),
  );
  const mappedTasks = await Promise.all(
    tasks.map(async (t) => ({
      ...t,
      id: await importId(identity.workspaceId, "task", t.id),
      workspaceId: identity.workspaceId,
      ownerId: identity.userId,
      updatedAt: undefined,
      projectId: projectIds.has(t.projectId)
        ? await importId(identity.workspaceId, "project", t.projectId)
        : "",
      checklist: await Promise.all(
        t.checklist.map(async (c) => ({
          ...c,
          id: await importId(
            identity.workspaceId,
            "subtask",
            t.id + ":" + c.id,
          ),
        })),
      ),
    })),
  );
  const goals = await Promise.all(
    legacy.goals
      .filter((g) => selected.has(`goals:${g.id}`))
      .map(async (g) => ({
        ...g,
        id: await importId(identity.workspaceId, "goal", g.id),
        updatedAt: undefined,
      })),
  );
  const sessions = await Promise.all(
    legacy.sessions
      .filter((s) => selected.has(`sessions:${s.id}`))
      .map(async (s) => ({
        id: await importId(identity.workspaceId, "focus", s.id),
        date: s.date,
        minutes: s.minutes,
        taskId:
          s.taskId && tasks.some((t) => t.id === s.taskId)
            ? await importId(identity.workspaceId, "task", s.taskId)
            : undefined,
      })),
  );
  return { projects, mappedTasks, goals, sessions };
}
