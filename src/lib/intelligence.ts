import {
  WorkspaceData,
  dateKey,
  hourInIslamabad,
  shiftDate,
  projectProgress,
  moodForHour,
} from "./domain";
import { CurrentWeather, staleWeather } from "./weather";
import { focusMinutes } from "./focus-time";
import {
  notificationReminder,
  defaultNotificationSettings,
} from "./notifications";
import { buildPlan, planningSettings, taskReadiness } from "./planner";
import { reviewFacts } from "./productivity";
export const FOUNDER = {
  workspaceId: "hamid-personal",
  userId: "hamid-founder",
  role: "founder" as "founder" | "member",
};
export function validDate(date: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(date)) &&
    new Date(date + "T12:00:00Z").toISOString().slice(0, 10) === date
  );
}
export function scopedData(
  data: WorkspaceData,
  scope = data.identity ?? FOUNDER,
) {
  const tasks = data.tasks.filter(
    (t) =>
      t.workspaceId === scope.workspaceId &&
      ((scope.role === "founder" &&
        (t.visibility === "workspace" ||
          !t.ownerId ||
          t.ownerId === scope.userId)) ||
        (t.assigneeId === scope.userId && t.visibility === "workspace")),
  );
  return {
    ...data,
    tasks,
    projects: data.projects.filter(
      (p) =>
        p.workspaceId === scope.workspaceId &&
        !p.archivedAt &&
        (scope.role === "founder" || tasks.some((t) => t.projectId === p.id)),
    ),
  };
}
export interface Reminder {
  href?: string;
  readAt?: string;
  id: string;
  taskId?: string;
  projectId?: string;
  title: string;
  detail: string;
  kind:
    | "overdue"
    | "today"
    | "upcoming"
    | "priority"
    | "active"
    | "milestone"
    | "project"
    | "plan"
    | "review"
    | "recurrence"
    | "workflow";
  critical: boolean;
  score: number;
}
export interface Acknowledgment {
  until: number;
  action: "snooze" | "dismiss";
}
export function selectReminders(
  data: WorkspaceData,
  now: Date,
  acks: Record<string, Acknowledgment> = {},
) {
  const d = scopedData(data),
    today = dateKey(now),
    soon = shiftDate(today, 2);
  if (data.intelligence?.notifications) {
    const settings = {
      ...defaultNotificationSettings,
      ...data.intelligence.notificationSettings,
    };
    if (!data.preferences.reminders) return [];
    return data.intelligence.notifications
      .filter((e) => {
        if (
          e.status !== "delivered" ||
          (e.expires_at && Date.parse(e.expires_at) <= now.getTime())
        )
          return false;
        const task = e.task_id
          ? d.tasks.find((t) => t.id === e.task_id)
          : undefined;
        if (
          e.task_id &&
          (!task ||
            task.status === "Done" ||
            task.archivedAt ||
            task.notificationEpoch !== e.task_epoch)
        )
          return false;
        return {
          overdue: settings.overdue,
          today: settings.dueToday,
          upcoming: settings.dueSoon,
          priority: settings.priority,
          active: settings.priority,
          milestone: settings.milestones,
          project: settings.milestones,
          plan: settings.plans,
          review: settings.reviews,
          recurrence: settings.recurrence,
          workflow: true,
        }[e.kind];
      })
      .sort(
        (a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at),
      )
      .map(notificationReminder);
  }
  const reminders: Reminder[] = [];
  for (const t of d.tasks) {
    if (t.status === "Done") continue;
    const hasDue = validDate(t.due),
      overdue =
        hasDue &&
        (t.due < today || (!!t.dueAt && Date.parse(t.dueAt) < now.getTime())),
      dueToday = t.due === today,
      upcoming = hasDue && t.due > today && t.due <= soon;
    const kind = overdue
      ? "overdue"
      : dueToday
        ? "today"
        : upcoming
          ? "upcoming"
          : ["Urgent", "High"].includes(t.priority)
            ? "priority"
            : t.status === "In progress"
              ? "active"
              : null;
    if (!kind) continue;
    reminders.push({
      id: `task:${t.id}:${t.due}:${t.status}:${t.priority}:${t.dueAt ?? ""}`,
      taskId: t.id,
      projectId: t.projectId,
      title: t.title,
      kind,
      critical: overdue && ["Urgent", "High"].includes(t.priority),
      detail: `${overdue ? "Overdue · " + t.due : dueToday ? "Due today" : upcoming ? "Due " + t.due : ["Urgent", "High"].includes(t.priority) ? "High priority" : "In progress"}${t.status === "Blocked" ? " · Blocked" : ""}`,
      score:
        (overdue
          ? 100
          : dueToday
            ? 75
            : upcoming
              ? 60
              : kind === "active"
                ? 40
                : 30) +
        (["Urgent", "High"].includes(t.priority)
          ? 20
          : t.priority === "Medium"
            ? 10
            : 0) -
        (t.status === "Blocked" ? 25 : 0),
    });
  }
  for (const p of d.projects) {
    if (p.status !== "Active" || p.archivedAt) continue;
    p.milestones.forEach((m, index) => {
      if (!m.done && m.due && validDate(m.due) && m.due <= soon)
        reminders.push({
          id: `milestone:${p.id}:${m.id ?? index}:${m.due}`,
          projectId: p.id,
          title: m.title,
          detail: `${p.name} · ${m.due! < today ? "Overdue" : "Due " + m.due}`,
          kind: "milestone",
          score: 50,
          critical: false,
        });
    });
    if (validDate(p.target) && p.target <= soon)
      reminders.push({
        id: `project:${p.id}:${p.target}`,
        projectId: p.id,
        title: p.name,
        detail: `Project ${p.target < today ? "overdue" : "target " + p.target}`,
        kind: "project",
        critical: false,
        score: 45,
      });
  }
  return reminders
    .filter((r) => !acks[r.id] || acks[r.id].until <= now.getTime())
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
export function dailyBriefing(
  data: WorkspaceData,
  now: Date,
  weather: CurrentWeather | null = null,
) {
  const d = scopedData(data),
    today = dateKey(now),
    due = d.tasks.filter((t) => t.due === today),
    completed = d.tasks.filter(
      (t) =>
        t.status === "Done" &&
        t.completedAt &&
        !Number.isNaN(Date.parse(t.completedAt)) &&
        dateKey(new Date(t.completedAt)) === today,
    ),
    overdue = d.tasks.filter(
      (t) => t.status !== "Done" && validDate(t.due) && t.due < today,
    ),
    ranked = selectReminders(d, now),
    recommended = ranked.find(
      (r) =>
        r.taskId &&
        d.tasks.find((t) => t.id === r.taskId)?.status !== "Blocked",
    );
  const period = moodForHour(hourInIslamabad(now));
  const greeting = `Good ${period}, ${data.identity?.displayName.split(" ")[0] ?? "Hamid"}.`;
  const approvedPlan = d.intelligence?.plans?.find((p) => p.date === today),
    planned = approvedPlan?.blocks
      .filter((b) => b.kind !== "break")
      .reduce(
        (sum, b) => sum + (Date.parse(b.end) - Date.parse(b.start)) / 60000,
        0,
      );
  const summary =
    (!d.tasks.length
      ? "Your workspace is clear. Add a task when you are ready."
      : `${due.length} task${due.length === 1 ? "" : "s"} due today · ${completed.length} completed today${overdue.length ? ` · ${overdue.length} overdue` : ""}.`) +
    (approvedPlan
      ? ` ${Math.round(planned ?? 0)} minutes in your approved plan.`
      : "");
  return {
    greeting,
    summary,
    tasksDueToday: due.length,
    tasksCompletedToday: completed.length,
    overdueTasks: overdue.length,
    importantTaskIds: ranked
      .filter((r) => r.taskId)
      .slice(0, 3)
      .map((r) => r.taskId!),
    recommendedTaskId: recommended?.taskId,
    reminders: ranked.slice(0, 3),
    weatherSummary:
      weather && !weather.isStale && !staleWeather(weather, now.getTime())
        ? `${weather.conditionText} in ${weather.location}, ${Math.round(weather.temperatureC)}°C.`
        : undefined,
    generatedAt: now.toISOString(),
    source: "local-rules" as const,
  };
}
// Only titles and bounded structured fields leave the browser. Descriptions/activity are omitted.
export function assistantContext(
  data: WorkspaceData,
  now: Date,
  message: string,
  weather: CurrentWeather | null,
) {
  const d = scopedData(data),
    brief = dailyBriefing(d, now, weather),
    words = message
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length > 3);
  const relevant = [...d.tasks]
    .sort(
      (a, b) =>
        Number(words.some((w) => b.title.toLowerCase().includes(w))) -
          Number(words.some((w) => a.title.toLowerCase().includes(w))) ||
        Number(brief.importantTaskIds.includes(b.id)) -
          Number(brief.importantTaskIds.includes(a.id)) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 12);
  const planningDate = /\btomorrow\b|\bkal\b/i.test(message)
      ? shiftDate(dateKey(now), 1)
      : dateKey(now),
    settings = planningSettings(d),
    plan = buildPlan(d, planningDate, { now });
  const requestedDate = message.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0],
    reviewDate =
      requestedDate && validDate(requestedDate) ? requestedDate : dateKey(now),
    facts = reviewFacts(d, reviewDate, now);
  return {
    workspaceId: (data.identity ?? FOUNDER).workspaceId,
    today: dateKey(now),
    timezone: "Asia/Karachi",
    productivity: {
      date: reviewDate,
      completed: facts.completed,
      pending: facts.pending.length,
      focusMinutes: facts.focusMinutes,
      plannedMinutes: facts.plannedMinutes,
      plannedTasks: facts.plannedTasks,
      plannedCompleted: facts.plannedCompleted,
      onTime: facts.onTime,
      datedCompleted: facts.datedCompleted,
      sampleCount: facts.sampleCount,
      milestonesCompleted: facts.milestonesCompleted,
    },
    planning: {
      date: planningDate,
      workStart: d.preferences.workStart,
      workEnd: d.preferences.workEnd,
      timezone: settings.timezone,
      capacityMinutes: plan.capacity,
      focusMinutes: settings.focusMinutes,
      breakMinutes: settings.breakMinutes,
      workingDays: settings.workdays,
      plannedMinutes: plan.used,
      overflow: plan.overflow.length,
      locked: (
        d.intelligence?.plans?.find((p) => p.date === planningDate)?.blocks ??
        []
      )
        .filter((b) => b.locked)
        .slice(0, 12)
        .map((b) => ({
          taskId: b.taskId,
          title: b.title.slice(0, 100),
          start: b.start,
          end: b.end,
        })),
    },
    summary: {
      dueToday: brief.tasksDueToday,
      completedToday: brief.tasksCompletedToday,
      overdue: brief.overdueTasks,
    },
    focus: {
      minutesToday: focusMinutes(d.sessions, dateKey(now)),
      activeTaskId:
        d.sessions.find((s) => s.status === "running" || s.status === "paused")
          ?.taskId ?? null,
    },
    goals: d.goals.slice(0, 5).map((g) => ({
      id: g.id,
      name: g.name.slice(0, 100),
      current: g.current,
      target: g.target,
      unit: g.unit.slice(0, 80),
      deadline: g.deadline,
    })),
    tasks: relevant.map(
      ({
        id,
        title,
        status,
        priority,
        due,
        projectId,
        workspaceId,
        minutes,
        dueAt,
        category,
      }) => ({
        id,
        title: title.slice(0, 160),
        status,
        priority,
        due: validDate(due) ? due : "",
        projectId,
        workspaceId,
        minutes,
        dueAt: dueAt ?? null,
        category,
        pinned: !!d.intelligence?.traits?.[id]?.pinned,
        ready:
          !taskReadiness(
            d.tasks.find((t) => t.id === id)!,
            d,
          ) &&
          status !== "Blocked" &&
          status !== "Done",
      }),
    ),
    projects: d.projects
      .filter(
        (p) =>
          relevant.some((t) => t.projectId === p.id) ||
          words.some((w) => p.name.toLowerCase().includes(w)) ||
          p.status === "Active",
      )
      .slice(0, 5)
      .map((p) => ({
        id: p.id,
        name: p.name.slice(0, 100),
        workspaceId: p.workspaceId,
        progress: projectProgress(d.tasks, p.id),
        target: p.target,
        status: p.status,
        milestones: p.milestones
          .filter((m) => !!m.id)
          .slice(0, 6)
          .map((m) => ({
            id: m.id!,
            title: m.title.slice(0, 100),
            done: m.done,
            due: m.due ?? "",
          })),
      })),
    weather: brief.weatherSummary ?? null,
  };
}
function normalize(text: string) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[?!.,؟]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
export function localCommand(
  text: string,
  data: WorkspaceData,
  now: Date,
  weather: CurrentWeather | null,
): { reply: string; route?: string } | null {
  const s = normalize(text),
    d = scopedData(data),
    b = dailyBriefing(d, now, weather);
  const matches = (patterns: RegExp[]) => patterns.some((p) => p.test(s));
  if (
    matches([
      /^(how much focus time have i logged|how much focus time (today|have i logged today)|aaj kitna focus (time|hua)|mera focus time)$/,
    ])
  ) {
    const minutes = focusMinutes(d.sessions, dateKey(now));
    return {
      reply: `You have logged ${Math.floor(minutes / 60)}h ${minutes % 60}m of focus today.`,
    };
  }
  if (
    matches([
      /^(what('s| is) (the )?weather( in islamabad)?|islamabad (ka )?mausam( kya hai)?|mausam batao)$/,
    ])
  )
    return {
      reply:
        b.weatherSummary ??
        (weather
          ? `Last known weather: ${weather.conditionText}, ${weather.temperatureC}°C. Current weather is unavailable.`
          : "Current weather is unavailable. Refresh the weather panel to try again."),
    };
  if (
    matches([
      /^(what time is it|what('s| is) the time|time batao|waqt kya hai)$/,
    ])
  )
    return {
      reply: `Islamabad time is ${new Intl.DateTimeFormat("en-PK", { timeZone: "Asia/Karachi", hour: "numeric", minute: "2-digit" }).format(now)}.`,
    };
  if (
    matches([
      /^(read( my)? daily briefing|read my briefing|mera briefing|daily briefing|aaj ka plan batao)$/,
    ])
  )
    return {
      reply: [
        b.greeting,
        b.summary,
        ...b.reminders.map((r) => `${r.title}: ${r.detail}.`),
        b.weatherSummary,
      ]
        .filter(Boolean)
        .join(" "),
    };
  if (matches([/^(repeat( my)? reminders|my reminders|reminders batao)$/]))
    return {
      reply: b.reminders.length
        ? b.reminders.map((r) => `${r.title}: ${r.detail}.`).join(" ")
        : "You are all caught up on urgent tasks.",
    };
  if (
    matches([
      /^(show|find)( my)? overdue tasks$/,
      /^(mere )?overdue tasks( dikhao)?$/,
    ])
  )
    return {
      reply: b.overdueTasks
        ? `${b.overdueTasks} overdue: ${selectReminders(d, now)
            .filter((r) => r.kind === "overdue")
            .slice(0, 3)
            .map((r) => r.title)
            .join("; ")}.`
        : "No overdue tasks.",
      route: "/tasks?filter=overdue",
    };
  if (
    matches([
      /^(what('s| is) my next priority|what should i work on next|what('s| is) my focus task|agla (kaam|task)( kya hai)?)$/,
    ])
  ) {
    const t = d.tasks.find((t) => t.id === b.recommendedTaskId);
    return {
      reply: t
        ? `Next: ${t.title}. ${t.priority} priority${validDate(t.due) ? `, due ${t.due}` : ""}.`
        : "No unblocked priority needs attention. Review your task list.",
    };
  }
  if (
    matches([
      /^(how many tasks (do i have today|have i completed)|aaj kitne tasks( hain)?|kitne tasks complete( hue)?)$/,
    ])
  )
    return {
      reply:
        s.includes("completed") || s.includes("complete")
          ? `${b.tasksCompletedToday} tasks completed today.`
          : b.summary,
    };
  if (matches([/^(open( my)? projects|projects kholo)$/]))
    return { reply: "Opening your projects.", route: "/projects" };
  if (matches([/^(go to( the)? task manager|open( my)? tasks|tasks kholo)$/]))
    return { reply: "Opening your task manager.", route: "/tasks" };
  if (
    matches([
      /^(what('s| is) my (current )?project progress|project progress( batao)?)$/,
    ])
  ) {
    const p = d.projects.find((p) => p.status === "Active");
    return {
      reply: p
        ? `${p.name}: ${projectProgress(d.tasks, p.id)}% of tasks completed.`
        : "No active project is available.",
    };
  }
  return null;
}
