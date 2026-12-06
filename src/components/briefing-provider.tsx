"use client";
import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from "react";
import { useWorkspace } from "./provider";
import { useWeather } from "./weather-provider";
import {
  dailyBriefing,
  selectReminders,
  Acknowledgment,
  Reminder,
} from "@/lib/intelligence";
import { reminderRepository } from "@/data/reminders";
type Store = {
  briefing: ReturnType<typeof dailyBriefing>;
  reminders: Reminder[];
  dismissed: boolean;
  introComplete: boolean;
  finishIntro: () => void;
  dismissBriefing: () => void;
  acknowledge: (
    reminder: Reminder,
    action: "snooze" | "dismiss",
    until?: number,
  ) => void;
  markRead: (reminder: Reminder) => void;
};
const Context = createContext<Store | null>(null);
export function BriefingProvider({ children }: { children: ReactNode }) {
  const { data, now, notify, mode, update, intelligenceCommand } =
      useWorkspace(),
    { weather, status } = useWeather();
  const [acks, setAcks] = useState<Record<string, Acknowledgment>>({}),
    [dismissed, setDismissed] = useState(false);
  const [introComplete, setIntroComplete] = useState(false);
  const finishIntro = useCallback(() => setIntroComplete(true), []);
  useEffect(() => {
    if (mode === "demo") setAcks(reminderRepository.load());
  }, [mode]);
  const briefing = dailyBriefing(
    data,
    now,
    status === "live" || status === "cached" ? weather : null,
  );
  const reminders = selectReminders(
    data,
    now,
    mode === "cloud" ? data.reminderState : acks,
  );
  async function acknowledge(
    reminder: Reminder,
    action: "snooze" | "dismiss",
    chosenUntil?: number,
  ) {
    if (mode === "cloud" && data.intelligence?.notifications) {
      const ok = await intelligenceCommand("notifications", {
        action,
        id: reminder.id,
        ...(action === "snooze"
          ? {
              until: new Date(
                chosenUntil ?? now.getTime() + 3600000,
              ).toISOString(),
            }
          : {}),
      });
      if (ok)
        notify(
          action === "snooze"
            ? "Reminder snoozed. Task deadline unchanged."
            : "Reminder dismissed.",
        );
      return;
    }
    const until =
      now.getTime() +
      (action === "snooze"
        ? 3600000
        : reminder.critical
          ? 4 * 3600000
          : 24 * 3600000);
    const next = {
      ...(mode === "cloud" ? data.reminderState : acks),
      [reminder.id]: { until, action },
    };
    if (mode === "cloud") {
      if (!(await update((d) => ({ ...d, reminderState: next })))) return;
    } else {
      setAcks(next);
      try {
        reminderRepository.save(next);
      } catch {
        notify("Reminder acknowledgment lasts for this session only.");
      }
    }
    notify(
      action === "snooze"
        ? "Reminder snoozed for 1 hour. Task deadline unchanged."
        : reminder.critical
          ? "Reminder hidden for 4 hours. The overdue task remains in Tasks."
          : "Reminder dismissed for 24 hours. Task deadline unchanged.",
    );
  }
  return (
    <Context.Provider
      value={{
        briefing,
        reminders,
        dismissed,
        introComplete,
        finishIntro,
        dismissBriefing: () => setDismissed(true),
        acknowledge,
        markRead: (r) => {
          if (mode === "cloud" && data.intelligence?.notifications)
            void intelligenceCommand("notifications", {
              action: "read",
              id: r.id,
            });
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useBriefing() {
  const value = useContext(Context);
  if (!value) throw Error("BriefingProvider is required");
  return value;
}
