"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  ReactNode,
  useCallback,
} from "react";
import { useWorkspace } from "./provider";
import {
  Recognition,
  VoiceState,
  recognitionConstructor,
  speechError,
  voiceTransitions,
} from "@/lib/speech";
type Store = {
  state: VoiceState;
  error: string;
  transcript: string;
  supported: boolean;
  canSpeak: boolean;
  voices: SpeechSynthesisVoice[];
  listen: () => void;
  stop: () => void;
  cancel: () => void;
  speak: (text: string) => void;
  pause: () => void;
  resume: () => void;
};
const Context = createContext<Store | null>(null);
export function SpeechProvider({ children }: { children: ReactNode }) {
  const { data } = useWorkspace();
  const [state, setState] = useState<VoiceState>("idle"),
    [error, setError] = useState(""),
    [transcript, setTranscript] = useState(""),
    [supported, setSupported] = useState(false),
    [canSpeak, setCanSpeak] = useState(false),
    [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const current = useRef<VoiceState>("idle"),
    recognition = useRef<Recognition | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    version = useRef(0),
    utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const transition = useCallback((next: VoiceState) => {
    if (next === "idle" || voiceTransitions[current.current].includes(next)) {
      current.current = next;
      setState(next);
    }
  }, []);
  const cancel = useCallback(() => {
    version.current++;
    if (timer.current) clearTimeout(timer.current);
    const r = recognition.current;
    recognition.current = null;
    if (r) {
      r.onstart = null;
      r.onresult = null;
      r.onerror = null;
      r.onend = null;
      r.abort();
    }
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    utterance.current = null;
    transition("idle");
  }, [transition]);
  useEffect(() => {
    setSupported(!!recognitionConstructor() && window.isSecureContext);
    setCanSpeak(
      "speechSynthesis" in window && "SpeechSynthesisUtterance" in window,
    );
    const update = () =>
      setVoices(
        "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [],
      );
    update();
    window.speechSynthesis?.addEventListener("voiceschanged", update);
    const hidden = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.speechSynthesis?.removeEventListener("voiceschanged", update);
      document.removeEventListener("visibilitychange", hidden);
      cancel();
    };
  }, [cancel]);
  function listen() {
    cancel();
    setError("");
    setTranscript("");
    const Constructor = recognitionConstructor();
    if (!Constructor || !window.isSecureContext) {
      transition("unsupported");
      setError(
        "Speech recognition is unavailable here. Use Chrome/Edge on HTTPS, or type your command.",
      );
      return;
    }
    const token = version.current;
    const r = new Constructor();
    recognition.current = r;
    r.lang = data.preferences.speechLanguage ?? "en-PK";
    r.continuous = false;
    r.interimResults = true;
    transition("requesting-permission");
    r.onstart = () => {
      if (token === version.current) transition("listening");
    };
    r.onresult = (e) => {
      if (token !== version.current) return;
      const text = Array.from(e.results)
        .map((result) => result[0].transcript)
        .join(" ");
      setTranscript(text);
      if (Array.from(e.results).some((result) => result.isFinal)) {
        transition("transcribing");
        r.stop();
      }
    };
    r.onerror = (e) => {
      if (token !== version.current) return;
      setError(speechError(e.error));
      transition("error");
      recognition.current = null;
      r.abort();
    };
    r.onend = () => {
      if (token !== version.current) return;
      recognition.current = null;
      if (timer.current) clearTimeout(timer.current);
      if (current.current !== "error") transition("idle");
    };
    timer.current = setTimeout(() => {
      if (token !== version.current) return;
      r.abort();
      setError("Listening timed out. Try again or type instead.");
      transition("error");
    }, 15000);
    try {
      r.start();
    } catch {
      setError("The microphone could not start. Type your command instead.");
      transition("error");
    }
  }
  function speak(text: string) {
    cancel();
    setError("");
    if (!canSpeak) {
      setError(
        "Speech playback is unavailable. Your response is shown as text.",
      );
      transition("error");
      return;
    }
    const token = version.current;
    const u = new SpeechSynthesisUtterance(text);
    utterance.current = u;
    u.lang = data.preferences.speechLanguage ?? "en-PK";
    u.rate = data.preferences.speechRate ?? 1;
    u.volume = data.preferences.speechVolume ?? 0.8;
    const preferred =
      voices.find((v) => v.voiceURI === data.preferences.speechVoice) ??
      voices.find((v) => v.lang.startsWith(u.lang.slice(0, 2)));
    if (preferred) u.voice = preferred;
    u.onstart = () => {
      if (token === version.current) {
        if (timer.current) clearTimeout(timer.current);
        transition("speaking");
        timer.current = setTimeout(
          () => {
            if (token === version.current) {
              window.speechSynthesis.cancel();
              setError(
                "Speech playback timed out. Read the response or replay it.",
              );
              transition("error");
            }
          },
          Math.max(
            15000,
            Math.min(120000, (text.length * 150) / (u.rate || 1)),
          ),
        );
      }
    };
    u.onend = () => {
      if (token === version.current) {
        if (timer.current) clearTimeout(timer.current);
        transition("idle");
        utterance.current = null;
      }
    };
    u.onerror = () => {
      if (token === version.current) {
        setError(
          "Audio playback could not start. Use Replay or read the text.",
        );
        transition("error");
      }
    };
    u.onpause = () => {
      if (token === version.current) transition("paused");
    };
    u.onresume = () => {
      if (token === version.current) transition("speaking");
    };
    window.speechSynthesis.speak(u);
    timer.current = setTimeout(() => {
      if (token === version.current && current.current !== "speaking") {
        window.speechSynthesis.cancel();
        setError("Audio playback was blocked. Press Replay to try again.");
        transition("error");
      }
    }, 3500);
  }
  return (
    <Context.Provider
      value={{
        state,
        error,
        transcript,
        supported,
        canSpeak,
        voices,
        listen,
        stop: () => recognition.current?.stop(),
        cancel,
        speak,
        pause: () => window.speechSynthesis?.pause(),
        resume: () => window.speechSynthesis?.resume(),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useSpeech() {
  const value = useContext(Context);
  if (!value) throw Error("SpeechProvider is required");
  return value;
}
