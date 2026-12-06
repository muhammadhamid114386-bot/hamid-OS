"use client";
import { FormEvent, useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Send,
  Plus,
  MessageSquare,
  ArrowUpRight,
  LoaderCircle,
} from "lucide-react";
import { PageHeading } from "./workspace-views";
import { useAssistant } from "./assistant-provider";
import { ProposalCard } from "./proposal-card";
export function AssistantView() {
  const { messages, busy, send, clear, usage, refreshUsage } = useAssistant();
  const [input, setInput] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    void refreshUsage();
  }, [refreshUsage]);
  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [messages, busy]);
  function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    void send(input);
    setInput("");
  }
  return (
    <div className="workspace-page assistant-page">
      <PageHeading
        title="A little clarity goes a long way."
        description="HAMID AI · Local intelligence first. Gemini when you need deeper help."
      >
        <button className="secondary" disabled={busy} onClick={clear}>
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
              "Read my daily briefing",
              "What’s my next priority?",
              "Show my overdue tasks",
              "What time is it?",
              "Help me plan the next seven days",
            ].map((prompt) => (
              <button
                key={prompt}
                disabled={busy}
                onClick={() => void send(prompt)}
              >
                <MessageSquare size={14} />
                {prompt}
                <ArrowUpRight size={12} />
              </button>
            ))}
          </div>
          <div className="assistant-usage">
            <span className="status-pill">Local + protected Gemini</span>
            {usage && !usage.error ? (
              <>
                <p>
                  {usage.requests} / {usage.limits.requests} AI requests today ·{" "}
                  {usage.failed} failed
                </p>
                <small>
                  {usage.totalTokens.toLocaleString()} provider-reported tokens
                  · {usage.cached} cached replies
                </small>
                <small>{usage.model ?? "No model called today."}</small>
                <small>
                  {usage.unreported
                    ? `${usage.unreported} requests have no provider token report; conservative budget reservations remain.`
                    : ""}
                </small>
              </>
            ) : (
              <p>{usage?.error ?? "Usage appears after a request."}</p>
            )}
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
                  Check your next step locally, or ask Gemini for a deeper plan.
                </p>
                <div className="prompt-grid">
                  {[
                    "What should I work on next?",
                    "Read my daily briefing",
                    "Break HAMID OS into smaller tasks",
                    "Help me plan a focused afternoon",
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      className="suggested-prompt"
                      onClick={() => void send(prompt)}
                    >
                      {prompt}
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
                      {" "}
                      <Sparkles size={13} />
                      HAMID AI · {m.source ?? "response"}
                    </>
                  )}
                </span>
                <p>{m.text}</p>
                {m.proposal && <ProposalCard message={m} />}
              </div>
            ))}
            {busy && (
              <div className="thinking">
                <LoaderCircle className="spin" size={16} />
                Working on your request…
              </div>
            )}
            <div ref={end} />
          </div>
          <form className="message-composer" onSubmit={submit}>
            <textarea
              aria-label="Message HAMID AI"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="English ya Roman Urdu mein poochhein…"
              rows={2}
              maxLength={2000}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  submit();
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
            Local commands use your browser’s workspace. Complex questions send
            compact context to Gemini. Changes need approval. Conversations are
            kept in memory for this visit.
          </p>
        </section>
      </div>
    </div>
  );
}
