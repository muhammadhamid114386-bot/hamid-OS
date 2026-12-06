"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "./provider";
import { useAssistant } from "./assistant-provider";
import { dateKey, type Task } from "@/lib/domain";
import { productivity, reviewFacts } from "@/lib/productivity";
import { buildPlan, validatePlan, type PlanDraft } from "@/lib/planner";
export function ProductivityInsights({
  start,
  end,
}: {
  start: string;
  end: string;
}) {
  const { data, now } = useWorkspace(),
    p = productivity(data, start, end, now);
  return (
    <section className="glass workspace-panel productivity-insights">
      <div className="card-heading">
        <div>
          <h2>Measured work & planning</h2>
          <p>Saved plans and logged focus, calculated separately.</p>
        </div>
      </div>
      <div className="insight-metrics">
        {[
          [
            "Accepted plan time",
            `${p.plannedMinutes} min`,
            `${p.acceptedDays} days saved`,
          ],
          [
            "Measured focus",
            `${p.focusMinutes} min`,
            "All recorded focus in this period",
          ],
          [
            "Planned tasks completed",
            p.plannedCompletionPercent === null
              ? "—"
              : `${p.plannedCompletionPercent}%`,
            `${p.plannedCompleted} / ${p.plannedTasks} distinct tasks`,
          ],
          [
            "Completed on time",
            p.onTimePercent === null ? "—" : `${p.onTimePercent}%`,
            `${p.onTime} / ${p.datedCompleted} dated completed tasks`,
          ],
          [
            "Overdue now",
            String(p.overdue),
            "Incomplete tasks past their deadline",
          ],
          [
            "Most logged focus hour",
            p.topHour ? `${String(p.topHour.hour).padStart(2, "0")}:00` : "—",
            p.topHour
              ? `${Math.round(p.topHour.seconds / 60)} min · Islamabad`
              : "No closed timer sessions yet",
          ],
        ].map(([label, value, note]) => (
          <div key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{note}</small>
          </div>
        ))}
      </div>
      <div className="insight-detail">
        <div>
          <h3>Estimate calibration</h3>
          <p>
            {p.sampleCount < 5
              ? `${p.sampleCount} completed tasks have meaningful timer samples. At least 5 samples in one category are needed before suggesting an adjustment.`
              : "Suggestions use the median measured / estimated ratio, with at least 5 completed tasks per category."}
          </p>
          {p.insights
            .filter((x) => x.count > 0)
            .map((x) => (
              <div className="insight-row" key={x.category}>
                <span>
                  {x.category} · {x.count} samples
                </span>
                <strong>
                  {x.ratio === null
                    ? "Insufficient data"
                    : `${x.ratio}× estimate`}
                </strong>
              </div>
            ))}
          <small>
            Only closed timer sessions of at least one minute count toward
            calibration. Imported time, paused/running sessions and tasks
            without estimates are excluded. Task history before the latest
            completion may contain more than one work cycle.
          </small>
        </div>
        <div>
          <h3>Category output</h3>
          {p.category.map((c) => (
            <div className="insight-row" key={c.category}>
              <span>{c.category}</span>
              <strong>
                {c.completed} completed · {c.focusMinutes} min focus
              </strong>
            </div>
          ))}
          <p>
            {p.dueEstimate} estimated minutes remain due in this period
            {p.unknownEstimates
              ? `, plus ${p.unknownEstimates} unestimated tasks`
              : ""}
            .
          </p>
        </div>
      </div>
    </section>
  );
}
export function DailyReview() {
  const { data, now } = useWorkspace(),
    today = dateKey(now),
    [date, setDate] = useState(today);
  return (
    <section className="glass workspace-panel daily-review">
      <div className="card-heading">
        <h2>Close the day</h2>
        <label>
          Review date
          <input
            aria-label="Review date"
            type="date"
            max={today}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
      </div>
      <DailyReviewForm key={date} date={date} />
    </section>
  );
}
function DailyReviewForm({ date }: { date: string }) {
  const { data, now, busy, error, intelligenceCommand } = useWorkspace(),
    assistant = useAssistant(),
    router = useRouter(),
    facts = reviewFacts(data, date, now),
    saved = data.intelligence?.reflections?.find(
      (r) => r.reflection_date === date,
    );
  const [notes, setNotes] = useState(saved?.notes ?? ""),
    [carry, setCarry] = useState<string[]>(saved?.carry_forward ?? []),
    [message, setMessage] = useState(""),
    [draft, setDraft] = useState<PlanDraft | null>(null),
    [ack, setAck] = useState(false);
  const selected = carry.filter((id) =>
    data.tasks.some((t) => t.id === id && t.status !== "Done"),
  );
  const reviewCarry = () => {
    setDraft(buildPlan(data, facts.tomorrow, { now, taskIds: selected }));
    setAck(false);
    setMessage("");
  };
  const approveCarry = async () => {
    if (!draft) return;
    try {
      validatePlan(data, draft.date, draft.blocks, draft.unlockIds, ack, now);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Check the plan.");
      return;
    }
    if (
      await intelligenceCommand(
        "planner",
        {
          action: "accept",
          date: draft.date,
          blocks: draft.blocks,
          unlockIds: draft.unlockIds,
          acknowledgeAssumptions: ack,
        },
        draft.baseRevision,
      )
    ) {
      setDraft(null);
      setMessage(
        "Tomorrow’s plan saved. Existing task deadlines are unchanged.",
      );
    }
  };
  return (
    <div className="daily-review-content">
      <div className="review-facts">
        <span>
          <strong>{facts.completed}</strong> completed
        </span>
        <span>
          <strong>{facts.pending.length}</strong> pending
        </span>
        <span>
          <strong>{facts.focusMinutes}m</strong> measured focus
        </span>
        <span>
          <strong>{facts.milestonesCompleted}</strong> milestones completed
        </span>
      </div>
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await intelligenceCommand("reflection", {
              action: "save",
              date,
              notes,
              carryForward: selected,
            })
          )
            setMessage("Daily reflection saved.");
        }}
      >
        <label>
          Reflection · optional
          <textarea
            rows={3}
            maxLength={2000}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="What moved forward? What needs a clearer next step?"
          />
        </label>
        <fieldset>
          <legend>Carry forward to {facts.tomorrow}</legend>
          <p>
            Choose pending tasks to review in tomorrow’s plan. Their deadlines
            stay unchanged.
          </p>
          {facts.pending.slice(0, 50).map((t: Task) => (
            <label className="inline-choice" key={t.id}>
              <input
                type="checkbox"
                checked={carry.includes(t.id)}
                onChange={(e) =>
                  setCarry((v) =>
                    e.target.checked
                      ? [...v, t.id]
                      : v.filter((id) => id !== t.id),
                  )
                }
              />
              {t.title}
              {t.status === "Blocked"
                ? " · Blocked, excluded from planning"
                : ""}
            </label>
          ))}
          {!facts.pending.length && <p>No pending work from this day.</p>}
        </fieldset>
        <div className="routine-actions">
          <button className="primary" disabled={busy}>
            Save reflection
          </button>
          <button
            type="button"
            disabled={!selected.length || busy}
            onClick={reviewCarry}
          >
            Review tomorrow’s draft
          </button>
          <button
            type="button"
            disabled={assistant.busy}
            onClick={() => {
              router.push("/assistant");
              void assistant.send(
                `Review my day on ${date}. Use measured focus, completed work, accepted plan and deadline outcomes. Explain missing data; suggest a realistic next step without changing records.`,
              );
            }}
          >
            Ask AI to review this day
          </button>
        </div>
      </form>
      {draft && (
        <div className="carry-preview workflow-preview">
          <strong>
            Tomorrow’s draft · {draft.used} / {draft.capacity} min
          </strong>
          {draft.blocks.map((b) => (
            <p key={b.id}>
              {new Intl.DateTimeFormat("en-GB", {
                timeZone: draft.timezone,
                hour: "2-digit",
                minute: "2-digit",
              }).format(new Date(b.start))}{" "}
              · {b.title} ·{" "}
              {Math.round((Date.parse(b.end) - Date.parse(b.start)) / 60000)}m
            </p>
          ))}
          {draft.overflow.map((x) => (
            <p key={x.id}>
              {data.tasks.find((t) => t.id === x.id)?.title} · {x.reason}
            </p>
          ))}
          {draft.warnings.map((x, i) => (
            <p key={i}>{x}</p>
          ))}
          {!!draft.assumptions.length && (
            <label className="inline-choice">
              <input
                type="checkbox"
                checked={ack}
                onChange={(e) => setAck(e.target.checked)}
              />{" "}
              I reviewed the default duration estimates:{" "}
              {draft.assumptions.join(" ")}
            </label>
          )}
          <p>
            Review and edit the full timeline in Planner after saving. Approval
            replaces unlocked blocks on this date.
          </p>
          <button
            disabled={
              busy ||
              draft.baseRevision !== data.revision ||
              (!!draft.assumptions.length && !ack)
            }
            onClick={() => void approveCarry()}
          >
            Approve tomorrow’s plan
          </button>
          <button onClick={() => setDraft(null)}>Discard</button>
        </div>
      )}
      {(message || error) && <p role="status">{message || error}</p>}
    </div>
  );
}
