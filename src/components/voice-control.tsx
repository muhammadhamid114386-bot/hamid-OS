"use client";
import { useEffect, useRef, useState } from "react";
import {
  AudioLines,
  Send,
  Square,
  Keyboard,
  X,
  Volume2,
  LockKeyhole,
} from "lucide-react";
import { useSpeech } from "./speech-provider";
import { useAssistant } from "./assistant-provider";
import { useWorkspace } from "./provider";
import { useBriefing } from "./briefing-provider";
import { ProposalCard } from "./proposal-card";
export function VoiceControl() {
  const speech = useSpeech(),
    assistant = useAssistant(),
    { data } = useWorkspace(),
    { briefing, introComplete } = useBriefing();
  const [active, setActive] = useState(false),
    [expanded, setExpanded] = useState(false),
    [input, setInput] = useState(""),
    [reply, setReply] = useState(""),
    [password, setPassword] = useState(""),
    [unlocking, setUnlocking] = useState(false),
    [unlockError, setUnlockError] = useState(""),
    [proposalId, setProposalId] = useState<string | null>(null),
    [greetingPending, setGreetingPending] = useState(false);
  const enabled = useRef(false),
    revision = useRef(0),
    greeted = useRef(false),
    orb = useRef<HTMLSpanElement>(null),
    nextTurn = useRef<((text: string) => void) | null>(null),
    startNext = useRef<(() => void) | null>(null);
  const state = assistant.busy ? assistant.phase : speech.state;
  const capturing =
    state === "requesting-permission" ||
    state === "listening" ||
    state === "transcribing";
  function end() {
    enabled.current = false;
    revision.current++;
    setActive(false);
    speech.cancel();
    assistant.cancel();
  }
  async function turn(text: string) {
    const token = ++revision.current;
    setInput("");
    setReply("");
    setProposalId(null);
    const answer = await assistant.send(text);
    if (token !== revision.current || !answer) return;
    setReply(answer.reply);
    setProposalId(answer.proposal?.id ?? null);
    if (answer.proposal) setExpanded(true);
    const spoken = await speech.speak(answer.reply);
    if (token !== revision.current) return;
    if (enabled.current && spoken && !answer.proposal && !answer.error)
      setTimeout(() => {
        if (enabled.current && token === revision.current)
          startNext.current?.();
      }, 350);
    else {
      enabled.current = false;
      setActive(false);
    }
  }
  useEffect(() => {
    nextTurn.current = (text) => {
      void turn(text);
    };
    startNext.current = () => speech.listen((text) => nextTurn.current?.(text));
  });
  useEffect(() => {
    if (speech.state === "error" || speech.state === "unsupported") {
      enabled.current = false;
      setActive(false);
    }
  }, [speech.state]);
  const cancelAssistant = assistant.cancel;
  useEffect(() => {
    const hidden = () => {
      if (document.hidden) {
        enabled.current = false;
        revision.current++;
        setActive(false);
        cancelAssistant();
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, [cancelAssistant]);
  useEffect(() => {
    if (!introComplete || greeted.current || speech.cloud === "checking")
      return;
    greeted.current = true;
    if (data.preferences.voiceGreeting === false) return;
    const text = `${briefing.greeting} ${briefing.summary}`;
    if (navigator.userActivation?.hasBeenActive) {
      const token = revision.current;
      void speech.speak(text).then((ok) => {
        if (token === revision.current && !enabled.current)
          setGreetingPending(!ok);
      });
    } else setGreetingPending(true);
  }, [introComplete, speech, briefing, data.preferences.voiceGreeting]);
  useEffect(() => {
    let raf: number;
    const tick = () => {
      if (orb.current)
        orb.current.style.setProperty(
          "--voice-level",
          String(speech.level.current),
        );
      raf = requestAnimationFrame(tick);
    };
    if (state === "listening" || state === "speaking") tick();
    return () => cancelAnimationFrame(raf);
  }, [speech.level, state]);
  useEffect(
    () => () => {
      enabled.current = false;
      revision.current++;
    },
    [],
  );
  function toggle() {
    greeted.current = true;
    revision.current++;
    speech.activate();
    if (speech.cloud === "locked") {
      end();
      setExpanded(true);
      return;
    }
    if (capturing) {
      end();
      return;
    }
    if (assistant.busy || speech.state === "thinking-ai") {
      end();
      return;
    }
    if (speech.state === "speaking" || speech.state === "paused") {
      speech.cancel();
      enabled.current = true;
      setActive(true);
      startNext.current?.();
      return;
    }
    enabled.current = true;
    setActive(true);
    setGreetingPending(false);
    startNext.current?.();
  }
  async function unlock() {
    setUnlocking(true);
    setUnlockError("");
    try {
      const response = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const value = await response.json();
      if (!response.ok)
        throw Error(value.error ?? "Could not unlock Google voice.");
      setPassword("");
      await speech.refreshCloud();
      setExpanded(false);
      setGreetingPending(true);
    } catch (error) {
      setUnlockError(
        error instanceof Error ? error.message : "Could not unlock.",
      );
    } finally {
      setUnlocking(false);
    }
  }
  const last = proposalId
    ? assistant.messages.findLast(
        (message) => message.proposal?.id === proposalId,
      )
    : undefined;
  const caption = capturing
    ? state === "requesting-permission"
      ? "Allow microphone access…"
      : state === "transcribing"
        ? "Understanding your words…"
        : "Listening · click to stop"
    : state === "speaking"
      ? "Speaking · click to interrupt"
      : assistant.busy || speech.state === "thinking-ai"
        ? "Preparing reply…"
        : speech.cloud === "locked"
          ? "Unlock once · then tap to talk"
          : active
            ? "Voice session active"
            : "Tap to talk · Ask · Plan · Create";
  return (
    <div
      className={`voice-dock state-${state} ${active ? "session-active" : ""}`}
      data-voice-state={state}
    >
      {(expanded || (last && !last.resolved)) && (
        <section
          className="voice-inline-panel glass"
          aria-label="HAMID Voice controls"
        >
          <div className="card-heading">
            <strong>HAMID Voice</strong>
            <button
              className="icon-button"
              aria-label="Close voice controls"
              onClick={() => {
                setExpanded(false);
                if (capturing) end();
              }}
            >
              <X size={17} />
            </button>
          </div>
          {speech.cloud === "locked" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void unlock();
              }}
            >
              <p>
                Unlock voice once for this browser. Your dashboard stays open.
              </p>
              <label>
                Private voice password
                <input
                  autoComplete="current-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>
              <button className="primary" disabled={unlocking || !password}>
                <LockKeyhole size={14} />
                {unlocking ? "Unlocking…" : "Unlock voice"}
              </button>
              {unlockError && <p role="status">{unlockError}</p>}
            </form>
          ) : (
            <form
              className="voice-inline-input"
              onSubmit={(e) => {
                e.preventDefault();
                end();
                void turn(input);
              }}
            >
              <label className="sr-only" htmlFor="inline-voice-input">
                Type to HAMID Voice
              </label>
              <input
                id="inline-voice-input"
                value={input}
                maxLength={2000}
                placeholder="Type a question…"
                onChange={(e) => setInput(e.target.value)}
              />
              <button
                className="primary"
                aria-label="Send voice command"
                disabled={!input.trim() || assistant.busy}
              >
                <Send size={15} />
              </button>
            </form>
          )}
          {last?.proposal && <ProposalCard key={last.id} message={last} />}
          <p className="voice-privacy">
            Mic starts on your click. Google transcribes your speech; ElevenLabs
            speaks replies. Click Stop to end.
          </p>
        </section>
      )}
      <div className="voice-caption" role="status">
        {speech.error ? (
          <span>{speech.error}</span>
        ) : speech.transcript && capturing ? (
          <span>{speech.transcript}</span>
        ) : reply ? (
          <span>{reply}</span>
        ) : null}
        {greetingPending && (
          <button
            className="subtle-link"
            onClick={() => {
              end();
              speech.activate();
              const token = revision.current;
              void speech
                .speak(`${briefing.greeting} ${briefing.summary}`)
                .then((ok) => {
                  if (token === revision.current) setGreetingPending(!ok);
                });
            }}
          >
            <Volume2 size={14} />
            Play Greeting
          </button>
        )}
        {reply && (
          <button
            className="subtle-link"
            aria-label="Replay voice response"
            onClick={() => {
              enabled.current = false;
              setActive(false);
              void speech.speak(reply);
            }}
          >
            <Volume2 size={14} />
          </button>
        )}
      </div>
      <button
        className="voice-trigger"
        aria-label={
          capturing
            ? "Stop HAMID Voice"
            : state === "speaking"
              ? "Interrupt HAMID Voice"
              : "Talk to HAMID Voice"
        }
        aria-pressed={active}
        onClick={toggle}
      >
        <span className="voice-waves" aria-hidden="true">
          <svg viewBox="0 0 460 100" preserveAspectRatio="none">
            <path d="M0 90 C140 -10 220 90 460 25" />
            <path d="M0 65 C120 40 240 110 460 45" />
          </svg>
        </span>
        <span ref={orb} className="mini-orb" aria-hidden="true">
          <AudioLines className="voice-idle-icon" size={39} />
          <span className="voice-equalizer">
            {[0, 1, 2, 3, 4, 5, 6].map((index) => (
              <i
                key={index}
                style={{ "--bar-index": index } as React.CSSProperties}
              />
            ))}
          </span>
        </span>
        <span className="voice-trigger-copy">
          <strong>HAMID Voice</strong>
          <small>{caption}</small>
        </span>
      </button>
      <div className="voice-dock-actions">
        {(active ||
          state === "speaking" ||
          state === "thinking-ai" ||
          assistant.busy) && (
          <button aria-label="End voice session" onClick={end}>
            <Square size={12} />
            Stop
          </button>
        )}
        <button
          aria-label="Voice controls and typing"
          onClick={() => setExpanded(!expanded)}
        >
          <Keyboard size={14} />
        </button>
        <small>
          {speech.source === "elevenlabs"
            ? `${speech.voiceName} · ElevenLabs`
            : speech.source === "google"
              ? "Google transcription"
              : speech.source === "browser"
                ? "Browser voice"
                : ""}
        </small>
      </div>
    </div>
  );
}
