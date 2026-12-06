"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import {
  WorkspaceData,
  Task,
  Activity,
  Preferences,
  dateKey,
} from "@/lib/domain";
import { createSeed } from "@/data/seed";
import { localRepository } from "@/data/repository";
import { applyAction, Proposal } from "@/lib/assistant-actions";
type Store = {
  data: WorkspaceData;
  ready: boolean;
  notice: string;
  notify: (text: string) => void;
  update: (fn: (data: WorkspaceData) => WorkspaceData) => void;
  saveTask: (task: Task) => void;
  removeTask: (id: string) => void;
  completeTask: (id: string) => void;
  setPreferences: (p: Partial<Preferences>) => void;
  reset: () => void;
  editTask: Task | "new" | null;
  setEditTask: (task: Task | "new" | null) => void;
  now: Date;
  commitAction: (proposal: Proposal) => void;
};
const Context = createContext<Store | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<WorkspaceData>(() =>
    createSeed(new Date("2026-12-05T10:00:00Z")),
  );
  const [ready, setReady] = useState(false);
  const [notice, notify] = useState("");
  const [editTask, setEditTask] = useState<Task | "new" | null>(null);
  const [now, setNow] = useState(new Date("2026-12-05T10:00:00Z"));
  const current = useRef(data);
  useEffect(() => {
    current.current = data;
  }, [data]);
  useEffect(() => {
    try {
      setData(localRepository.load() ?? createSeed());
    } catch {
      setData(createSeed());
      notify(
        "Saved data could not be loaded. A fresh sample workspace is open.",
      );
    }
    setNow(new Date());
    setReady(true);
    const timer = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localRepository.save(data);
    } catch {
      notify(
        "Browser storage is unavailable. Changes last for this session only.",
      );
    }
  }, [data, ready]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => notify(""), 5000);
    return () => clearTimeout(timer);
  }, [notice]);
  const update = useCallback(
    (fn: (d: WorkspaceData) => WorkspaceData) => setData(fn),
    [],
  );
  const record = (text: string, kind: Activity["kind"] = "task"): Activity => ({
    id: crypto.randomUUID(),
    text,
    kind,
    at: new Date().toISOString(),
  });
  const saveTask = (task: Task) => {
    setData((d) => ({
      ...d,
      tasks: d.tasks.some((t) => t.id === task.id)
        ? d.tasks.map((t) => (t.id === task.id ? task : t))
        : [task, ...d.tasks],
      activity: [record(`${task.title} saved`), ...d.activity].slice(0, 60),
    }));
    notify("Task saved to your local workspace");
    setEditTask(null);
  };
  const completeTask = (id: string) =>
    setData((d) => {
      const t = d.tasks.find((t) => t.id === id);
      if (!t) return d;
      const done = t.status !== "Done";
      notify(done ? "Task completed. One step closer." : "Task reopened");
      return {
        ...d,
        tasks: d.tasks.map((t) =>
          t.id === id
            ? {
                ...t,
                status: done ? "Done" : "To do",
                completedAt: done ? new Date().toISOString() : undefined,
              }
            : t,
        ),
        activity: [
          record(`${t.title} ${done ? "completed" : "reopened"}`),
          ...d.activity,
        ].slice(0, 60),
      };
    });
  const removeTask = (id: string) => {
    setData((d) => ({
      ...d,
      tasks: d.tasks.filter((t) => t.id !== id),
      activity: [record("Task deleted"), ...d.activity],
    }));
    setEditTask(null);
    notify("Task deleted");
  };
  return (
    <Context.Provider
      value={{
        data,
        ready,
        notice,
        notify,
        update,
        saveTask,
        removeTask,
        completeTask,
        setPreferences: (p) =>
          setData((d) => ({ ...d, preferences: { ...d.preferences, ...p } })),
        reset: () => {
          setData(createSeed());
          notify("Sample workspace restored");
        },
        editTask,
        setEditTask,
        now,
        commitAction: (proposal) => {
          const next = applyAction(current.current, proposal);
          localRepository.save(next);
          current.current = next;
          setData(next);
          notify("Approved & saved locally");
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const store = useContext(Context);
  if (!store) throw new Error("WorkspaceProvider is required");
  return store;
}
export function newTask(projectId = "project-1"): Task {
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
