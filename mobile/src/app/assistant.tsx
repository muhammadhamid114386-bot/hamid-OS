import { useState, useEffect, useRef, useCallback } from "react";
import { View, TextInput, Pressable, AppState } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Crypto from "expo-crypto";
import * as Speech from "expo-speech";
import { File, Paths } from "expo-file-system";
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  useAudioPlayer,
  useAudioPlayerStatus,
} from "expo-audio";
import { Mic, Send, Square, Volume2 } from "lucide-react-native";
import { useWorkspace } from "../stores/workspace";
import { api, apiResponse } from "../services/api";
import { localCommand, assistantContext } from "@hamid/intelligence";
import { proposalSchema, type Proposal } from "@hamid/assistant-actions";
import {
  Screen,
  Card,
  T,
  Button,
  Message,
  styles,
  IconButton,
} from "../components/ui";
import { HamidVoiceOrb, type VoiceState } from "../components/voice-orb";
import { ProposalReview } from "../components/proposal-review";
import { router } from "expo-router";
import { colors, fonts } from "../theme";
type MessageRow = {
  id: string;
  role: "user" | "assistant";
  text: string;
  proposal?: Proposal;
  resolved?: string;
  source?: string;
};
export default function Assistant() {
  const store = useWorkspace(),
    insets = useSafeAreaInsets();
  const [input, setInput] = useState(""),
    [messages, setMessages] = useState<MessageRow[]>([]),
    [state, setState] = useState<VoiceState>("idle"),
    [error, setError] = useState(""),
    [voiceFallback, setVoiceFallback] = useState("");
  const [approving, setApproving] = useState(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    recording = useAudioRecorderState(recorder),
    player = useAudioPlayer(null),
    playback = useAudioPlayerStatus(player);
  const epoch = useRef(0),
    recordingIntent = useRef(false),
    lastRecording = useRef(false),
    audioFile = useRef<File | null>(null),
    abort = useRef<AbortController | null>(null);
  const busy = state === "thinking";
  const stopAudio = () => {
    player.pause();
    void Speech.stop();
    setState("idle");
  };
  useEffect(() => {
    if (playback.didJustFinish) {
      setState("idle");
      if (audioFile.current) {
        try {
          audioFile.current.delete();
        } catch {}
        audioFile.current = null;
      }
    }
  }, [playback.didJustFinish]);
  useEffect(() => {
    const requestEpoch = epoch;
    const sub = AppState.addEventListener("change", (next) => {
      if (next !== "active") {
        epoch.current++;
        abort.current?.abort();
        recordingIntent.current = false;
        void recorder.stop().catch(() => {});
        player.pause();
        void Speech.stop();
        setState("idle");
      }
    });
    return () => {
      sub.remove();
      requestEpoch.current++;
      abort.current?.abort();
      recordingIntent.current = false;
      void recorder.stop().catch(() => {});
      player.pause();
      void Speech.stop();
      if (audioFile.current) {
        try {
          audioFile.current.delete();
        } catch {}
      }
    };
  }, [player, recorder]);
  const transcribe = useCallback(
    async (uri: string) => {
      const version = epoch.current;
      setState("thinking");
      setError("");
      try {
        if (!store.online)
          throw Error(
            "Speech transcription requires a connection. You can type a local command.",
          );
        const form = new FormData();
        form.append("audio", {
          uri,
          name: "voice.m4a",
          type: "audio/mp4",
        } as unknown as Blob);
        form.append("requestId", Crypto.randomUUID());
        form.append(
          "language",
          store.data?.preferences.speechLanguage ?? "ur-PK",
        );
        const response = await apiResponse("/api/speech/transcribe", {
          method: "POST",
          body: form,
        });
        const result = await response.json();
        if (epoch.current === version) {
          setInput(result.text);
          setState("idle");
        }
      } catch (e) {
        if (epoch.current === version) {
          setError(
            e instanceof Error ? e.message : "Speech transcription failed.",
          );
          setState("error");
        }
      } finally {
        try {
          new File(uri).delete();
        } catch {}
      }
    },
    [store.online, store.data],
  );
  useEffect(() => {
    if (
      lastRecording.current &&
      !recording.isRecording &&
      recordingIntent.current
    ) {
      recordingIntent.current = false;
      const uri = recorder.uri;
      if (uri) void transcribe(uri);
      else {
        setState("error");
        setError("The recording could not be read. Please try again.");
      }
    }
    lastRecording.current = recording.isRecording;
  }, [recording.isRecording, recorder, transcribe]);
  const record = async () => {
    if (recording.isRecording) {
      await recorder.stop();
      return;
    }
    setError("");
    stopAudio();
    try {
      if (!store.online) throw Error("Voice transcription needs a connection.");
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted)
        throw Error(
          "Microphone access is off. Type your message or enable it in Android settings.",
        );
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recordingIntent.current = true;
      recorder.record({ forDuration: 25 });
      setState("listening");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Microphone unavailable.");
      setState("error");
    }
  };
  const speak = async (text: string) => {
    stopAudio();
    setError("");
    setVoiceFallback("");
    setState("thinking");
    const version = epoch.current;
    try {
      if (!store.online) throw Error("Server voice needs a connection.");
      const response = await apiResponse("/api/speech/synthesize", {
        method: "POST",
        body: JSON.stringify({
          requestId: Crypto.randomUUID(),
          text: text.slice(0, 1200),
          language: store.data?.preferences.speechLanguage ?? "ur-PK",
        }),
      });
      const bytes = new Uint8Array(await response.arrayBuffer());
      if (epoch.current !== version) return;
      const file = new File(
        Paths.cache,
        "hamid-speech-" + Crypto.randomUUID() + ".mp3",
      );
      file.write(bytes);
      audioFile.current = file;
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      player.replace(file.uri);
      player.play();
      setState("speaking");
    } catch (e) {
      if (epoch.current === version) {
        setError(
          e instanceof Error ? e.message : "Server voice is unavailable.",
        );
        setVoiceFallback(text);
        setState("error");
      }
    }
  };
  const send = async () => {
    const text = input.trim(),
      data = store.data;
    if (!text || !data || busy) return;
    stopAudio();
    setError("");
    setInput("");
    setMessages((prior) => [
      ...prior,
      { id: Crypto.randomUUID(), role: "user", text },
    ]);
    setState("thinking");
    const version = ++epoch.current;
    try {
      const local = localCommand(text, data, store.now, store.weather);
      let result: { reply: string; proposal?: Proposal; source?: string };
      if (local) result = { reply: local.reply, source: "On-device" };
      else {
        if (!store.online)
          throw Error(
            "This request needs Gemini online. Local time, weather, briefing and task queries remain available.",
          );
        if (store.preview)
          throw Error("Gemini is disabled in the isolated design preview.");
        abort.current = new AbortController();
        const response = await apiResponse("/api/assistant/message", {
          method: "POST",
          signal: abort.current.signal,
          body: JSON.stringify({
            requestId: Crypto.randomUUID(),
            message: text,
            context: assistantContext(data, store.now, text, store.weather),
            history: messages
              .slice(-4)
              .map((m) => ({ role: m.role, text: m.text.slice(0, 600) })),
            detailed: !!data.preferences.detailedPlanning,
          }),
        });
        const raw = await response.json();
        result = {
          reply: raw.reply,
          source: raw.local ? "Server" : "Gemini",
          ...(raw.proposal
            ? { proposal: proposalSchema.parse(raw.proposal) }
            : {}),
        };
      }
      if (epoch.current === version) {
        setMessages((prior) => [
          ...prior,
          {
            id: Crypto.randomUUID(),
            role: "assistant",
            text: result.reply,
            proposal: result.proposal,
            source: result.source,
          },
        ]);
        setState("idle");
      }
    } catch (e) {
      if (epoch.current === version) {
        setError(e instanceof Error ? e.message : "Assistant unavailable.");
        setState("error");
      }
    }
  };
  const approve = async (row: MessageRow, proposal: Proposal) => {
    setState("thinking");
    setApproving(true);
    try {
      await api("/api/workspace/action", {
        revision: proposal.baseRevision ?? store.data?.revision,
        proposal,
      });
      await store.refresh();
      setMessages((prior) =>
        prior.map((m) =>
          m.id === row.id ? { ...m, resolved: "Approved and saved" } : m,
        ),
      );
      setState("idle");
      if (proposal.action.type === "open_project")
        router.push({
          pathname: "/project/[id]",
          params: { id: proposal.action.projectId },
        });
      if (proposal.action.type === "show_tasks") router.push("/tasks");
      if (proposal.action.type === "get_progress") router.push("/projects");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The action was not saved.");
      setState("error");
    } finally {
      setApproving(false);
    }
  };
  return (
    <Screen
      title="HAMID AI"
      subtitle="Ask · plan · build. You approve every change."
    >
      <View style={{ alignItems: "center", gap: 6 }}>
        <HamidVoiceOrb
          size={92}
          state={state}
          reducedMotion={store.data?.preferences.reducedMotion}
          onPress={() => {
            if (state === "speaking") stopAudio();
            else if (!busy) void record();
          }}
        />
        <T accessibilityLiveRegion="polite" style={{ color: colors.secondary }}>
          {state === "listening"
            ? `Listening · ${Math.round(recording.durationMillis / 1000)}s`
            : state === "thinking"
              ? "Thinking…"
              : state === "speaking"
                ? "Speaking · tap to stop"
                : state === "error"
                  ? "Ready to retry"
                  : "Tap the mic to speak, or type below."}
        </T>
      </View>
      <Message>
        Recordings stop after 25 seconds. Review the transcript before sending.
        No microphone starts automatically.
      </Message>
      {messages.map((row) => (
        <Card
          key={row.id}
          style={
            row.role === "user"
              ? { marginLeft: 28, padding: 14 }
              : { marginRight: 12, padding: 14 }
          }
        >
          <T style={{ fontSize: 11, color: colors.muted }}>
            {row.role === "user" ? "You" : (row.source ?? "HAMID AI")}
          </T>
          <T style={{ lineHeight: 23 }}>{row.text}</T>
          {row.role === "assistant" && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Read this reply aloud"
              onPress={() => void speak(row.text)}
              style={{
                minHeight: 44,
                flexDirection: "row",
                gap: 8,
                alignItems: "center",
              }}
            >
              <Volume2 color={colors.accent} size={19} />
              <T style={{ color: colors.accent, fontSize: 12 }}>Read aloud</T>
            </Pressable>
          )}
          {row.proposal && !row.resolved && store.data && (
            <ProposalReview
              proposal={row.proposal}
              data={store.data}
              disabled={
                !store.online ||
                busy ||
                store.ops.some((op) =>
                  ["pending", "sending"].includes(op.state),
                )
              }
              onApprove={(proposal) => void approve(row, proposal)}
              onDecline={() =>
                setMessages((prior) =>
                  prior.map((m) =>
                    m.id === row.id
                      ? { ...m, resolved: "Declined · nothing changed" }
                      : m,
                  ),
                )
              }
            />
          )}
          {row.resolved && <Message>{row.resolved}</Message>}
        </Card>
      ))}
      {!!error && <Message error>{error}</Message>}
      {!!voiceFallback && (
        <Button
          secondary
          onPress={() => {
            setState("speaking");
            Speech.speak(voiceFallback, {
              language: store.data?.preferences.speechLanguage ?? "ur-PK",
              onDone: () => setState("idle"),
              onError: () => {
                setError(
                  "Device speech is unavailable. Your text reply remains visible.",
                );
                setState("error");
              },
            });
          }}
        >
          Use device voice
        </Button>
      )}
      <Card style={{ padding: 12, gap: 8 }}>
        <TextInput
          testID="assistant-input"
          accessibilityLabel="Message HAMID AI"
          multiline
          placeholder="Type in English or Roman Urdu…"
          placeholderTextColor={colors.muted}
          value={input}
          onChangeText={setInput}
          style={{
            minHeight: 80,
            maxHeight: 180,
            color: colors.text,
            fontFamily: fonts.regular,
            fontSize: 15,
          }}
        />
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <IconButton
            label={
              recording.isRecording
                ? "Stop recording"
                : "Start microphone recording"
            }
            disabled={busy}
            onPress={() => void record()}
          >
            {recording.isRecording ? (
              <Square color={colors.accent} size={21} />
            ) : (
              <Mic color={colors.accent} size={21} />
            )}
          </IconButton>
          {approving ? (
            <Button busy onPress={() => {}}>
              Saving approval
            </Button>
          ) : busy ? (
            <Button
              secondary
              onPress={() => {
                epoch.current++;
                abort.current?.abort();
                setState("idle");
              }}
            >
              Cancel
            </Button>
          ) : state === "speaking" ? (
            <IconButton label="Stop speaking" onPress={stopAudio}>
              <Square color={colors.accent} size={19} />
            </IconButton>
          ) : (
            <Button disabled={!input.trim()} onPress={() => void send()}>
              <View style={styles.row}>
                <Send size={18} color={colors.deep} />
                <T style={{ color: colors.deep }}>Send</T>
              </View>
            </Button>
          )}
        </View>
      </Card>
      <View style={{ height: insets.bottom }} />
    </Screen>
  );
}
