"use client";
import { useState } from "react";
import { Temporal } from "@js-temporal/polyfill";
import { Check, X, LockKeyhole, Unlock } from "lucide-react";
import { useAssistant, type AssistantMessage } from "./assistant-provider";
import { useWorkspace } from "./provider";
import { proposalSchema, type Proposal } from "@/lib/assistant-actions";
import { recurrenceCommandForProposal } from "@/lib/planning-copilot";
import { RecurrenceBuilder } from "./recurrence-builder";
import { zonedInstant, recurrenceSchema } from "@/lib/recurrence";
function local(at: string, zone: string) {
  return Temporal.Instant.from(at)
    .toZonedDateTimeISO(zone)
    .toPlainDateTime()
    .toString()
    .slice(0, 16);
}
export function IntelligenceProposalCard({
  message: m,
}: {
  message: AssistantMessage;
}) {
  const { approve, dismiss } = useAssistant(),
    { data, busy } = useWorkspace(),
    [p, setP] = useState<Proposal>(m.proposal!),
    [error, setError] = useState("");
  const a = p.action,
    plan = p.plan;
  const [recurrence, setRecurrence] = useState(() =>
    m.proposal!.action.type === "create_recurrence"
      ? recurrenceCommandForProposal(m.proposal!).config
      : null,
  );
  const patch = (fields: Record<string, unknown>) =>
    setP((p) => ({
      ...p,
      action: { ...p.action, ...fields } as Proposal["action"],
    }));
  const modifyBlock = (id: string, key: "start" | "end", value: string) => {
    if (!value || !plan) return;
    const [d, t] = value.split("T");
    setP((p) => ({
      ...p,
      plan: p.plan
        ? {
            ...p.plan,
            blocks: p.plan.blocks.map((b) =>
              b.id === id
                ? { ...b, [key]: zonedInstant(d, t, p.plan!.timezone) }
                : b,
            ),
          }
        : undefined,
    }));
  };
  const project =
    "projectId" in a
      ? data.projects.find((x) => x.id === a.projectId)
      : undefined;
  const needsAcknowledgment =
    a.type === "breakdown_project" ||
    (a.type === "plan_day" && !!plan?.assumptions.length);
  const stale = data.identity && p.baseRevision !== data.revision;
  return (
    <div className="action-proposal intelligence-proposal">
      <span className="eyebrow">
        Proposed change · review & approval required
      </span>
      <h3>
        {a.type.replaceAll("_", " ")}
        {project ? ` · ${project.name}` : ""}
      </h3>
      {m.resolved ? (
        <span className="status-pill">{m.resolved}</span>
      ) : (
        <form
          className="task-form"
          onSubmit={(e) => {
            e.preventDefault();
            const parsed = proposalSchema.safeParse(p);
            if (!parsed.success) {
              setError(parsed.error.issues[0].message);
              return;
            }
            approve(m.id, p);
          }}
        >
          {a.type === "plan_day" && plan && (
            <>
              <p>
                {plan.date} · {plan.timezone} ·{" "}
                {a.availableMinutes
                  ? `${a.availableMinutes} minutes requested`
                  : `${plan.capacity} minutes available`}
              </p>
              <div className="proposal-timeline">
                {plan.blocks.map((b) => (
                  <div key={b.id} className="proposal-block">
                    <div>
                      <strong>{b.title}</strong>
                      <small>
                        {b.kind} ·{" "}
                        {Math.round(
                          (Date.parse(b.end) - Date.parse(b.start)) / 60000,
                        )}{" "}
                        min
                      </small>
                    </div>
                    <div className="form-grid">
                      <label>
                        Start
                        <input
                          type="datetime-local"
                          disabled={b.locked}
                          value={local(b.start, plan.timezone)}
                          onChange={(e) =>
                            modifyBlock(b.id, "start", e.target.value)
                          }
                        />
                      </label>
                      <label>
                        End
                        <input
                          type="datetime-local"
                          disabled={b.locked}
                          value={local(b.end, plan.timezone)}
                          onChange={(e) =>
                            modifyBlock(b.id, "end", e.target.value)
                          }
                        />
                      </label>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setP((p) => ({
                          ...p,
                          plan: p.plan
                            ? {
                                ...p.plan,
                                unlockIds: b.locked
                                  ? [...new Set([...p.plan.unlockIds, b.id])]
                                  : p.plan.unlockIds,
                                blocks: p.plan.blocks.map((x) =>
                                  x.id === b.id
                                    ? { ...x, locked: !x.locked }
                                    : x,
                                ),
                              }
                            : undefined,
                        }))
                      }
                    >
                      {b.locked ? (
                        <LockKeyhole size={13} />
                      ) : (
                        <Unlock size={13} />
                      )}{" "}
                      {b.locked ? "Unlock" : "Lock"}
                    </button>
                  </div>
                ))}
              </div>
              {!plan.blocks.length && (
                <p>
                  No tasks fit these constraints. Review working days, hours and
                  capacity before saving.
                </p>
              )}
              {!!plan.overflow.length && (
                <details open>
                  <summary>
                    {plan.overflow.length} tasks outside this plan
                  </summary>
                  <ul>
                    {plan.overflow.map((x) => (
                      <li key={x.id}>
                        {data.tasks.find((t) => t.id === x.id)?.title ?? "Task"}
                        : {x.reason}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
              {[...plan.warnings, ...plan.assumptions].map((x, i) => (
                <p key={i} className="proposal-note">
                  {x}
                </p>
              ))}
              <p>
                Task deadlines remain unchanged. The server checks capacity,
                deadlines and overlaps again when you approve.
              </p>
            </>
          )}
          {a.type === "breakdown_project" && (
            <>
              <p>
                Suggested tasks and estimated durations. These are new tasks,
                with no measured focus time yet.
              </p>
              {a.steps.map((s, i) => (
                <div className="proposal-block" key={i}>
                  <label>
                    Task {i + 1}
                    <input
                      required
                      maxLength={120}
                      value={s.title}
                      onChange={(e) =>
                        patch({
                          steps: a.steps.map((x, index) =>
                            index === i ? { ...x, title: e.target.value } : x,
                          ),
                        })
                      }
                    />
                  </label>
                  <div className="form-grid">
                    <label>
                      Estimated minutes
                      <input
                        type="number"
                        min={0}
                        max={480}
                        value={s.minutes}
                        onChange={(e) =>
                          patch({
                            steps: a.steps.map((x, index) =>
                              index === i
                                ? { ...x, minutes: Number(e.target.value) }
                                : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Due · optional
                      <input
                        type="date"
                        value={s.due ?? ""}
                        onChange={(e) =>
                          patch({
                            steps: a.steps.map((x, index) =>
                              index === i
                                ? { ...x, due: e.target.value || undefined }
                                : x,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Priority
                      <select
                        value={s.priority}
                        onChange={(e) =>
                          patch({
                            steps: a.steps.map((x, index) =>
                              index === i
                                ? { ...x, priority: e.target.value }
                                : x,
                            ),
                          })
                        }
                      >
                        {["Urgent", "High", "Medium", "Low"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ))}
            </>
          )}
          {a.type === "update_project_deadline" && (
            <>
              <p>Current deadline: {project?.target || "None"}</p>
              <label>
                Proposed deadline
                <input
                  type="date"
                  required
                  value={a.target}
                  onChange={(e) => patch({ target: e.target.value })}
                />
              </label>
            </>
          )}
          {a.type === "update_milestone" && (
            <>
              <p>
                {a.milestoneId
                  ? "Update the selected project milestone."
                  : "Add a new project milestone."}
              </p>
              <label>
                Title
                <input
                  maxLength={180}
                  value={
                    a.title ??
                    project?.milestones.find((m) => m.id === a.milestoneId)
                      ?.title ??
                    ""
                  }
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <label>
                Due date
                <input
                  type="date"
                  value={
                    a.due ??
                    project?.milestones.find((m) => m.id === a.milestoneId)
                      ?.due ??
                    ""
                  }
                  onChange={(e) => patch({ due: e.target.value || undefined })}
                />
              </label>
              <label className="inline-choice">
                <input
                  type="checkbox"
                  checked={
                    a.done ??
                    project?.milestones.find((m) => m.id === a.milestoneId)
                      ?.done ??
                    false
                  }
                  onChange={(e) => patch({ done: e.target.checked })}
                />{" "}
                Completed
              </label>
            </>
          )}
          {a.type === "create_recurrence" && recurrence && (
            <>
              <label>
                Task title
                <input
                  required
                  maxLength={180}
                  value={a.title}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </label>
              <RecurrenceBuilder
                value={recurrence}
                onChange={(c) => {
                  setRecurrence(c);
                  patch({
                    frequency: c.frequency,
                    interval: c.interval,
                    weekdays: c.weekdays,
                    monthDay: c.monthDay,
                    monthPolicy: c.monthPolicy,
                    yearMonth: c.yearMonth,
                    maxOccurrences: c.maxOccurrences,
                    catchUpDays: c.catchUpDays,
                    time: c.time,
                    timezone: c.timezone,
                    startsOn: c.startsOn,
                    endsOn: c.endsOn,
                  });
                }}
              />
              <label className="inline-choice">
                <input
                  type="checkbox"
                  checked={!!p.enableRecurrence}
                  onChange={(e) =>
                    setP((p) => ({ ...p, enableRecurrence: e.target.checked }))
                  }
                />{" "}
                Enable automatic task generation after approval
              </label>
              <p>
                Unchecked schedules are saved paused. Duration is left
                unestimated.
              </p>
            </>
          )}
          {needsAcknowledgment && (
            <label className="inline-choice">
              <input
                type="checkbox"
                checked={!!p.acknowledgeAssumptions}
                onChange={(e) =>
                  setP((p) => ({
                    ...p,
                    acknowledgeAssumptions: e.target.checked,
                  }))
                }
              />{" "}
              I reviewed the assumed and estimated durations
            </label>
          )}
          {stale && (
            <p role="alert">
              Workspace changed. Ask for a fresh proposal before approving.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="proposal-actions">
            <button
              className="primary"
              disabled={
                busy ||
                !!stale ||
                !proposalSchema.safeParse(p).success ||
                (!!recurrence &&
                  !recurrenceSchema.safeParse(recurrence).success) ||
                (needsAcknowledgment && !p.acknowledgeAssumptions)
              }
            >
              <Check size={14} /> Approve & save
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Dismiss proposal"
              onClick={() => dismiss(m.id)}
            >
              <X size={16} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
