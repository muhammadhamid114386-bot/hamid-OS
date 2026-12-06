"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  List,
  Columns3,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Layers,
  ArrowUpRight,
  Flag,
  Focus,
  SlidersHorizontal,
  CheckCheck,
} from "lucide-react";
import { useWorkspace, newTask } from "./provider";
import {
  Task,
  STATUSES,
  CATEGORIES,
  dateKey,
  dateLabel,
  shiftDate,
  priorities,
  projectProgress,
  relativeTime,
  weeklyData,
} from "@/lib/domain";
import { DistributionChart, MomentumChart, TrendChart } from "./charts";
export function PageHeading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">Your personal workspace</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="page-heading-actions">{children}</div>
    </div>
  );
}
export function TaskRow({ task }: { task: Task }) {
  const { data, completeTask, setEditTask, now } = useWorkspace();
  return (
    <div className={`task-row ${task.status === "Done" ? "is-done" : ""}`}>
      <button
        className={`checkbox ${task.status === "Done" ? "checked" : ""}`}
        aria-label={`${task.status === "Done" ? "Reopen" : "Complete"} ${task.title}`}
        onClick={() => completeTask(task.id)}
      >
        {task.status === "Done" && <Check size={12} />}
      </button>
      <button className="task-identity" onClick={() => setEditTask(task)}>
        <strong>{task.title}</strong>
        <small>
          {data.projects.find((p) => p.id === task.projectId)?.name}{" "}
          <span>·</span> {task.minutes} min
        </small>
      </button>
      <span className={`priority priority-${task.priority.toLowerCase()}`}>
        <Flag size={11} />
        {task.priority}
      </span>
      <span className="task-status">{task.status}</span>
      <time
        className={
          task.due < dateKey(now) && task.status !== "Done" ? "overdue" : ""
        }
      >
        {task.due === dateKey(now) ? "Today" : dateLabel(task.due)}
      </time>
      <button
        className="icon-button"
        aria-label={`Edit ${task.title}`}
        onClick={() => setEditTask(task)}
      >
        <ArrowUpRight size={15} />
      </button>
    </div>
  );
}
export function TasksView() {
  const { data, setEditTask, update, notify } = useWorkspace();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [project, setProject] = useState("All projects");
  const [priority, setPriority] = useState("All priorities");
  const [sort, setSort] = useState("due");
  const [view, setView] = useState(data.preferences.defaultView);
  const items = data.tasks
    .filter(
      (t) =>
        t.title.toLowerCase().includes(query.toLowerCase()) &&
        (status === "All statuses" || t.status === status) &&
        (project === "All projects" || t.projectId === project) &&
        (priority === "All priorities" || t.priority === priority),
    )
    .sort((a, b) =>
      sort === "title"
        ? a.title.localeCompare(b.title)
        : sort === "priority"
          ? ["High", "Medium", "Low"].indexOf(a.priority) -
            ["High", "Medium", "Low"].indexOf(b.priority)
          : a.due.localeCompare(b.due),
    );
  return (
    <div className="workspace-page">
      <PageHeading
        title="A place for every next step."
        description={`${data.tasks.filter((t) => t.status !== "Done").length} open tasks. One thoughtful step at a time.`}
      >
        <button className="primary" onClick={() => setEditTask("new")}>
          <Plus size={16} />
          New task
        </button>
      </PageHeading>
      <section className="glass workspace-panel">
        <div className="toolbar">
          <div className="filter-search">
            <Search size={16} />
            <input
              aria-label="Search tasks"
              placeholder="Find a task…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="view-switch">
            <button
              aria-label="List view"
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <List size={17} />
            </button>
            <button
              aria-label="Board view"
              aria-pressed={view === "board"}
              onClick={() => setView("board")}
            >
              <Columns3 size={17} />
            </button>
            <Link aria-label="Calendar view" href="/planner">
              <CalendarDays size={17} />
            </Link>
          </div>
        </div>
        <div className="filter-row">
          <SlidersHorizontal size={14} />
          <select
            aria-label="Filter status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            {["All statuses", ...STATUSES].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filter project"
            value={project}
            onChange={(e) => setProject(e.target.value)}
          >
            <option>All projects</option>
            {data.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            {["All priorities", "High", "Medium", "Low"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
          <select
            aria-label="Sort tasks"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="due">Due date</option>
            <option value="priority">Priority</option>
            <option value="title">Title</option>
          </select>
          <span>{items.length} tasks</span>
        </div>
        {view === "list" ? (
          <div className="task-list">
            {items.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
            {!items.length && (
              <div className="empty-state">
                No tasks here yet. A little space for something new.
                <button
                  className="subtle-link"
                  onClick={() => setEditTask("new")}
                >
                  Create a task
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="kanban">
            {STATUSES.map((s) => (
              <section
                key={s}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const id = e.dataTransfer.getData("text/plain");
                  if (!data.tasks.some((t) => t.id === id)) return;
                  update((d) => ({
                    ...d,
                    tasks: d.tasks.map((t) =>
                      t.id === id
                        ? {
                            ...t,
                            status: s,
                            completedAt:
                              s === "Done"
                                ? new Date().toISOString()
                                : undefined,
                          }
                        : t,
                    ),
                  }));
                  notify(`Task moved to ${s}`);
                }}
              >
                <h3>
                  {s}
                  <span>{items.filter((t) => t.status === s).length}</span>
                </h3>
                {items
                  .filter((t) => t.status === s)
                  .map((t) => (
                    <button
                      className="kanban-task"
                      key={t.id}
                      draggable
                      onDragStart={(e) =>
                        e.dataTransfer.setData("text/plain", t.id)
                      }
                      onClick={() => setEditTask(t)}
                    >
                      <small>
                        {data.projects.find((p) => p.id === t.projectId)?.name}
                      </small>
                      <strong>{t.title}</strong>
                      <div>
                        <span
                          className={`priority priority-${t.priority.toLowerCase()}`}
                        >
                          <Flag size={10} />
                          {t.priority}
                        </span>
                        <span>{dateLabel(t.due)}</span>
                      </div>
                    </button>
                  ))}
                {!items.some((t) => t.status === s) && (
                  <p className="kanban-empty">A clear space.</p>
                )}
              </section>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
export function MyDayView() {
  const { data, now, setEditTask } = useWorkspace();
  const today = dateKey(now);
  const top = priorities(data.tasks, today).slice(0, 3);
  const scheduled = data.tasks.filter(
    (t) => t.due === today && t.status !== "Done",
  );
  const overdue = data.tasks.filter(
    (t) => t.due < today && t.status !== "Done",
  );
  const complete = data.tasks.filter(
    (t) =>
      t.status === "Done" &&
      t.completedAt &&
      dateKey(new Date(t.completedAt)) === today,
  );
  const minutes = scheduled.reduce((s, t) => s + t.minutes, 0);
  return (
    <div className="workspace-page">
      <PageHeading
        title="Make today feel meaningful."
        description={dateLabel(today, {
          weekday: "long",
          month: "long",
          day: "numeric",
        })}
      >
        <button className="primary" onClick={() => setEditTask("new")}>
          <Plus size={16} />
          Plan a task
        </button>
      </PageHeading>
      <div className="today-layout">
        <div>
          <section className="glass workspace-panel priority-panel">
            <div className="card-heading">
              <h2>Your three next steps</h2>
              <span className="small muted">Sorted by due date & priority</span>
            </div>
            {top.map((t, i) => (
              <button
                className="top-priority"
                key={t.id}
                onClick={() => setEditTask(t)}
              >
                <span className="step-number">0{i + 1}</span>
                <div>
                  <strong>{t.title}</strong>
                  <p>
                    {data.projects.find((p) => p.id === t.projectId)?.name} ·{" "}
                    {t.minutes} minutes
                  </p>
                </div>
                <ArrowUpRight size={17} />
              </button>
            ))}
          </section>
          {[
            ["On today’s plan", scheduled],
            ["Needs a little attention", overdue],
            ["Already moved forward", complete],
          ].map(([title, tasks]) => (
            <section
              className="glass workspace-panel day-task-section"
              key={title as string}
            >
              <div className="card-heading">
                <h2>{title as string}</h2>
                <span className="count-label">
                  {(tasks as Task[]).length} tasks
                </span>
              </div>
              {(tasks as Task[]).map((t) => (
                <TaskRow key={t.id} task={t} />
              ))}
              {!(tasks as Task[]).length && (
                <p className="empty-state">
                  Nothing here. A little breathing room.
                </p>
              )}
            </section>
          ))}
        </div>
        <aside>
          <section className="glass workspace-panel workload">
            <Focus size={26} />
            <h2>A little room to focus.</h2>
            <p>
              You have {Math.round((minutes / 60) * 10) / 10} hours planned for
              today.
            </p>
            <div className="progress-track">
              <i
                style={{
                  width: `${Math.min(100, (minutes / (data.preferences.capacity * 60)) * 100)}%`,
                }}
              />
            </div>
            <div className="progress-label">
              <span>{minutes} min planned</span>
              <span>{data.preferences.capacity}h capacity</span>
            </div>
            <p className="workload-note">
              {minutes > data.preferences.capacity * 60
                ? "Your plan is a little full. Move a lower-priority task to tomorrow."
                : "Your plan leaves room to breathe. Protect it for what matters."}
            </p>
            <Link className="secondary" href="/planner">
              <CalendarDays size={15} />
              Open planner
            </Link>
          </section>
          <div className="quiet-note">
            “You don’t have to do it all.
            <br />
            Just the next right thing.”
          </div>
        </aside>
      </div>
    </div>
  );
}
export function ProjectsView({ projectId }: { projectId?: string }) {
  const { data, update, setEditTask, notify } = useWorkspace();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All categories");
  const [status, setStatus] = useState("All statuses");
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const router = useRouter();
  const p = data.projects.find((p) => p.id === projectId);
  if (projectId && !p)
    return (
      <div className="empty-page glass">
        <h1>Project not found.</h1>
        <Link className="primary" href="/projects">
          Back to projects
        </Link>
      </div>
    );
  if (p) {
    const tasks = data.tasks.filter((t) => t.projectId === p.id);
    const progress = projectProgress(data.tasks, p.id);
    return (
      <div className="workspace-page">
        <Link href="/projects" className="back-link">
          <ChevronLeft size={14} />
          All projects
        </Link>
        <PageHeading title={p.name} description={p.description}>
          <select
            aria-label="Project status"
            value={p.status}
            onChange={(e) =>
              update((d) => ({
                ...d,
                projects: d.projects.map((x) =>
                  x.id === p.id
                    ? { ...x, status: e.target.value as typeof p.status }
                    : x,
                ),
              }))
            }
          >
            {["Active", "Paused", "Completed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <button
            className="primary"
            onClick={() => {
              setEditTask({ ...newTask(p.id), category: p.category });
            }}
          >
            <Plus size={16} />
            New task
          </button>
        </PageHeading>
        <div className="project-detail-grid">
          <section className="glass workspace-panel">
            <div className="card-heading">
              <h2>Moving the vision forward</h2>
              <strong>{progress}%</strong>
            </div>
            <div className="progress-track">
              <i style={{ width: `${progress}%` }} />
            </div>
            <div className="project-meta">
              <span>Started {dateLabel(p.start)}</span>
              <span>Target {dateLabel(p.target)}</span>
            </div>
            <h3>Milestones</h3>
            {p.milestones.map((m, i) => (
              <label className="milestone" key={m.title}>
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={() =>
                    update((d) => ({
                      ...d,
                      projects: d.projects.map((x) =>
                        x.id === p.id
                          ? {
                              ...x,
                              milestones: x.milestones.map((n, j) =>
                                j === i ? { ...n, done: !n.done } : n,
                              ),
                            }
                          : x,
                      ),
                    }))
                  }
                />
                <span>{m.title}</span>
              </label>
            ))}
            <label className="project-notes">
              Notes
              <textarea
                rows={5}
                value={p.notes}
                onChange={(e) =>
                  update((d) => ({
                    ...d,
                    projects: d.projects.map((x) =>
                      x.id === p.id ? { ...x, notes: e.target.value } : x,
                    ),
                  }))
                }
              />
            </label>
            <small className="muted">
              Notes save automatically in this browser.
            </small>
          </section>
          <section className="glass workspace-panel">
            <div className="card-heading">
              <h2>Project tasks</h2>
              <span>{tasks.length}</span>
            </div>
            {tasks.map((t) => (
              <TaskRow key={t.id} task={t} />
            ))}
            {!tasks.length && (
              <p className="empty-state">
                Your first task is a good place to start.
              </p>
            )}
          </section>
        </div>
      </div>
    );
  }
  const projects = data.projects.filter(
    (p) =>
      p.name.toLowerCase().includes(query.toLowerCase()) &&
      (category === "All categories" || p.category === category) &&
      (status === "All statuses" || p.status === status),
  );
  return (
    <div className="workspace-page">
      <PageHeading
        title="Good things, in the making."
        description="Give your bigger ideas a clear direction."
      >
        <button className="primary" onClick={() => setCreating(!creating)}>
          <Plus size={16} />
          New project
        </button>
      </PageHeading>
      {creating && (
        <form
          className="glass project-create"
          onSubmit={(e) => {
            e.preventDefault();
            const id = crypto.randomUUID();
            update((d) => ({
              ...d,
              projects: [
                ...d.projects,
                {
                  id,
                  workspaceId: "hamid-personal",
                  name: name.trim(),
                  description: "A new idea, ready to take shape.",
                  category: "Development",
                  status: "Active",
                  start: dateKey(),
                  target: shiftDate(dateKey(), 30),
                  notes: "",
                  milestones: [
                    { title: "First meaningful version", done: false },
                  ],
                },
              ],
            }));
            notify("Project created");
            setCreating(false);
            router.push(`/projects/${id}`);
          }}
        >
          <label>
            Project name
            <input
              autoFocus
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="What are you building?"
            />
          </label>
          <button className="primary">Create project</button>
        </form>
      )}
      <div className="toolbar standalone-toolbar">
        <div className="filter-search">
          <Search size={16} />
          <input
            placeholder="Find a project…"
            aria-label="Search projects"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <select
          aria-label="Project category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          {["All categories", ...CATEGORIES].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Filter project status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          {["All statuses", "Active", "Paused", "Completed"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="projects-grid">
        {projects.map((p) => {
          const progress = projectProgress(data.tasks, p.id);
          return (
            <Link
              className="glass project-card"
              key={p.id}
              href={`/projects/${p.id}`}
            >
              <div className="card-heading">
                <Layers size={23} />
                <span className="status-pill">{p.status}</span>
              </div>
              <span className="eyebrow">{p.category}</span>
              <h2>{p.name}</h2>
              <p>{p.description}</p>
              <div className="progress-label">
                <span>Progress</span>
                <strong>{progress}%</strong>
              </div>
              <div className="progress-track">
                <i style={{ width: `${progress}%` }} />
              </div>
              <div className="project-footer">
                <span>Target · {dateLabel(p.target)}</span>
                <ArrowUpRight size={17} />
              </div>
            </Link>
          );
        })}
      </div>
      {!projects.length && (
        <p className="glass empty-state">No projects match these filters.</p>
      )}
    </div>
  );
}
export function PlannerView() {
  const { data, now, setEditTask } = useWorkspace();
  const today = dateKey(now);
  const [anchor, setAnchor] = useState(today);
  const [view, setView] = useState("Week");
  const date = new Date(anchor + "T12:00:00Z");
  const weekStart =
    data.preferences.weekStart === "Monday"
      ? (date.getUTCDay() + 6) % 7
      : date.getUTCDay();
  const first =
    view === "Month"
      ? anchor.slice(0, 8) + "01"
      : view === "Week"
        ? shiftDate(anchor, -weekStart)
        : anchor;
  const count =
    view === "Month"
      ? new Date(date.getUTCFullYear(), date.getUTCMonth() + 1, 0).getUTCDate()
      : view === "Week"
        ? 7
        : 1;
  const days = Array.from({ length: count }, (_, i) => shiftDate(first, i));
  const move = (direction: number) => {
    if (view === "Month") {
      const d = new Date(anchor + "T12:00:00Z");
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() + direction);
      setAnchor(d.toISOString().slice(0, 10));
    } else setAnchor(shiftDate(anchor, direction * (view === "Week" ? 7 : 1)));
  };
  return (
    <div className="workspace-page">
      <PageHeading
        title="Make space for what’s next."
        description="A thoughtful plan leaves room for life."
      >
        <button className="primary" onClick={() => setEditTask("new")}>
          <Plus size={16} />
          Plan a task
        </button>
      </PageHeading>
      <section className="glass workspace-panel">
        <div className="planner-toolbar">
          <div>
            <h2>{dateLabel(anchor, { month: "long", year: "numeric" })}</h2>
            <button
              className="icon-button"
              aria-label="Previous period"
              onClick={() => move(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Next period"
              onClick={() => move(1)}
            >
              <ChevronRight size={18} />
            </button>
            <button className="secondary" onClick={() => setAnchor(today)}>
              Today
            </button>
          </div>
          <div className="tabs">
            {["Day", "Week", "Month"].map((v) => (
              <button
                key={v}
                aria-pressed={view === v}
                onClick={() => setView(v)}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className={`calendar calendar-${view.toLowerCase()}`}>
          {view === "Month" &&
            Array.from(
              {
                length:
                  data.preferences.weekStart === "Monday"
                    ? (new Date(first + "T12:00:00Z").getUTCDay() + 6) % 7
                    : new Date(first + "T12:00:00Z").getUTCDay(),
              },
              (_, i) => <div className="calendar-blank" key={`blank-${i}`} />,
            )}
          {days.map((day) => (
            <section
              className={`calendar-day ${day === today ? "is-today" : ""}`}
              key={day}
            >
              <div className="calendar-date">
                <span>{dateLabel(day, { weekday: "short" })}</span>
                <strong>{Number(day.slice(-2))}</strong>
              </div>
              {data.tasks
                .filter((t) => t.due === day)
                .map((t) => (
                  <button
                    className={`calendar-task ${t.status === "Done" ? "is-done" : ""}`}
                    key={t.id}
                    onClick={() => setEditTask(t)}
                  >
                    <span>
                      {t.status === "Done" ? (
                        <Check size={12} />
                      ) : (
                        <span className="task-dot" />
                      )}
                      {t.title}
                    </span>
                    <small>
                      {t.minutes} min · {t.priority}
                    </small>
                  </button>
                ))}
              {!data.tasks.some((t) => t.due === day) && (
                <span className="calendar-free">Room to breathe</span>
              )}
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
export function AnalyticsView() {
  const { data, now } = useWorkspace();
  const today = dateKey(now);
  const [range, setRange] = useState("week");
  const start =
    range === "week"
      ? weeklyData([], today)[0].date
      : range === "month"
        ? today.slice(0, 8) + "01"
        : "0000-00-00";
  const tasks = data.tasks.filter((t) => {
    const relevantDate =
      t.status === "Done" && t.completedAt
        ? dateKey(new Date(t.completedAt))
        : t.due;
    return relevantDate >= start && relevantDate <= today;
  });
  const completed = tasks.filter((t) => t.status === "Done").length;
  const sessions = data.sessions.filter(
    (s) => s.date >= start && s.date <= today,
  );
  const hours = sessions.reduce((a, s) => a + s.minutes, 0) / 60;
  return (
    <div className="workspace-page">
      <PageHeading
        title="Look how far you’ve come."
        description="A clear picture of your effort, one day at a time."
      >
        <select
          aria-label="Analytics period"
          value={range}
          onChange={(e) => setRange(e.target.value)}
        >
          <option value="week">This week</option>
          <option value="month">This month</option>
          <option value="all">All time</option>
        </select>
      </PageHeading>
      <div className="glass analytics-metrics">
        {[
          ["Tasks completed", completed],
          [
            "Completion rate",
            `${tasks.length ? Math.round((completed / tasks.length) * 100) : 0}%`,
          ],
          [
            "Active projects",
            data.projects.filter((p) => p.status === "Active").length,
          ],
          ["Focus hours", hours.toFixed(1)],
          [
            "Overdue tasks",
            tasks.filter((t) => t.status !== "Done" && t.due < today).length,
          ],
        ].map(([label, value]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <div className="analytics-grid">
        <section className="glass workspace-panel">
          <div className="card-heading">
            <h2>This week’s output</h2>
            <CheckCheck size={18} />
          </div>
          <MomentumChart tasks={tasks} today={today} />
        </section>
        <section className="glass workspace-panel">
          <div className="card-heading">
            <h2>Work distribution</h2>
            <Layers size={18} />
          </div>
          <DistributionChart tasks={tasks} />
        </section>
        <section className="glass workspace-panel">
          <div className="card-heading">
            <h2>This week’s completion trend</h2>
          </div>
          <TrendChart tasks={tasks} today={today} />
        </section>
        <section className="glass workspace-panel">
          <div className="card-heading">
            <h2>Project progress · all time</h2>
          </div>
          {data.projects.map((p) => (
            <div className="project-progress-row" key={p.id}>
              <div className="progress-label">
                <Link href={`/projects/${p.id}`}>{p.name}</Link>
                <span>{projectProgress(data.tasks, p.id)}%</span>
              </div>
              <div className="progress-track">
                <i style={{ width: `${projectProgress(data.tasks, p.id)}%` }} />
              </div>
            </div>
          ))}
        </section>
        <section className="glass workspace-panel focus-history">
          <div className="card-heading">
            <h2>Time well spent</h2>
            <Clock3 size={18} />
          </div>
          {sessions.map((s) => (
            <div key={s.id}>
              <span>{dateLabel(s.date)}</span>
              <span className="focus-history-bar">
                <i
                  style={{
                    width: `${(s.minutes / Math.max(...sessions.map((x) => x.minutes))) * 100}%`,
                  }}
                />
              </span>
              <strong>{s.minutes} min</strong>
            </div>
          ))}
          {!sessions.length && (
            <p className="empty-state">No focus sessions in this period.</p>
          )}
        </section>
      </div>
    </div>
  );
}
export function GoalsView() {
  const { data, update, notify } = useWorkspace();
  return (
    <div className="workspace-page">
      <PageHeading
        title="Keep the bigger picture close."
        description="Small, consistent steps toward the things that matter."
      />
      <div className="goals-grid">
        {data.goals.map((g) => (
          <section className="glass goal-card" key={g.id}>
            <div className="card-heading">
              <Flag size={23} />
              <span className="eyebrow">{g.category}</span>
            </div>
            <h2>{g.name}</h2>
            <p>{g.description}</p>
            <div className="goal-number">
              {g.current}
              <span>
                {" "}
                / {g.target} {g.unit}
              </span>
            </div>
            <div className="progress-track">
              <i
                style={{
                  width: `${Math.min(100, (g.current / g.target) * 100)}%`,
                }}
              />
            </div>
            <div className="progress-label">
              <span>
                {Math.round((g.current / g.target) * 100)}% of the way
              </span>
              <span>{g.current >= g.target ? "Complete" : "In progress"}</span>
            </div>
            <form
              className="goal-update"
              onSubmit={(e) => {
                e.preventDefault();
                const value = Number(
                  new FormData(e.currentTarget).get("progress"),
                );
                update((d) => ({
                  ...d,
                  goals: d.goals.map((x) =>
                    x.id === g.id ? { ...x, current: value } : x,
                  ),
                }));
                notify("Goal progress updated");
              }}
            >
              <label>
                Update progress
                <input
                  type="number"
                  name="progress"
                  aria-label={`${g.name} progress`}
                  defaultValue={g.current}
                  min={0}
                  max={100000}
                  required
                />
              </label>
              <button className="secondary">Save</button>
            </form>
            <small className="muted">
              Your target · {dateLabel(g.deadline)}
            </small>
          </section>
        ))}
      </div>
      <div className="quiet-note">
        The direction matters more than the speed.
      </div>
    </div>
  );
}
export function ActivityView() {
  const { data, now } = useWorkspace();
  return (
    <div className="workspace-page">
      <PageHeading
        title="Your quiet momentum."
        description="A history of the small steps that add up."
      />
      <section className="glass workspace-panel activity-full">
        {data.activity.map((a) => (
          <div className="activity-row" key={a.id}>
            <span className="activity-icon">
              {a.kind === "task" ? (
                <Check size={16} />
              ) : a.kind === "focus" ? (
                <Focus size={16} />
              ) : (
                <Layers size={16} />
              )}
            </span>
            <div>
              <strong>{a.text}</strong>
              <small>
                {new Intl.DateTimeFormat("en-US", {
                  timeZone: "Asia/Karachi",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(a.at))}
              </small>
            </div>
            <time>{relativeTime(a.at, now.getTime())}</time>
          </div>
        ))}
      </section>
    </div>
  );
}
