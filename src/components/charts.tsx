"use client";
import { useId, useMemo, useSyncExternalStore } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from "recharts";
import {
  Task,
  FocusSession,
  weeklyData,
  shiftDate,
  dateLabel,
} from "@/lib/domain";
import { useWorkspace } from "./provider";
const motionQuery = "(prefers-reduced-motion: reduce)";
function subscribeMotion(callback: () => void) {
  const media = window.matchMedia(motionQuery);
  media.addEventListener("change", callback);
  return () => media.removeEventListener("change", callback);
}
export function useChartAnimation() {
  const { data } = useWorkspace();
  const reduced = useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia(motionQuery).matches,
    () => true,
  );
  return !reduced && !data.preferences.reducedMotion;
}
const tooltipStyle = {
  background: "#102b38",
  border: "1px solid #466b7d",
  borderRadius: 10,
  color: "#edf6fa",
  fontSize: 12,
};
export function MomentumChart({
  tasks,
  today,
  offset = 0,
}: {
  tasks: Task[];
  today: string;
  offset?: number;
}) {
  const animate = useChartAnimation(),
    id = useId().replace(/:/g, "");
  const values = useMemo(
    () => weeklyData(tasks, today, offset),
    [tasks, today, offset],
  );
  const maximum =
    Math.ceil(
      Math.max(12, ...values.flatMap((v) => [v.completed, v.planned])) / 6,
    ) * 6;
  return (
    <div
      className="bar-chart"
      role="img"
      aria-label={values
        .map((x) => `${x.name}: ${x.completed} completed, ${x.planned} planned`)
        .join(", ")}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={values}
          maxBarSize={16}
          barGap={2}
          margin={{ top: 8, right: 1, left: -28, bottom: 0 }}
        >
          <defs>
            <linearGradient id={`${id}-completed`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#83edff" />
              <stop offset="1" stopColor="#1e9bd5" />
            </linearGradient>
            <linearGradient id={`${id}-planned`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#83acc0" stopOpacity=".58" />
              <stop offset="1" stopColor="#355a70" stopOpacity=".72" />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#aacfe725" />
          <XAxis
            dataKey="name"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#e7f2f7", fontSize: 12 }}
            tickMargin={10}
          />
          <YAxis
            allowDecimals={false}
            domain={[0, maximum]}
            tickCount={7}
            ticks={Array.from({ length: 7 }, (_, i) => (i * maximum) / 6)}
            interval="preserveStartEnd"
            minTickGap={6}
            axisLine={false}
            tickLine={false}
            tick={{ fill: "#d4e5ed", fontSize: 12 }}
          />
          <Tooltip cursor={{ fill: "#b1dded08" }} contentStyle={tooltipStyle} />
          <Bar
            name="Completed"
            dataKey="completed"
            fill={`url(#${id}-completed)`}
            stroke="#8fefff"
            strokeWidth={0.6}
            radius={[4, 4, 0, 0]}
            isAnimationActive={animate}
            animationDuration={950}
          />
          <Bar
            name="Planned"
            dataKey="planned"
            fill={`url(#${id}-planned)`}
            stroke="#90b6c655"
            strokeWidth={0.6}
            radius={[4, 4, 0, 0]}
            isAnimationActive={animate}
            animationDuration={950}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
const palette = [
  { name: "Development", fill: "#2ba8ed" },
  { name: "Design", fill: "#a185ee" },
  { name: "Planning", fill: "#56b9a8" },
  { name: "Client work", fill: "#ebc36b" },
  { name: "Outreach", fill: "#df8fb6" },
  { name: "Others", fill: "#69d6dc" },
];
function sector(start: number, end: number) {
  const point = (r: number, a: number) =>
    `${110 + r * Math.cos(a)},${110 + r * Math.sin(a)}`;
  const large = end - start > Math.PI ? 1 : 0;
  return `M${point(97, start)} A97,97 0 ${large} 1 ${point(97, end)} L${point(73, end)} A73,73 0 ${large} 0 ${point(73, start)} Z`;
}
export function DistributionChart({ tasks }: { tasks: Task[] }) {
  const values = palette.map((p) => ({
    ...p,
    value: tasks
      .filter((t) => t.category === p.name)
      .reduce((s, t) => s + t.minutes, 0),
  }));
  const total = values.reduce((s, v) => s + v.value, 0);
  const slices = values.filter((v) => v.value > 0);
  return (
    <div className="distribution-body">
      <div className="distribution-donut">
        <svg
          viewBox="0 0 220 220"
          role="img"
          aria-label={`Estimated work: ${values.map((v) => `${v.name} ${v.value} minutes`).join(", ")}`}
        >
          <circle
            cx="110"
            cy="110"
            r="85"
            stroke="#345665"
            strokeWidth="24"
            fill="none"
          />
          {slices.map((v, index) => {
            const start =
              -Math.PI / 2 +
              (slices
                .slice(0, index)
                .reduce((sum, slice) => sum + slice.value, 0) /
                total) *
                Math.PI *
                2;
            const angle = start + (v.value / total) * Math.PI * 2;
            const gap = Math.min(0.012, (angle - start) / 4);
            return (
              <path
                key={v.name}
                d={sector(start + gap, angle - gap)}
                fill={v.fill}
                stroke="#153746"
                strokeWidth="1.4"
              >
                <title>
                  {v.name}: {Math.round((v.value / total) * 100)}%
                </title>
              </path>
            );
          })}
        </svg>
        <div className="donut-center">
          <strong>{Number((total / 60).toFixed(1))}h</strong>
          <span>Planned work</span>
        </div>
      </div>
      <div className="chart-legend">
        {values.map((v) => (
          <div key={v.name}>
            <span>
              <i style={{ background: v.fill }} />
              {v.name === "Client work" ? "Client Work" : v.name}
            </span>
            <strong>{total ? Math.round((v.value / total) * 100) : 0}%</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
export function ProgressRing({
  value,
  compact = false,
}: {
  value: number;
  compact?: boolean;
}) {
  return (
    <div
      className={`progress-ring ${compact ? "ring-compact" : ""}`}
      role="img"
      aria-label={`${value}% complete`}
    >
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke="#7cacc129"
          strokeWidth="8"
        />
        <circle
          cx="50"
          cy="50"
          r="42"
          fill="none"
          stroke={compact ? "#6fe1f4" : "#43c3f4"}
          strokeWidth="8"
          strokeLinecap="round"
          pathLength="100"
          strokeDasharray={`${Math.min(100, Math.max(0, value))} 100`}
          transform="rotate(-90 50 50)"
        />
      </svg>
      {!compact && <strong>{value}%</strong>}
    </div>
  );
}
export function DayFlow({
  sessions,
  today,
}: {
  sessions: FocusSession[];
  today: string;
}) {
  const animate = useChartAnimation();
  const id = useId().replace(/:/g, "");
  const values = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const date = shiftDate(today, i - 6);
        return {
          name: dateLabel(date),
          minutes: sessions
            .filter((s) => s.date === date)
            .reduce((sum, s) => sum + s.minutes, 0),
        };
      }),
    [sessions, today],
  );
  return (
    <div
      className="day-flow"
      role="img"
      aria-label="Focus minutes over the last seven days"
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={values}
          margin={{ top: 5, bottom: 0, left: 0, right: 0 }}
        >
          <defs>
            <linearGradient id={`${id}-flow`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#54d5f1" stopOpacity=".4" />
              <stop offset="1" stopColor="#54d5f1" stopOpacity=".02" />
            </linearGradient>
          </defs>
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={{ color: "#d4eaf4" }}
          />
          <Area
            name="Focus minutes"
            type="monotone"
            dataKey="minutes"
            stroke="#72e2f5"
            strokeWidth={2}
            fill={`url(#${id}-flow)`}
            isAnimationActive={animate}
            animationDuration={1000}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function TrendChart({ tasks, today }: { tasks: Task[]; today: string }) {
  const animate = useChartAnimation(),
    id = useId().replace(/:/g, "");
  const values = useMemo(() => weeklyData(tasks, today), [tasks, today]);
  return (
    <div className="trend-chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={values}
          margin={{ left: -25, right: 15, top: 15, bottom: 0 }}
        >
          <defs>
            <linearGradient id={`${id}-trend`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#65deff" stopOpacity={0.3} />
              <stop offset="1" stopColor="#65deff" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="#aacfe715" />
          <XAxis
            dataKey="name"
            stroke="#a7bdca"
            axisLine={false}
            tickLine={false}
            fontSize={12}
          />
          <YAxis
            allowDecimals={false}
            stroke="#a7bdca"
            axisLine={false}
            tickLine={false}
            fontSize={12}
          />
          <Tooltip contentStyle={tooltipStyle} />
          <Area
            isAnimationActive={animate}
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#65deff"
            strokeWidth={2}
            fill={`url(#${id}-trend)`}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
