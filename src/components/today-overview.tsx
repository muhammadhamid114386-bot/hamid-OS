"use client";
import Link from "next/link";
import { useId, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  CircleCheck,
  Focus,
  Layers,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useWorkspace } from "./provider";
import { useChartAnimation } from "./charts";
import {
  dateKey,
  dateLabel,
  hourInIslamabad,
  shiftDate,
  Task,
} from "@/lib/domain";

type Window = "Today" | "Week" | "Month";
function Sparkline({ values, id }: { values: number[]; id: string }) {
  const maximum = Math.max(1, ...values);
  const points = values.map(
    (value, index) =>
      `${(index * 100) / Math.max(1, values.length - 1)},${25 - (value / maximum) * 21}`,
  );
  return (
    <svg
      className="metric-spark"
      viewBox="0 0 100 28"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".38" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`M0 28 L${points.join(" L")} L100 28 Z`} fill={`url(#${id})`} />
      <polyline
        points={points.join(" ")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function TodayOverview({ featured }: { featured?: Task }) {
  const { data, now, setEditTask } = useWorkspace(),
    id = useId().replace(/:/g, ""),
    animate = useChartAnimation();
  const [window, setWindow] = useState<Window>("Today");
  const today = dateKey(now),
    todayTasks = data.tasks.filter((task) => task.due === today);
  const done = todayTasks.filter((task) => task.status === "Done").length;
  const inProgress = todayTasks.filter(
    (task) => task.status === "In progress",
  ).length;
  const pending = todayTasks.length - done - inProgress;
  const percent = todayTasks.length
    ? Math.round((done / todayTasks.length) * 100)
    : 0;
  const focus = data.sessions
    .filter((session) => session.date === today)
    .reduce((sum, session) => sum + session.minutes, 0);
  const history = Array.from({ length: 7 }, (_, i) => {
    const day = shiftDate(today, i - 6),
      tasks = data.tasks.filter((task) => task.due === day),
      complete = tasks.filter((task) => task.status === "Done").length;
    return {
      complete,
      focus: data.sessions
        .filter((session) => session.date === day)
        .reduce((sum, session) => sum + session.minutes, 0),
      percent: tasks.length ? Math.round((complete / tasks.length) * 100) : 0,
    };
  });
  const values =
    window === "Today"
      ? Array.from({ length: 7 }, (_, i) => {
          const hour = 8 + i * 2;
          const complete = todayTasks.filter(
            (task) =>
              task.status === "Done" &&
              task.completedAt &&
              new Date(task.completedAt).getTime() <=
                new Date(
                  `${today}T${String(hour).padStart(2, "0")}:00:00+05:00`,
                ).getTime(),
          ).length;
          return {
            name: `${hour > 12 ? hour - 12 : hour}${hour >= 12 ? "p" : "a"}`,
            full: `${hour > 12 ? hour - 12 : hour} ${hour >= 12 ? "PM" : "AM"}`,
            percent:
              hour <= hourInIslamabad(now)
                ? todayTasks.length
                  ? Math.round((complete / todayTasks.length) * 100)
                  : 0
                : null,
          };
        })
      : Array.from({ length: window === "Week" ? 7 : 6 }, (_, i) => {
          const size = window === "Week" ? 1 : 5,
            last = shiftDate(today, -(window === "Week" ? 6 - i : (5 - i) * 5)),
            first = shiftDate(last, -(size - 1));
          const tasks = data.tasks.filter(
              (task) => task.due >= first && task.due <= last,
            ),
            complete = tasks.filter((task) => task.status === "Done").length;
          return {
            name: dateLabel(
              last,
              window === "Week"
                ? { weekday: "short" }
                : { month: "short", day: "numeric" },
            ),
            full:
              size === 1
                ? dateLabel(last)
                : `${dateLabel(first)} – ${dateLabel(last)}`,
            percent: tasks.length
              ? Math.round((complete / tasks.length) * 100)
              : 0,
          };
        });
  const breakdown = [
    { name: "Completed", count: done, className: "completed" },
    { name: "In progress", count: inProgress, className: "in-progress" },
    { name: "Pending", count: pending, className: "pending" },
  ];
  return (
    <section className="glass day-card polished-overview">
      <div className="card-heading overview-heading">
        <div className="card-title-icon">
          <span className="gloss-icon">
            <CalendarDays size={21} />
          </span>
          <div>
            <h2>Today Overview</h2>
            <p>Your daily progress at a glance.</p>
          </div>
        </div>
        <Link
          href="/today"
          className="icon-button gloss-action"
          aria-label="Open My Day"
        >
          <ArrowUpRight size={22} />
        </Link>
      </div>
      <time className="overview-date" dateTime={today}>
        <CalendarDays size={12} />
        {dateLabel(today, { weekday: "short", month: "short", day: "numeric" })}
      </time>
      <div className="overview-metrics">
        <div className="overview-metric metric-tasks">
          <span className="metric-symbol">
            <CircleCheck size={21} />
          </span>
          <span className="metric-label">Tasks Done</span>
          <strong>
            {done}
            <small> / {todayTasks.length}</small>
          </strong>
          <span className="metric-note">
            {todayTasks.length - done} remaining
          </span>
          <Sparkline
            values={history.map((day) => day.complete)}
            id={`${id}-tasks`}
          />
        </div>
        <div className="overview-metric metric-focus">
          <span className="metric-symbol">
            <Focus size={21} />
          </span>
          <span className="metric-label">Focus Time</span>
          <strong>
            {Math.floor(focus / 60)}h {focus % 60}m
          </strong>
          <span className="metric-note">Logged today</span>
          <Sparkline
            values={history.map((day) => day.focus)}
            id={`${id}-focus`}
          />
        </div>
        <div className="overview-metric metric-productivity">
          <span className="metric-symbol">
            <Zap size={21} />
          </span>
          <span className="metric-label">Productivity</span>
          <strong>{percent}%</strong>
          <span className="metric-note">Of tasks due</span>
          <Sparkline
            values={history.map((day) => day.percent)}
            id={`${id}-productivity`}
          />
        </div>
      </div>
      <div className="productivity-panel">
        <div className="flow-heading">
          <div>
            <h3>
              <ChartNoAxesColumnIncreasing size={16} />
              Productivity Flow
            </h3>
            <p>
              {window === "Today"
                ? "Task completion through the day"
                : window === "Week"
                  ? "Daily completion · last 7 days"
                  : "Completion in 5-day periods"}
            </p>
          </div>
          <div
            className="flow-tabs"
            role="group"
            aria-label="Productivity period"
          >
            {(["Today", "Week", "Month"] as const).map((period) => (
              <button
                key={period}
                aria-pressed={window === period}
                onClick={() => setWindow(period)}
              >
                {period}
              </button>
            ))}
          </div>
        </div>
        <div className="flow-body">
          <div
            className="productivity-chart"
            role="img"
            aria-label={`${window} task completion: ${values
              .filter((v) => v.percent !== null)
              .map((v) => `${v.full} ${v.percent}%`)
              .join(", ")}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={values}
                margin={{ top: 8, right: 8, left: -25, bottom: 0 }}
              >
                <defs>
                  <linearGradient id={`${id}-flow`} x2="0" y2="1">
                    <stop stopColor="#35e5f5" stopOpacity=".36" />
                    <stop offset="1" stopColor="#35e5f5" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#8bd9ec12" />
                <XAxis
                  height={22}
                  dataKey="name"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#abd4e3", fontSize: 10, fontWeight: 600 }}
                  interval="preserveStartEnd"
                  minTickGap={10}
                />
                <YAxis
                  allowDataOverflow
                  minTickGap={2}
                  domain={[0, 100]}
                  ticks={[0, 50, 100]}
                  unit="%"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#abd4e3", fontSize: 9, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    background: "#0a2633",
                    border: "1px solid #3a6878",
                    borderRadius: 10,
                    fontSize: 12,
                  }}
                  formatter={(value) => [`${value}%`, "Completed"]}
                  labelFormatter={(_, payload) =>
                    payload[0]?.payload.full ?? ""
                  }
                />
                <Area
                  name="Completed"
                  dataKey="percent"
                  type="monotone"
                  stroke="#4ce2f6"
                  strokeWidth={2.4}
                  fill={`url(#${id}-flow)`}
                  dot={{ r: 3, fill: "#70f1fb", strokeWidth: 0 }}
                  activeDot={{ r: 5, stroke: "#ddfcff", strokeWidth: 2 }}
                  isAnimationActive={animate}
                  animationDuration={700}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div
            className="productivity-ring"
            role="img"
            aria-label={`${percent}% of today's tasks completed`}
          >
            <svg viewBox="0 0 110 110" aria-hidden="true">
              <defs>
                <linearGradient id={`${id}-ring`} x2="1" y2="1">
                  <stop stopColor="#4af0eb" />
                  <stop offset="1" stopColor="#329bff" />
                </linearGradient>
              </defs>
              <circle
                cx="55"
                cy="55"
                r="45"
                fill="none"
                stroke="#204652"
                strokeWidth="10"
              />
              <circle
                cx="55"
                cy="55"
                r="45"
                fill="none"
                stroke={`url(#${id}-ring)`}
                strokeWidth="10"
                strokeLinecap="round"
                pathLength="100"
                strokeDasharray={`${percent} 100`}
                transform="rotate(-90 55 55)"
              />
            </svg>
            <div>
              <strong>{percent}%</strong>
              <span>Today</span>
            </div>
          </div>
        </div>
      </div>
      <div className="overview-bottom">
        <div className="task-breakdown">
          <h3>
            <Layers size={16} />
            Task Breakdown
          </h3>
          <div
            className="breakdown-track"
            role="img"
            aria-label={breakdown
              .map((part) => `${part.name}: ${part.count}`)
              .join(", ")}
          >
            {breakdown.map((part) => (
              <span
                key={part.name}
                className={part.className}
                style={{
                  width: `${todayTasks.length ? (part.count / todayTasks.length) * 100 : 0}%`,
                }}
              />
            ))}
          </div>
          <div className="breakdown-key">
            {breakdown.map((part) => (
              <span key={part.name}>
                <i className={part.className} />
                {part.name}
                <b>{part.count}</b>
              </span>
            ))}
          </div>
        </div>
        {featured && (
          <button className="today-focus" onClick={() => setEditTask(featured)}>
            <span className="gloss-icon">
              <Focus size={22} />
            </span>
            <span>
              <small>Today&apos;s Focus</small>
              <strong>{featured.title}</strong>
            </span>
            <ArrowRight size={20} />
          </button>
        )}
      </div>
    </section>
  );
}
