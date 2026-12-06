"use client";
import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "./provider";
import {
  defaultNotificationSettings,
  notificationSettingsSchema,
} from "@/lib/notifications";
export function NotificationSettingsForm() {
  const { data, busy, intelligenceCommand } = useWorkspace();
  const [draft, setDraft] = useState(() => ({
      ...defaultNotificationSettings,
      ...data.intelligence?.notificationSettings,
    })),
    [permission, setPermission] = useState("checking"),
    [message, setMessage] = useState("");
  useEffect(
    () =>
      setPermission(
        typeof Notification === "undefined"
          ? "unsupported"
          : Notification.permission,
      ),
    [],
  );
  const enable = async () => {
    if (typeof Notification === "undefined") {
      setMessage(
        "This browser does not support desktop notifications. In-app reminders still work.",
      );
      return;
    }
    const result = await Notification.requestPermission();
    setPermission(result);
    if (result !== "granted") {
      setMessage(
        "Browser permission was not granted. In-app reminders continue to work.",
      );
      return;
    }
    const next = { ...draft, browser: true };
    if (
      await intelligenceCommand("notifications", {
        action: "settings",
        settings: next,
      })
    ) {
      setDraft(next);
      setMessage(
        "Browser notifications enabled for this signed-in browser while the app is open.",
      );
    }
  };
  return (
    <section className="settings-section">
      <div>
        <h2>Reminders & notifications</h2>
        <p>
          Background reminders are saved even while the dashboard is closed.
        </p>
      </div>
      <form
        className="glass settings-panel task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await intelligenceCommand("notifications", {
              action: "settings",
              settings: draft,
            })
          )
            setMessage("Notification preferences saved.");
        }}
      >
        <div className="notification-toggles">
          {(
            [
              ["dueSoon", "Due soon"],
              ["dueToday", "Due today"],
              ["overdue", "Overdue work"],
              ["priority", "Priority & active work"],
              ["plans", "Upcoming plan blocks"],
              ["reviews", "Daily & weekly reviews"],
              ["milestones", "Project milestones"],
              ["recurrence", "New recurring occurrences"],
            ] as const
          ).map(([key, label]) => (
            <label className="inline-choice" key={key}>
              <input
                type="checkbox"
                checked={draft[key]}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [key]: e.target.checked }))
                }
              />
              {label}
            </label>
          ))}
        </div>
        <label className="inline-choice">
          <input
            type="checkbox"
            checked={draft.quiet}
            onChange={(e) =>
              setDraft((d) => ({ ...d, quiet: e.target.checked }))
            }
          />{" "}
          Quiet hours · Islamabad
        </label>
        <div className="form-grid">
          {(
            [
              ["quietFrom", "Quiet from"],
              ["quietUntil", "Quiet until"],
              ["dailyReview", "Daily review"],
              ["weeklyReview", "Weekly review"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="time"
                value={draft[key]}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, [key]: e.target.value }))
                }
              />
            </label>
          ))}
          <label>
            Weekly review day
            <select
              value={draft.weeklyDay}
              onChange={(e) =>
                setDraft((d) => ({ ...d, weeklyDay: Number(e.target.value) }))
              }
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
        </div>
        <button
          className="primary"
          disabled={
            busy || !notificationSettingsSchema.safeParse(draft).success
          }
        >
          Save reminder preferences
        </button>
        <div className="browser-notification-option">
          <strong>Browser notifications</strong>
          <p>
            {draft.browser ? "Enabled in preferences" : "Off"} · Permission:{" "}
            {permission}. Delivery needs the app open; closed-browser Web Push
            is not enabled.
          </p>
          {!draft.browser ? (
            <button
              type="button"
              disabled={busy || permission === "unsupported"}
              onClick={() => void enable()}
            >
              Enable browser notifications
            </button>
          ) : (
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                const next = { ...draft, browser: false };
                if (
                  await intelligenceCommand("notifications", {
                    action: "settings",
                    settings: next,
                  })
                )
                  setDraft(next);
              }}
            >
              Turn browser notifications off
            </button>
          )}
        </div>
        {message && <p role="status">{message}</p>}
      </form>
    </section>
  );
}
export function BrowserNotificationDelivery() {
  const { data, mode, ready, intelligenceCommand } = useWorkspace(),
    last = useRef(0),
    shown = useRef(new Set<string>());
  const settings = {
    ...defaultNotificationSettings,
    ...data.intelligence?.notificationSettings,
  };
  useEffect(() => {
    if (
      mode !== "cloud" ||
      !ready ||
      !settings.browser ||
      !data.preferences.reminders ||
      typeof Notification === "undefined" ||
      Notification.permission !== "granted" ||
      document.visibilityState !== "visible"
    )
      return;
    const events = data.intelligence?.notifications ?? [];
    for (const id of data.intelligence?.browserBatch ?? []) {
      if (shown.current.has(id)) continue;
      shown.current.add(id);
      const e = events.find((e) => e.id === id);
      if (!e) continue;
      try {
        const n = new Notification(e.title, {
          body: e.detail,
          tag: `hamid:${e.id}`,
        });
        n.onclick = () => {
          window.focus();
          window.location.assign(e.href);
          n.close();
        };
      } catch {
        /* Permission changes never interrupt the dashboard. */
      }
    }
    if (
      Date.now() - last.current < 60000 ||
      !events.some(
        (e) => e.status === "delivered" && !e.read_at && !e.browser_claimed_at,
      )
    )
      return;
    last.current = Date.now();
    void intelligenceCommand("notifications", { action: "browser_claim" });
  }, [data, settings.browser, mode, ready, intelligenceCommand]);
  return null;
}
