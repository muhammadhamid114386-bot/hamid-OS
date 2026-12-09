import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  useCallback,
  type ReactNode,
} from "react";
import { AppState, Platform } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import type { Session } from "@supabase/supabase-js";
import * as Crypto from "expo-crypto";
import { supabase } from "../services/supabase";
import { secureSession, AUTH_STORAGE_KEY } from "../services/secure-session";
import { api, ApiError } from "../services/api";
import { isDesignPreview, apiUrl } from "../services/config";
import { EncryptedCache } from "../services/sync/cache";
import {
  cacheSnapshot,
  canRebase,
  overlayPending,
  eligibleOfflineTask,
  type QueuedMutation,
} from "../services/sync/queue";
import type { WorkspaceData, Task, Project, Goal } from "@hamid/domain";
import { workspaceChanges } from "@hamid/workspace-changes";
import {
  weatherSchema,
  type CurrentWeather,
  staleWeather,
} from "@hamid/weather";
import { designFixture } from "../dev/fixture";
import { assertCurrentRecord, assertCurrentSnapshot } from "../lib/edit-guard";
import {
  removeDeviceRegistration,
  schedulePersonalReminders,
  watchPushTokenChanges,
} from "../services/notifications";
type Store = {
  session: Session | null;
  authReady: boolean;
  data: WorkspaceData | null;
  weather: CurrentWeather | null;
  now: Date;
  online: boolean;
  loading: boolean;
  refreshing: boolean;
  error: string;
  ops: QueuedMutation[];
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  refreshWeather: () => Promise<void>;
  saveTask: (task: Task) => Promise<void>;
  completeTask: (task: Task) => Promise<void>;
  saveProject: (project: Project) => Promise<void>;
  saveGoal: (goal: Goal) => Promise<void>;
  command: (feature: string, command: unknown) => Promise<void>;
  commit: (next: WorkspaceData) => Promise<void>;
  discardOperation: (id: string) => Promise<void>;
  notice: (message: string) => void;
  preview: boolean;
};
const Context = createContext<Store | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const fixture = useRef(isDesignPreview ? designFixture() : null);
  const [session, setSession] = useState<Session | null>(null),
    [authReady, setAuthReady] = useState(isDesignPreview),
    [data, setData] = useState<WorkspaceData | null>(
      fixture.current?.data ?? null,
    ),
    [weather, setWeather] = useState<CurrentWeather | null>(
      fixture.current?.weather ?? null,
    ),
    [now, setNow] = useState(new Date()),
    [online, setOnline] = useState(true),
    [loading, setLoading] = useState(!isDesignPreview),
    [refreshing, setRefreshing] = useState(false),
    [error, setError] = useState(""),
    [ops, setOps] = useState<QueuedMutation[]>([]);
  const cache = useRef<EncryptedCache | null>(null),
    activeUser = useRef<string | null>(null),
    base = useRef<WorkspaceData | null>(fixture.current?.data ?? null),
    onlineRef = useRef(true),
    inFlight = useRef<Promise<void> | null>(null),
    lifetime = useRef(0);
  const install = useCallback(
    async (snapshot: WorkspaceData, db: EncryptedCache) => {
      if (
        activeUser.current !== snapshot.identity?.userId ||
        cache.current !== db
      )
        return;
      const pending = await db.operations();
      if (
        activeUser.current !== snapshot.identity?.userId ||
        cache.current !== db
      )
        return;
      base.current = snapshot;
      setOps(pending);
      setData(
        overlayPending(
          onlineRef.current ? snapshot : cacheSnapshot(snapshot),
          pending,
        ),
      );
      await db.set("workspace", cacheSnapshot(snapshot));
      void schedulePersonalReminders(cacheSnapshot(snapshot)).catch(() => {});
    },
    [],
  );
  const invalidate = useCallback(async (message: string) => {
    const previous = cache.current;
    lifetime.current++;
    activeUser.current = null;
    cache.current = null;
    base.current = null;
    setData(null);
    setOps([]);
    setWeather(null);
    setError(message);
    setLoading(false);
    await removeDeviceRegistration(onlineRef.current).catch(() => {});
    if (previous) await previous.purge().catch(() => {});
    await supabase.auth.signOut({ scope: "local" }).catch(() => {});
    await secureSession.removeItem(AUTH_STORAGE_KEY);
    await secureSession.removeItem(AUTH_STORAGE_KEY + "-code-verifier");
    setSession(null);
  }, []);
  const refresh = useCallback(async () => {
    if (isDesignPreview) return;
    if (inFlight.current) return inFlight.current;
    const db = cache.current,
      uid = activeUser.current;
    if (!db || !uid || !onlineRef.current) return;
    const work = (async () => {
      setRefreshing(true);
      try {
        const auth = (await supabase.auth.getSession()).data.session;
        if (activeUser.current !== uid) return;
        if (auth?.user.id !== uid)
          throw new ApiError("Sign in to verify this account.", 401);
        // Bind the entire replay to one identity, even if the active session changes mid-request.
        const boundApi = <T,>(path: string, body?: unknown) =>
          api<T>(path, body, auth.access_token);
        let snapshot = await boundApi<WorkspaceData>("/api/workspace");
        if (activeUser.current !== uid || snapshot.identity?.userId !== uid)
          return;
        const pending = await db.operations();
        for (const original of pending) {
          if (activeUser.current !== uid || !onlineRef.current) break;
          if (snapshot.appliedActionIds?.includes(original.id)) {
            await db.deleteOperation(original.id);
            continue;
          }
          if (original.state === "conflict" || original.state === "failed")
            continue;
          if (
            original.userId !== uid ||
            original.workspaceId !== snapshot.identity?.workspaceId
          ) {
            await db.saveOperation({
              ...original,
              state: "failed",
              error: "This change belongs to a different account or workspace.",
            });
            continue;
          }
          await db.saveOperation({ ...original, state: "sending" });
          if (activeUser.current !== uid) return;
          try {
            snapshot = await boundApi<WorkspaceData>("/api/workspace", {
              revision: snapshot.revision,
              operation: original.id,
              kind: "edit",
              changes: original.changes,
            });
            if (activeUser.current !== uid) return;
            await db.deleteOperation(original.id);
          } catch (e) {
            const failure =
              e instanceof ApiError
                ? e
                : new ApiError("Connection interrupted.", 0);
            if (failure.status === 401 || failure.status === 403) throw failure;
            if (failure.status === 409) {
              snapshot = await boundApi<WorkspaceData>("/api/workspace");
              if (canRebase(original, snapshot)) {
                try {
                  snapshot = await boundApi<WorkspaceData>("/api/workspace", {
                    revision: snapshot.revision,
                    operation: original.id,
                    kind: "edit",
                    changes: original.changes,
                  });
                  await db.deleteOperation(original.id);
                  continue;
                } catch {
                  /* A second concurrent edit is shown for explicit review. */
                }
              }
              await db.saveOperation({
                ...original,
                state: "conflict",
                error:
                  "This record changed on another device. Review the local draft before saving again.",
              });
            } else if (failure.status === 422) {
              await db.saveOperation({
                ...original,
                state: "failed",
                error: failure.message,
              });
              snapshot = await boundApi<WorkspaceData>("/api/workspace");
            } else {
              await db.saveOperation({
                ...original,
                state: "pending",
                error: failure.message,
              });
              setError(failure.message);
              break;
            }
          }
        }
        await install(snapshot, db);
        setLoading(false);
        const fresh = await db.operations();
        if (!fresh.some((o) => o.error)) setError("");
      } catch (e) {
        const failure =
          e instanceof ApiError
            ? e
            : new ApiError(
                e instanceof Error ? e.message : "Refresh failed.",
                0,
              );
        if (activeUser.current !== uid) return;
        if (failure.status === 401 || failure.status === 403) {
          await invalidate(failure.message);
          return;
        }
        setError(failure.message);
        setLoading(false);
      } finally {
        if (activeUser.current === uid) setRefreshing(false);
      }
    })();
    inFlight.current = work;
    try {
      await work;
    } finally {
      if (inFlight.current === work) inFlight.current = null;
    }
  }, [install, invalidate]);
  useEffect(() => {
    if (isDesignPreview) return;
    const subscription = supabase.auth.onAuthStateChange((_event, next) => {
      const nextId = next?.user.id ?? null;
      if (activeUser.current !== nextId) {
        const previous = cache.current;
        cache.current = null;
        base.current = null;
        setData(null);
        setOps([]);
        setWeather(null);
        setError("");
        inFlight.current = null;
        if (previous) void previous.purge().catch(() => {});
      }
      activeUser.current = next?.user.id ?? null;
      setSession(next);
      setAuthReady(true);
    });
    void (async () => {
      try {
        const net = await NetInfo.fetch();
        onlineRef.current =
          net.isConnected !== false && net.isInternetReachable !== false;
        setOnline(onlineRef.current);
        const result = await supabase.auth.getSession();
        let next = result.data.session;
        if (!next && !onlineRef.current) {
          const raw = await secureSession.getItem(AUTH_STORAGE_KEY);
          if (raw) {
            const saved = JSON.parse(raw);
            if (saved.user?.id && saved.access_token && saved.refresh_token)
              next = saved;
          }
        }
        activeUser.current = next?.user.id ?? null;
        setSession(next);
      } catch {
        setError("Your secure session could not be restored. Sign in again.");
      } finally {
        setAuthReady(true);
      }
    })();
    return () => subscription.data.subscription.unsubscribe();
  }, []);
  const userId = session?.user.id;
  useEffect(() => {
    if (isDesignPreview || !authReady) return;
    const epoch = ++lifetime.current;
    let disposed = false;
    let ownedDb: EncryptedCache | null = null;
    setLoading(true);
    if (!userId) {
      setLoading(false);
      return;
    }
    activeUser.current = userId;
    void (async () => {
      try {
        if (Platform.OS === "web")
          throw Error(
            "Use the native Android build for secure authenticated access. Web mode is only for isolated design previews.",
          );
        const previous = cache.current;
        if (previous && previous.userId !== userId) await previous.purge();
        const db = await EncryptedCache.open(userId);
        ownedDb = db;
        if (
          disposed ||
          epoch !== lifetime.current ||
          activeUser.current !== userId
        ) {
          await db.close();
          return;
        }
        cache.current = db;
        const saved = await db.readSnapshot();
        for (const op of await db.operations())
          if (op.state === "sending")
            await db.saveOperation({ ...op, state: "pending" });
        if (saved) {
          const age = Date.now() - Date.parse(saved.serverNow ?? "");
          if (
            !onlineRef.current &&
            (!Number.isFinite(age) || age > 7 * 86400000)
          )
            throw Error(
              "Connect to verify workspace access before reopening this older cache.",
            );
          await install(saved, db);
          setLoading(false);
        }
        const cachedWeather = await db.get<CurrentWeather>("weather");
        if (cachedWeather)
          setWeather({
            ...cachedWeather,
            isStale: staleWeather(cachedWeather),
          });
        if (onlineRef.current) await refresh();
        else if (!saved) {
          setError("Connect once to load your authorized personal workspace.");
          setLoading(false);
        }
      } catch (e) {
        if (!disposed) {
          setError(
            e instanceof Error &&
              e.message.length < 240 &&
              !/Exception|HostFunction/.test(e.message)
              ? e.message
              : "Your secure local storage could not be opened. Restart HAMID OS and try again.",
          );
          setLoading(false);
        }
      }
    })();
    return () => {
      disposed = true;
      if (ownedDb) {
        if (cache.current === ownedDb) cache.current = null;
        void ownedDb.close().catch(() => {});
      }
    };
  }, [userId, authReady, install, refresh]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000);
    if (isDesignPreview) return () => clearInterval(timer);
    const net = NetInfo.addEventListener((state) => {
      const connected =
        state.isConnected !== false && state.isInternetReachable !== false;
      onlineRef.current = connected;
      setOnline(connected);
      if (!connected)
        setData((current) => (current ? cacheSnapshot(current) : null));
      if (connected) void refresh();
    });
    const app = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
        setNow(new Date());
        void refresh();
      } else supabase.auth.stopAutoRefresh();
    });
    supabase.auth.startAutoRefresh();
    const poll = setInterval(() => {
      if (AppState.currentState === "active") void refresh();
    }, 60000);
    return () => {
      clearInterval(timer);
      clearInterval(poll);
      net();
      app.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, [refresh]);
  useEffect(() => {
    if (isDesignPreview || !data?.identity?.workspaceId || !userId || !online)
      return;
    const workspaceId = data.identity.workspaceId;
    let timer: ReturnType<typeof setTimeout>;
    const changed = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 600);
    };
    const channel = supabase
      .channel("mobile-" + workspaceId)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "tasks",
          filter: "workspace_id=eq." + workspaceId,
        },
        changed,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "projects",
          filter: "workspace_id=eq." + workspaceId,
        },
        changed,
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "workspace_memberships",
          filter: "user_id=eq." + userId,
        },
        changed,
      )
      .subscribe();
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [data?.identity?.workspaceId, userId, online, refresh]);
  useEffect(() => {
    if (!online || !data?.identity || isDesignPreview) return;
    return watchPushTokenChanges(data);
  }, [data, online]);
  const refreshWeather = useCallback(async () => {
    if (isDesignPreview) return;
    const uid = activeUser.current;
    if (!uid || !onlineRef.current) throw Error("Connect to refresh weather.");
    const response = await fetch(apiUrl + "/api/weather/current?refresh=1", {
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw Error(
        "Weather connection unavailable. The last observation is retained.",
      );
    const observation = weatherSchema.parse(await response.json());
    if (activeUser.current === uid) {
      setWeather({ ...observation, isStale: staleWeather(observation) });
      await cache.current?.set("weather", observation);
    }
  }, []);
  useEffect(() => {
    if (isDesignPreview || !userId || !online) return;
    const load = () => void refreshWeather().catch(() => {});
    load();
    const timer = setInterval(() => {
      if (AppState.currentState === "active") load();
    }, 15 * 60000);
    return () => {
      clearInterval(timer);
    };
  }, [userId, online, refreshWeather]);
  async function saveTask(task: Task) {
    const snapshot = base.current;
    if (!snapshot?.identity) throw Error("Load your workspace first.");
    if (isDesignPreview) {
      const next = {
        ...snapshot,
        tasks: snapshot.tasks.some((t) => t.id === task.id)
          ? snapshot.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...snapshot.tasks],
      };
      base.current = next;
      setData(next);
      return;
    }
    assertCurrentRecord(
      task,
      snapshot.tasks.find((t) => t.id === task.id),
      "This task",
    );
    if (!eligibleOfflineTask(task, snapshot)) {
      if (!onlineRef.current)
        throw Error(
          "This recurring, shared, or client-linked task requires a connection.",
        );
      await commit({
        ...snapshot,
        tasks: snapshot.tasks.some((t) => t.id === task.id)
          ? snapshot.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...snapshot.tasks],
      });
      return;
    }
    const db = cache.current;
    if (!db || db.userId !== snapshot.identity.userId)
      throw Error("Secure cache is unavailable.");
    const pending = await db.operations(),
      existing = pending.find(
        (o) =>
          ["pending", "sending"].includes(o.state) &&
          o.changes.tasks?.upsert.some((t) => t.record.id === task.id),
      );
    if (existing?.state === "sending")
      throw Error("The previous save is finishing. Please try again.");
    const prior = overlayPending(snapshot, pending),
      next = {
        ...prior,
        tasks: prior.tasks.some((t) => t.id === task.id)
          ? prior.tasks.map((t) => (t.id === task.id ? task : t))
          : [task, ...prior.tasks],
      };
    const changes = workspaceChanges(prior, next);
    if (!changes.tasks?.upsert.length) return;
    if (existing) {
      const previous = existing.changes.tasks!.upsert.find(
        (t) => t.record.id === task.id,
      )!;
      changes.tasks.upsert[0].expectedUpdatedAt = previous.expectedUpdatedAt;
    }
    const operation: QueuedMutation = {
      id: existing?.id ?? Crypto.randomUUID(),
      userId: snapshot.identity.userId,
      workspaceId: snapshot.identity.workspaceId,
      revision: snapshot.revision ?? 0,
      changes,
      state: "pending",
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    await db.saveOperation(operation);
    const list = await db.operations();
    if (activeUser.current !== operation.userId || cache.current !== db) return;
    const optimistic = overlayPending(snapshot, list);
    setOps(list);
    setData(optimistic);
    void schedulePersonalReminders(cacheSnapshot(optimistic)).catch(() => {});
    setError("");
    if (onlineRef.current) await refresh();
    const savedOperation = (await db.operations()).find(
      (op) => op.id === operation.id,
    );
    if (
      savedOperation?.state === "failed" ||
      savedOperation?.state === "conflict"
    )
      throw Error(
        savedOperation.error ?? "Review this local change before saving.",
      );
  }
  async function commit(next: WorkspaceData) {
    const previous = base.current;
    if (!previous?.identity || !onlineRef.current)
      throw Error("Connect to save this change.");
    if (isDesignPreview) {
      base.current = next;
      setData(next);
      return;
    }
    assertCurrentSnapshot(next, previous);
    const db = cache.current;
    if (!db) throw Error("Secure workspace is unavailable.");
    const pending = await db.operations();
    if (pending.some((o) => ["pending", "sending"].includes(o.state)))
      throw Error("Synchronize pending tasks before making this change.");
    const auth = (await supabase.auth.getSession()).data.session;
    if (
      auth?.user.id !== previous.identity.userId ||
      activeUser.current !== previous.identity.userId
    )
      throw Error("Account changed. Reopen this screen.");
    const result = await api<WorkspaceData>(
      "/api/workspace",
      {
        revision: previous.revision,
        operation: Crypto.randomUUID(),
        kind: "edit",
        changes: workspaceChanges(previous, next),
      },
      auth.access_token,
    );
    await install(result, db);
  }
  async function command(feature: string, command: unknown) {
    if (!onlineRef.current || !base.current)
      throw Error("This action requires a connection.");
    if (isDesignPreview)
      throw Error(
        "Planning and settings are disabled in the isolated design preview.",
      );
    const db = cache.current;
    if (!db) throw Error("Secure workspace unavailable.");
    const snapshot = base.current;
    const auth = (await supabase.auth.getSession()).data.session;
    if (
      !auth ||
      !snapshot.identity ||
      auth.user.id !== snapshot.identity.userId ||
      activeUser.current !== snapshot.identity.userId
    )
      throw Error("Account changed. Reopen this screen.");
    const result = await api<WorkspaceData>(
      "/api/intelligence/" + encodeURIComponent(feature),
      {
        revision: snapshot.revision,
        operation: Crypto.randomUUID(),
        command,
      },
      auth.access_token,
    );
    await install(result, db);
  }
  const value: Store = {
    session,
    authReady,
    data,
    weather: weather
      ? { ...weather, isStale: weather.isStale || staleWeather(weather) }
      : null,
    now,
    online,
    loading,
    refreshing,
    error,
    ops,
    preview: isDesignPreview,
    notice: setError,
    refresh,
    refreshWeather,
    signIn: async (email, password) => {
      setError("");
      const result = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (result.error) throw Error(result.error.message);
    },
    signOut: () => invalidate(""),
    saveTask,
    completeTask: (task) =>
      saveTask({
        ...task,
        status: task.status === "Done" ? "To do" : "Done",
        completedAt:
          task.status === "Done" ? undefined : new Date().toISOString(),
      }),
    commit,
    saveProject: async (project) => {
      if (!data) throw Error("Load your workspace.");
      assertCurrentRecord(
        project,
        base.current?.projects.find((p) => p.id === project.id),
        "This project",
      );
      return commit({
        ...data,
        projects: data.projects.some((p) => p.id === project.id)
          ? data.projects.map((p) => (p.id === project.id ? project : p))
          : [project, ...data.projects],
      });
    },
    saveGoal: async (goal) => {
      if (!data) throw Error("Load your workspace.");
      assertCurrentRecord(
        goal,
        base.current?.goals.find((g) => g.id === goal.id),
        "This goal",
      );
      return commit({
        ...data,
        goals: data.goals.some((g) => g.id === goal.id)
          ? data.goals.map((g) => (g.id === goal.id ? goal : g))
          : [goal, ...data.goals],
      });
    },
    command,
    discardOperation: async (id) => {
      const db = cache.current;
      if (!db || !base.current) return;
      await db.deleteOperation(id);
      const list = await db.operations();
      if (
        cache.current !== db ||
        activeUser.current !== db.userId ||
        !base.current
      )
        return;
      const next = overlayPending(base.current, list);
      setOps(list);
      setData(next);
      void schedulePersonalReminders(cacheSnapshot(next)).catch(() => {});
    },
  };
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw Error("Workspace provider is missing.");
  return value;
}
