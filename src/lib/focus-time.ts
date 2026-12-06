import type { FocusSession } from "./domain";
export function focusMinutes(sessions: FocusSession[], day?: string) {
  return Math.floor(
    sessions.reduce(
      (sum, s) =>
        sum +
        (day
          ? s.daySeconds
            ? Number(s.daySeconds[day] ?? 0)
            : s.date === day
              ? s.minutes * 60
              : 0
          : (s.durationSeconds ?? s.minutes * 60)),
      0,
    ) / 60,
  );
}
export function focusMinutesInRange(
  sessions: FocusSession[],
  start: string,
  end: string,
) {
  return Math.floor(
    sessions.reduce(
      (sum, s) =>
        sum +
        (s.daySeconds
          ? Object.entries(s.daySeconds).reduce(
              (a, [date, seconds]) =>
                a + (date >= start && date <= end ? Number(seconds) : 0),
              0,
            )
          : s.date >= start && s.date <= end
            ? s.minutes * 60
            : 0),
      0,
    ) / 60,
  );
}
