import { Temporal } from "@js-temporal/polyfill";
import { z } from "zod";
import type { WorkspaceData, Task } from "./domain";
import { calendarDate, clockTime, timeZone, zonedInstant } from "./recurrence";
export const planningSettingsSchema = z
  .object({
    workdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    focusMinutes: z.number().int().min(15).max(120),
    breakMinutes: z.number().int().min(0).max(30),
    defaultMinutes: z.number().int().min(5).max(240),
    bufferPercent: z.number().int().min(0).max(40),
    deepStart: clockTime,
    deepEnd: clockTime,
    timezone: timeZone,
  })
  .strict();
export type PlanningSettings = z.infer<typeof planningSettingsSchema>;
export const defaultPlanningSettings: PlanningSettings = {
  workdays: [1, 2, 3, 4, 5],
  focusMinutes: 50,
  breakMinutes: 10,
  defaultMinutes: 30,
  bufferPercent: 10,
  deepStart: "09:00",
  deepEnd: "12:00",
  timezone: "Asia/Karachi",
};
export const planBlockSchema = z
  .object({
    id: z.uuid(),
    taskId: z.uuid().nullable(),
    kind: z.enum(["task", "break", "fixed"]),
    title: z.string().trim().min(1).max(180),
    start: z.string().datetime({ offset: true }),
    end: z.string().datetime({ offset: true }),
    locked: z.boolean(),
  })
  .strict();
export type PlanBlock = z.infer<typeof planBlockSchema>;
export interface DailyPlan {
  id: string;
  date: string;
  revision: number;
  timezone: string;
  blocks: PlanBlock[];
  capacity: number;
  updatedAt: string;
}
export interface PlanDraft {
  date: string;
  timezone: string;
  blocks: PlanBlock[];
  capacity: number;
  used: number;
  overflow: { id: string; reason: string }[];
  warnings: string[];
  assumptions: string[];
  baseRevision: number;
  unlockIds: string[];
}
export const planDraftSchema = z.object({
  date: calendarDate,
  timezone: timeZone,
  blocks: z.array(planBlockSchema).max(100),
  capacity: z.number().min(0).max(1440),
  used: z.number().min(0).max(1440),
  overflow: z
    .array(z.object({ id: z.string(), reason: z.string().max(240) }))
    .max(1000),
  warnings: z.array(z.string().max(300)).max(1000),
  assumptions: z.array(z.string().max(300)).max(1000),
  baseRevision: z.number().int().nonnegative(),
  unlockIds: z.array(z.uuid()).max(100),
});
export const plannerCommand = z.discriminatedUnion("action", [
  z
    .object({ action: z.literal("settings"), settings: planningSettingsSchema })
    .strict(),
  z
    .object({
      action: z.literal("accept"),
      date: calendarDate,
      blocks: z.array(planBlockSchema).max(100),
      unlockIds: z.array(z.uuid()).max(100),
      acknowledgeAssumptions: z.boolean(),
      availableMinutes: z.number().int().min(15).max(1440).optional(),
    })
    .strict(),
  z
    .object({
      action: z.literal("trait"),
      taskId: z.uuid(),
      pinned: z.boolean(),
      needsReview: z.boolean(),
      milestoneId: z.uuid().nullable().optional(),
    })
    .strict(),
]);
export function planningSettings(data: WorkspaceData): PlanningSettings {
  return { ...defaultPlanningSettings, ...data.intelligence?.planningSettings };
}
export function planWindow(data: WorkspaceData, date: string) {
  const s = planningSettings(data),
    p = data.preferences;
  const endDate =
    p.workEnd <= p.workStart
      ? Temporal.PlainDate.from(date).add({ days: 1 }).toString()
      : date;
  return {
    start: Date.parse(zonedInstant(date, p.workStart, s.timezone)),
    end: Date.parse(zonedInstant(endDate, p.workEnd, s.timezone)),
  };
}
export function taskRank(t: Task, data: WorkspaceData, date: string) {
  const trait = data.intelligence?.traits?.[t.id];
  return (
    (trait?.pinned ? 10000 : 0) +
    (t.due && t.due < date ? 5000 : t.due === date ? 3000 : 0) +
    { Urgent: 1200, High: 700, Medium: 300, Low: 0 }[t.priority] +
    (t.status === "In progress" ? 150 : 0) +
    (trait?.milestoneId ? 100 : 0)
  );
}
function taskDeadline(t: Task) {
  return t.dueAt
    ? Date.parse(t.dueAt)
    : t.due
      ? Date.parse(`${t.due}T23:59:59+05:00`)
      : undefined;
}
export function taskReadiness(t: Task, data: WorkspaceData) {
  const linkedProject = data.projects.find((p) => p.id === t.projectId);
  if (
    linkedProject &&
    (linkedProject.archivedAt || linkedProject.status !== "Active")
  )
    return "Project is paused, completed or archived";
  const id = data.intelligence?.traits?.[t.id]?.milestoneId;
  if (!id) return "";
  const p = data.projects.find((p) => p.id === t.projectId),
    position = p?.milestones.findIndex((m) => m.id === id) ?? -1;
  if (position < 0) return "Milestone link needs review";
  if (p!.milestones.slice(0, position).some((m) => !m.done))
    return "An earlier milestone is still pending";
  return "";
}
export function validatePlan(
  data: WorkspaceData,
  date: string,
  blocks: PlanBlock[],
  unlockIds: string[] = [],
  acknowledgeAssumptions = false,
  now = new Date(),
  availableMinutes?: number,
) {
  const s = planningSettings(data),
    w = planWindow(data, date),
    old = data.intelligence?.plans?.find((p) => p.date === date);
  const today = Temporal.Instant.from(now.toISOString())
    .toZonedDateTimeISO(s.timezone)
    .toPlainDate()
    .toString();
  if (date < today) throw Error("Past plans are read-only.");
  if (!s.workdays.includes(Temporal.PlainDate.from(date).dayOfWeek % 7))
    throw Error("This is outside your working days.");
  if (new Set(blocks.map((b) => b.id)).size !== blocks.length)
    throw Error("Duplicate time block.");
  const sorted = [...blocks].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );
  let previous = w.start,
    used = 0;
  for (const b of sorted) {
    const start = Date.parse(b.start),
      end = Date.parse(b.end),
      duration = (end - start) / 60000;
    if (start < previous || end > w.end || duration < 1 || duration > 480)
      throw Error("Blocks must fit work hours without overlapping.");
    previous = end;
    if (b.kind === "task") {
      const t = data.tasks.find((t) => t.id === b.taskId),
        unchanged = old?.blocks.some(
          (x) =>
            x.id === b.id &&
            x.taskId === b.taskId &&
            x.start === b.start &&
            x.end === b.end,
        );
      if (
        !t ||
        t.archivedAt ||
        (!unchanged && (t.status === "Blocked" || t.status === "Done"))
      )
        throw Error("Choose an available task.");
      if (!unchanged && taskReadiness(t, data))
        throw Error("A milestone dependency is not ready.");
      if (!t.minutes && !acknowledgeAssumptions)
        throw Error("Confirm the default estimates before approving.");
      const deadline = taskDeadline(t);
      if (deadline && deadline > now.getTime() && end > deadline)
        throw Error("A task would end after its deadline.");
    } else if (b.taskId) throw Error("Only task blocks can reference tasks.");
    if (b.kind !== "break") used += duration;
    if (
      data.intelligence?.plans?.some(
        (p) =>
          p.date !== date &&
          p.blocks.some(
            (x) => start < Date.parse(x.end) && end > Date.parse(x.start),
          ),
      )
    )
      throw Error("Another accepted plan overlaps this time.");
  }
  for (const b of old?.blocks ?? [])
    if (
      b.locked &&
      !unlockIds.includes(b.id) &&
      !blocks.some(
        (x) =>
          x.id === b.id &&
          x.taskId === b.taskId &&
          x.kind === b.kind &&
          x.title === b.title &&
          Date.parse(x.start) === Date.parse(b.start) &&
          Date.parse(x.end) === Date.parse(b.end) &&
          x.locked === b.locked,
      )
    )
      throw Error("Unlock a commitment before changing it.");
  const cap = Math.min(
    availableMinutes ?? 1440,
    Math.floor(data.preferences.capacity * 60 * (1 - s.bufferPercent / 100)),
  );
  if (used > cap + 0.001)
    throw Error("The plan exceeds your available capacity.");
  return { capacity: cap, used };
}
export function buildPlan(
  data: WorkspaceData,
  date: string,
  options: {
    now?: Date;
    taskIds?: string[];
    fixed?: PlanBlock[];
    unlockIds?: string[];
    availableMinutes?: number;
  } = {},
): PlanDraft {
  const now = options.now ?? new Date(),
    s = planningSettings(data),
    w = planWindow(data, date),
    old = data.intelligence?.plans?.find((p) => p.date === date),
    unlockIds = options.unlockIds ?? [];
  const blocks = [
    ...(old?.blocks.filter((b) => b.locked && !unlockIds.includes(b.id)) ?? []),
    ...(options.fixed ?? []),
  ];
  const capacity = Math.min(
      options.availableMinutes ?? 1440,
      Math.max(
        0,
        Math.floor(
          data.preferences.capacity * 60 * (1 - s.bufferPercent / 100),
        ),
      ),
    ),
    warnings: string[] = [],
    assumptions: string[] = [],
    overflow: { id: string; reason: string }[] = [];
  let used = blocks
    .filter((b) => b.kind !== "break")
    .reduce((v, b) => v + (Date.parse(b.end) - Date.parse(b.start)) / 60000, 0);
  const today = Temporal.Instant.from(now.toISOString())
    .toZonedDateTimeISO(s.timezone)
    .toPlainDate()
    .toString();
  const working =
    s.workdays.includes(Temporal.PlainDate.from(date).dayOfWeek % 7) &&
    date >= today;
  if (!working)
    warnings.push(
      date < today
        ? "Past plans are read-only."
        : "This is outside your working days. Change working days in planning settings first.",
    );
  const startFloor = Math.max(
    w.start,
    Math.ceil(now.getTime() / 300000) * 300000,
  );
  const candidates = data.tasks
    .filter(
      (t) =>
        !t.archivedAt &&
        t.status !== "Done" &&
        t.status !== "Blocked" &&
        (!options.taskIds || options.taskIds.includes(t.id)),
    )
    .sort((a, b) =>
      options.taskIds
        ? options.taskIds.indexOf(a.id) - options.taskIds.indexOf(b.id)
        : taskRank(b, data, date) - taskRank(a, data, date) ||
          (a.due || "9999").localeCompare(b.due || "9999") ||
          a.id.localeCompare(b.id),
    );
  const lockedIds = new Set(blocks.map((b) => b.taskId));
  for (const task of candidates) {
    if (lockedIds.has(task.id)) continue;
    const readiness = taskReadiness(task, data);
    if (readiness) {
      overflow.push({ id: task.id, reason: readiness });
      continue;
    }
    const minutes = task.minutes || s.defaultMinutes;
    if (!working || used + minutes > capacity) {
      overflow.push({
        id: task.id,
        reason: !working ? "Outside working days" : "Capacity reached",
      });
      continue;
    }
    const before = blocks.length;
    let remaining = minutes,
      cursor = startFloor;
    // High-priority development/design gets the preferred deep-work window when feasible.
    const deep = Date.parse(zonedInstant(date, s.deepStart, s.timezone)),
      deepEnd = Date.parse(zonedInstant(date, s.deepEnd, s.timezone));
    if (
      ["Urgent", "High"].includes(task.priority) &&
      ["Development", "Design"].includes(task.category) &&
      deepEnd > cursor &&
      deep >= w.start &&
      deep < w.end
    )
      cursor = Math.max(cursor, deep);
    while (remaining > 0) {
      const size = Math.min(remaining, s.focusMinutes),
        duration = size * 60000;
      let moved = true;
      while (moved) {
        moved = false;
        for (const b of [...blocks].sort(
          (a, b) => Date.parse(a.start) - Date.parse(b.start),
        ))
          if (
            cursor <
              Date.parse(b.end) +
                (b.kind === "task" ? s.breakMinutes * 60000 : 0) &&
            cursor + duration > Date.parse(b.start)
          ) {
            cursor =
              Date.parse(b.end) +
              (b.kind === "task" ? s.breakMinutes * 60000 : 0);
            moved = true;
          }
      }
      const end = cursor + duration,
        deadline = taskDeadline(task);
      if (
        end > w.end ||
        (deadline && deadline > now.getTime() && end > deadline)
      )
        break;
      blocks.push({
        id: crypto.randomUUID(),
        taskId: task.id,
        kind: "task",
        title: task.title,
        start: new Date(cursor).toISOString(),
        end: new Date(end).toISOString(),
        locked: false,
      });
      remaining -= size;
      cursor = end;
      if (remaining > 0 && s.breakMinutes) {
        const breakEnd = cursor + s.breakMinutes * 60000;
        const collision = blocks.some(
          (b) => cursor < Date.parse(b.end) && breakEnd > Date.parse(b.start),
        );
        if (!collision && breakEnd <= w.end) {
          blocks.push({
            id: crypto.randomUUID(),
            taskId: null,
            kind: "break",
            title: "Focus break",
            start: new Date(cursor).toISOString(),
            end: new Date(breakEnd).toISOString(),
            locked: false,
          });
          cursor = breakEnd;
        }
      }
    }
    if (remaining) {
      blocks.splice(before);
      overflow.push({
        id: task.id,
        reason:
          task.dueAt && Date.parse(task.dueAt) > now.getTime()
            ? "Deadline or uninterrupted time does not fit"
            : "No remaining time window",
      });
    } else {
      used += minutes;
      if (!task.minutes)
        assumptions.push(
          `${task.title}: using ${s.defaultMinutes} minutes until an estimate is set.`,
        );
      if (task.due && task.due < date)
        warnings.push(
          `${task.title}: overdue work scheduled for recovery; its deadline is unchanged.`,
        );
    }
  }
  // Explicit short recovery gaps between separate tasks, wherever free wall time allows.
  const ordered = [...blocks]
    .filter((b) => b.kind !== "break")
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (let i = 1; i < ordered.length; i++) {
    const from = Date.parse(ordered[i - 1].end),
      to = Date.parse(ordered[i].start);
    if (
      s.breakMinutes &&
      to - from >= s.breakMinutes * 60000 &&
      !blocks.some(
        (b) =>
          from < Date.parse(b.end) &&
          from + s.breakMinutes * 60000 > Date.parse(b.start),
      )
    )
      blocks.push({
        id: crypto.randomUUID(),
        taskId: null,
        kind: "break",
        title: "Recovery buffer",
        start: new Date(from).toISOString(),
        end: new Date(from + s.breakMinutes * 60000).toISOString(),
        locked: false,
      });
  }
  return {
    date,
    timezone: s.timezone,
    blocks: blocks.sort((a, b) => Date.parse(a.start) - Date.parse(b.start)),
    capacity,
    used,
    overflow,
    warnings: [...new Set(warnings)],
    assumptions,
    baseRevision: data.revision ?? 0,
    unlockIds,
  };
}
