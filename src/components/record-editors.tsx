"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { useWorkspace } from "./provider";
import { type Project, type Goal, CATEGORIES, dateKey } from "@/lib/domain";
export function ProjectDetailsEditor({ project }: { project: Project }) {
  const { update, busy, error, notify } = useWorkspace();
  const [draft, setDraft] = useState(project),
    [dirty, setDirty] = useState(false),
    [confirm, setConfirm] = useState(false),
    [step, setStep] = useState("");
  useEffect(() => {
    if (!dirty) setDraft(project);
  }, [project, dirty]);
  const change = (patch: Partial<Project>) => {
    setDirty(true);
    setDraft((d) => ({ ...d, ...patch }));
  };
  return (
    <form
      className="record-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await update((d) => ({
          ...d,
          projects: d.projects.map((p) => (p.id === draft.id ? draft : p)),
        }));
        if (ok) {
          setDirty(false);
          notify("Project saved");
        }
      }}
    >
      <div className="form-grid">
        <label>
          Project name
          <input
            required
            maxLength={180}
            value={draft.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label>
          Category
          <select
            value={draft.category}
            onChange={(e) =>
              change({ category: e.target.value as Project["category"] })
            }
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Start date
          <input
            type="date"
            value={draft.start}
            onChange={(e) => change({ start: e.target.value })}
          />
        </label>
        <label>
          Target date
          <input
            type="date"
            value={draft.target}
            onChange={(e) => change({ target: e.target.value })}
          />
        </label>
      </div>
      <label>
        Description
        <textarea
          value={draft.description}
          rows={2}
          maxLength={20000}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>
      <h3>Milestones</h3>
      {draft.milestones.map((m, i) => (
        <div className="milestone milestone-edit" key={m.id ?? i}>
          <input
            type="checkbox"
            aria-label={`Complete ${m.title}`}
            checked={m.done}
            onChange={() =>
              change({
                milestones: draft.milestones.map((x, j) =>
                  j === i ? { ...x, done: !x.done } : x,
                ),
              })
            }
          />
          <input
            aria-label={`Milestone ${i + 1}`}
            required
            maxLength={180}
            value={m.title}
            onChange={(e) =>
              change({
                milestones: draft.milestones.map((x, j) =>
                  j === i ? { ...x, title: e.target.value } : x,
                ),
              })
            }
          />
          <input
            type="date"
            aria-label={`Milestone ${i + 1} date`}
            value={m.due ?? ""}
            onChange={(e) =>
              change({
                milestones: draft.milestones.map((x, j) =>
                  j === i ? { ...x, due: e.target.value } : x,
                ),
              })
            }
          />
          <button
            type="button"
            className="icon-button"
            disabled={!i}
            aria-label={`Move milestone ${i + 1} up`}
            onClick={() => {
              const next = [...draft.milestones];
              [next[i - 1], next[i]] = [next[i], next[i - 1]];
              change({ milestones: next });
            }}
          >
            ↑
          </button>
          <button
            type="button"
            className="icon-button"
            aria-label={`Remove milestone ${i + 1}`}
            onClick={() =>
              change({ milestones: draft.milestones.filter((_, j) => i !== j) })
            }
          >
            <X size={14} />
          </button>
        </div>
      ))}
      <div className="center-actions">
        <input
          aria-label="New milestone"
          placeholder="A meaningful milestone…"
          value={step}
          maxLength={180}
          onChange={(e) => setStep(e.target.value)}
        />
        <button
          className="secondary"
          type="button"
          onClick={() => {
            if (step.trim()) {
              change({
                milestones: [
                  ...draft.milestones,
                  { id: crypto.randomUUID(), title: step.trim(), done: false },
                ],
              });
              setStep("");
            }
          }}
        >
          <Plus size={15} />
          Add
        </button>
      </div>
      <label className="project-notes">
        Notes
        <textarea
          rows={5}
          aria-label="Notes"
          value={draft.notes}
          maxLength={50000}
          onChange={(e) => change({ notes: e.target.value })}
        />
      </label>
      <small className="muted">
        {dirty ? "Unsaved changes" : "All changes saved"}
      </small>
      {error && (
        <>
          <p className="auth-message" role="alert">
            {error}
          </p>
          <button
            className="secondary"
            type="button"
            onClick={() => {
              setDraft(project);
              setDirty(false);
            }}
          >
            Load latest saved version
          </button>
        </>
      )}
      <div className="settings-actions">
        <button className="primary" disabled={busy || !dirty}>
          {busy ? "Saving…" : "Save project"}
        </button>
        <button
          className="secondary"
          type="button"
          onClick={() => setConfirm(!confirm)}
        >
          {project.archivedAt ? "Restore project" : "Archive project"}
        </button>
      </div>
      {confirm && (
        <div className="inline-confirm">
          <p>
            {project.archivedAt
              ? "Restore this project to your active workspace?"
              : "Archive this project? Its tasks and history will be kept."}
          </p>
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={async () => {
              if (
                await update((d) => ({
                  ...d,
                  projects: d.projects.map((p) =>
                    p.id === project.id
                      ? {
                          ...p,
                          archivedAt: p.archivedAt
                            ? undefined
                            : new Date().toISOString(),
                        }
                      : p,
                  ),
                }))
              ) {
                setConfirm(false);
                notify(
                  project.archivedAt ? "Project restored" : "Project archived",
                );
              }
            }}
          >
            Confirm
          </button>
        </div>
      )}
    </form>
  );
}
export function NewProjectForm({ onDone }: { onDone: () => void }) {
  const { data, update, busy, error, notify } = useWorkspace(),
    router = useRouter();
  const [draft, setDraft] = useState<Project>(() => ({
    id: crypto.randomUUID(),
    workspaceId: data.identity?.workspaceId ?? "hamid-personal",
    name: "",
    description: "",
    category: "Development",
    status: "Active",
    start: dateKey(),
    target: "",
    notes: "",
    milestones: [],
  }));
  return (
    <form
      className="glass project-create"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await update((d) => ({
            ...d,
            projects: [...d.projects, { ...draft, name: draft.name.trim() }],
          }))
        ) {
          notify("Project created");
          onDone();
          router.push(`/projects/${draft.id}`);
        }
      }}
    >
      <label>
        Project name
        <input
          required
          autoFocus
          maxLength={180}
          placeholder="What are you building?"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </label>
      <label>
        Category
        <select
          value={draft.category}
          onChange={(e) =>
            setDraft({
              ...draft,
              category: e.target.value as Project["category"],
            })
          }
        >
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label>
        Target date
        <input
          type="date"
          value={draft.target}
          onChange={(e) => setDraft({ ...draft, target: e.target.value })}
        />
      </label>
      <button className="primary" disabled={busy}>
        {busy ? "Saving…" : "Create project"}
      </button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
export function GoalEditor({
  goal,
  onDone,
}: {
  goal?: Goal;
  onDone: () => void;
}) {
  const { update, busy, error, notify } = useWorkspace();
  const [draft, setDraft] = useState<Goal>(
    () =>
      goal ?? {
        id: crypto.randomUUID(),
        name: "",
        description: "",
        category: "Professional",
        current: 0,
        target: 1,
        unit: "steps",
        deadline: "",
      },
  );
  const [confirm, setConfirm] = useState(false);
  return (
    <form
      className="glass workspace-panel record-editor"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          await update((d) => ({
            ...d,
            goals: goal
              ? d.goals.map((g) => (g.id === goal.id ? draft : g))
              : [...d.goals, draft],
          }))
        ) {
          notify("Goal saved");
          onDone();
        }
      }}
    >
      <h2>{goal ? "Edit goal" : "A new direction"}</h2>
      <label>
        Goal name
        <input
          autoFocus
          required
          maxLength={180}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </label>
      <label>
        Description
        <textarea
          rows={2}
          value={draft.description}
          onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        />
      </label>
      <div className="form-grid">
        <label>
          Category
          <select
            value={draft.category}
            onChange={(e) =>
              setDraft({
                ...draft,
                category: e.target.value as Goal["category"],
              })
            }
          >
            <option>Professional</option>
            <option>Personal</option>
          </select>
        </label>
        <label>
          Unit
          <input
            required
            maxLength={80}
            value={draft.unit}
            onChange={(e) => setDraft({ ...draft, unit: e.target.value })}
          />
        </label>
        <label>
          Current progress
          <input
            type="number"
            min={0}
            step="any"
            required
            value={draft.current}
            onChange={(e) =>
              setDraft({ ...draft, current: Number(e.target.value) })
            }
          />
        </label>
        <label>
          Target
          <input
            type="number"
            min={0.001}
            step="any"
            required
            value={draft.target}
            onChange={(e) =>
              setDraft({ ...draft, target: Number(e.target.value) })
            }
          />
        </label>
        <label>
          Deadline
          <input
            type="date"
            value={draft.deadline}
            onChange={(e) => setDraft({ ...draft, deadline: e.target.value })}
          />
        </label>
      </div>
      {error && (
        <p className="auth-message" role="alert">
          {error}
        </p>
      )}
      <div className="settings-actions">
        <button className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save goal"}
        </button>
        {goal && error && (
          <button
            type="button"
            className="secondary"
            onClick={() => setDraft(goal)}
          >
            Load latest saved version
          </button>
        )}
        <button type="button" className="secondary" onClick={onDone}>
          Cancel
        </button>
        {goal && (
          <button
            type="button"
            className="secondary"
            onClick={() => setConfirm(!confirm)}
          >
            Delete goal
          </button>
        )}
      </div>
      {confirm && (
        <div className="inline-confirm">
          <p>Delete this goal? This cannot be undone.</p>
          <button
            type="button"
            className="danger-button"
            disabled={busy}
            onClick={async () => {
              if (
                await update((d) => ({
                  ...d,
                  goals: d.goals.filter((g) => g.id !== goal!.id),
                }))
              ) {
                notify("Goal deleted");
                onDone();
              }
            }}
          >
            Delete goal
          </button>
        </div>
      )}
    </form>
  );
}
