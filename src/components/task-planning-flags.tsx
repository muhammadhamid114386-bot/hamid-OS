"use client";
import { useWorkspace } from "./provider";
import type { Task } from "@/lib/domain";
export function TaskPlanningFlags({ task }: { task: Task }) {
  const { data, busy, intelligenceCommand } = useWorkspace(),
    trait = data.intelligence?.traits?.[task.id] ?? {
      pinned: false,
      needsReview: false,
    },
    milestones =
      data.projects.find((p) => p.id === task.projectId)?.milestones ?? [];
  const save = (patch: Partial<typeof trait>) =>
    void intelligenceCommand("planner", {
      action: "trait",
      taskId: task.id,
      pinned: trait.pinned,
      needsReview: trait.needsReview,
      ...patch,
    });
  return (
    <section className="task-planning-flags">
      <h3>Planning flags</h3>
      <p>Saved immediately, separately from task details.</p>
      <label className="inline-choice">
        <input
          type="checkbox"
          disabled={busy}
          checked={trait.pinned}
          onChange={(e) => save({ pinned: e.target.checked })}
        />{" "}
        Pin as a planning priority
      </label>
      <label className="inline-choice">
        <input
          type="checkbox"
          disabled={busy}
          checked={trait.needsReview}
          onChange={(e) => save({ needsReview: e.target.checked })}
        />{" "}
        Add to my review list
      </label>
      <label>
        Project milestone
        <select
          disabled={busy}
          value={trait.milestoneId ?? ""}
          onChange={(e) =>
            void intelligenceCommand("planner", {
              action: "trait",
              taskId: task.id,
              pinned: trait.pinned,
              needsReview: trait.needsReview,
              milestoneId: e.target.value || null,
            })
          }
        >
          <option value="">No milestone dependency</option>
          {milestones.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
              {m.done ? " · complete" : ""}
            </option>
          ))}
        </select>
      </label>
    </section>
  );
}
