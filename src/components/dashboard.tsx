"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Check,
  Flag,
  Layers,
  Focus,
  CalendarDays,
  Target,
  Wrench,
  Search,
  Rocket,
  Activity,
  Clock3,
  Plus,
} from "lucide-react";
import { useWorkspace } from "./provider";
import { useBriefing } from "./briefing-provider";
import { BriefingPanel } from "./briefing";
import {
  dateKey,
  dateLabel,
  priorities,
  projectProgress,
  relativeTime,
  Task,
} from "@/lib/domain";
import {
  DistributionChart,
  MomentumChart,
  ProgressRing,
  DayFlow,
} from "./charts";

const modes = [
  { name: "Focus", icon: Focus },
  { name: "Plan", icon: CalendarDays },
  { name: "Build", icon: Wrench },
  { name: "Review", icon: Search },
  { name: "Ship", icon: Rocket },
] as const;
type Mode = (typeof modes)[number]["name"];

export function Dashboard() {
  const { data, now, setEditTask } = useWorkspace();
  const { briefing, introComplete } = useBriefing();
  const today = dateKey(now);
  const [offset, setOffset] = useState(0);
  const [mode, setMode] = useState<Mode>("Focus");
  const todayTasks = data.tasks.filter((t) => t.due === today);
  const done = todayTasks.filter((t) => t.status === "Done").length;
  const percent = todayTasks.length
    ? Math.round((done / todayTasks.length) * 100)
    : 0;
  const focus = data.sessions
    .filter((s) => s.date === today)
    .reduce((sum, s) => sum + s.minutes, 0);
  const ranked = priorities(data.tasks, today);
  const active = data.tasks.find((t) => t.status === "In progress");
  const project =
    data.projects.find((p) => p.id === active?.projectId) ?? data.projects[0];
  const progress = project ? projectProgress(data.tasks, project.id) : 0;
  const filtered =
    mode === "Focus"
      ? ranked
      : mode === "Plan"
        ? ranked.filter((t) => t.status === "To do" || t.status === "Backlog")
        : mode === "Build"
          ? data.tasks.filter((t) => t.status === "In progress")
          : mode === "Review"
            ? data.tasks.filter(
                (t) =>
                  t.status === "Blocked" ||
                  (t.status === "In progress" &&
                    t.checklist.some((c) => !c.done)),
              )
            : data.tasks.filter((t) => t.status === "Done");
  const featured = mode === "Focus" ? (active ?? ranked[0]) : filtered[0];
  const surrounding = filtered.filter((t) => t.id !== featured?.id).slice(0, 3);
  const stages = ["Planning", "Design", "Development", "Testing"].map(
    (name) => {
      const tasks = data.tasks.filter(
        (task) =>
          task.projectId === project?.id &&
          (name === "Testing"
            ? /test|review|qa/i.test(task.title + " " + task.tags.join(" "))
            : task.category === name),
      );
      return {
        name,
        count: tasks.length,
        done: tasks.length > 0 && tasks.every((task) => task.status === "Done"),
        active: tasks.some((task) => task.status === "In progress"),
      };
    },
  );
  function taskMarker(task: Task, position: string, highlight = false) {
    return (
      <button
        key={position}
        className={`scene-marker ${position} ${highlight ? "scene-active" : ""}`}
        onClick={() => setEditTask(task)}
        title={task.title}
      >
        <span className="scene-label">
          <span className="scene-icon">
            {highlight ? (
              <Check />
            ) : position === "scene-priority" ? (
              <Target />
            ) : position === "scene-next" ? (
              <Flag />
            ) : (
              <CalendarDays />
            )}
          </span>
          <span className="scene-copy">
            <strong>
              {highlight ? `${mode}: ` : ""}
              {task.title}
            </strong>
            <small>
              {highlight
                ? `${task.status} · ${task.minutes >= 60 ? `${Math.floor(task.minutes / 60)}h ${task.minutes % 60 ? `${task.minutes % 60}m` : ""}` : `${task.minutes}m`} estimated`
                : task.due === today
                  ? `Today · ${task.priority}`
                  : `${dateLabel(task.due)} · ${task.priority}`}
            </small>
          </span>
        </span>
        <span className="scene-stem" />
        <span className="scene-anchor" />
      </button>
    );
  }
  return (
    <div className="dashboard reference-dashboard">
      <section className="forest-workspace">
        <div className="greeting">
          <h1>
            {briefing.greeting.replace(/\.$/, "")}{" "}
            <span className="greeting-wave" role="img" aria-label="waving hand">
              👋
            </span>
          </h1>
          <p>{briefing.summary}</p>
          <button
            className="greeting-new-task icon-button"
            aria-label="New task"
            title="New task"
            onClick={() => setEditTask("new")}
          >
            <Plus size={18} />
          </button>
        </div>
        <BriefingPanel enabled={introComplete} />
        <div
          className={`focus-trail scene-mode-${mode.toLowerCase()}`}
          aria-label={`${mode} task trail`}
        >
          <svg
            className="scene-connections"
            viewBox="0 0 800 430"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <filter id="trail-glow">
                <feGaussianBlur stdDeviation="3" />
              </filter>
              <linearGradient id="trail-color">
                <stop stopColor="#50e9ff" stopOpacity=".05" />
                <stop offset=".48" stopColor="#b8f7ff" />
                <stop offset="1" stopColor="#50d7ff" stopOpacity=".1" />
              </linearGradient>
            </defs>
            <path
              className="scene-branch"
              d="M205 142 C260 170 295 220 325 300 M325 300 C380 245 475 220 560 206 M560 206 C550 150 590 75 580 28"
            />
            <path
              className="scene-path-glow"
              d="M105 402 C190 385 240 255 325 300 S475 440 615 360"
            />
            <path
              className="scene-path"
              d="M105 402 C190 385 240 255 325 300 S475 440 615 360"
            />
          </svg>
          {project && (
            <Link
              href={`/projects/${project.id}`}
              className="scene-marker scene-project"
            >
              <span className="scene-label">
                <span className="scene-icon">
                  <Layers />
                </span>
                <span className="scene-copy">
                  <strong>
                    {project.name} {project.name === "HAMID OS" ? "v1.0" : ""}
                  </strong>
                  <small>{progress}% Complete</small>
                </span>
              </span>
              <span className="scene-stem" />
              <span className="scene-anchor" />
            </Link>
          )}
          {surrounding[0] && taskMarker(surrounding[0], "scene-priority")}
          {surrounding[1] && taskMarker(surrounding[1], "scene-next")}
          {featured &&
            taskMarker(
              featured,
              "scene-current",
              featured.status === "In progress",
            )}
          {surrounding[2] && taskMarker(surrounding[2], "scene-planned")}
          {!featured && (
            <div className="scene-empty">
              <Check size={22} />
              <strong>
                {mode === "Ship"
                  ? "Your next win is on its way."
                  : `No tasks in ${mode.toLowerCase()} right now.`}
              </strong>
              <button className="secondary" onClick={() => setEditTask("new")}>
                <Plus size={14} />
                Create a task
              </button>
            </div>
          )}
          <div
            className="workflow-controls"
            role="group"
            aria-label="Workflow stage"
          >
            {modes.map(({ name, icon: Icon }) => (
              <button
                key={name}
                aria-pressed={mode === name}
                onClick={() => setMode(name)}
              >
                <Icon size={19} />
                <span>{name}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="bottom-panels">
          <section className="glass distribution-card">
            <div className="card-heading">
              <h2>Work Distribution</h2>
              <Link
                href="/analytics"
                className="icon-button chart-open"
                aria-label="Open work analytics"
              >
                <ArrowUpRight size={16} />
              </Link>
            </div>
            <DistributionChart tasks={data.tasks} />
          </section>
          <section className="glass momentum-card">
            <div className="card-heading">
              <div>
                <h2>Weekly Momentum</h2>
                <p>Tasks completed vs. planned.</p>
              </div>
              <select
                aria-label="Momentum week"
                className="compact-select"
                value={offset}
                onChange={(e) => setOffset(Number(e.target.value))}
              >
                <option value={0}>This Week</option>
                <option value={-1}>Last Week</option>
              </select>
            </div>
            <MomentumChart tasks={data.tasks} today={today} offset={offset} />
            <div className="chart-foot">
              <span>
                <i className="legend-dot" />
                Completed <i className="legend-dot planned" />
                Planned
              </span>
            </div>
          </section>
        </div>
      </section>
      <aside className="dashboard-stack">
        <section className="glass day-card">
          <div className="card-heading">
            <div className="card-title-icon">
              <CalendarDays size={23} />
              <div>
                <h2>Today Overview</h2>
                <p>Your daily progress at a glance.</p>
              </div>
            </div>
            <Link
              href="/today"
              className="icon-button"
              aria-label="Open My Day"
            >
              <ArrowUpRight size={20} />
            </Link>
          </div>
          <div className="overview-metrics">
            <div className="overview-metric">
              <span>Tasks Done</span>
              <strong>
                {done} <small>/ {todayTasks.length}</small>
              </strong>
              <span className="completion-chip">
                <Check size={12} />
                {todayTasks.length - done} remaining
              </span>
            </div>
            <div className="overview-metric">
              <span>Focus Time</span>
              <strong>
                {Math.floor(focus / 60)}h {focus % 60}m
              </strong>
            </div>
            <div className="overview-metric">
              <span>Productivity</span>
              <strong>{percent}%</strong>
              <ProgressRing value={percent} compact />
            </div>
            <DayFlow sessions={data.sessions} today={today} />
          </div>
        </section>
        {project && (
          <section className="glass active-project">
            <div className="card-heading">
              <div className="card-title-icon">
                <Layers size={23} />
                <h2>Active Project</h2>
              </div>
              <Link
                href={`/projects/${project.id}`}
                className="icon-button project-open"
                aria-label="Open active project"
              >
                <ArrowUpRight size={17} />
              </Link>
            </div>
            <div className="project-main">
              <div>
                <div className="project-name-row">
                  <Link href={`/projects/${project.id}`}>
                    <h3>
                      {project.name}
                      {project.name === "HAMID OS" ? " — v1.0" : ""}
                    </h3>
                  </Link>
                  <span className="status-pill">
                    {project.status === "Active"
                      ? "In Progress"
                      : project.status}
                  </span>
                </div>
                <p>{project.description}</p>
              </div>
              <ProgressRing value={progress} />
            </div>
            <div
              className="project-stage-bars"
              aria-label="Project completion stages"
            >
              {stages.map((stage) => (
                <Link
                  key={stage.name}
                  href={`/projects/${project.id}`}
                  className={
                    stage.done
                      ? "stage-done"
                      : stage.active
                        ? "stage-current"
                        : "stage-future"
                  }
                  title={`${stage.name} · ${stage.count ? `${stage.count} tasks · ${stage.done ? "Complete" : stage.active ? "In progress" : "Upcoming"}` : "No tasks yet"}`}
                >
                  <span>{stage.name}</span>
                  {stage.done && <Check size={15} />}
                </Link>
              ))}
            </div>
          </section>
        )}
        <section className="glass activity-card">
          <div className="card-heading">
            <div className="card-title-icon">
              <Activity size={23} />
              <h2>Recent Activity</h2>
            </div>
            <Link href="/activity" className="text-link">
              View All <ArrowRight size={16} />
            </Link>
          </div>
          <div className="activity-list">
            {data.activity.slice(0, 4).map((a) => (
              <div className={`activity-row activity-${a.kind}`} key={a.id}>
                <span className="activity-icon">
                  {a.kind === "task" ? (
                    <Check size={17} />
                  ) : a.kind === "focus" ? (
                    <Clock3 size={17} />
                  ) : (
                    <Layers size={18} />
                  )}
                </span>
                <div>
                  <span>{a.text}</span>
                </div>
                <time>{relativeTime(a.at, now.getTime())}</time>
              </div>
            ))}
            {data.activity.length === 0 && (
              <p className="empty-state">Your next step starts the story.</p>
            )}
          </div>
          <Link href="/tasks" className="activity-next">
            <Plus size={14} />
            Make your next move
          </Link>
        </section>
      </aside>
    </div>
  );
}
