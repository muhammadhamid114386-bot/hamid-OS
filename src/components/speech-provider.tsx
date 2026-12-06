"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";
import { useWorkspace } from "./provider";
import {
  Recognition,
  VoiceState,
  recognitionConstructor,
  speechError,
} from "@/lib/speech";
export type CloudSpeech = "checking" | "ready" | "locked" | "unavailable";
type Store = {
  state: VoiceState;
  error: string;
  transcript: string;
  supported: boolean;
  canSpeak: boolean;
  voices: SpeechSynthesisVoice[];
  cloud: CloudSpeech;
  source: "google" | "elevenlabs" | "browser" | null;
  voiceName: string;
  level: React.RefObject<number>;
  listen: (onFinal?: (text: string) => void) => void;
  stop: () => void;
  cancel: () => void;
  speak: (text: string) => Promise<boolean>;
  pause: () => void;
  resume: () => void;
  activate: () => void;
  refreshCloud: () => Promise<void>;
};
const Context = createContext<Store | null>(null);
export function SpeechProvider({ children }: { children: ReactNode }) {
  const { data, mode, refresh } = useWorkspace();
  const [state, setState] = useState<VoiceState>("idle"),
    [error, setError] = useState(""),
    [transcript, setTranscript] = useState(""),
    [supported, setSupported] = useState(false),
    [canSpeak, setCanSpeak] = useState(false),
    [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]),
    [cloud, setCloud] = useState<CloudSpeech>("checking"),
    [source, setSource] = useState<"google" | "elevenlabs" | "browser" | null>(
      null,
    ),
    [voiceName, setVoiceName] = useState("Will");
  const version = useRef(0),
    statusRequest = useRef<Promise<CloudSpeech> | null>(null),
    level = useRef(0),
    engine = useRef<AudioContext | null>(null),
    stream = useRef<MediaStream | null>(null),
    recorder = useRef<MediaRecorder | null>(null),
    native = useRef<Recognition | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    frame = useRef<number | null>(null),
    abort = useRef<AbortController | null>(null),
    sound = useRef<AudioBufferSourceNode | null>(null),
    settle = useRef<((ok: boolean) => void) | null>(null),
    nativeUtterance = useRef<SpeechSynthesisUtterance | null>(null),
    finishRecording = useRef<(() => void) | null>(null);
  const clearTimers = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    level.current = 0;
  }, []);
  const releaseMic = useCallback(() => {
    stream.current?.getTracks().forEach((track) => track.stop());
    stream.current = null;
  }, []);
  const cancel = useCallback(() => {
    version.current++;
    clearTimers();
    abort.current?.abort();
    abort.current = null;
    const r = native.current;
    native.current = null;
    if (r) {
      r.onstart = null;
      r.onend = null;
      r.onresult = null;
      r.onerror = null;
      try {
        r.abort();
      } catch {}
    }
    const rec = recorder.current;
    recorder.current = null;
    if (rec) {
      rec.onstop = null;
      rec.ondataavailable = null;
      try {
        if (rec.state !== "inactive") rec.stop();
      } catch {}
    }
    releaseMic();
    finishRecording.current = null;
    try {
      sound.current?.stop();
    } catch {}
    sound.current = null;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    nativeUtterance.current = null;
    settle.current?.(false);
    settle.current = null;
    setState("idle");
  }, [clearTimers, releaseMic]);
  const resolveCloud = useCallback((): Promise<CloudSpeech> => {
    if (statusRequest.current) return statusRequest.current;
    const pending = (async (): Promise<CloudSpeech> => {
      try {
        const r = await fetch("/api/speech/status", {
          signal: AbortSignal.timeout(10000),
        });
        const value = await r.json();
        if (typeof value.voice?.name === "string")
          setVoiceName(value.voice.name);
        if (mode === "cloud" && (r.status === 401 || r.status === 403)) {
          cancel();
          void refresh();
          return "unavailable";
        }
        const available: CloudSpeech =
          r.status === 401
            ? "locked"
            : r.ok && value.ready
              ? "ready"
              : "unavailable";
        setCloud(available);
        return available;
      } catch {
        setCloud("unavailable");
        return "unavailable";
      }
    })();
    statusRequest.current = pending;
    void pending.finally(() => {
      if (statusRequest.current === pending) statusRequest.current = null;
    });
    return pending;
  }, [mode, refresh, cancel]);
  const refreshCloud = useCallback(async () => {
    await resolveCloud();
  }, [resolveCloud]);
  const activate = useCallback(() => {
    try {
      if (!engine.current || engine.current.state === "closed") {
        const Constructor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (Constructor) engine.current = new Constructor();
      }
      if (engine.current?.state === "suspended") void engine.current.resume();
    } catch {}
  }, []);
  useEffect(() => {
    const detect = () => {
      setSupported(
        window.isSecureContext &&
          (!!recognitionConstructor() ||
            !!(
              typeof navigator.mediaDevices?.getUserMedia === "function" &&
              window.MediaRecorder
            )),
      );
      setCanSpeak(!!window.AudioContext || "speechSynthesis" in window);
      setVoices(
        "speechSynthesis" in window ? window.speechSynthesis.getVoices() : [],
      );
    };
    detect();
    void refreshCloud();
    window.speechSynthesis?.addEventListener("voiceschanged", detect);
    const hidden = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      window.speechSynthesis?.removeEventListener("voiceschanged", detect);
      document.removeEventListener("visibilitychange", hidden);
      cancel();
      void engine.current?.close();
    };
  }, [cancel, refreshCloud]);
  function failure(message: string) {
    clearTimers();
    releaseMic();
    setError(message);
    setState("error");
  }
  function meter(
    analyser: AnalyserNode,
    token: number,
    onSample?: (volume: number) => void,
  ) {
    const samples = new Uint8Array(analyser.fftSize);
    const tick = () => {
      if (token !== version.current) return;
      analyser.getByteTimeDomainData(samples);
      let sum = 0;
      for (const sample of samples) sum += ((sample - 128) / 128) ** 2;
      const volume = Math.sqrt(sum / samples.length);
      level.current = Math.min(1, volume * 5);
      onSample?.(volume);
      if (onSample && recorder.current?.state !== "recording") return;
      frame.current = requestAnimationFrame(tick);
    };
    tick();
  }
  function listenBrowser(onFinal?: (text: string) => void) {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      setState("unsupported");
      setError(
        "This browser cannot start speech recognition. Unlock Google voice or use typed input.",
      );
      return;
    }
    const token = version.current,
      r = new Constructor();
    native.current = r;
    let result = "",
      sent = false;
    r.lang = data.preferences.speechLanguage ?? "en-PK";
    r.continuous = false;
    r.interimResults = true;
    setSource("browser");
    setState("requesting-permission");
    r.onstart = () => {
      if (token === version.current) setState("listening");
    };
    const finish = () => {
      if (token !== version.current || sent) return;
      sent = true;
      clearTimers();
      native.current = null;
      if (result.trim()) {
        setTranscript(result.trim());
        setState("idle");
        onFinal?.(result.trim());
      } else failure("No speech was detected. Click the orb and try again.");
    };
    r.onresult = (e) => {
      if (token !== version.current) return;
      result = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(" ");
      setTranscript(result);
      if (Array.from(e.results).some((r) => r.isFinal)) {
        setState("transcribing");
        r.stop();
        finish();
      }
    };
    r.onend = finish;
    r.onerror = (e) => {
      if (token !== version.current) return;
      sent = true;
      clearTimers();
      native.current = null;
      r.onend = null;
      try {
        r.abort();
      } catch {}
      failure(speechError(e.error));
    };
    timer.current = setTimeout(() => {
      if (token !== version.current) return;
      r.onend = null;
      r.abort();
      failure("Listening timed out. Click the orb to try again.");
    }, 15000);
    try {
      r.start();
    } catch {
      failure(
        "The microphone could not start. Check browser permission or use typed input.",
      );
    }
  }
  async function listenGoogle(onFinal?: (text: string) => void) {
    const token = version.current;
    setSource("google");
    setState("requesting-permission");
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      if (token !== version.current) {
        media.getTracks().forEach((t) => t.stop());
        return;
      }
      stream.current = media;
      activate();
      const mime = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((type) => MediaRecorder.isTypeSupported(type));
      const rec = new MediaRecorder(
        media,
        mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined,
      );
      recorder.current = rec;
      const chunks: Blob[] = [];
      let recordedBytes = 0;
      rec.ondataavailable = (e) => {
        if (e.data.size) {
          chunks.push(e.data);
          recordedBytes += e.data.size;
          if (recordedBytes > 1000000) finishRecording.current?.();
        }
      };
      const started = performance.now();
      let lastVoice = started,
        heard = false;
      rec.onstop = async () => {
        clearTimers();
        releaseMic();
        recorder.current = null;
        finishRecording.current = null;
        if (token !== version.current) return;
        if (!heard) {
          failure("I didn’t hear any speech. Click the orb and try again.");
          return;
        }
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        if (blob.size < 100) {
          failure("No audio was captured. Check the microphone and try again.");
          return;
        }
        setState("transcribing");
        abort.current = new AbortController();
        try {
          const form = new FormData();
          form.append("requestId", crypto.randomUUID());
          form.append("language", data.preferences.speechLanguage ?? "en-PK");
          form.append("audio", blob, "speech");
          const r = await fetch("/api/speech/transcribe", {
            method: "POST",
            body: form,
            signal: abort.current.signal,
          });
          const value = await r.json();
          if (!r.ok) throw Error(value.error ?? "Transcription failed.");
          if (token !== version.current) return;
          setTranscript(value.text);
          setState("idle");
          onFinal?.(value.text);
        } catch (error) {
          if (token === version.current)
            failure(
              error instanceof Error
                ? error.message
                : "Could not transcribe audio.",
            );
        }
      };
      rec.onerror = () => {
        if (token === version.current) {
          rec.onstop = null;
          try {
            rec.stop();
          } catch {}
          failure(
            "Audio capture failed. Try another microphone or typed input.",
          );
        }
      };
      finishRecording.current = () => {
        if (rec.state === "recording") {
          clearTimers();
          rec.stop();
        }
      };
      rec.start(200);
      setState("listening");
      if (engine.current) {
        const analyser = engine.current.createAnalyser();
        analyser.fftSize = 512;
        engine.current.createMediaStreamSource(media).connect(analyser);
        meter(analyser, token, (volume) => {
          const now = performance.now();
          if (volume > 0.015) {
            lastVoice = now;
            heard = true;
          }
          if (heard && now - lastVoice > 1100 && now - started > 900)
            finishRecording.current?.();
        });
      }
      timer.current = setTimeout(() => finishRecording.current?.(), 15000);
    } catch (error) {
      if (token === version.current)
        failure(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? speechError("not-allowed")
            : "Could not access the microphone. Check browser permissions or type instead.",
        );
    }
  }
  function listen(onFinal?: (text: string) => void) {
    cancel();
    activate();
    setError("");
    setTranscript("");
    if (!window.isSecureContext) {
      setState("unsupported");
      setError("Microphone access requires HTTPS or localhost.");
      return;
    }
    const token = version.current;
    const start = (available: CloudSpeech) => {
      if (token !== version.current) return;
      if (
        available === "ready" &&
        typeof navigator.mediaDevices?.getUserMedia === "function" &&
        window.MediaRecorder
      )
        void listenGoogle(onFinal);
      else listenBrowser(onFinal);
    };
    if (cloud === "checking") {
      setState("requesting-permission");
      void resolveCloud().then(start);
    } else start(cloud);
  }
  async function speak(text: string): Promise<boolean> {
    cancel();
    activate();
    setError("");
    const token = version.current;
    if (cloud === "checking") setState("thinking-ai");
    const available = cloud === "checking" ? await resolveCloud() : cloud;
    if (token !== version.current) return false;
    if (available === "ready" && engine.current) {
      setState("thinking-ai");
      setSource("elevenlabs");
      abort.current = new AbortController();
      try {
        const response = await fetch("/api/speech/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: abort.current.signal,
          body: JSON.stringify({
            requestId: crypto.randomUUID(),
            text: text.slice(0, 1200),
            language: data.preferences.speechLanguage ?? "en-PK",
          }),
        });
        if (!response.ok) {
          const value = await response.json();
          throw Error(value.error ?? "ElevenLabs voice is unavailable.");
        }
        const audio = await engine.current.decodeAudioData(
          await response.arrayBuffer(),
        );
        if (token !== version.current) return false;
        await engine.current.resume();
        if (token !== version.current) return false;
        return await new Promise<boolean>((resolve) => {
          settle.current = resolve;
          const ctx = engine.current!,
            output = ctx.createBufferSource(),
            analyser = ctx.createAnalyser(),
            gain = ctx.createGain();
          output.buffer = audio;
          output.playbackRate.value = data.preferences.speechRate ?? 1;
          gain.gain.value = data.preferences.speechVolume ?? 0.8;
          output.connect(analyser);
          analyser.connect(gain);
          gain.connect(ctx.destination);
          sound.current = output;
          output.onended = () => {
            if (token !== version.current) return;
            clearTimers();
            sound.current = null;
            setState("idle");
            settle.current = null;
            resolve(true);
          };
          output.start();
          setState("speaking");
          meter(analyser, token);
        });
      } catch (error) {
        if (token !== version.current) return false;
        setError(
          `${error instanceof Error ? error.message : "ElevenLabs voice unavailable."} Using browser voice.`,
        );
      }
    }
    if (
      !("speechSynthesis" in window) ||
      !("SpeechSynthesisUtterance" in window)
    ) {
      failure("Speech playback is unavailable. Your answer is shown as text.");
      return false;
    }
    setSource("browser");
    return await new Promise<boolean>((resolve) => {
      settle.current = resolve;
      const u = new SpeechSynthesisUtterance(text);
      nativeUtterance.current = u;
      u.lang = data.preferences.speechLanguage ?? "en-PK";
      u.rate = data.preferences.speechRate ?? 1;
      u.volume = data.preferences.speechVolume ?? 0.8;
      const voice =
        voices.find((v) => v.voiceURI === data.preferences.speechVoice) ??
        voices.find(
          (v) =>
            /google/i.test(v.name) && v.lang.startsWith(u.lang.slice(0, 2)),
        ) ??
        voices.find((v) => v.lang.startsWith(u.lang.slice(0, 2)));
      if (voice) u.voice = voice;
      u.onstart = () => {
        if (token !== version.current) return;
        clearTimers();
        setState("speaking");
        timer.current = setTimeout(
          () => {
            if (token === version.current) {
              window.speechSynthesis.cancel();
              failure("Speech playback timed out. Try Replay.");
              settle.current = null;
              resolve(false);
            }
          },
          Math.min(120000, Math.max(15000, text.length * 150)),
        );
      };
      u.onend = () => {
        if (token === version.current) {
          clearTimers();
          setState("idle");
          settle.current = null;
          resolve(true);
        }
      };
      u.onerror = () => {
        if (token === version.current) {
          failure(
            "Audio playback was blocked. Click the orb or Replay to enable sound.",
          );
          settle.current = null;
          resolve(false);
        }
      };
      u.onpause = () => {
        if (token === version.current) setState("paused");
      };
      u.onresume = () => {
        if (token === version.current) setState("speaking");
      };
      window.speechSynthesis.speak(u);
      timer.current = setTimeout(() => {
        if (token === version.current) {
          window.speechSynthesis.cancel();
          failure(
            "Click Play Greeting or Replay once to enable browser audio.",
          );
          settle.current = null;
          resolve(false);
        }
      }, 4000);
    });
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
        cloud,
        source,
        voiceName,
        level,
        listen,
        stop: () => {
          if (finishRecording.current) finishRecording.current();
          else native.current?.stop();
        },
        cancel,
        speak,
        pause: () => {
          if (engine.current && sound.current) {
            void engine.current.suspend();
            setState("paused");
          } else window.speechSynthesis?.pause();
        },
        resume: () => {
          if (engine.current && sound.current) {
            void engine.current.resume();
            setState("speaking");
          } else window.speechSynthesis?.resume();
        },
        activate,
        refreshCloud,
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
