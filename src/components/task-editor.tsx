"use client";
import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X, Plus, Trash2, Copy, Check } from "lucide-react";
import { useWorkspace, newTask } from "./provider";
import { Task, STATUSES, CATEGORIES } from "@/lib/domain";
import { RecurrenceBuilder, defaultRecurrence } from "./recurrence-builder";
import { dateKey } from "@/lib/domain";
import { recurrenceSchema } from "@/lib/recurrence";
import { TaskPlanningFlags } from "./task-planning-flags";
export function TaskEditor() {
  const { editTask, setEditTask, data } = useWorkspace();
  const isNew =
    editTask === "new" ||
    !!(
      editTask &&
      typeof editTask !== "string" &&
      !data.tasks.some((t) => t.id === editTask.id)
    );
  return (
    <Dialog.Root
      open={!!editTask}
      onOpenChange={(o) => !o && setEditTask(null)}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="task-drawer"
          aria-describedby="task-description"
        >
          <Dialog.Title className="drawer-title">
            {isNew ? "A little closer to your goals." : "Task details"}
          </Dialog.Title>
          <Dialog.Description id="task-description">
            {isNew
              ? "Give your next step a place to start."
              : "Thoughtful progress, one detail at a time."}
          </Dialog.Description>
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close task details"
          >
            <X size={19} />
          </Dialog.Close>
          {editTask && (
            <TaskForm
              key={typeof editTask === "string" ? "new" : editTask.id}
              task={editTask === "new" ? newTask() : editTask}
              isNew={isNew}
            />
          )}
          {!isNew && editTask && typeof editTask !== "string" && (
            <TaskPlanningFlags
              task={data.tasks.find((t) => t.id === editTask.id) ?? editTask}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
function TaskForm({ task, isNew }: { task: Task; isNew: boolean }) {
  const {
    data,
    saveTask,
    removeTask,
    notify,
    mode,
    busy,
    error,
    intelligenceCommand,
    setEditTask,
  } = useWorkspace();
  const [draft, setDraft] = useState(task);
  const [check, setCheck] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [recurring, setRecurring] = useState(false),
    [rule, setRule] = useState(() => defaultRecurrence(task.due || dateKey()));
  const [enabled, setEnabled] = useState(false);
  const change = (patch: Partial<Task>) =>
    setDraft((d) => ({ ...d, ...patch }));
  return (
    <form
      className="task-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!draft.title.trim()) return;
        if (recurring) {
          if (!recurrenceSchema.safeParse(rule).success) return;
          const ok = await intelligenceCommand("recurrence", {
            action: "create",
            id: draft.id,
            projectId: draft.projectId,
            config: rule,
            template: {
              title: draft.title.trim(),
              description: draft.description,
              priority: draft.priority,
              category: draft.category,
              minutes: draft.minutes,
              tags: draft.tags,
              checklist: draft.checklist.map((c) => c.title),
            },
            enabled,
          });
          if (ok) {
            notify("Recurring schedule saved");
            setEditTask(null);
          }
          return;
        }
        saveTask({
          ...draft,
          title: draft.title.trim(),
          completedAt:
            draft.status === "Done"
              ? (draft.completedAt ?? new Date().toISOString())
              : undefined,
        });
      }}
    >
      <label>
        Task name
        <input
          autoFocus
          required
          maxLength={180}
          placeholder="What would you like to move forward?"
          value={draft.title}
          onChange={(e) => change({ title: e.target.value })}
        />
      </label>
      <label>
        Description
        <textarea
          rows={4}
          placeholder="A little context goes a long way…"
          value={draft.description}
          onChange={(e) => change({ description: e.target.value })}
        />
      </label>
      <div className="form-grid">
        <label>
          Project
          <select
            value={draft.projectId}
            onChange={(e) =>
              change({
                projectId: e.target.value,
                category:
                  data.projects.find((p) => p.id === e.target.value)
                    ?.category ?? draft.category,
              })
            }
          >
            <option value="">Unassigned</option>
            {data.projects
              .filter((p) => !p.archivedAt || p.id === draft.projectId)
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
            aria-label="Priority"
            value={draft.priority}
            onChange={(e) =>
              change({ priority: e.target.value as Task["priority"] })
            }
          >
            {["Urgent", "High", "Medium", "Low"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select
            value={draft.status}
            onChange={(e) =>
              change({ status: e.target.value as Task["status"] })
            }
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Due date
          <input
            type="date"
            value={draft.due}
            onChange={(e) => change({ due: e.target.value, dueAt: undefined })}
          />
        </label>
        <label>
          Estimate · minutes
          <input
            type="number"
            min={0}
            max={1440}
            step={5}
            required
            value={draft.minutes}
            onChange={(e) => change({ minutes: Number(e.target.value) })}
          />
        </label>
        <label>
          Due time · Islamabad (optional)
          <input
            type="time"
            disabled={!draft.due}
            value={
              draft.dueAt
                ? new Intl.DateTimeFormat("en-GB", {
                    timeZone: "Asia/Karachi",
                    hour: "2-digit",
                    minute: "2-digit",
                    hourCycle: "h23",
                  }).format(new Date(draft.dueAt))
                : ""
            }
            onChange={(e) =>
              change({
                dueAt: e.target.value
                  ? `${draft.due}T${e.target.value}:00+05:00`
                  : undefined,
              })
            }
          />
        </label>
        <label>
          Schedule
          <select
            value={recurring ? "recurring" : "once"}
            disabled={!isNew}
            onChange={(e) => setRecurring(e.target.value === "recurring")}
          >
            <option value="once">One task</option>
            <option value="recurring">Recurring schedule</option>
          </select>
        </label>
        <label>
          Category
          <select
            value={draft.category}
            onChange={(e) =>
              change({ category: e.target.value as Task["category"] })
            }
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      </div>
      {task.recurrenceRuleId && (
        <p>
          This edits only this occurrence. Manage the series under Tasks →
          Recurring tasks.
        </p>
      )}
      {recurring && (
        <fieldset>
          <legend>Recurring schedule</legend>
          <RecurrenceBuilder value={rule} onChange={setRule} />
          <label className="inline-choice">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />{" "}
            Enable automatic task generation
          </label>
          <p>Unchecked schedules are saved paused.</p>
        </fieldset>
      )}
      <label>
        Tags
        <input
          value={draft.tags.join(", ")}
          onChange={(e) =>
            change({
              tags: e.target.value
                .split(",")
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
          placeholder="Separate with commas"
        />
      </label>
      <fieldset className="checklist">
        <legend>Small steps</legend>
        {draft.checklist.map((c, index) => (
          <div key={c.id}>
            <button
              type="button"
              className={`checkbox ${c.done ? "checked" : ""}`}
              aria-label={`Mark ${c.title} ${c.done ? "incomplete" : "complete"}`}
              onClick={() =>
                change({
                  checklist: draft.checklist.map((x) =>
                    x.id === c.id ? { ...x, done: !x.done } : x,
                  ),
                })
              }
            >
              {c.done && <Check size={12} />}
            </button>
            <input
              aria-label={`Step ${index + 1}`}
              value={c.title}
              maxLength={180}
              onChange={(e) =>
                change({
                  checklist: draft.checklist.map((x) =>
                    x.id === c.id ? { ...x, title: e.target.value } : x,
                  ),
                })
              }
            />
            <button
              type="button"
              className="icon-button"
              aria-label={`Move ${c.title} up`}
              disabled={!index}
              onClick={() => {
                const next = [...draft.checklist];
                [next[index - 1], next[index]] = [next[index], next[index - 1]];
                change({ checklist: next });
              }}
            >
              ↑
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Remove ${c.title}`}
              onClick={() =>
                change({
                  checklist: draft.checklist.filter((x) => x.id !== c.id),
                })
              }
            >
              <X size={14} />
            </button>
          </div>
        ))}
        <div>
          <input
            aria-label="New checklist step"
            placeholder="Add a small step…"
            value={check}
            onChange={(e) => setCheck(e.target.value)}
          />
          <button
            type="button"
            className="icon-button"
            aria-label="Add checklist step"
            onClick={() => {
              if (check.trim()) {
                change({
                  checklist: [
                    ...draft.checklist,
                    {
                      id: crypto.randomUUID(),
                      title: check.trim(),
                      done: false,
                    },
                  ],
                });
                setCheck("");
              }
            }}
          >
            <Plus size={17} />
          </button>
        </div>
      </fieldset>
      <p className="muted small">
        {mode === "cloud"
          ? "Private workspace · Synced across your devices"
          : "Saved in this browser · Demo workspace"}
      </p>
      {error && (
        <p className="auth-message" role="alert">
          {error}
        </p>
      )}
      {error && mode === "cloud" && (
        <div className="settings-actions">
          <button
            className="secondary"
            type="button"
            onClick={() => {
              const saved = data.tasks.find((t) => t.id === task.id);
              if (saved) setDraft(saved);
              else
                setDraft({
                  ...draft,
                  id: crypto.randomUUID(),
                  updatedAt: undefined,
                  checklist: draft.checklist.map((c) => ({
                    ...c,
                    id: crypto.randomUUID(),
                  })),
                });
            }}
          >
            {data.tasks.some((t) => t.id === task.id)
              ? "Load latest saved version"
              : "Keep draft as a new task"}
          </button>
        </div>
      )}
      <div className="drawer-actions">
        {!isNew && (
          <>
            <button
              type="button"
              className="icon-button danger"
              aria-label="Delete task"
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={17} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Duplicate task"
              onClick={async () => {
                const ok = await saveTask({
                  ...draft,
                  id: crypto.randomUUID(),
                  title: `${draft.title} (copy)`,
                  status: "To do",
                  completedAt: undefined,
                  updatedAt: undefined,
                  checklist: draft.checklist.map((c) => ({
                    ...c,
                    id: crypto.randomUUID(),
                  })),
                });
                if (ok) notify("Task duplicated");
              }}
            >
              <Copy size={17} />
            </button>
          </>
        )}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Saving…" : isNew ? "Create task" : "Save changes"}
        </button>
      </div>
      {confirmDelete && (
        <div className="inline-confirm">
          <p>Delete this task? This cannot be undone.</p>
          <button
            type="button"
            className="secondary"
            onClick={() => setConfirmDelete(false)}
          >
            Keep task
          </button>
          <button
            type="button"
            className="danger-button"
            onClick={() => removeTask(task.id)}
          >
            Delete task
          </button>
        </div>
      )}
    </form>
  );
}
