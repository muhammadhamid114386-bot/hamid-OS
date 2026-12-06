"use client";
import { useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Focus, Pause, Play, Square, X } from "lucide-react";
import { useWorkspace } from "./provider";
export function CloudFocusDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
}) {
  const { data, focus, busy, error } = useWorkspace();
  const [task, setTask] = useState(""),
    [planned, setPlanned] = useState(25),
    [clock, setClock] = useState(0);
  const active = data.sessions.find(
    (s) => s.status === "running" || s.status === "paused",
  );
  const [anchor, setAnchor] = useState({ server: 0, client: 0 });
  useEffect(() => {
    setAnchor({
      server: Date.parse(data.serverNow ?? new Date().toISOString()),
      client: Date.now(),
    });
  }, [data.serverNow]);
  useEffect(() => {
    const timer = setInterval(() => setClock(Date.now()), 500);
    return () => clearInterval(timer);
  }, []);
  const serverClock =
    anchor.server + Math.max(0, (clock || anchor.client) - anchor.client);
  const expired = active?.leaseExpiresAt
    ? serverClock > Date.parse(active.leaseExpiresAt)
    : false;
  const elapsed =
    (active?.durationSeconds ?? 0) +
    (active?.runningSince
      ? Math.max(
          0,
          (Math.min(serverClock, Date.parse(active.leaseExpiresAt!)) -
            Date.parse(active.runningSince)) /
            1000,
        )
      : 0);
  const seconds = Math.max(
    0,
    Math.ceil((active?.plannedSeconds ?? planned * 60) - elapsed),
  );
  const running = active?.status === "running" && !expired;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="modal-overlay" />
        <Dialog.Content
          className="focus-dialog"
          aria-describedby="focus-description"
        >
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close focus session"
          >
            <X size={20} />
          </Dialog.Close>
          <Focus size={30} />
          <Dialog.Title>One thing at a time.</Dialog.Title>
          <Dialog.Description id="focus-description">
            A little space for uninterrupted work.
          </Dialog.Description>
          {!active && (
            <div className="focus-options">
              <label>
                Focus task
                <select
                  aria-label="Focus task"
                  value={task}
                  onChange={(e) => setTask(e.target.value)}
                >
                  <option value="">Open focus</option>
                  {data.tasks
                    .filter((t) => t.status !== "Done")
                    .map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.title}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Minutes
                <input
                  aria-label="Focus duration"
                  type="number"
                  min={1}
                  max={360}
                  value={planned}
                  onChange={(e) => setPlanned(Number(e.target.value))}
                />
              </label>
            </div>
          )}
          {active?.taskId && (
            <p className="muted small">
              {data.tasks.find((t) => t.id === active.taskId)?.title ??
                "Open focus"}
            </p>
          )}
          <div className="focus-clock">
            {String(Math.floor(seconds / 60)).padStart(2, "0")}
            <span>:</span>
            {String(seconds % 60).padStart(2, "0")}
          </div>
          <div className="center-actions">
            <button
              className="primary"
              disabled={busy || !planned}
              onClick={() =>
                void focus(
                  active ? (running ? "pause" : "resume") : "start",
                  active?.id,
                  task || undefined,
                  planned * 60,
                )
              }
            >
              {running ? <Pause size={16} /> : <Play size={16} />}{" "}
              {busy
                ? "Saving…"
                : running
                  ? "Pause"
                  : active
                    ? "Resume"
                    : "Begin focus"}
            </button>
            {active && (
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void focus("stop", active.id)}
              >
                <Square size={15} />
                Finish
              </button>
            )}
          </div>
          {error && (
            <p className="auth-message" role="alert">
              {error}
            </p>
          )}
          <p className="small muted">
            {expired
              ? "Connection paused. Resume when you’re ready."
              : "You can close this panel. Focus stays active while this browser is connected."}
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
