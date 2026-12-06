export type VoiceState =
  | "idle"
  | "requesting-permission"
  | "listening"
  | "transcribing"
  | "processing-local"
  | "thinking-ai"
  | "speaking"
  | "paused"
  | "error"
  | "unsupported";
export const voiceTransitions: Record<VoiceState, VoiceState[]> = {
  idle: [
    "requesting-permission",
    "processing-local",
    "thinking-ai",
    "speaking",
    "error",
    "unsupported",
  ],
  "requesting-permission": ["listening", "error", "idle"],
  listening: ["transcribing", "error", "idle"],
  transcribing: ["idle", "error", "processing-local"],
  "processing-local": ["idle", "thinking-ai", "speaking", "error"],
  "thinking-ai": ["idle", "speaking", "error"],
  speaking: ["paused", "idle", "error"],
  paused: ["speaking", "idle", "error"],
  error: ["idle", "requesting-permission", "speaking", "unsupported"],
  unsupported: ["idle", "processing-local", "thinking-ai", "speaking", "error"],
};
export function speechError(code: string) {
  return (
    (
      {
        "not-allowed":
          "Microphone permission was denied. Allow it in browser settings or type instead.",
        "service-not-allowed":
          "Speech recognition is disabled by this browser. Type instead.",
        "audio-capture":
          "No microphone is available. Check your device or type instead.",
        "no-speech": "No speech was detected. Try again or type your command.",
        network:
          "The browser speech service could not connect. Type your command instead.",
        "language-not-supported":
          "This speech language is unavailable. Choose another language or type instead.",
      } as Record<string, string>
    )[code] ?? "Speech recognition stopped. Try again or type instead."
  );
}
export interface Recognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult:
    | ((event: {
        resultIndex: number;
        results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }>;
      }) => void)
    | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
export function recognitionConstructor() {
  return (
    (
      window as unknown as {
        SpeechRecognition?: new () => Recognition;
        webkitSpeechRecognition?: new () => Recognition;
      }
    ).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => Recognition })
      .webkitSpeechRecognition
  );
}
