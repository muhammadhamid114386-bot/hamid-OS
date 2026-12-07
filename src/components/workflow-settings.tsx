"use client";
import { useState } from "react";
import { Plus, Trash2, Workflow } from "lucide-react";
import { useWorkspace } from "./provider";
import {
  defaultWorkflow,
  workflowReason,
  workflowTriggers,
  workflowConfigSchema,
  describeWorkflow,
  type WorkflowConfig,
  type WorkflowRule,
  type WorkflowRun,
} from "@/lib/workflows";
import { CATEGORIES } from "@/lib/domain";
function WorkflowForm({
  rule,
  onClose,
}: {
  rule?: WorkflowRule;
  onClose: () => void;
}) {
  const { data, busy, error, intelligenceCommand } = useWorkspace();
  const [id] = useState(() => rule?.id ?? crypto.randomUUID()),
    [name, setName] = useState(rule?.name ?? ""),
    [config, setConfig] = useState<WorkflowConfig>(() =>
      structuredClone(rule?.config ?? defaultWorkflow),
    ),
    [enabled, setEnabled] = useState(false),
    [confirmed, setConfirmed] = useState(false);
  const set = (patch: Partial<WorkflowConfig>) => {
      setConfig((c) => ({ ...c, ...patch }));
      setConfirmed(false);
    },
    taskTrigger =
      !config.trigger.startsWith("business_") &&
      ![
        "milestone_completed",
        "project_progress",
        "schedule_daily",
        "schedule_weekly",
      ].includes(config.trigger);
  const patchAction = (index: number, patch: Record<string, unknown>) =>
    set({
      actions: config.actions.map((a, i) =>
        i === index ? { ...a, ...patch } : a,
      ) as WorkflowConfig["actions"],
    });
  const parsed = workflowConfigSchema.safeParse(config);
  return (
    <form
      className="task-form workflow-builder"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!parsed.success) return;
        const ok = await intelligenceCommand("workflows", {
          action: "save",
          id,
          name,
          config,
          enabled,
          confirmed,
        });
        if (ok) onClose();
      }}
    >
      <div className="card-heading">
        <h3>{rule ? "Edit workflow" : "New workflow"}</h3>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
      </div>
      <label>
        Name
        <input
          required
          maxLength={100}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setConfirmed(false);
          }}
          placeholder="After finishing a client task"
        />
      </label>
      <fieldset>
        <legend>When</legend>
        <label>
          Trigger
          <select
            value={config.trigger}
            onChange={(e) => {
              const trigger = e.target.value as WorkflowConfig["trigger"];
              set({
                trigger,
                conditions: {},
                actions: [{ type: "notify", message: "Review the next step." }],
              });
            }}
          >
            {workflowTriggers.map((t) => (
              <option key={t} value={t}>
                {t.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        </label>
        {config.trigger.startsWith("schedule_") && (
          <div className="form-grid">
            <label>
              At
              <input
                type="time"
                value={config.time}
                onChange={(e) => set({ time: e.target.value })}
              />
            </label>
            <label>
              Timezone
              <input
                value={config.timezone}
                onChange={(e) => set({ timezone: e.target.value })}
              />
            </label>
            {config.trigger === "schedule_weekly" && (
              <label>
                Weekday
                <select
                  value={config.weekday}
                  onChange={(e) => set({ weekday: Number(e.target.value) })}
                >
                  {[
                    "Sunday",
                    "Monday",
                    "Tuesday",
                    "Wednesday",
                    "Thursday",
                    "Friday",
                    "Saturday",
                  ].map((d, i) => (
                    <option key={d} value={i}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        )}
        {config.trigger === "project_progress" && (
          <label>
            Crosses · %
            <input
              type="number"
              min={1}
              max={100}
              value={config.threshold}
              onChange={(e) => set({ threshold: Number(e.target.value) })}
            />
          </label>
        )}
        {config.trigger === "status_changed" && (
          <label>
            New status
            <select
              value={config.toStatus}
              onChange={(e) =>
                set({ toStatus: e.target.value as WorkflowConfig["toStatus"] })
              }
            >
              {[
                "Any",
                "Backlog",
                "To do",
                "In progress",
                "Blocked",
                "Done",
              ].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
      </fieldset>
      <fieldset>
        <legend>If · all selected conditions</legend>
        <div className="form-grid">
          <label>
            Project
            <select
              value={config.conditions.projectId ?? ""}
              onChange={(e) =>
                set({
                  conditions: {
                    ...config.conditions,
                    projectId: e.target.value || undefined,
                  },
                })
              }
            >
              <option value="">Any project</option>
              {data.projects
                .filter((p) => !p.archivedAt)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>
          {taskTrigger && (
            <>
              <label>
                Priority
                <select
                  value={config.conditions.priority ?? ""}
                  onChange={(e) =>
                    set({
                      conditions: {
                        ...config.conditions,
                        priority: (e.target.value ||
                          undefined) as WorkflowConfig["conditions"]["priority"],
                      },
                    })
                  }
                >
                  <option value="">Any priority</option>
                  {["Urgent", "High", "Medium", "Low"].map((p) => (
                    <option key={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select
                  value={config.conditions.status ?? ""}
                  onChange={(e) =>
                    set({
                      conditions: {
                        ...config.conditions,
                        status: (e.target.value ||
                          undefined) as WorkflowConfig["conditions"]["status"],
                      },
                    })
                  }
                >
                  <option value="">Any status</option>
                  {["Backlog", "To do", "In progress", "Blocked", "Done"].map(
                    (s) => (
                      <option key={s}>{s}</option>
                    ),
                  )}
                </select>
              </label>
              {(["overdue", "milestoneReady"] as const).map((key) => (
                <label key={key}>
                  {key === "overdue" ? "Overdue" : "Milestone ready"}
                  <select
                    value={
                      config.conditions[key] === undefined
                        ? "any"
                        : String(config.conditions[key])
                    }
                    onChange={(e) =>
                      set({
                        conditions: {
                          ...config.conditions,
                          [key]:
                            e.target.value === "any"
                              ? undefined
                              : e.target.value === "true",
                        },
                      })
                    }
                  >
                    <option value="any">No condition</option>
                    <option value="true">Yes</option>
                    <option value="false">No</option>
                  </select>
                </label>
              ))}
              <label>
                Due within · minutes (optional)
                <input
                  type="number"
                  min={15}
                  max={2880}
                  value={config.conditions.dueWithinMinutes ?? ""}
                  onChange={(e) =>
                    set({
                      conditions: {
                        ...config.conditions,
                        dueWithinMinutes: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      },
                    })
                  }
                />
              </label>
            </>
          )}
        </div>
      </fieldset>
      <fieldset>
        <legend>Then · up to 3 safe actions</legend>
        {config.actions.map((a, i) => (
          <div className="workflow-action" key={i}>
            <div className="form-grid">
              <label>
                Action {i + 1}
                <select
                  value={a.type}
                  onChange={(e) => {
                    const type = e.target.value;
                    const action: WorkflowConfig["actions"][number] =
                      type === "invoice_draft"
                        ? { type: "invoice_draft" }
                        : type === "payment_followup"
                          ? {
                              type: "payment_followup",
                              message:
                                "Please review the outstanding invoice and draft a polite follow-up. No message has been sent.",
                            }
                          : type === "notify"
                            ? { type, message: "Review the next step." }
                            : type === "flag"
                              ? { type, needsReview: true }
                              : type === "follow_up"
                                ? {
                                    type,
                                    title: "Follow up",
                                    minutes: 30,
                                    priority: "Medium",
                                    category: "Planning",
                                  }
                                : type === "status"
                                  ? { type, status: "To do", confirmed: true }
                                  : { type: type as "review" | "planning" };
                    set({
                      actions: config.actions.map((v, index) =>
                        index === i ? action : v,
                      ),
                    });
                  }}
                >
                  {[
                    "notify",
                    ...(config.trigger === "business_quote_accepted"
                      ? ["invoice_draft"]
                      : []),
                    ...([
                      "business_invoice_due",
                      "business_invoice_overdue",
                    ].includes(config.trigger)
                      ? ["payment_followup"]
                      : []),
                    ...(taskTrigger ? ["flag", "status"] : []),
                    "follow_up",
                    "review",
                    "planning",
                  ].map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              {(a.type === "notify" || a.type === "payment_followup") && (
                <label>
                  Message
                  <input
                    required
                    maxLength={180}
                    value={a.message}
                    onChange={(e) =>
                      patchAction(i, { message: e.target.value })
                    }
                  />
                </label>
              )}
              {a.type === "flag" && (
                <label>
                  Review list
                  <select
                    value={String(a.needsReview)}
                    onChange={(e) =>
                      patchAction(i, { needsReview: e.target.value === "true" })
                    }
                  >
                    <option value="true">Add task to review list</option>
                    <option value="false">Remove review flag</option>
                  </select>
                </label>
              )}
              {a.type === "status" && (
                <label>
                  Allowed status
                  <select
                    value={a.status}
                    onChange={(e) => patchAction(i, { status: e.target.value })}
                  >
                    {["To do", "In progress", "Blocked"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <small>
                    Completed tasks are preserved. No automatic reopening.
                  </small>
                </label>
              )}
              {a.type === "follow_up" && (
                <>
                  <label>
                    New task title
                    <input
                      required
                      maxLength={180}
                      value={a.title}
                      onChange={(e) =>
                        patchAction(i, { title: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Estimate · minutes
                    <input
                      type="number"
                      min={0}
                      max={480}
                      value={a.minutes}
                      onChange={(e) =>
                        patchAction(i, { minutes: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label>
                    Priority
                    <select
                      value={a.priority}
                      onChange={(e) =>
                        patchAction(i, { priority: e.target.value })
                      }
                    >
                      {["Urgent", "High", "Medium", "Low"].map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Category
                    <select
                      value={a.category}
                      onChange={(e) =>
                        patchAction(i, { category: e.target.value })
                      }
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Project
                    <select
                      value={
                        a.projectId === undefined ? "inherit" : a.projectId
                      }
                      onChange={(e) =>
                        patchAction(i, {
                          projectId:
                            e.target.value === "inherit"
                              ? undefined
                              : e.target.value,
                        })
                      }
                    >
                      <option value="inherit">Use source project</option>
                      <option value="">Unassigned</option>
                      {data.projects
                        .filter((p) => !p.archivedAt)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </label>
                  <label>
                    Due in · days (optional)
                    <input
                      type="number"
                      min={0}
                      max={30}
                      value={a.dueInDays ?? ""}
                      onChange={(e) =>
                        patchAction(i, {
                          dueInDays: e.target.value
                            ? Number(e.target.value)
                            : undefined,
                        })
                      }
                    />
                  </label>
                </>
              )}
            </div>
            {config.actions.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  set({
                    actions: config.actions.filter((_, index) => index !== i),
                  })
                }
              >
                <Trash2 size={13} /> Remove action
              </button>
            )}
          </div>
        ))}
        {config.actions.length < 3 && (
          <button
            type="button"
            onClick={() =>
              set({
                actions: [
                  ...config.actions,
                  { type: "notify", message: "Review the next step." },
                ],
              })
            }
          >
            <Plus size={14} /> Add action
          </button>
        )}
      </fieldset>
      <div className="workflow-preview">
        <strong>Preview</strong>
        <p>
          {describeWorkflow(
            config,
            Object.fromEntries(data.projects.map((p) => [p.id, p.name])),
          )}
        </p>
        <small>
          Only future matching events run. No arbitrary code, deletes, external
          messages or deadline changes. Workflow actions cannot trigger another
          workflow.
        </small>
      </div>
      <label className="inline-choice">
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => {
            setEnabled(e.target.checked);
            setConfirmed(false);
          }}
        />{" "}
        Enable after saving
      </label>
      {enabled && (
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
          />{" "}
          I reviewed these actions and approve automatic execution
        </label>
      )}
      {!parsed.success && <p role="alert">{parsed.error.issues[0].message}</p>}
      <button
        className="primary"
        disabled={
          busy || !parsed.success || !name.trim() || (enabled && !confirmed)
        }
      >
        Save {enabled ? "& enable" : "disabled workflow"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function WorkflowSettings() {
  const { data, busy, intelligenceCommand } = useWorkspace(),
    rules = data.intelligence?.workflows ?? [],
    runs = data.intelligence?.workflowRuns ?? [];
  const [edit, setEdit] = useState<WorkflowRule | "new" | null>(null),
    [enable, setEnable] = useState<string | null>(null),
    [older, setOlder] = useState<WorkflowRun[]>([]),
    [loading, setLoading] = useState(false),
    [historyError, setHistoryError] = useState(""),
    [end, setEnd] = useState(false);
  const history = [
    ...runs,
    ...older.filter((x) => !runs.some((r) => r.id === x.id)),
  ];
  const loadMore = async () => {
    const last = history.at(-1);
    if (!last) return;
    setLoading(true);
    try {
      const response = await fetch(
        `/api/intelligence/workflows?before=${encodeURIComponent(last.started_at)}&beforeId=${last.id}`,
        { cache: "no-store" },
      );
      const result = await response.json();
      if (!response.ok) throw Error(result.error ?? "History unavailable");
      setOlder((v) => [...v, ...result]);
      setEnd(result.length < 20);
    } catch (e) {
      setHistoryError(e instanceof Error ? e.message : "History unavailable");
    } finally {
      setLoading(false);
    }
  };
  return (
    <section className="settings-section" id="workflows">
      <div>
        <h2>Workflow automation</h2>
        <p>
          Controlled rules, explicit activation, and a record of every attempt.
        </p>
      </div>
      <div className="glass settings-panel">
        {data.intelligence?.health && (
          <p className="small muted" role="status">
            Background processing:{" "}
            {data.intelligence.health.enabled ? "enabled" : "paused"}
            {data.intelligence.health.lastRunAt
              ? ` · Last check ${new Intl.DateTimeFormat("en", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" }).format(new Date(data.intelligence.health.lastRunAt))}`
              : ""}
            {data.intelligence.health.errors
              ? " · A recent check needs attention"
              : ""}
            {data.intelligence.health.failedSchedules ||
            data.intelligence.health.failedWorkflows
              ? ` · ${data.intelligence.health.failedSchedules} schedules and ${data.intelligence.health.failedWorkflows} workflow runs need review`
              : ""}
          </p>
        )}
        <div className="card-heading">
          <h3>
            <Workflow size={18} /> Your workflows
          </h3>
          <button onClick={() => setEdit("new")}>
            <Plus size={14} /> New rule
          </button>
        </div>
        {!rules.length && !edit && (
          <p className="empty-state">
            No automation is enabled. Start with a notification or review flag.
          </p>
        )}
        {rules.map((r) => (
          <article className="workflow-row" key={r.id}>
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.enabled ? "Enabled" : "Disabled"} ·{" "}
                {r.config.trigger.replaceAll("_", " ")}
              </small>
            </div>
            <div className="routine-actions">
              <button onClick={() => setEdit(r)}>Edit</button>
              <button
                disabled={busy}
                onClick={() =>
                  r.enabled
                    ? void intelligenceCommand("workflows", {
                        action: "set_enabled",
                        id: r.id,
                        enabled: false,
                        confirmed: false,
                      })
                    : setEnable(enable === r.id ? null : r.id)
                }
              >
                {r.enabled ? "Disable" : "Enable…"}
              </button>
            </div>
            {enable === r.id && (
              <div className="workflow-preview">
                <p>
                  {describeWorkflow(
                    r.config,
                    Object.fromEntries(
                      data.projects.map((p) => [p.id, p.name]),
                    ),
                  )}
                </p>
                <button
                  disabled={busy}
                  onClick={async () => {
                    if (
                      await intelligenceCommand("workflows", {
                        action: "set_enabled",
                        id: r.id,
                        enabled: true,
                        confirmed: true,
                      })
                    )
                      setEnable(null);
                  }}
                >
                  Confirm enable
                </button>
              </div>
            )}
          </article>
        ))}
        {edit && (
          <WorkflowForm
            key={edit === "new" ? "new" : edit.id}
            rule={edit === "new" ? undefined : edit}
            onClose={() => setEdit(null)}
          />
        )}
        <details className="workflow-history">
          <summary>Execution history · {history.length} loaded</summary>
          <p>
            At most 3 attempts; repeated failures stop. Maximum 50 automated
            follow-up tasks per Islamabad day.
          </p>
          {!history.length && (
            <p className="empty-state">No matching events have run yet.</p>
          )}
          {history.map((r) => (
            <div className="workflow-log" key={r.id}>
              <strong>
                {rules.find((rule) => rule.id === r.rule_id)?.name ??
                  "Workflow"}
              </strong>
              <span>
                {r.status} · {r.attempts} attempt{r.attempts === 1 ? "" : "s"} ·{" "}
                {r.action_count} actions
              </span>
              <small>
                {new Intl.DateTimeFormat("en", {
                  timeZone: "Asia/Karachi",
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(r.started_at))}
                {r.reason ? ` · ${workflowReason(r.reason)}` : ""}
              </small>
              {!!r.actions?.length && (
                <details>
                  <summary>Actions</summary>
                  {r.actions.map((a, i) => (
                    <p key={i}>
                      {a.action_type.replaceAll("_", " ")} · {a.status}
                    </p>
                  ))}
                </details>
              )}
            </div>
          ))}
          {history.length >= 20 && !end && (
            <button disabled={loading} onClick={() => void loadMore()}>
              {loading ? "Loading…" : "Load older runs"}
            </button>
          )}
          {historyError && <p role="alert">{historyError}</p>}
        </details>
      </div>
    </section>
  );
}
