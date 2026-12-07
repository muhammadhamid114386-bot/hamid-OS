"use client";
import { useState } from "react";
import { Check, X } from "lucide-react";
import { AssistantMessage, useAssistant } from "./assistant-provider";
import { useWorkspace } from "./provider";
import { Proposal } from "@/lib/assistant-actions";
import { IntelligenceProposalCard } from "./intelligence-proposal-card";
export function ProposalCard({ message }: { message: AssistantMessage }) {
  if (message.proposal!.action.type === "business_draft")
    return <BusinessProposalCard message={message} />;
  return [
    "plan_day",
    "breakdown_project",
    "update_project_deadline",
    "update_milestone",
    "create_recurrence",
  ].includes(message.proposal!.action.type) ? (
    <IntelligenceProposalCard message={message} />
  ) : (
    <BasicProposalCard message={message} />
  );
}
function BusinessProposalCard({ message }: { message: AssistantMessage }) {
  const { approve, dismiss } = useAssistant(),
    [checked, setChecked] = useState(false),
    [saving, setSaving] = useState(false),
    p = message.proposal!;
  return (
    <div className="action-proposal">
      <span className="eyebrow">Business draft · review required</span>
      <h3>Review proposed business draft</h3>
      <p className="business-prose">
        {p.businessPreview ?? "Ask for a fresh business proposal."}
      </p>
      {message.resolved ? (
        <span className="status-pill">{message.resolved}</span>
      ) : (
        <>
          <label className="inline-choice">
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) => setChecked(e.target.checked)}
            />{" "}
            Save this draft for review. No document is issued and no message is
            sent.
          </label>
          <div className="routine-actions">
            <button
              className="primary"
              disabled={!checked || saving || !p.businessPreview}
              onClick={async () => {
                setSaving(true);
                try {
                  await approve(message.id);
                } finally {
                  setSaving(false);
                }
              }}
            >
              Approve & save draft
            </button>
            <button disabled={saving} onClick={() => dismiss(message.id)}>
              Dismiss
            </button>
          </div>
        </>
      )}
    </div>
  );
}
function BasicProposalCard({ message: m }: { message: AssistantMessage }) {
  const { approve, dismiss } = useAssistant(),
    { data } = useWorkspace(),
    [editing, setEditing] = useState(false);
  const p = m.proposal!,
    a = p.action;
  const original =
    "taskId" in a ? data.tasks.find((t) => t.id === a.taskId) : null;
  const initial =
    a.type === "create_task"
      ? a.fields
      : a.type === "update_task"
        ? { ...original, ...a.fields }
        : original;
  const [title, setTitle] = useState(initial?.title ?? ""),
    [due, setDue] = useState(
      a.type === "reschedule_task" ? a.due : (initial?.due ?? ""),
    ),
    [priority, setPriority] = useState(initial?.priority ?? "Medium"),
    [projectId, setProjectId] = useState(
      initial?.projectId ?? data.projects[0]?.id ?? "",
    );
  const readonly = ["open_project", "show_tasks", "get_progress"].includes(
    a.type,
  );
  function submit() {
    let next: Proposal = p;
    if (a.type === "create_task" || a.type === "update_task")
      next = {
        ...p,
        action: {
          ...a,
          fields: {
            title,
            due,
            priority,
            projectId,
            description: initial?.description ?? "",
          },
        },
      };
    if (a.type === "reschedule_task") next = { ...p, action: { ...a, due } };
    approve(m.id, next);
  }
  return (
    <div className="action-proposal">
      <span className="eyebrow">
        {readonly
          ? "Workspace navigation"
          : "Proposed change · approval required"}
      </span>
      <h3>
        {a.type.replaceAll("_", " ")}
        {initial?.title ? `: ${initial.title}` : ""}
      </h3>
      {"due" in a && <p>Due: {a.due}</p>}
      {initial && (
        <p>
          {initial.due} · {initial.priority} priority
        </p>
      )}
      {m.resolved ? (
        <span className="status-pill">{m.resolved}</span>
      ) : (
        !readonly && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {editing && (
                <div className="proposal-edit">
                  {(a.type === "create_task" || a.type === "update_task") && (
                    <>
                      <label>
                        Task title
                        <input
                          required
                          maxLength={180}
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </label>
                      <label>
                        Project
                        <select
                          value={projectId}
                          onChange={(e) => setProjectId(e.target.value)}
                        >
                          <option value="">Unassigned</option>
                          {data.projects
                            .filter(
                              (p) =>
                                p.workspaceId ===
                                (data.identity?.workspaceId ??
                                  "hamid-personal"),
                            )
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Priority
                        <select
                          value={priority}
                          onChange={(e) =>
                            setPriority(e.target.value as typeof priority)
                          }
                        >
                          {["Urgent", "High", "Medium", "Low"].map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                  {a.type !== "complete_task" && (
                    <label>
                      Due date
                      <input
                        required
                        type="date"
                        value={due}
                        onChange={(e) => setDue(e.target.value)}
                      />
                    </label>
                  )}
                </div>
              )}
              <div className="proposal-actions">
                <button className="primary" type="submit">
                  <Check size={14} />
                  Approve
                </button>
                {a.type !== "complete_task" && (
                  <button
                    className="secondary"
                    type="button"
                    onClick={() => setEditing(!editing)}
                  >
                    Edit first
                  </button>
                )}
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
          </>
        )
      )}
    </div>
  );
}
