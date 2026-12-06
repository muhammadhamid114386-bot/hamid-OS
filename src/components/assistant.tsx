"use client";
import { FormEvent, useEffect, useRef, useState } from "react";
import {
  Sparkles,
  Send,
  Plus,
  Check,
  X,
  MessageSquare,
  ArrowUpRight,
  LoaderCircle,
} from "lucide-react";
import { useWorkspace, newTask } from "./provider";
import { dateKey, Task } from "@/lib/domain";
import { PageHeading } from "./workspace-views";
type Proposal = {
  title: string;
  description: string;
  due: string;
  priority: Task["priority"];
  projectId: string;
};
type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
  proposal?: Proposal | null;
  resolved?: string;
  error?: boolean;
};
export function AssistantView() {
  const { data, now, saveTask, setEditTask } = useWorkspace();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [tokens, setTokens] = useState(0);
  const [model, setModel] = useState("");
  const [historyReady, setHistoryReady] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        sessionStorage.getItem("hamid-os.chat") ?? "null",
      );
      if (
        saved &&
        Array.isArray(saved.messages) &&
        saved.messages.every(
          (m: Message) =>
            typeof m.id === "string" &&
            typeof m.text === "string" &&
            ["user", "assistant"].includes(m.role),
        )
      ) {
        setMessages(saved.messages.slice(-50));
        setTokens(typeof saved.tokens === "number" ? saved.tokens : 0);
        setModel(typeof saved.model === "string" ? saved.model : "");
      }
    } catch {}
    setHistoryReady(true);
  }, []);
  useEffect(() => {
    if (!historyReady) return;
    try {
      sessionStorage.setItem(
        "hamid-os.chat",
        JSON.stringify({ messages: messages.slice(-50), tokens, model }),
      );
    } catch {}
  }, [messages, tokens, model, historyReady]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);
  async function send(text: string) {
    if (busy || !text.trim()) return;
    const prior = messages.filter((m) => !m.error).slice(-10);
    setMessages((m) => [
      ...m,
      { id: crypto.randomUUID(), role: "user", text: text.trim() },
    ]);
    setInput("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text.trim(),
          history: prior.map(({ role, text }) => ({ role, text })),
          context: {
            today: dateKey(now),
            tasks: data.tasks
              .slice(0, 100)
              .map(({ id, title, status, priority, due, projectId }) => ({
                id,
                title,
                status,
                priority,
                due,
                projectId,
              })),
            projects: data.projects
              .slice(0, 30)
              .map(({ id, name }) => ({ id, name })),
          },
        }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text: result.reply,
          proposal: result.proposal,
        },
      ]);
      setTokens((t) => t + (result.tokens ?? 0));
      setModel(result.model);
    } catch (error) {
      setMessages((m) => [
        ...m,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          text:
            error instanceof Error
              ? error.message
              : "The assistant is unavailable. Please try again.",
          error: true,
        },
      ]);
    } finally {
      setBusy(false);
    }
  }
  const resolve = (id: string, resolved: string) =>
    setMessages((m) => m.map((x) => (x.id === id ? { ...x, resolved } : x)));
  return (
    <div className="workspace-page assistant-page">
      <PageHeading
        title="A little clarity goes a long way."
        description="Meet HAMID AI. A thoughtful partner for your next move."
      >
        <button
          className="secondary"
          disabled={busy}
          onClick={() => {
            setMessages([]);
            setTokens(0);
          }}
        >
          <Plus size={15} />
          New conversation
        </button>
      </PageHeading>
      <div className="glass assistant-layout">
        <aside className="assistant-sidebar">
          <span className="assistant-monogram">
            <Sparkles size={25} />
          </span>
          <h2>HAMID AI</h2>
          <p>Your personal thinking space.</p>
          <div className="assistant-shortcuts">
            <span className="eyebrow">A good place to start</span>
            {[
              "Plan my day",
              "Suggest my top three priorities",
              "Review my weekly progress",
              "Find my overdue tasks",
              "Create a task for tomorrow",
            ].map((prompt) => (
              <button key={prompt} disabled={busy} onClick={() => send(prompt)}>
                <MessageSquare size={14} />
                {prompt}
                <ArrowUpRight size={12} />
              </button>
            ))}
          </div>
          <div className="assistant-usage">
            <span className="status-pill">Gemini · live requests</span>
            <p>{tokens.toLocaleString()} tokens used this session</p>
            <small>{model || "No requests completed yet."}</small>
          </div>
        </aside>
        <section className="conversation">
          <div className="message-list">
            {!messages.length && (
              <div className="assistant-welcome">
                <div className="assistant-welcome-orb">
                  <Sparkles size={35} strokeWidth={1} />
                </div>
                <h2>What’s on your mind, Hamid?</h2>
                <p>
                  A big idea, a full day, or just the next step.
                  <br />
                  Let’s find a little clarity together.
                </p>
                <div className="prompt-grid">
                  {[
                    "What should I work on next?",
                    "Break HAMID OS into smaller tasks",
                    "Help me plan a focused afternoon",
                    "Create a task to review my website tomorrow",
                  ].map((p) => (
                    <button
                      className="suggested-prompt"
                      key={p}
                      onClick={() => send(p)}
                    >
                      {p}
                      <ArrowUpRight size={14} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m) => (
              <div
                key={m.id}
                className={`chat-message ${m.role} ${m.error ? "message-error" : ""}`}
              >
                <span className="message-author">
                  {m.role === "user" ? (
                    "You"
                  ) : (
                    <>
                      <Sparkles size={13} />
                      HAMID AI
                    </>
                  )}
                </span>
                <p>{m.text}</p>
                {m.error && (
                  <button
                    className="subtle-link"
                    disabled={busy}
                    onClick={() =>
                      send(
                        messages.findLast((x) => x.role === "user")?.text ??
                          "Plan my day",
                      )
                    }
                  >
                    Try again
                  </button>
                )}
                {m.proposal && (
                  <div className="action-proposal">
                    <span className="eyebrow">Proposed local task</span>
                    <h3>{m.proposal.title}</h3>
                    <p>
                      {
                        data.projects.find(
                          (p) => p.id === m.proposal!.projectId,
                        )?.name
                      }{" "}
                      · {m.proposal.due} · {m.proposal.priority} priority
                    </p>
                    {m.resolved ? (
                      <span className="status-pill">{m.resolved}</span>
                    ) : (
                      <div className="proposal-actions">
                        <button
                          className="primary"
                          onClick={() => {
                            saveTask({
                              ...newTask(m.proposal!.projectId),
                              ...m.proposal!,
                              category:
                                data.projects.find(
                                  (p) => p.id === m.proposal!.projectId,
                                )?.category ?? "Planning",
                            });
                            resolve(m.id, "Approved & saved locally");
                          }}
                        >
                          <Check size={14} />
                          Approve
                        </button>
                        <button
                          className="secondary"
                          onClick={() => {
                            setEditTask({
                              ...newTask(m.proposal!.projectId),
                              ...m.proposal!,
                            });
                            resolve(m.id, "Opened for review");
                          }}
                        >
                          Edit first
                        </button>
                        <button
                          className="icon-button"
                          aria-label="Dismiss proposal"
                          onClick={() => resolve(m.id, "Dismissed")}
                        >
                          <X size={16} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div className="thinking">
                <LoaderCircle className="spin" size={16} />
                Making a little room for clarity…
              </div>
            )}
            <div ref={end} />
          </div>
          <form
            className="message-composer"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              send(input);
            }}
          >
            <textarea
              aria-label="Message HAMID AI"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Let’s think it through…"
              maxLength={2000}
              rows={2}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  send(input);
                }
              }}
            />
            <button
              className="primary icon-button"
              disabled={busy || !input.trim()}
              aria-label="Send message"
            >
              <Send size={18} />
            </button>
          </form>
          <p className="ai-disclosure">
            Messages and task context are sent to Google Gemini. Actions always
            need your approval.
          </p>
        </section>
      </div>
    </div>
  );
}
