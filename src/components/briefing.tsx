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
export function ReminderList({ limit = 3 }: { limit?: number }) {
  const { reminders, acknowledge } = useBriefing(),
    { data, completeTask, setEditTask } = useWorkspace();
  return (
    <div className="smart-reminders">
      {reminders.slice(0, limit).map((r) => {
        const task = data.tasks.find((t) => t.id === r.taskId);
        return (
          <div className="smart-reminder" key={r.id}>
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
                    onClick={() => setEditTask(task)}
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
                <Link href={`/projects/${r.projectId}`} title="Open project">
                  Open
                </Link>
              )}
              <button
                title="Snooze reminder for 1 hour"
                aria-label={`Snooze ${r.title}`}
                onClick={() => acknowledge(r, "snooze")}
              >
                <Clock3 size={14} />
              </button>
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
      {!reminders.length && (
        <p className="small muted">You are all caught up on urgent tasks.</p>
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
