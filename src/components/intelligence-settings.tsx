"use client";
import { useEffect } from "react";
import { Volume2 } from "lucide-react";
import { useWorkspace } from "./provider";
import { useSpeech } from "./speech-provider";
import { useAssistant } from "./assistant-provider";
import { useBriefing } from "./briefing-provider";
export function IntelligenceSettings() {
  const { data, setPreferences } = useWorkspace(),
    speech = useSpeech(),
    assistant = useAssistant(),
    { briefing } = useBriefing();
  const p = data.preferences;
  const { refreshUsage } = assistant;
  useEffect(() => {
    void refreshUsage();
  }, [refreshUsage]);
  return (
    <section className="settings-section">
      <div>
        <h2>Speech & local intelligence</h2>
        <p>Your microphone starts only when you press it.</p>
      </div>
      <div className="glass settings-panel">
        <label className="switch-row">
          <span>
            Speak my greeting
            <small>
              A short welcome after the intro. If your browser blocks autoplay,
              press Play Greeting once.
            </small>
          </span>
          <input
            type="checkbox"
            checked={p.voiceGreeting !== false}
            onChange={(e) =>
              setPreferences({ voiceGreeting: e.target.checked })
            }
          />
        </label>
        <p className="small muted">
          {speech.cloud === "ready"
            ? `${speech.voiceName} · ElevenLabs voice. Google transcription is ready.`
            : speech.cloud === "locked"
              ? "Unlock private voice integrations."
              : "Browser voice is available while cloud speech is unavailable."}
        </p>
        <label className="switch-row">
          <span>
            Speak my daily briefing
            <small>
              Play the greeting after the intro. Browsers may need one Play
              Greeting click to enable sound.
            </small>
          </span>
          <input
            type="checkbox"
            checked={p.speakBriefing ?? false}
            onChange={(e) =>
              setPreferences({ speakBriefing: e.target.checked })
            }
          />
        </label>
        <label>
          Preferred language
          <select
            value={p.speechLanguage ?? "en-PK"}
            onChange={(e) =>
              setPreferences({
                speechLanguage: e.target.value as "en-PK" | "ur-PK",
              })
            }
          >
            <option value="en-PK">English</option>
            <option value="ur-PK">Urdu · where supported</option>
          </select>
        </label>
        <label>
          Browser fallback voice
          <select
            value={p.speechVoice ?? ""}
            onChange={(e) => setPreferences({ speechVoice: e.target.value })}
          >
            <option value="">Browser default for the language</option>
            {speech.voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} · {v.lang}
              </option>
            ))}
          </select>
        </label>
        <label>
          Speaking speed · {p.speechRate ?? 1}×
          <input
            type="range"
            min="0.5"
            max="2"
            step="0.1"
            value={p.speechRate ?? 1}
            onChange={(e) =>
              setPreferences({ speechRate: Number(e.target.value) })
            }
          />
        </label>
        <label>
          Voice volume · {Math.round((p.speechVolume ?? 0.8) * 100)}%
          <input
            type="range"
            min="0"
            max="1"
            step="0.1"
            value={p.speechVolume ?? 0.8}
            onChange={(e) =>
              setPreferences({ speechVolume: Number(e.target.value) })
            }
          />
        </label>
        <button
          className="secondary"
          onClick={() =>
            speech.speak(`${briefing.greeting} ${briefing.summary}`)
          }
        >
          <Volume2 size={15} />
          Play Briefing
        </button>
        <p className="small muted">
          {speech.error ||
            `${speech.supported ? "Speech recognition detected." : "Recognition unavailable; typed input remains available."} Urdu and mixed-language recognition depend on your browser. Recognition may use the browser vendor’s online speech service.`}
        </p>
        <label className="switch-row">
          <span>
            Enable Gemini for complex requests
            <small>
              Briefings and local commands work with this switched off.
            </small>
          </span>
          <input
            type="checkbox"
            checked={p.aiEnabled !== false}
            onChange={(e) => setPreferences({ aiEnabled: e.target.checked })}
          />
        </label>
        <label className="switch-row">
          <span>
            Detailed planning mode
            <small>
              Allows a longer answer within your server-side daily budget.
            </small>
          </span>
          <input
            type="checkbox"
            checked={p.detailedPlanning ?? false}
            onChange={(e) =>
              setPreferences({ detailedPlanning: e.target.checked })
            }
          />
        </label>
        {assistant.usage && !assistant.usage.error ? (
          <div className="usage-breakdown">
            <p>
              AI usage today: {assistant.usage.requests}/
              {assistant.usage.limits.requests} requests ·{" "}
              {assistant.usage.failed} failed · {assistant.usage.cached} cached
            </p>
            <p>
              Provider tokens: {assistant.usage.inputTokens} input ·{" "}
              {assistant.usage.outputTokens} output ·{" "}
              {assistant.usage.thinkingTokens} thinking ·{" "}
              {assistant.usage.totalTokens} total
            </p>
            <p>
              Daily token cap: {assistant.usage.limits.tokens}.{" "}
              {assistant.usage.unreported} requests without usage reports.
            </p>
            <small>
              {assistant.usage.persistent
                ? "Persistent budget enforcement enabled."
                : "Development usage counters reset with the server. Production AI requires a persistent limiter."}
              {assistant.usage.lastAt
                ? ` Last request: ${new Date(assistant.usage.lastAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}`
                : ""}
            </small>
          </div>
        ) : (
          <p className="small muted">
            {assistant.usage?.error ?? "AI usage is unavailable."}
          </p>
        )}
      </div>
    </section>
  );
}
