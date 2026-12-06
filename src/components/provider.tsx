"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import {
  type WorkspaceData,
  type Task,
  type Preferences,
  dateKey,
} from "@/lib/domain";
import { createSeed } from "@/data/seed";
import { localRepository } from "@/data/repository";
import { applyAction, type Proposal } from "@/lib/assistant-actions";
import { emptyWorkspace } from "@/lib/workspace-defaults";
import { workspaceChanges } from "@/lib/workspace-changes";
import { browserSupabase } from "@/lib/supabase/browser";
type Mutation = (data: WorkspaceData) => WorkspaceData;
type Store = {
  data: WorkspaceData;
  ready: boolean;
  mode: "demo" | "cloud";
  busy: boolean;
  error: string;
  notice: string;
  notify: (text: string) => void;
  update: (fn: Mutation) => Promise<boolean>;
  saveTask: (task: Task) => Promise<boolean>;
  removeTask: (id: string) => Promise<boolean>;
  completeTask: (id: string) => Promise<boolean>;
  setPreferences: (p: Partial<Preferences>) => Promise<boolean>;
  reset: () => void;
  editTask: Task | "new" | null;
  setEditTask: (task: Task | "new" | null) => void;
  now: Date;
  commitAction: (proposal: Proposal) => Promise<boolean>;
  refresh: () => Promise<boolean>;
  intelligenceCommand: (
    feature: string,
    command: unknown,
    revision?: number,
  ) => Promise<boolean>;
  focus: (
    action: "start" | "pause" | "resume" | "stop" | "heartbeat",
    session?: string,
    task?: string,
    planned?: number,
  ) => Promise<boolean>;
};
const Context = createContext<Store | null>(null);
export function WorkspaceProvider({
  children,
  mode = "demo",
  identity,
}: {
  children: ReactNode;
  mode?: "demo" | "cloud";
  identity?: WorkspaceData["identity"];
}) {
  const [data, setData] = useState<WorkspaceData>(() =>
    mode === "cloud"
      ? emptyWorkspace(identity)
      : createSeed(new Date("2026-12-05T10:00:00Z")),
  );
  const [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, notify] = useState("");
  const [editTask, setEditTask] = useState<Task | "new" | null>(null),
    [now, setNow] = useState(new Date("2026-12-05T10:00:00Z"));
  const current = useRef(data),
    queue = useRef<Promise<unknown>>(Promise.resolve()),
    alive = useRef(true);
  const pendingWrites = useRef(new Map<string, unknown>());
  const install = useCallback((next: WorkspaceData) => {
    current.current = next;
    if (alive.current) setData(next);
  }, []);
  const request = useCallback(
    async (path: string, body?: unknown) => {
      const response = await fetch(path, {
        method: body ? "POST" : "GET",
        cache: "no-store",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const result = await response.json();
      if (!response.ok) {
        if (response.status === 409) {
          pendingWrites.current.clear();
          try {
            const latest = await fetch("/api/workspace", { cache: "no-store" });
            if (latest.ok) install(await latest.json());
          } catch {
            /* Form drafts stay open while the connection is unavailable. */
          }
        }
        if (response.status === 401 || response.status === 403) {
          install(emptyWorkspace(identity));
          setEditTask(null);
          window.location.assign(
            new URL("/login?reason=access", window.location.origin).href,
          );
        }
        throw Error(
          result.error ?? "The change could not be saved. Please retry.",
        );
      }
      return result as WorkspaceData;
    },
    [identity, install],
  );
  const enqueue = useCallback((work: () => Promise<void>) => {
    const next = queue.current.then(async () => {
      if (!alive.current) return false;
      setBusy(true);
      try {
        await work();
        setError("");
        return true;
      } catch (e) {
        const message = e instanceof Error ? e.message : "Please try again.";
        setError(message);
        notify(message);
        return false;
      } finally {
        if (alive.current) setBusy(false);
      }
    });
    queue.current = next;
    return next;
  }, []);
  const refresh = useCallback(
    () =>
      enqueue(async () => {
        if (mode === "cloud") install(await request("/api/workspace"));
        setReady(true);
      }),
    [enqueue, install, mode, request],
  );
  const mutate = useCallback(
    (fn: Mutation, operation = crypto.randomUUID(), kind = "edit") =>
      enqueue(async () => {
        const before = current.current,
          next = fn(before);
        if (mode === "demo") {
          localRepository.save(next);
          install(next);
          return;
        }
        const changes = workspaceChanges(before, next);
        if (!Object.keys(changes).length) return;
        const fingerprint = JSON.stringify(changes);
        const payload = pendingWrites.current.get(fingerprint) ?? {
          revision: before.revision,
          operation,
          kind,
          changes,
        };
        pendingWrites.current.set(fingerprint, payload);
        if (pendingWrites.current.size > 50)
          pendingWrites.current.delete(
            pendingWrites.current.keys().next().value!,
          );
        install(await request("/api/workspace", payload));
        pendingWrites.current.delete(fingerprint);
      }),
    [enqueue, mode, install, request],
  );
  useEffect(() => {
    alive.current = true;
    setNow(new Date());
    if (mode === "demo") {
      try {
        install(localRepository.load() ?? createSeed());
      } catch {
        install(createSeed());
        notify("Saved data could not be read. A sample workspace is open.");
      }
      setReady(true);
    } else void refresh();
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => {
      alive.current = false;
      clearInterval(timer);
    };
  }, [mode, install, refresh]);
  useEffect(() => {
    if (mode !== "cloud") return;
    const focus = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", focus);
    document.addEventListener("visibilitychange", focus);
    const poll = setInterval(focus, 60000);
    const {
      data: { subscription },
    } = browserSupabase().auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") {
        install(emptyWorkspace(identity));
        setEditTask(null);
        window.location.assign(new URL("/login", window.location.origin).href);
      }
    });
    return () => {
      window.removeEventListener("focus", focus);
      clearInterval(poll);
      document.removeEventListener("visibilitychange", focus);
      subscription.unsubscribe();
    };
  }, [mode, refresh, identity, install]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  const focus = useCallback(
    (
      action: "start" | "pause" | "resume" | "stop" | "heartbeat",
      session?: string,
      task?: string,
      planned?: number,
    ) =>
      enqueue(async () => {
        if (mode !== "cloud")
          throw Error(
            "Server focus tracking is available in your signed-in workspace.",
          );
        install(
          await request("/api/focus", {
            action,
            session,
            task,
            planned,
            operation: crypto.randomUUID(),
          }),
        );
      }),
    [enqueue, install, mode, request],
  );
  useEffect(() => {
    if (mode !== "cloud" || !ready) return;
    const timer = setInterval(() => {
      const open = current.current.sessions.find((s) => s.status === "running");
      if (open && document.visibilityState === "visible")
        void focus("heartbeat", open.id);
    }, 60000);
    const pause = () => {
      const open = current.current.sessions.find((s) => s.status === "running");
      if (open)
        void fetch("/api/focus", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "pause",
            session: open.id,
            operation: crypto.randomUUID(),
          }),
          keepalive: true,
        });
    };
    window.addEventListener("pagehide", pause);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", pause);
    };
  }, [mode, ready, focus]);
  const saveTask = async (task: Task) => {
    const ok = await mutate((d) => ({
      ...d,
      tasks: d.tasks.some((t) => t.id === task.id)
        ? d.tasks.map((t) =>
            t.id === task.id
              ? {
                  ...task,
                  workspaceId: d.identity?.workspaceId ?? task.workspaceId,
                  ownerId: d.identity?.userId ?? task.ownerId,
                }
              : t,
          )
        : [
            {
              ...task,
              workspaceId: d.identity?.workspaceId ?? task.workspaceId,
              ownerId: d.identity?.userId ?? task.ownerId,
            },
            ...d.tasks,
          ],
    }));
    if (ok) {
      notify(
        mode === "cloud" ? "Task saved" : "Task saved to your local workspace",
      );
      setEditTask(null);
    }
    return ok;
  };
  const removeTask = async (id: string) => {
    const ok = await mutate((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== id),
    }));
    if (ok) {
      setEditTask(null);
      notify("Task deleted");
    }
    return ok;
  };
  const completeTask = async (id: string) => {
    const ok = await mutate((d) => ({
      ...d,
      tasks: d.tasks.map((t) =>
        t.id === id
          ? {
              ...t,
              status: t.status === "Done" ? "To do" : "Done",
              completedAt:
                t.status === "Done" ? undefined : new Date().toISOString(),
            }
          : t,
      ),
    }));
    if (ok) notify("Task updated");
    return ok;
  };
  return (
    <Context.Provider
      value={{
        data,
        ready,
        mode,
        busy,
        error,
        notice,
        notify,
        update: mutate,
        saveTask,
        removeTask,
        completeTask,
        setPreferences: (p) =>
          mutate((d) => ({ ...d, preferences: { ...d.preferences, ...p } })),
        reset: () => {
          if (mode === "demo") void mutate(() => createSeed());
        },
        editTask,
        setEditTask,
        now,
        refresh,
        intelligenceCommand: (feature, command, revision) =>
          enqueue(async () => {
            if (mode !== "cloud")
              throw Error("Sign in to save intelligent schedules.");
            const fingerprint = JSON.stringify({ feature, command });
            const payload = pendingWrites.current.get(fingerprint) ?? {
              revision: revision ?? current.current.revision,
              operation: crypto.randomUUID(),
              command,
            };
            pendingWrites.current.set(fingerprint, payload);
            install(await request(`/api/intelligence/${feature}`, payload));
            pendingWrites.current.delete(fingerprint);
          }),
        focus,
        commitAction: async (p) => {
          const ok =
            mode === "demo"
              ? await mutate((d) => applyAction(d, p), p.id, "assistant")
              : await enqueue(async () => {
                  install(
                    await request("/api/workspace/action", {
                      revision: p.baseRevision ?? current.current.revision,
                      proposal: p,
                    }),
                  );
                });
          if (ok)
            notify(
              mode === "cloud"
                ? "Approved and saved"
                : "Approved & saved locally",
            );
          return ok;
        },
      }}
    >
      {mode === "cloud" && !ready ? (
        <main id="main" className="auth-screen">
          <div className="auth-forest" aria-hidden="true" />
          <section className="auth-card">
            <h1>
              {error
                ? "Your workspace is unavailable"
                : "Opening your workspace…"}
            </h1>
            <p role="status">
              {error || "Loading your projects, tasks, and preferences."}
            </p>
            {error && (
              <button className="primary" onClick={() => void refresh()}>
                Try again
              </button>
            )}
          </section>
        </main>
      ) : (
        children
      )}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const store = useContext(Context);
  if (!store) throw Error("WorkspaceProvider is required");
  return store;
}
export function newTask(projectId = ""): Task {
  return {
    id: crypto.randomUUID(),
    workspaceId: "hamid-personal",
    ownerId: "hamid-founder",
    title: "",
    description: "",
    projectId,
    status: "To do",
    priority: "Medium",
    due: dateKey(),
    minutes: 30,
    category: "Development",
    tags: [],
    checklist: [],
    repeat: "Never",
    visibility: "personal",
  };
}
