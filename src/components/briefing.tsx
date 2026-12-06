"use client";
import Link from "next/link";
import { useId, useState } from "react";
import {
  X,
  Volume2,
  Check,
  Clock3,
  CalendarDays,
  Sparkles,
  ChevronDown,
} from "lucide-react";
import { useWorkspace } from "./provider";
import { useBriefing } from "./briefing-provider";
import { useSpeech } from "./speech-provider";
import { dateKey, shiftDate } from "@/lib/domain";
import { zonedInstant } from "@/lib/recurrence";
import { notificationReminder } from "@/lib/notifications";
import type { Reminder } from "@/lib/intelligence";
function SnoozeMenu({ reminder: r }: { reminder: Reminder }) {
  const { acknowledge } = useBriefing(),
    { now } = useWorkspace();
  const [custom, setCustom] = useState("");
  return (
    <details className="snooze-menu">
      <summary aria-label={`Snooze ${r.title}`} title="Snooze reminder">
        <Clock3 size={14} />
      </summary>
      <div className="glass">
        <button
          onClick={() => acknowledge(r, "snooze", now.getTime() + 15 * 60000)}
        >
          15 minutes
        </button>
        <button
          onClick={() => acknowledge(r, "snooze", now.getTime() + 3600000)}
        >
          1 hour
        </button>
        <button
          onClick={() =>
            acknowledge(
              r,
              "snooze",
              Date.parse(
                zonedInstant(
                  shiftDate(dateKey(now), 1),
                  "09:00",
                  "Asia/Karachi",
                ),
              ),
            )
          }
        >
          Tomorrow · 9 AM
        </button>
        <label>
          Custom · Islamabad
          <input
            aria-label={`Custom snooze ${r.title}`}
            type="datetime-local"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
          />
        </label>
        <button
          disabled={!custom}
          onClick={() => {
            if (custom) {
              const [d, t] = custom.split("T");
              acknowledge(
                r,
                "snooze",
                Date.parse(zonedInstant(d, t, "Asia/Karachi")),
              );
            }
          }}
        >
          Apply snooze
        </button>
      </div>
    </details>
  );
}
export function ReminderList({
  limit = 3,
  history = false,
}: {
  limit?: number;
  history?: boolean;
}) {
  const { reminders, acknowledge, markRead } = useBriefing(),
    { data, completeTask, setEditTask } = useWorkspace();
  const [tab, setTab] = useState("Active");
  const items =
    tab === "Active"
      ? reminders
      : (data.intelligence?.notifications ?? [])
          .filter((e) =>
            tab === "Snoozed"
              ? e.status === "snoozed"
              : ["dismissed", "cancelled", "pending"].includes(e.status),
          )
          .map((e) => ({
            ...notificationReminder(e),
            detail: `${e.status}${e.snoozed_until ? " · " + new Intl.DateTimeFormat("en", { timeZone: "Asia/Karachi", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(e.snoozed_until)) : ""} · ${e.detail}`,
          }));
  return (
    <div className="smart-reminders">
      {history && data.intelligence?.notifications && (
        <div className="tabs notification-tabs">
          {["Active", "Snoozed", "History"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      {items.slice(0, limit).map((r) => {
        const task = data.tasks.find((t) => t.id === r.taskId);
        return (
          <div
            className={`smart-reminder ${!r.readAt ? "reminder-unread" : ""}`}
            key={r.id}
          >
            <div>
              <strong>{r.title}</strong>
              <small>{r.detail}</small>
            </div>
            <div className="reminder-actions">
              {task ? (
                <>
                  <button
                    title="Open or reschedule task"
                    aria-label={`Open ${r.title}`}
                    onClick={() => {
                      markRead(r);
                      setEditTask(task);
                    }}
                  >
                    <CalendarDays size={14} />
                  </button>
                  <button
                    title="Mark complete"
                    aria-label={`Complete reminder ${r.title}`}
                    onClick={() => completeTask(task.id)}
                  >
                    <Check size={14} />
                  </button>
                </>
              ) : (
                <Link
                  href={
                    r.href ??
                    (r.projectId ? `/projects/${r.projectId}` : "/today")
                  }
                  title="Open reminder"
                  onClick={() => markRead(r)}
                >
                  Open
                </Link>
              )}
              {tab !== "History" && <SnoozeMenu reminder={r} />}
              <button
                title="Dismiss reminder"
                aria-label={`Dismiss reminder ${r.title}`}
                onClick={() => acknowledge(r, "dismiss")}
              >
                <X size={14} />
              </button>
            </div>
          </div>
        );
      })}
      {!items.length && (
        <p className="small muted">
          {tab === "Active"
            ? "You are all caught up on current reminders."
            : "No notifications in this view."}
        </p>
      )}
    </div>
  );
}
export function BriefingPanel({ enabled }: { enabled: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const contentId = useId();
  const { briefing, dismissed, dismissBriefing } = useBriefing(),
    { data } = useWorkspace(),
    speech = useSpeech();
  const text = [
    briefing.greeting,
    briefing.summary,
    ...briefing.reminders.map((r) => `${r.title}. ${r.detail}.`),
    briefing.weatherSummary,
  ]
    .filter(Boolean)
    .join(" ");
  if (!enabled || dismissed) return null;
  return (
    <aside
      className={`briefing-panel glass ${expanded ? "briefing-expanded" : ""}`}
      aria-label="Daily briefing"
    >
      <div className="card-heading">
        <span className="briefing-label">
          <Sparkles size={15} />
          HAMID AI · Daily briefing
        </span>
        <button
          className="briefing-toggle"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => setExpanded(!expanded)}
        >
          <Sparkles size={16} />
          <span>
            Daily briefing <small>{briefing.reminders.length} reminders</small>
          </span>
          <ChevronDown size={16} />
        </button>
        <button
          className="icon-button"
          aria-label="Dismiss daily briefing"
          onClick={dismissBriefing}
        >
          <X size={16} />
        </button>
      </div>
      <div className="briefing-content" id={contentId}>
        <ReminderList limit={2} />
        <div className="briefing-actions">
          <Link href="/tasks">View Tasks</Link>
          <Link href="/assistant">Ask Assistant</Link>
          {data.preferences.speakBriefing && (
            <button onClick={() => speech.speak(text)}>
              <Volume2 size={14} />
              Play Briefing
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
