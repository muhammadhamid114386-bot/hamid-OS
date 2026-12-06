"use client";
import { useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import {
  CalendarClock,
  LockKeyhole,
  Unlock,
  ArrowRight,
  Trash2,
} from "lucide-react";
import { useWorkspace } from "./provider";
import { dateKey, shiftDate } from "@/lib/domain";
import {
  buildPlan,
  validatePlan,
  planningSettings,
  planningSettingsSchema,
  type PlanDraft,
  type PlanBlock,
} from "@/lib/planner";
import { zonedInstant } from "@/lib/recurrence";
function localValue(at: string, zone: string) {
  return Temporal.Instant.from(at)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString()
    .slice(0, 16);
}
function fromLocal(value: string, zone: string) {
  const [d, t] = value.split("T");
  return zonedInstant(d, t, zone);
}
export function SmartPlanner({ date: initialDate }: { date?: string }) {
  const { data, now, busy, error, intelligenceCommand, setEditTask } =
    useWorkspace();
  const [date, setDate] = useState(initialDate ?? dateKey(now)),
    [draft, setDraft] = useState<PlanDraft | null>(null),
    [feedback, setFeedback] = useState(""),
    [ack, setAck] = useState(false);
  const [selected, setSelected] = useState<string[] | null>(null),
    [fixedTitle, setFixedTitle] = useState(""),
    [fixedStart, setFixedStart] = useState("12:00"),
    [fixedEnd, setFixedEnd] = useState("13:00");
  const settings = planningSettings(data),
    saved = data.intelligence?.plans?.find((p) => p.date === date),
    display = draft?.blocks ?? saved?.blocks ?? [];
  const tasks = data.tasks.filter(
    (t) => t.status !== "Done" && t.status !== "Blocked" && !t.archivedAt,
  );
  const change = (id: string, patch: Partial<PlanBlock>) =>
    setDraft((d) =>
      d
        ? {
            ...d,
            blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
          }
        : d,
    );
  const review = () => {
    setFeedback("");
    setAck(false);
    setDraft(buildPlan(data, date, { now, taskIds: selected ?? undefined }));
  };
  const edit = () => {
    if (saved)
      setDraft({
        date,
        timezone: saved.timezone,
        blocks: saved.blocks.map((b) => ({ ...b })),
        capacity: saved.capacity,
        used: 0,
        assumptions: saved.blocks.some(
          (b) =>
            b.taskId && !data.tasks.find((t) => t.id === b.taskId)?.minutes,
        )
          ? ["Some tasks use default estimates."]
          : [],
        warnings: [],
        overflow: [],
        baseRevision: data.revision ?? 0,
        unlockIds: [],
      });
  };
  const approve = async () => {
    if (!draft) return;
    try {
      validatePlan(data, date, draft.blocks, draft.unlockIds, ack, now);
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Check the timeline.");
      return;
    }
    const ok = await intelligenceCommand(
      "planner",
      {
        action: "accept",
        date,
        blocks: draft.blocks,
        unlockIds: draft.unlockIds,
        acknowledgeAssumptions: ack,
      },
      draft.baseRevision,
    );
    if (ok) {
      setDraft(null);
      setFeedback("Plan approved and saved. Task deadlines are unchanged.");
    }
  };
  const addFixed = () => {
    if (!fixedTitle.trim()) return;
    try {
      const endDate = fixedEnd <= fixedStart ? shiftDate(date, 1) : date;
      const block: PlanBlock = {
        id: crypto.randomUUID(),
        taskId: null,
        kind: "fixed",
        title: fixedTitle.trim(),
        start: zonedInstant(date, fixedStart, settings.timezone),
        end: zonedInstant(endDate, fixedEnd, settings.timezone),
        locked: true,
      };
      setDraft((d) => {
        const base = d ?? buildPlan(data, date, { now, taskIds: [] });
        return {
          ...base,
          blocks: [...base.blocks, block].sort(
            (a, b) => Date.parse(a.start) - Date.parse(b.start),
          ),
        };
      });
      setFixedTitle("");
      setFeedback(
        "Commitment added to the draft. Review conflicts before approving.",
      );
    } catch {
      setFeedback("Choose valid commitment times.");
    }
  };
  return (
    <section
      className="glass workspace-panel smart-planner"
      aria-label="Smart daily planner"
    >
      <div className="card-heading">
        <div>
          <h2>
            <CalendarClock size={19} /> Your daily plan
          </h2>
          <p>Review the work that fits. Keep room to breathe.</p>
        </div>
        <label className="planner-date">
          Plan date
          <input
            aria-label="Plan date"
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setDraft(null);
              setFeedback("");
            }}
          />
        </label>
      </div>
      <div className="planner-summary">
        <span>
          {draft
            ? "Draft · awaiting approval"
            : saved
              ? `Approved · revision ${saved.revision}`
              : "No approved plan"}
        </span>
        <span>
          {Math.round(
            display
              .filter((b) => b.kind !== "break")
              .reduce(
                (n, b) => n + (Date.parse(b.end) - Date.parse(b.start)) / 60000,
                0,
              ),
          )}{" "}
          /{" "}
          {draft?.capacity ??
            saved?.capacity ??
            Math.floor(
              data.preferences.capacity *
                60 *
                (1 - settings.bufferPercent / 100),
            )}{" "}
          min available
        </span>
        <span>{settings.timezone}</span>
      </div>
      <div className="routine-actions">
        <button className="primary" disabled={busy || !date} onClick={review}>
          Build a draft <ArrowRight size={14} />
        </button>
        {saved && !draft && <button onClick={edit}>Edit approved plan</button>}
        {draft && (
          <button
            onClick={() => {
              setDraft(null);
              setFeedback("");
            }}
          >
            Discard draft
          </button>
        )}
      </div>
      <details className="planner-options">
        <summary>Choose tasks & fixed commitments</summary>
        <div className="task-selection">
          {!tasks.length && <p>No ready tasks yet. Add a task to begin.</p>}
          {tasks.map((t) => (
            <label className="inline-choice" key={t.id}>
              <input
                type="checkbox"
                checked={selected === null || selected.includes(t.id)}
                onChange={(e) =>
                  setSelected((s) =>
                    e.target.checked
                      ? [...(s ?? tasks.map((x) => x.id)), t.id]
                      : (s ?? tasks.map((x) => x.id)).filter(
                          (id) => id !== t.id,
                        ),
                  )
                }
              />
              <span>
                {t.title}{" "}
                <small>
                  {t.minutes || settings.defaultMinutes} min
                  {!t.minutes ? " · assumed" : ""} · {t.priority}
                </small>
              </span>
            </label>
          ))}
        </div>
        <div className="fixed-builder">
          <label>
            Commitment
            <input
              maxLength={180}
              placeholder="Meeting or reserved time"
              value={fixedTitle}
              onChange={(e) => setFixedTitle(e.target.value)}
            />
          </label>
          <label>
            From
            <input
              type="time"
              value={fixedStart}
              onChange={(e) => setFixedStart(e.target.value)}
            />
          </label>
          <label>
            Until
            <input
              type="time"
              value={fixedEnd}
              onChange={(e) => setFixedEnd(e.target.value)}
            />
          </label>
          <button disabled={!fixedTitle.trim()} onClick={addFixed}>
            Add to draft
          </button>
        </div>
      </details>
      <div className="plan-timeline">
        {!display.length && (
          <p className="empty-state">
            {draft
              ? "No work fits this draft. Review overflow or adjust working hours and capacity."
              : "Build a draft to see your timeline here."}
          </p>
        )}
        {display.map((b) => (
          <div key={b.id} className={`plan-block plan-${b.kind}`}>
            <div className="plan-block-time">
              <time>
                {new Intl.DateTimeFormat("en-GB", {
                  timeZone:
                    draft?.timezone ?? saved?.timezone ?? settings.timezone,
                  hour: "2-digit",
                  minute: "2-digit",
                  hourCycle: "h23",
                }).format(new Date(b.start))}
              </time>
              <span>
                {Math.round((Date.parse(b.end) - Date.parse(b.start)) / 60000)}{" "}
                min
              </span>
            </div>
            <div className="plan-block-body">
              <strong>
                {b.taskId ? (
                  <button
                    className="text-button"
                    onClick={() =>
                      setEditTask(
                        data.tasks.find((t) => t.id === b.taskId) ?? null,
                      )
                    }
                  >
                    {data.tasks.find((t) => t.id === b.taskId)?.title ??
                      b.title}
                  </button>
                ) : (
                  b.title
                )}
              </strong>
              <small>
                {b.kind === "task"
                  ? data.tasks.find((t) => t.id === b.taskId)?.status
                  : b.kind === "fixed"
                    ? "Fixed commitment"
                    : "Recovery time"}
              </small>
              {draft && (
                <div className="block-edit">
                  <label>
                    Start
                    <input
                      type="datetime-local"
                      aria-label={`Start ${b.title}`}
                      disabled={b.locked}
                      value={localValue(b.start, draft.timezone)}
                      onChange={(e) => {
                        if (e.target.value)
                          change(b.id, {
                            start: fromLocal(e.target.value, draft.timezone),
                          });
                      }}
                    />
                  </label>
                  <label>
                    End
                    <input
                      type="datetime-local"
                      aria-label={`End ${b.title}`}
                      disabled={b.locked}
                      value={localValue(b.end, draft.timezone)}
                      onChange={(e) => {
                        if (e.target.value)
                          change(b.id, {
                            end: fromLocal(e.target.value, draft.timezone),
                          });
                      }}
                    />
                  </label>
                </div>
              )}
            </div>
            {draft ? (
              <div className="block-actions">
                <button
                  className="icon-button"
                  aria-label={`${b.locked ? "Unlock" : "Lock"} ${b.title}`}
                  onClick={() => {
                    if (
                      b.locked &&
                      saved?.blocks.some((x) => x.id === b.id && x.locked)
                    )
                      setDraft((d) =>
                        d
                          ? {
                              ...d,
                              unlockIds: [...new Set([...d.unlockIds, b.id])],
                            }
                          : d,
                      );
                    change(b.id, { locked: !b.locked });
                  }}
                >
                  {b.locked ? <LockKeyhole size={15} /> : <Unlock size={15} />}
                </button>
                <button
                  className="icon-button"
                  aria-label={`Remove ${b.title} from plan`}
                  disabled={b.locked}
                  onClick={() =>
                    setDraft((d) =>
                      d
                        ? {
                            ...d,
                            blocks: d.blocks.filter((x) => x.id !== b.id),
                          }
                        : d,
                    )
                  }
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ) : b.locked ? (
              <LockKeyhole size={15} />
            ) : null}
          </div>
        ))}
      </div>
      {draft && (
        <div className="plan-review">
          {!!draft.warnings.length && (
            <ul>
              {draft.warnings.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          )}
          {!!draft.overflow.length && (
            <details open>
              <summary>{draft.overflow.length} tasks outside this plan</summary>
              <ul>
                {draft.overflow.map((x) => (
                  <li key={x.id}>
                    <strong>
                      {data.tasks.find((t) => t.id === x.id)?.title}
                    </strong>{" "}
                    · {x.reason}
                  </li>
                ))}
              </ul>
            </details>
          )}
          {!!draft.assumptions.length && (
            <>
              <ul>
                {draft.assumptions.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <label className="inline-choice">
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                />{" "}
                I reviewed these estimated durations
              </label>
            </>
          )}
          {draft.baseRevision !== data.revision && (
            <p role="alert">
              Workspace changed. Your draft is kept; build a fresh draft before
              approving.
            </p>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              draft.baseRevision !== data.revision ||
              (!!draft.assumptions.length && !ack)
            }
            onClick={() => void approve()}
          >
            Approve & save plan
          </button>
        </div>
      )}
      {(feedback || error) && (
        <p className="planner-feedback" role="status">
          {feedback || error}
        </p>
      )}
    </section>
  );
}
export function PlanningSettingsForm() {
  const { data, busy, error, intelligenceCommand } = useWorkspace();
  const [draft, setDraft] = useState(() => planningSettings(data)),
    [saved, setSaved] = useState(false);
  return (
    <section className="settings-section">
      <div className="settings-description">
        <h2>Daily planning</h2>
        <p>
          Your work hours and daily capacity above also apply to accepted plans.
        </p>
      </div>
      <form
        className="glass workspace-panel task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!planningSettingsSchema.safeParse(draft).success) return;
          setSaved(
            await intelligenceCommand("planner", {
              action: "settings",
              settings: draft,
            }),
          );
        }}
      >
        <div
          className="weekday-controls"
          role="group"
          aria-label="Working days"
        >
          {[1, 2, 3, 4, 5, 6, 0].map((d) => (
            <button
              type="button"
              aria-pressed={draft.workdays.includes(d)}
              key={d}
              onClick={() =>
                setDraft((v) => ({
                  ...v,
                  workdays: v.workdays.includes(d)
                    ? v.workdays.filter((x) => x !== d)
                    : [...v.workdays, d],
                }))
              }
            >
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d]}
            </button>
          ))}
        </div>
        <div className="form-grid">
          {(
            [
              ["focusMinutes", "Focus block · minutes", 15, 120],
              ["breakMinutes", "Break · minutes", 0, 30],
              ["defaultMinutes", "Unknown estimate · minutes", 5, 240],
              ["bufferPercent", "Unallocated capacity · %", 0, 40],
            ] as const
          ).map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={min}
                max={max}
                value={draft[key]}
                onChange={(e) =>
                  setDraft((v) => ({ ...v, [key]: Number(e.target.value) }))
                }
              />
            </label>
          ))}
          <label>
            Deep work from
            <input
              type="time"
              value={draft.deepStart}
              onChange={(e) =>
                setDraft((v) => ({ ...v, deepStart: e.target.value }))
              }
            />
          </label>
          <label>
            Deep work until
            <input
              type="time"
              value={draft.deepEnd}
              onChange={(e) =>
                setDraft((v) => ({ ...v, deepEnd: e.target.value }))
              }
            />
          </label>
          <label>
            Planning timezone
            <input
              value={draft.timezone}
              onChange={(e) =>
                setDraft((v) => ({ ...v, timezone: e.target.value }))
              }
            />
          </label>
        </div>
        <p>
          Overnight hours are supported. Timezone changes affect new drafts;
          approved plans keep their original instants.
        </p>
        <button
          className="primary"
          disabled={busy || !planningSettingsSchema.safeParse(draft).success}
        >
          Save planning preferences
        </button>
        {saved && <p role="status">Planning preferences saved.</p>}
        {error && <p role="alert">{error}</p>}
      </form>
    </section>
  );
}
