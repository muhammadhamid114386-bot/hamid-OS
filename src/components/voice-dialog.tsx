"use client";
import { useEffect, useState, useRef } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Mic, Square, Send, Volume2, Pause, Play, X } from "lucide-react";
import { useSpeech } from "./speech-provider";
import { useAssistant } from "./assistant-provider";
import { useWorkspace } from "./provider";
import { ProposalCard } from "./proposal-card";
export function VoiceDialog({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: (value: boolean) => void;
}) {
  const speech = useSpeech(),
    assistant = useAssistant(),
    { data, setPreferences } = useWorkspace();
  const [input, setInput] = useState(""),
    [spoken, setSpoken] = useState(true),
    [reply, setReply] = useState("");
  const [proposalId, setProposalId] = useState<string | null>(null);
  const generation = useRef(0);
  const cancelSpeech = speech.cancel,
    cancelAssistant = assistant.cancel;
  useEffect(() => {
    const cleanup = () => {
      generation.current++;
      cancelSpeech();
      cancelAssistant();
    };
    if (!open) cleanup();
    return cleanup;
  }, [open, cancelSpeech, cancelAssistant]);
  useEffect(() => {
    if (open && speech.transcript) setInput(speech.transcript);
  }, [open, speech.transcript]);
  const state = assistant.busy ? assistant.phase : speech.state;
  const capturing =
    state === "listening" ||
    state === "requesting-permission" ||
    state === "transcribing";
  async function send() {
    speech.cancel();
    const run = ++generation.current;
    const answer = await assistant.send(input);
    if (!answer || run !== generation.current) return;
    setReply(answer.reply);
    setProposalId(answer.proposal?.id ?? null);
    setInput("");
    if (spoken) speech.speak(answer.reply);
  }
  const last = proposalId
    ? assistant.messages.findLast(
        (m) => m.role === "assistant" && m.proposal?.id === proposalId,
      )
    : undefined;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="voice-overlay" />
        <Dialog.Content
          className={`voice-dialog functional-voice ${data.preferences.reducedMotion ? "reduce-motion" : ""}`}
          aria-describedby="voice-description"
        >
          <Dialog.Close
            className="icon-button close-button"
            aria-label="Close voice assistant"
          >
            <X size={24} />
          </Dialog.Close>
          <span className="brand">HAMID OS</span>
          <div
            className={`voice-orb state-${state} ${capturing ? "listening" : ""}`}
            data-state={state}
          >
            <div />
            <div />
            <div />
          </div>
          <Dialog.Title>HAMID Voice</Dialog.Title>
          <Dialog.Description id="voice-description">
            Press the microphone to talk, or type. Review the transcript before
            sending.
          </Dialog.Description>
          <p className="voice-state" aria-live="polite">
            {state.replaceAll("-", " ")}
          </p>
          {!speech.supported && (
            <p className="small muted">
              Speech recognition is unavailable in this browser. Typed commands
              work below.
            </p>
          )}
          {speech.error && (
            <p className="integration-error" role="status">
              {speech.error}
            </p>
          )}
          <div className="voice-options">
            <label>
              Language
              <select
                aria-label="Voice language"
                value={data.preferences.speechLanguage ?? "en-PK"}
                onChange={(e) => {
                  speech.cancel();
                  setPreferences({
                    speechLanguage: e.target.value as "en-PK" | "ur-PK",
                  });
                }}
              >
                <option value="en-PK">English</option>
                <option value="ur-PK">Urdu · browser support varies</option>
              </select>
            </label>
            <label className="speech-toggle">
              <input
                type="checkbox"
                checked={spoken}
                onChange={(e) => {
                  setSpoken(e.target.checked);
                  if (!e.target.checked) speech.cancel();
                }}
              />
              Speak responses
            </label>
          </div>
          <div className="center-actions">
            <button
              className="primary microphone-control"
              disabled={assistant.busy}
              onClick={() => (capturing ? speech.cancel() : speech.listen())}
              aria-label={capturing ? "Stop microphone" : "Start microphone"}
            >
              {capturing ? <Square size={20} /> : <Mic size={20} />}{" "}
              {capturing ? "Stop" : "Push to talk"}
            </button>
            {(state === "speaking" || state === "paused") && (
              <button
                className="secondary"
                onClick={() =>
                  state === "paused" ? speech.resume() : speech.pause()
                }
              >
                {state === "paused" ? <Play size={16} /> : <Pause size={16} />}{" "}
                {state === "paused" ? "Resume" : "Pause speech"}
              </button>
            )}
            <button
              className="secondary"
              onClick={() => {
                generation.current++;
                speech.cancel();
                assistant.cancel();
              }}
            >
              Cancel
            </button>
          </div>
          <form
            className="voice-input"
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <label className="sr-only" htmlFor="voice-transcript">
              Voice transcript or typed command
            </label>
            <textarea
              id="voice-transcript"
              value={input}
              maxLength={2000}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Try: What’s my next priority? / Agla kaam kya hai?"
              rows={2}
            />
            <button
              className="primary"
              disabled={assistant.busy || capturing || !input.trim()}
              aria-label="Send voice command"
            >
              <Send size={17} />
            </button>
          </form>
          {reply && (
            <div className="voice-response">
              <p>{reply}</p>
              <button
                className="subtle-link"
                onClick={() => speech.speak(reply)}
              >
                <Volume2 size={15} />
                Replay response
              </button>
            </div>
          )}
          {last?.proposal && <ProposalCard key={last.id} message={last} />}
          <p className="small muted">
            Your browser may send speech to its recognition service. HAMID OS
            does not record or store raw audio. Simple commands stay local;
            complex questions use Gemini.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
