import { z } from "zod";
import { calendarDate } from "./recurrence";
import {
  CATEGORIES,
  dateKey,
  shiftDate,
  type WorkspaceData,
  type Task,
} from "./domain";
import { focusMinutesInRange } from "./focus-time";
export interface DailyReflection {
  id: string;
  reflection_date: string;
  notes: string;
  carry_forward: string[];
  updated_at: string;
}
export const reflectionCommand = z
  .object({
    action: z.literal("save"),
    date: calendarDate,
    notes: z.string().max(2000),
    carryForward: z.array(z.uuid()).max(50),
  })
  .strict();
function onTime(t: Task) {
  if (!t.completedAt || !t.due) return null;
  return t.dueAt
    ? Date.parse(t.completedAt) <= Date.parse(t.dueAt)
    : dateKey(new Date(t.completedAt)) <= t.due;
}
export function productivity(
  data: WorkspaceData,
  start: string,
  end: string,
  now = new Date(),
) {
  const sessions = [...new Map(data.sessions.map((s) => [s.id, s])).values()];
  const completed = data.tasks.filter(
      (t) =>
        t.status === "Done" &&
        t.completedAt &&
        dateKey(new Date(t.completedAt)) >= start &&
        dateKey(new Date(t.completedAt)) <= end,
    ),
    dated = completed.filter((t) => onTime(t) !== null),
    onTimeCount = dated.filter((t) => onTime(t)).length;
  const plans =
      data.intelligence?.plans?.filter(
        (p) => p.date >= start && p.date <= end,
      ) ?? [],
    planned = plans.flatMap((p) => p.blocks.filter((b) => b.kind !== "break")),
    plannedMinutes = planned.reduce(
      (n, b) => n + (Date.parse(b.end) - Date.parse(b.start)) / 60000,
      0,
    ),
    taskIds = [
      ...new Set(planned.filter((b) => b.taskId).map((b) => b.taskId!)),
    ],
    plannedCompleted = taskIds.filter(
      (id) => data.tasks.find((t) => t.id === id)?.status === "Done",
    ).length;
  const closed = sessions.filter(
    (s) =>
      s.source === "timer" &&
      ["completed", "stopped"].includes(s.status ?? "") &&
      s.endedAt &&
      s.startedAt &&
      Date.parse(s.endedAt) >= Date.parse(s.startedAt) &&
      (s.durationSeconds ?? 0) >= 60 &&
      (s.durationSeconds ?? 0) <= Math.min(21600, s.plannedSeconds ?? 21600),
  );
  const samples = completed
    .filter((t) => t.minutes > 0)
    .flatMap((t) => {
      const measured =
        closed
          .filter(
            (s) =>
              s.taskId === t.id &&
              Date.parse(s.endedAt!) <= Date.parse(t.completedAt!) + 1000,
          )
          .reduce((n, s) => n + (s.durationSeconds ?? 0), 0) / 60;
      return measured >= 1 && measured <= 1440
        ? [
            {
              id: t.id,
              category: t.category,
              estimate: t.minutes,
              actual: measured,
              ratio: measured / t.minutes,
            },
          ]
        : [];
    });
  const insights = CATEGORIES.map((category) => {
    const categorySamples = samples.filter((s) => s.category === category);
    if (categorySamples.length < 5)
      return { category, count: categorySamples.length, ratio: null };
    const ordered = categorySamples.map((s) => s.ratio).sort((a, b) => a - b),
      mid = Math.floor(ordered.length / 2),
      median =
        ordered.length % 2
          ? ordered[mid]
          : (ordered[mid - 1] + ordered[mid]) / 2;
    return {
      category,
      count: ordered.length,
      ratio: Math.round(median * 100) / 100,
    };
  });
  const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    seconds: 0,
  }));
  for (const h of data.intelligence?.focusHours ?? [])
    if (
      h.date >= start &&
      h.date <= end &&
      Number.isInteger(h.hour) &&
      h.hour >= 0 &&
      h.hour < 24 &&
      Number.isFinite(h.seconds) &&
      h.seconds > 0
    )
      hourBuckets[h.hour].seconds += h.seconds;
  const topHour = hourBuckets.reduce(
    (a, b) => (b.seconds > a.seconds ? b : a),
    hourBuckets[0],
  );
  const dueWork = data.tasks.filter(
      (t) => t.status !== "Done" && t.due && t.due >= start && t.due <= end,
    ),
    overdue = data.tasks.filter(
      (t) =>
        t.status !== "Done" &&
        t.due &&
        (t.dueAt ? Date.parse(t.dueAt) < now.getTime() : t.due < dateKey(now)),
    );
  return {
    completed: completed.length,
    datedCompleted: dated.length,
    onTime: onTimeCount,
    onTimePercent: dated.length
      ? Math.round((onTimeCount / dated.length) * 100)
      : null,
    focusMinutes: focusMinutesInRange(sessions, start, end),
    plannedMinutes: Math.round(plannedMinutes),
    acceptedDays: plans.length,
    plannedTasks: taskIds.length,
    plannedCompleted,
    plannedCompletionPercent: taskIds.length
      ? Math.round((plannedCompleted / taskIds.length) * 100)
      : null,
    capacityMinutes: plans.reduce((n, p) => n + p.capacity, 0),
    sampleCount: samples.length,
    insights,
    topHour: topHour.seconds > 0 ? topHour : null,
    overdue: overdue.length,
    dueEstimate: dueWork.reduce((n, t) => n + t.minutes, 0),
    unknownEstimates: dueWork.filter((t) => !t.minutes).length,
    category: CATEGORIES.map((category) => ({
      category,
      completed: completed.filter((t) => t.category === category).length,
      focusMinutes: Math.floor(
        closed
          .filter(
            (s) =>
              data.tasks.find((t) => t.id === s.taskId)?.category === category,
          )
          .reduce(
            (n, s) =>
              n +
              Object.entries(s.daySeconds ?? {})
                .filter(([date]) => date >= start && date <= end)
                .reduce((sum, [, seconds]) => sum + seconds, 0),
            0,
          ) / 60,
      ),
    })),
  };
}
export function reviewFacts(
  data: WorkspaceData,
  date: string,
  now = new Date(),
) {
  const p = productivity(data, date, date, now),
    pending = data.tasks.filter(
      (t) =>
        t.status !== "Done" &&
        !t.archivedAt &&
        ((t.due && t.due <= date) ||
          data.intelligence?.plans?.some(
            (p) => p.date === date && p.blocks.some((b) => b.taskId === t.id),
          )),
    );
  return {
    ...p,
    pending,
    milestonesCompleted:
      data.intelligence?.milestoneCompletions?.filter(
        (m) => dateKey(new Date(m.at)) === date,
      ).length ?? 0,
    tomorrow: shiftDate(date, 1),
  };
}
