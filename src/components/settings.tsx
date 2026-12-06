"use client";

import { useState } from "react";
import Link from "next/link";

import { Download, RotateCcw, Check, LockKeyhole } from "lucide-react";

import { useWorkspace } from "./provider";

import { Preferences } from "@/lib/domain";

import { PageHeading } from "./workspace-views";

import { IntelligenceSettings } from "./intelligence-settings";
import { LegacyImport } from "./legacy-import";
import { PlanningSettingsForm } from "./smart-planner";
import { NotificationSettingsForm } from "./notification-settings";
import { WorkflowSettings } from "./workflow-settings";

export function SettingsView() {
  const { data, setPreferences, reset, notify, mode, busy, error } =
    useWorkspace();

  const p = data.preferences;

  const [confirm, setConfirm] = useState(false);

  const [password, setPassword] = useState("");

  const [unlocking, setUnlocking] = useState(false);

  const exportData = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
    );

    const anchor = document.createElement("a");

    anchor.href = url;

    anchor.download = "hamid-os-workspace.json";

    anchor.click();

    URL.revokeObjectURL(url);

    notify("Workspace exported");
  };

  return (
    <div className="workspace-page settings-page">
      <PageHeading
        title="Make this space your own."

        description="The small details that make room for better work."
      />

      <section className="settings-section">
        <div>
          <h2>Atmosphere</h2>

          <p>A setting for every kind of day.</p>
        </div>

        <div className="glass settings-panel">
          <label>
            Time of day
            <select
              aria-label="Time of day"

              value={p.mood}

              onChange={(e) =>
                setPreferences({ mood: e.target.value as Preferences["mood"] })
              }
            >
              {["auto", "morning", "afternoon", "evening", "night"].map((m) => (
                <option key={m} value={m}>
                  {m === "auto"
                    ? "Automatic · Islamabad time"
                    : m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </select>
          </label>

          <label>
            Weather
            <select
              aria-label="Weather"

              value={p.weather}

              onChange={(e) =>
                setPreferences({
                  weather: e.target.value as Preferences["weather"],
                })
              }
            >
              {[
                "live",

                "clear",

                "cloudy",

                "foggy",

                "rainy",

                "stormy",

                "cold",

                "snowy",
              ].map((m) => (
                <option key={m} value={m}>
                  {m === "live"
                    ? "Live · WeatherAPI.com"
                    : `${m[0].toUpperCase() + m.slice(1)} preview`}
                </option>
              ))}
            </select>
          </label>

          <label className="switch-row">
            <span>
              Fixed atmosphere
              <small>
                Freeze the current forest lighting and weather for this visit.
              </small>
            </span>

            <input
              type="checkbox"

              checked={p.fixedAtmosphere ?? false}

              onChange={(e) =>
                setPreferences({ fixedAtmosphere: e.target.checked })
              }
            />
          </label>

          <label>
            Ambient effects intensity
            <input
              type="range"

              min="0"

              max="100"

              value={p.effectsIntensity ?? 35}

              onChange={(e) =>
                setPreferences({ effectsIntensity: Number(e.target.value) })
              }
            />
          </label>

          {p.weather !== "live" && (
            <p className="small muted">
              Preview conditions are simulated. They don’t describe Islamabad’s
              current weather.
            </p>
          )}

          <label>
            Forest intensity <span>{p.intensity}%</span>
            <input
              type="range"

              min={25}

              max={100}

              value={p.intensity}

              onChange={(e) =>
                setPreferences({ intensity: Number(e.target.value) })
              }
            />
          </label>

          <label className="switch-row">
            <span>
              Reduce motion
              <small>A quieter environment with fewer transitions.</small>
            </span>

            <input
              type="checkbox"

              checked={p.reducedMotion}

              onChange={(e) =>
                setPreferences({ reducedMotion: e.target.checked })
              }
            />
          </label>
        </div>
      </section>

      <section className="settings-section">
        <div>
          <h2>Your working rhythm</h2>

          <p>Build a plan that fits your life.</p>
        </div>

        <div className="glass settings-panel">
          <label>
            Daily capacity · hours
            <input
              type="number"

              min={1}

              max={16}

              value={p.capacity}

              onChange={(e) =>
                setPreferences({
                  capacity: Math.min(16, Math.max(1, Number(e.target.value))),
                })
              }
            />
          </label>

          <div className="form-grid">
            <label>
              Workday starts
              <input
                type="time"

                value={p.workStart}

                onChange={(e) => setPreferences({ workStart: e.target.value })}
              />
            </label>

            <label>
              Workday ends
              <input
                type="time"

                value={p.workEnd}

                onChange={(e) => setPreferences({ workEnd: e.target.value })}
              />
            </label>
          </div>

          <label>
            Week starts on
            <select
              value={p.weekStart}

              onChange={(e) =>
                setPreferences({
                  weekStart: e.target.value as Preferences["weekStart"],
                })
              }
            >
              <option>Monday</option>

              <option>Sunday</option>
            </select>
          </label>

          <label>
            Default task view
            <select
              value={p.defaultView}

              onChange={(e) =>
                setPreferences({
                  defaultView: e.target.value as Preferences["defaultView"],
                })
              }
            >
              <option value="list">List</option>

              <option value="board">Board</option>
            </select>
          </label>

          <p className="small muted">
            Working hours are saved as planning preferences. External reminders
            are not connected.
          </p>
        </div>
      </section>

      <section className="settings-section">
        <div>
          <h2>Intelligence & privacy</h2>

          <p>A thoughtful assistant, on your terms.</p>
        </div>

        <div className="glass settings-panel">
          <div className="integration-row">
            <span>
              <strong>Google Gemini</strong>

              <small>Live text chat through a private server route.</small>
            </span>

            <span className="status-pill">Checked on request</span>
          </div>

          <div className="integration-row">
            <span>
              <strong>WeatherAPI.com</strong>

              <small>
                Islamabad conditions · 25-minute cache with stale fallback.
              </small>
            </span>

            <span className="status-pill">Provider checked on request</span>
          </div>

          <p className="small muted">
            API availability is checked when requested. Credentials stay on the
            server. The assistant shares only the task context needed for your
            request.
          </p>

          <label className="switch-row">
            <span>
              Approve AI actions
              <small>Every proposed change requires your confirmation.</small>
            </span>

            <Check size={18} />
          </label>

          <p className="small muted">
            Speech capture starts only from the microphone control. Typed input
            remains available.
          </p>

          {mode === "demo" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();

                setUnlocking(true);

                try {
                  const res = await fetch("/api/unlock", {
                    method: "POST",

                    headers: { "Content-Type": "application/json" },

                    body: JSON.stringify({ password }),
                  });

                  const result = await res.json();

                  if (!res.ok) throw new Error(result.error);

                  setPassword("");

                  notify(
                    "Private integrations unlocked. Refresh to load live weather.",
                  );
                } catch (error) {
                  notify(
                    error instanceof Error ? error.message : "Unable to unlock",
                  );
                } finally {
                  setUnlocking(false);
                }
              }}
            >
              <label>
                Private integration password
                <input
                  type="password"

                  autoComplete="current-password"

                  value={password}

                  onChange={(e) => setPassword(e.target.value)}

                  placeholder="For protected deployments"
                />
              </label>

              <button className="secondary" disabled={!password || unlocking}>
                <LockKeyhole size={14} />

                {unlocking ? "Unlocking…" : "Unlock integrations"}
              </button>
            </form>
          )}
        </div>
      </section>

      <PlanningSettingsForm />
      <NotificationSettingsForm />
      <WorkflowSettings />
      <IntelligenceSettings />
      {mode === "cloud" && <LegacyImport />}

      <section className="settings-section" id="workspace">
        <div>
          <h2>Your workspace</h2>

          <p>Personal, calm, and yours.</p>
        </div>

        <div className="glass settings-panel">
          <div className="integration-row">
            <span>
              <strong>Hamid’s personal workspace</strong>

              <small>Founder · Local sample data</small>
            </span>

            <span className="avatar">H</span>
          </div>

          <p className="muted">
            {mode === "cloud"
              ? "Your private workspace syncs across devices. Team access is not enabled."
              : "Demo data stays in this browser."}
          </p>

          {mode === "cloud" && (
            <button
              className="secondary"
              onClick={async () => {
                const response = await fetch("/api/auth/logout", {
                  method: "POST",
                });
                if (response.ok) {
                  window.location.assign(
                    new URL("/login", window.location.origin).href,
                  );
                } else notify("Sign out failed. Please retry.");
              }}
            >
              Sign out
            </button>
          )}

          <div className="settings-actions">
            {mode === "cloud" && (
              <Link className="secondary" href="/auth/reset">
                Change password
              </Link>
            )}
            <button className="secondary" onClick={exportData}>
              <Download size={15} />
              Export workspace
            </button>

            {mode === "demo" && (
              <button className="secondary" onClick={() => setConfirm(true)}>
                <RotateCcw size={15} />
                Reset sample data
              </button>
            )}
          </div>

          {confirm && (
            <div className="inline-confirm">
              <p>
                Replace local tasks, projects, goals, and preferences with the
                sample workspace? Export first if you want to keep your changes.
              </p>

              <button className="secondary" onClick={() => setConfirm(false)}>
                Keep my work
              </button>

              <button
                className="danger-button"

                onClick={() => {
                  reset();

                  setConfirm(false);
                }}
              >
                Reset workspace
              </button>
            </div>
          )}

          <span className="save-status">
            <Check size={13} />

            {busy
              ? "Saving…"
              : error
                ? "Changes could not be saved. Please retry."
                : "Preferences saved."}
          </span>
        </div>
      </section>
    </div>
  );
}
