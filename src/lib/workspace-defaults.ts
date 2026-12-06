import type { WorkspaceData, Preferences } from "./domain";
export const defaultPreferences: Preferences = {
  mood: "auto",
  weather: "live",
  reducedMotion: false,
  intensity: 85,
  capacity: 6,
  workStart: "09:00",
  workEnd: "17:00",
  weekStart: "Monday",
  defaultView: "list",
  reminders: true,
  fixedAtmosphere: false,
  effectsIntensity: 35,
  speakBriefing: true,
  voiceGreeting: true,
  speechLanguage: "en-PK",
  speechVoice: "",
  speechRate: 1,
  speechVolume: 0.8,
  aiEnabled: true,
  detailedPlanning: false,
};
export function emptyWorkspace(
  identity?: WorkspaceData["identity"],
): WorkspaceData {
  return {
    version: 1,
    identity,
    tasks: [],
    projects: [],
    goals: [],
    sessions: [],
    activity: [],
    appliedActionIds: [],
    preferences: { ...defaultPreferences },
    reminderState: {},
  };
}
