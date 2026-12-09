import { projectProgress, type WorkspaceData, type Task } from "@hamid/domain";
import { taskRank, taskReadiness } from "@hamid/planner";
export function localDay(now: Date, timezone = "Asia/Karachi") {
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: timezone,
  }).format(now);
}
export function greeting(now: Date, timezone = "Asia/Karachi") {
  const hour = Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hourCycle: "h23",
      timeZone: timezone,
    }).format(now),
  );
  return hour >= 5 && hour < 12
    ? "Good morning"
    : hour < 17 && hour >= 12
      ? "Good afternoon"
      : hour >= 17 && hour < 21
        ? "Good evening"
        : "Good night";
}
export function homeMetrics(data: WorkspaceData, now: Date) {
  const timezone =
    data.identity?.timezone ??
    data.intelligence?.planningSettings?.timezone ??
    "Asia/Karachi";
  const today = localDay(now, timezone);
  const tasks = data.tasks.filter((t) => !t.archivedAt && t.due === today);
  const done = tasks.filter((t) => t.status === "Done").length;
  const projects = data.projects
    .filter((p) => !p.archivedAt && p.status === "Active")
    .sort((a, b) => a.id.localeCompare(b.id));
  const plan = data.intelligence?.plans?.find((p) => p.date === today);
  const blocks = plan?.blocks.filter((b) => b.kind === "task") ?? [];
  const priorities = data.tasks
    .filter(
      (t) =>
        !t.archivedAt &&
        t.status !== "Done" &&
        t.status !== "Blocked" &&
        !taskReadiness(t, data),
    )
    .sort(
      (a, b) =>
        taskRank(b, data, today) - taskRank(a, data, today) ||
        a.due.localeCompare(b.due) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 2);
  // Cumulative completion at approved focus-block checkpoints; no plan means a neutral baseline.
  let finished = 0;
  const checkpoints = blocks.length
    ? blocks
        .slice()
        .sort((a, b) => a.end.localeCompare(b.end))
        .map((b, i) => {
          if (data.tasks.find((t) => t.id === b.taskId)?.status === "Done")
            finished++;
          return { x: (i + 1) / blocks.length, y: finished / blocks.length };
        })
    : [
        { x: 0.2, y: 0 },
        { x: 0.55, y: 0 },
        { x: 0.9, y: 0 },
      ];
  const featured = projects[0];
  return {
    today,
    timezone,
    tasks,
    done,
    total: tasks.length,
    percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
    blocks: blocks.length,
    keyGoals: data.goals.filter(
      (g) => g.deadline === today && g.current < g.target,
    ).length,
    projects,
    priorities,
    featured,
    progress: featured ? projectProgress(data.tasks, featured.id) : 0,
    projectBars: projects
      .slice(0, 4)
      .map((p) => projectProgress(data.tasks, p.id)),
    checkpoints,
    hasPlan: blocks.length > 0,
  };
}
export function taskContext(task: Task, data: WorkspaceData) {
  const name = data.projects.find((p) => p.id === task.projectId)?.name;
  return [name, task.priority + " priority"].filter(Boolean).join(" · ");
}
