"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { BusinessPage, BusinessCommand } from "@/lib/business/domain";
import { useWorkspace } from "../provider";
type Result = { id?: string; saved?: boolean; [key: string]: unknown };
type Store = {
  epoch: number;
  busy: boolean;
  error: string;
  mutate: (
    command: BusinessCommand,
    revision?: number,
  ) => Promise<Result | null>;
  observe: (revision: number) => void;
};
const Context = createContext<Store | null>(null);
export function BusinessProvider({ children }: { children: ReactNode }) {
  const { refresh, notify } = useWorkspace(),
    [epoch, setEpoch] = useState(0),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    latest = useRef(0),
    queue = useRef<Promise<unknown>>(Promise.resolve()),
    pending = useRef(new Map<string, unknown>());
  useEffect(() => {
    const changed = () => setEpoch((v) => v + 1);
    window.addEventListener("hamid-business-changed", changed);
    return () => window.removeEventListener("hamid-business-changed", changed);
  }, []);
  const observe = useCallback((rev: number) => {
    latest.current = Math.max(latest.current, rev);
  }, []);
  const mutate = useCallback(
    (command: BusinessCommand, revision?: number) => {
      const next = queue.current.then(async () => {
        setBusy(true);
        try {
          const key = JSON.stringify(command),
            payload = pending.current.get(key) ?? {
              command,
              revision: revision ?? latest.current,
              operation: crypto.randomUUID(),
            };
          pending.current.set(key, payload);
          const response = await fetch("/api/business", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
              cache: "no-store",
            }),
            result = await response.json();
          if (!response.ok) {
            if (response.status === 409) {
              pending.current.clear();
              setEpoch((v) => v + 1);
            }
            if (response.status === 401)
              window.location.assign(
                new URL("/login", window.location.origin).href,
              );
            throw Error(
              result.error ??
                "Your change could not be saved. The draft is kept.",
            );
          }
          pending.current.delete(key);
          latest.current = result.revision;
          setEpoch((v) => v + 1);
          setError("");
          notify("Business record saved");
          if (
            [
              "quote_project",
              "link_project",
              "change_transition",
              "interaction",
            ].includes(command.action)
          )
            void refresh();
          return result.result as Result;
        } catch (e) {
          setError(e instanceof Error ? e.message : "Please retry.");
          return null;
        } finally {
          setBusy(false);
        }
      });
      queue.current = next;
      return next;
    },
    [notify, refresh],
  );
  return (
    <Context.Provider value={{ epoch, busy, error, mutate, observe }}>
      {children}
    </Context.Provider>
  );
}
export function useBusiness() {
  const c = useContext(Context);
  if (!c) throw Error("BusinessProvider required");
  return c;
}
export function useBusinessPage(
  resource: string,
  id?: string,
  query = "",
  filters: Record<string, string | boolean> = {},
  page = 0,
  sort = "recent",
) {
  const { epoch, observe } = useBusiness(),
    [data, setData] = useState<BusinessPage | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [retry, setRetry] = useState(0),
    filterKey = JSON.stringify(filters);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const p = new URLSearchParams({
      resource,
      query,
      filters: filterKey,
      page: String(page),
      sort,
    });
    if (id) p.set("id", id);
    fetch("/api/business?" + p, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        const result = await r.json();
        if (!r.ok) throw Error(result.error ?? "Business records unavailable");
        setData(result);
        observe(result.revision);
        setError("");
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [resource, id, query, filterKey, page, sort, epoch, retry, observe]);
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === "visible") setRetry((v) => v + 1);
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, 60000);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, []);
  return { data, loading, error, retry: () => setRetry((v) => v + 1) };
}
