import type { WorkspaceData } from "@hamid/domain";
export type PersonalReminder = {
  identifier: string;
  at: string;
  href: string;
  userId: string;
};
export function personalReminders(
  data: WorkspaceData,
  now: number,
): PersonalReminder[] {
  const userId = data.identity?.userId;
  if (!userId || !data.preferences.reminders) return [];
  const tasks = data.tasks.filter(
    (t) =>
      !t.archivedAt &&
      t.status !== "Done" &&
      t.visibility === "personal" &&
      t.ownerId === userId,
  );
  const quiet = (at: string) => {
    const s = data.intelligence?.notificationSettings;
    if (!s?.quiet) return false;
    const time = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: data.identity?.timezone ?? "Asia/Karachi",
    }).format(new Date(at));
    return s.quietFrom > s.quietUntil
      ? time >= s.quietFrom || time < s.quietUntil
      : time >= s.quietFrom && time < s.quietUntil;
  };
  return [
    ...tasks
      .filter((t) => t.dueAt)
      .map((t) => ({
        identifier: "hamid-task-" + t.id,
        at: t.dueAt!,
        href: "/task/" + t.id,
        userId,
      })),
    ...(data.intelligence?.plans ?? []).flatMap((plan) =>
      plan.blocks
        .filter(
          (b) => b.kind === "task" && tasks.some((t) => t.id === b.taskId),
        )
        .map((b) => ({
          identifier: "hamid-plan-" + b.id,
          at: b.start,
          href: "/planner",
          userId,
        })),
    ),
  ]
    .filter(
      (e) =>
        // Android may deliver an inexact alarm after its requested time. Keep
        // an existing reminder briefly so a refresh does not cancel it first.
        Date.parse(e.at) > now - 15 * 60000 &&
        Date.parse(e.at) < now + 7 * 86400000 &&
        !quiet(e.at),
    )
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(0, 40);
}
export function reminderChanges(
  existing: { identifier: string; at?: unknown; userId?: unknown }[],
  desired: PersonalReminder[],
  now: number,
) {
  const wanted = new Map(desired.map((e) => [e.identifier, e]));
  const keep = new Set<string>(),
    cancel: string[] = [];
  for (const item of existing) {
    if (!item.identifier.startsWith("hamid-")) continue;
    const next = wanted.get(item.identifier);
    if (next && next.at === item.at && next.userId === item.userId)
      keep.add(item.identifier);
    else cancel.push(item.identifier);
  }
  return {
    cancel,
    schedule: desired.filter(
      (e) => !keep.has(e.identifier) && Date.parse(e.at) > now,
    ),
  };
}
