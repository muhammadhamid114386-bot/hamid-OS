"use client";
import { useState } from "react";
import { localRepository } from "@/data/repository";
import { legacyPreview, prepareLegacyImport } from "@/lib/legacy-import";
import { useWorkspace } from "./provider";
export function LegacyImport() {
  const { data, refresh, busy } = useWorkspace();
  const [preview, setPreview] = useState<ReturnType<
      typeof legacyPreview
    > | null>(null),
    [selected, setSelected] = useState<string[]>([]),
    [preferences, setPreferences] = useState(false),
    [message, setMessage] = useState(""),
    [saving, setSaving] = useState(false);
  const picked = preview?.rows.filter((r) => selected.includes(r.key)) ?? [];
  const required =
    preview?.data.projects.filter(
      (p) =>
        !selected.includes(`projects:${p.id}`) &&
        preview.data.tasks.some(
          (t) => selected.includes(`tasks:${t.id}`) && t.projectId === p.id,
        ),
    ) ?? [];
  async function submit() {
    if (!preview || !data.identity || saving) return;
    setSaving(true);
    setMessage("");
    try {
      const p = await prepareLegacyImport(
        preview.data,
        selected,
        data.identity,
      );
      const changes = {
        projects: {
          upsert: p.projects.map((record) => ({ record })),
          delete: [],
        },
        tasks: {
          upsert: p.mappedTasks.map((record) => ({ record })),
          delete: [],
        },
        goals: { upsert: p.goals.map((record) => ({ record })), delete: [] },
        ...(preferences ? { preferences: preview.data.preferences } : {}),
      };
      const response = await fetch("/api/workspace/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revision: data.revision,
          operation: crypto.randomUUID(),
          changes,
          sessions: p.sessions,
        }),
      });
      const result = await response.json();
      if (!response.ok) throw Error(result.error);
      await refresh();
      setSelected([]);
      setMessage(
        "Import complete. Existing cloud records were kept, and your original browser data is untouched.",
      );
    } catch (e) {
      setMessage(
        e instanceof Error
          ? e.message
          : "Import failed. Your original data is untouched.",
      );
    } finally {
      setSaving(false);
    }
  }
  function backup() {
    if (!preview) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(preview.data, null, 2)], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "hamid-os-legacy-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <section className="settings-section">
      <div>
        <h2>Bring your work along</h2>
        <p>Review the data saved in this browser.</p>
      </div>
      <div className="glass settings-panel">
        <p className="small muted">
          Import selected work into your private workspace. Sample records are
          excluded by default. The original browser data stays intact.
        </p>
        <button
          className="secondary"
          onClick={() => {
            try {
              const saved = localRepository.load();
              if (!saved) {
                setMessage("No legacy workspace was found in this browser.");
                return;
              }
              const next = legacyPreview(saved);
              setPreview(next);
              setSelected(
                next.rows
                  .filter(
                    (r) =>
                      r.classification === "created" ||
                      r.classification === "edited",
                  )
                  .map((r) => r.key),
              );
              setMessage("");
            } catch {
              setMessage(
                "The saved workspace could not be read. The original data has not been changed.",
              );
            }
          }}
        >
          Preview browser data
        </button>
        {preview && (
          <>
            <div className="legacy-list">
              {preview.rows.map((r) => (
                <label className="switch-row" key={r.key}>
                  <span>
                    {r.title}
                    <small>
                      {r.kind} ·{" "}
                      {r.classification === "review"
                        ? "Needs review"
                        : r.classification}
                      {r.kind === "sessions" ? " · Date and minutes only" : ""}
                    </small>
                  </span>
                  <input
                    type="checkbox"
                    checked={selected.includes(r.key)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, r.key]
                          : selected.filter((k) => k !== r.key),
                      )
                    }
                  />
                </label>
              ))}
            </div>
            <label className="switch-row">
              <span>
                Import browser preferences
                <small>
                  Replace matching cloud preferences with this browser’s
                  settings.
                </small>
              </span>
              <input
                type="checkbox"
                checked={preferences}
                onChange={(e) => setPreferences(e.target.checked)}
              />
            </label>
            <p className="small muted">
              {picked.length} selected.
              {required.length > 0
                ? ` Linked projects also included: ${required.map((p) => p.name).join(", ")}.`
                : ""}{" "}
              Saved sample activity is excluded. Repeating an import keeps
              existing cloud records.
            </p>
            <div className="settings-actions">
              <button className="secondary" onClick={backup}>
                Download original backup
              </button>
              <button
                className="primary"
                disabled={saving || busy || (!picked.length && !preferences)}
                onClick={() => void submit()}
              >
                {saving ? "Importing…" : "Import selected work"}
              </button>
            </div>
          </>
        )}
        {message && (
          <p className="auth-message" role="status">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
