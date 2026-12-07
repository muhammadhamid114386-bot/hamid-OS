"use client";
import {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useRef,
  useState,
  ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { useWorkspace } from "./provider";
import { useWeather } from "./weather-provider";
import { assistantContext, localCommand } from "@/lib/intelligence";
import { localPlanningCommand } from "@/lib/planning-copilot";
import { businessIntent } from "@/lib/business/copilot-schema";
import {
  Proposal,
  proposalSchema,
  validateTarget,
} from "@/lib/assistant-actions";
export type AssistantMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: "local" | "gemini" | "cache";
  proposal?: Proposal | null;
  resolved?: string;
  error?: boolean;
};
export type Answer = {
  error?: boolean;
  reply: string;
  proposal?: Proposal | null;
  source: "local" | "gemini" | "cache";
};
export type Usage = {
  requests: number;
  failed: number;
  cached: number;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  reservedTokens: number;
  unreported: number;
  model?: string;
  lastAt?: string;
  persistent: boolean;
  limits: { requests: number; tokens: number; output: number };
  error?: string;
};
type Store = {
  messages: AssistantMessage[];
  busy: boolean;
  phase: "idle" | "processing-local" | "thinking-ai";
  usage: Usage | null;
  send: (text: string) => Promise<Answer | null>;
  cancel: () => void;
  clear: () => void;
  approve: (id: string, proposal?: Proposal) => void;
  dismiss: (id: string) => void;
  refreshUsage: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function AssistantProvider({ children }: { children: ReactNode }) {
  const { data, now, commitAction, mode } = useWorkspace(),
    { weather, status } = useWeather(),
    router = useRouter();
  const [messages, setMessages] = useState<AssistantMessage[]>([]),
    [busy, setBusy] = useState(false),
    [phase, setPhase] = useState<Store["phase"]>("idle"),
    [usage, setUsage] = useState<Usage | null>(null);
  const pending = useRef(false),
    abort = useRef<AbortController | null>(null),
    revision = useRef(0),
    cache = useRef(new Map<string, Answer>());
  const refreshUsage = useCallback(async () => {
    try {
      const r = await fetch("/api/assistant/usage");
      setUsage(await r.json());
    } catch {
      setUsage(null);
    }
  }, []);
  const cancel = useCallback(() => {
    revision.current++;
    abort.current?.abort();
    pending.current = false;
    setBusy(false);
    setPhase("idle");
  }, []);
  useEffect(() => {
    try {
      sessionStorage.removeItem("hamid-os.chat");
    } catch {}
    return () => abort.current?.abort();
  }, []);
  async function send(text: string) {
    text = text.trim();
    if (pending.current || !text) return null;
    pending.current = true;
    setBusy(true);
    setPhase("processing-local");
    const version = ++revision.current;
    const prior = messages
      .filter((m) => !m.error)
      .slice(-2)
      .map(({ role, text }) => ({ role, text: text.slice(0, 600) }));
    setMessages((m) => [
      ...m.slice(-39),
      { id: crypto.randomUUID(), role: "user", text },
    ]);
    try {
      const fresh = status === "live" || status === "cached" ? weather : null;
      let answer: Answer | null = null;
      const local: {
        reply: string;
        route?: string;
        proposal?: Proposal;
      } | null = businessIntent(text)
        ? null
        : (localPlanningCommand(text, data, now) ??
          localCommand(text, data, now, fresh));
      if (local) {
        answer = {
          reply: local.reply,
          source: "local",
          proposal: local.proposal,
        };
        if (local.route) router.push(local.route);
      } else {
        if (data.preferences.aiEnabled === false && !businessIntent(text))
          throw Error(
            "Gemini is disabled in Settings. Local commands are still available.",
          );
        const context = assistantContext(data, now, text, fresh);
        const key = JSON.stringify({
          revision: data.revision,
          text,
          context,
          detailed: !!data.preferences.detailedPlanning,
        });
        answer = businessIntent(text) ? null : (cache.current.get(key) ?? null);
        if (answer) answer = { ...answer, source: "cache" };
        else {
          setPhase("thinking-ai");
          abort.current = new AbortController();
          const response = await fetch("/api/assistant/message", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: abort.current.signal,
            body: JSON.stringify({
              requestId: crypto.randomUUID(),
              message: text,
              context,
              history: prior,
              detailed: !!data.preferences.detailedPlanning,
            }),
          });
          const result = await response.json();
          if (!response.ok)
            throw Error(result.error ?? "The assistant is unavailable.");
          if (result.proposal)
            validateTarget(proposalSchema.parse(result.proposal), data);
          answer = {
            reply: result.reply,
            proposal: result.proposal,
            source: result.local ? "local" : result.cached ? "cache" : "gemini",
          };
          cache.current.set(key, answer);
          if (cache.current.size > 25)
            cache.current.delete(cache.current.keys().next().value!);
          if (result.usage) setUsage(result.usage);
        }
      }
      if (version !== revision.current) return null;
      if (answer) {
        setMessages((m) => [
          ...m,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: answer!.reply,
            source: answer!.source,
            proposal: answer!.proposal,
          },
        ]);
        const action = answer.proposal?.action;
        if (action?.type === "open_project")
          router.push(`/projects/${action.projectId}`);
        if (action?.type === "show_tasks") router.push("/tasks");
      }
      return answer;
    } catch (error) {
      if (version !== revision.current) return null;
      const reply =
        error instanceof Error
          ? error.message
          : "The assistant is unavailable.";
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: reply,
          error: true,
        },
      ]);
      return { reply, source: "local" as const, error: true };
    } finally {
      if (version === revision.current) {
        pending.current = false;
        setBusy(false);
        setPhase("idle");
      }
    }
  }
  async function approve(id: string, edited?: Proposal) {
    const message = messages.find((m) => m.id === id);
    if (!message?.proposal || message.resolved) return;
    try {
      if (!(await commitAction(edited ?? message.proposal))) return;
      if ((edited ?? message.proposal).action.type === "business_draft")
        window.dispatchEvent(new Event("hamid-business-changed"));
      setMessages((m) =>
        m.map((x) =>
          x.id === id
            ? {
                ...x,
                resolved:
                  mode === "cloud"
                    ? "Approved and saved"
                    : "Approved & saved locally",
              }
            : x,
        ),
      );
    } catch (error) {
      setMessages((m) =>
        m.map((x) =>
          x.id === id
            ? {
                ...x,
                resolved:
                  error instanceof Error
                    ? error.message
                    : "Could not save. No change applied.",
              }
            : x,
        ),
      );
    }
  }
  return (
    <Context.Provider
      value={{
        messages,
        busy,
        phase,
        usage,
        send,
        cancel,
        clear: () => {
          cancel();
          setMessages([]);
        },
        approve,
        dismiss: (id) =>
          setMessages((m) =>
            m.map((x) => (x.id === id ? { ...x, resolved: "Dismissed" } : x)),
          ),
        refreshUsage,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAssistant() {
  const value = useContext(Context);
  if (!value) throw Error("AssistantProvider is required");
  return value;
}
