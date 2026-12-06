"use client";
import { useState } from "react";
import { Repeat2, Pause, Play, ChevronDown } from "lucide-react";
import { dateKey, dateLabel } from "@/lib/domain";
import {
  defaultRecurrence,
  recurrencePreview,
  recurrenceSchema,
  type RecurrenceConfig,
  type RecurrenceRule,
} from "@/lib/recurrence";
import { useWorkspace } from "./provider";

// Weekday controls / live schedule summary adapted from redrob-ui SchedulePicker (MIT).
// Copyright (c) 2026 Janghoon Lee (Redrob) and contributors.
// https://21st.dev/r/redrob-labs/schedule-picker
export function RecurrenceBuilder({
  value: c,
  onChange,
}: {
  value: RecurrenceConfig;
  onChange: (c: RecurrenceConfig) => void;
}) {
  const set = (patch: Partial<RecurrenceConfig>) =>
    onChange({ ...c, ...patch });
  const parsed = recurrenceSchema.safeParse(c),
    preview = parsed.success ? recurrencePreview(c, c.startsOn, 3) : [];
  return (
    <div className="recurrence-builder">
      <div className="form-grid">
        <label>
          Repeats
          <select
            value={c.frequency}
            onChange={(e) =>
              set({
                frequency: e.target.value as RecurrenceConfig["frequency"],
                interval: 1,
              })
            }
          >
            {["daily", "weekly", "monthly", "yearly"].map((f) => (
              <option key={f} value={f}>
                {f[0].toUpperCase() + f.slice(1)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Every ·{" "}
          {c.frequency === "daily"
            ? "days"
            : c.frequency === "weekly"
              ? "weeks"
              : c.frequency === "monthly"
                ? "months"
                : "years"}
          <input
            type="number"
            min={1}
            max={
              { daily: 365, weekly: 52, monthly: 12, yearly: 4 }[c.frequency]
            }
            value={c.interval}
            onChange={(e) => set({ interval: Number(e.target.value) })}
          />
        </label>
      </div>
      {c.frequency === "weekly" && (
        <div
          className="weekday-controls"
          role="group"
          aria-label="Repeat weekdays"
        >
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={c.weekdays.includes(d)}
              onClick={() =>
                set({
                  weekdays: c.weekdays.includes(d)
                    ? c.weekdays.filter((v) => v !== d)
                    : [...c.weekdays, d],
                })
              }
            >
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]}
            </button>
          ))}
          <button
            type="button"
            onClick={() => set({ weekdays: [1, 2, 3, 4, 5] })}
          >
            Weekdays
          </button>
        </div>
      )}
      {["monthly", "yearly"].includes(c.frequency) && (
        <div className="form-grid">
          <label>
            Day of month
            <select
              value={c.monthDay}
              onChange={(e) => set({ monthDay: Number(e.target.value) })}
            >
              <option value={-1}>Last day</option>
              {Array.from({ length: 31 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Short months
            <select
              value={c.monthPolicy}
              onChange={(e) =>
                set({
                  monthPolicy: e.target
                    .value as RecurrenceConfig["monthPolicy"],
                })
              }
            >
              <option value="last_day">Use last available day</option>
              <option value="skip">Skip unavailable date</option>
            </select>
          </label>
          {c.frequency === "yearly" && (
            <label>
              Month
              <select
                value={c.yearMonth}
                onChange={(e) => set({ yearMonth: Number(e.target.value) })}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {new Intl.DateTimeFormat("en", {
                      month: "long",
                      timeZone: "UTC",
                    }).format(new Date(Date.UTC(2026, i, 1)))}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}
      <div className="form-grid">
        <label>
          Start date
          <input
            required
            type="date"
            value={c.startsOn}
            onChange={(e) => set({ startsOn: e.target.value })}
          />
        </label>
        <label>
          Time
          <input
            required
            type="time"
            value={c.time}
            onChange={(e) => set({ time: e.target.value })}
          />
        </label>
        <label>
          Timezone
          <input
            required
            list="recurrence-zones"
            value={c.timezone}
            onChange={(e) => set({ timezone: e.target.value })}
          />
          <datalist id="recurrence-zones">
            {[
              "Asia/Karachi",
              "Asia/Dubai",
              "Europe/London",
              "Europe/Berlin",
              "America/New_York",
              "America/Los_Angeles",
            ].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </datalist>
        </label>
        <label>
          End date · optional
          <input
            type="date"
            min={c.startsOn}
            value={c.endsOn ?? ""}
            onChange={(e) => set({ endsOn: e.target.value || undefined })}
          />
        </label>
        <label>
          Stop after · optional
          <input
            type="number"
            min={1}
            max={10000}
            value={c.maxOccurrences ?? ""}
            onChange={(e) =>
              set({
                maxOccurrences: e.target.value
                  ? Number(e.target.value)
                  : undefined,
              })
            }
          />
        </label>
        <label>
          Catch up missed days
          <input
            type="number"
            min={0}
            max={30}
            value={c.catchUpDays}
            onChange={(e) => set({ catchUpDays: Number(e.target.value) })}
          />
        </label>
      </div>
      <p className="schedule-summary" aria-live="polite">
        {!parsed.success
          ? parsed.error.issues[0].message
          : preview.length
            ? `Next dates: ${preview.map((x) => dateLabel(x.key)).join(" · ")} at ${c.time} (${c.timezone}).`
            : "No matching date within this schedule."}
      </p>
      <small>
        Each occurrence is an independent task. Missed work is limited to the
        catch-up window. DST gaps move forward; repeated times use the later
        occurrence.
      </small>
    </div>
  );
}
function RuleControls({ rule: r }: { rule: RecurrenceRule }) {
  const { intelligenceCommand, busy, now, error } = useWorkspace();
  const [editing, setEditing] = useState(false),
    [config, setConfig] = useState(() => ({
      ...r.config,
      startsOn:
        dateKey(now) > r.config.startsOn ? dateKey(now) : r.config.startsOn,
    })),
    [title, setTitle] = useState(r.template.title),
    [stop, setStop] = useState(false),
    [date, setDate] = useState(r.next_date ?? dateKey(now));
  const command = (action: string) =>
    intelligenceCommand("recurrence", { action, id: r.id });
  return (
    <article className="routine-row">
      <div className="routine-heading">
        <Repeat2 size={17} />
        <div>
          <strong>{r.template.title}</strong>
          <small>
            {r.config.frequency} · {r.config.time} {r.config.timezone} ·{" "}
            {r.archived_at ? "Stopped" : r.enabled ? "Active" : "Paused"} ·{" "}
            {r.generated_count} generated
          </small>
        </div>
        <button
          className="icon-button"
          aria-label={`Edit schedule ${r.template.title}`}
          onClick={() => setEditing(!editing)}
        >
          <ChevronDown size={17} />
        </button>
      </div>
      {r.last_error && (
        <p role="alert">
          Generation paused after a database error. Review this schedule, then
          resume.
        </p>
      )}
      {!r.archived_at && (
        <div className="routine-actions">
          <button
            disabled={busy}
            onClick={() => void command(r.enabled ? "pause" : "resume")}
          >
            {r.enabled ? <Pause size={14} /> : <Play size={14} />}{" "}
            {r.enabled ? "Pause" : "Resume"}
          </button>
          <button onClick={() => setStop(!stop)}>Stop series…</button>
          {stop && (
            <button disabled={busy} onClick={() => void command("stop")}>
              Confirm stop future tasks
            </button>
          )}
        </div>
      )}
      {editing && !r.archived_at && (
        <form
          className="task-form routine-edit"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!recurrenceSchema.safeParse(config).success) return;
            const ok = await intelligenceCommand("recurrence", {
              action: "replace_future",
              id: r.id,
              replacementId: crypto.randomUUID(),
              projectId: r.project_id ?? "",
              config,
              template: { ...r.template, title },
            });
            if (ok) setEditing(false);
          }}
        >
          <p>
            Edit this and future occurrences. Untouched pending tasks are
            replaced on the next background check. Completed or individually
            edited tasks stay intact.
          </p>
          <label>
            Future task title
            <input
              required
              maxLength={180}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <RecurrenceBuilder value={config} onChange={setConfig} />
          <button
            className="primary"
            disabled={busy || !recurrenceSchema.safeParse(config).success}
          >
            Save future schedule
          </button>
          <div className="form-grid">
            <label>
              Skip an occurrence
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
            <button
              type="button"
              disabled={busy || !date}
              onClick={() =>
                void intelligenceCommand("recurrence", {
                  action: "exception",
                  id: r.id,
                  date,
                  kind: "skip",
                })
              }
            >
              Skip selected date
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </article>
  );
}
export function RecurrencePanel() {
  const { data, setEditTask } = useWorkspace(),
    rules = data.intelligence?.rules ?? [];
  return (
    <details className="glass workspace-panel recurrence-panel">
      <summary>
        <Repeat2 size={17} /> Recurring tasks{" "}
        <span>
          {rules.filter((r) => r.enabled && !r.archived_at).length} active
        </span>
      </summary>
      <div className="recurrence-content">
        <p>Reliable routines, with a separate task for every occurrence.</p>
        <button onClick={() => setEditTask("new")}>New recurring task</button>
        {!rules.length && (
          <p className="empty-state">
            No schedules yet. Choose “Recurring schedule” when creating a task.
          </p>
        )}
        {rules.map((r) => (
          <RuleControls key={`${r.id}:${r.updated_at}`} rule={r} />
        ))}
      </div>
    </details>
  );
}
export { defaultRecurrence };
