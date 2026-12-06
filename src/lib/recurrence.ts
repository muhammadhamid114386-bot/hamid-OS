import { z } from "zod";
import { Temporal } from "@js-temporal/polyfill";

export const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    try {
      Temporal.PlainDate.from(v);
      return true;
    } catch {
      return false;
    }
  });
export const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const timeZone = z
  .string()
  .max(80)
  .refine((v) => {
    try {
      Temporal.Now.zonedDateTimeISO(v);
      return !/^[+-]/.test(v);
    } catch {
      return false;
    }
  }, "Choose a valid IANA timezone");
export const recurrenceSchema = z
  .object({
    frequency: z.enum(["daily", "weekly", "monthly", "yearly"]),
    interval: z.number().int().min(1).max(365),
    weekdays: z.array(z.number().int().min(0).max(6)).max(7),
    monthDay: z
      .number()
      .int()
      .min(-1)
      .max(31)
      .refine((v) => v !== 0),
    monthPolicy: z.enum(["last_day", "skip"]),
    yearMonth: z.number().int().min(1).max(12),
    startsOn: calendarDate,
    endsOn: calendarDate.optional(),
    maxOccurrences: z.number().int().min(1).max(10000).optional(),
    time: clockTime,
    timezone: timeZone,
    catchUpDays: z.number().int().min(0).max(30),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.endsOn && r.endsOn < r.startsOn)
      ctx.addIssue({
        code: "custom",
        message: "End must follow start",
        path: ["endsOn"],
      });
    const cap = { daily: 365, weekly: 52, monthly: 12, yearly: 4 }[r.frequency];
    if (r.interval > cap)
      ctx.addIssue({
        code: "custom",
        message: `Maximum interval: ${cap}`,
        path: ["interval"],
      });
    if (r.frequency === "weekly" && !r.weekdays.length)
      ctx.addIssue({
        code: "custom",
        message: "Select a weekday",
        path: ["weekdays"],
      });
  });
export const recurrenceTemplateSchema = z
  .object({
    title: z.string().trim().min(1).max(180),
    description: z.string().max(10000),
    priority: z.enum(["Urgent", "High", "Medium", "Low"]),
    category: z.enum([
      "Development",
      "Design",
      "Client work",
      "Outreach",
      "Planning",
    ]),
    minutes: z.number().int().min(0).max(1440),
    tags: z.array(z.string().max(40)).max(20),
    checklist: z.array(z.string().trim().min(1).max(180)).max(100),
  })
  .strict();
export type RecurrenceConfig = z.infer<typeof recurrenceSchema>;
export type RecurrenceTemplate = z.infer<typeof recurrenceTemplateSchema>;
export interface RecurrenceRule {
  id: string;
  workspace_id: string;
  project_id: string | null;
  template: RecurrenceTemplate;
  config: RecurrenceConfig;
  enabled: boolean;
  archived_at: string | null;
  generated_count: number;
  next_date: string | null;
  last_error: string | null;
  failure_count: number;
  updated_at: string;
  created_at: string;
}
export function defaultRecurrence(today: string): RecurrenceConfig {
  return {
    frequency: "daily",
    interval: 1,
    weekdays: [1, 2, 3, 4, 5],
    monthDay: Number(today.slice(8)),
    monthPolicy: "last_day",
    yearMonth: Number(today.slice(5, 7)),
    startsOn: today,
    time: "09:00",
    timezone: "Asia/Karachi",
    catchUpDays: 7,
  };
}
export function recurrenceMatches(config: RecurrenceConfig, value: string) {
  const d = Temporal.PlainDate.from(value),
    start = Temporal.PlainDate.from(config.startsOn);
  if (
    Temporal.PlainDate.compare(d, start) < 0 ||
    (config.endsOn && value > config.endsOn)
  )
    return false;
  const days = start.until(d).days;
  if (config.frequency === "daily") return days % config.interval === 0;
  if (config.frequency === "weekly")
    return (
      Math.floor((days + start.dayOfWeek - 1) / 7) % config.interval === 0 &&
      config.weekdays.includes(d.dayOfWeek % 7)
    );
  const months = (d.year - start.year) * 12 + d.month - start.month;
  const day =
    config.monthDay === -1
      ? d.daysInMonth
      : config.monthPolicy === "last_day"
        ? Math.min(config.monthDay, d.daysInMonth)
        : config.monthDay;
  return (
    d.day === day &&
    (config.frequency === "monthly"
      ? months % config.interval === 0
      : (d.year - start.year) % config.interval === 0 &&
        d.month === config.yearMonth)
  );
}
// Match PostgreSQL AT TIME ZONE: spring gaps shift forward; repeated fall times use the later instant.
export function zonedInstant(date: string, time: string, timezone: string) {
  return Temporal.PlainDate.from(date)
    .toPlainDateTime(Temporal.PlainTime.from(time))
    .toZonedDateTime(timezone, { disambiguation: "later" })
    .toInstant()
    .toString();
}
export function recurrencePreview(
  config: RecurrenceConfig,
  from = config.startsOn,
  limit = 5,
) {
  const result: { key: string; at: string }[] = [];
  let d = Temporal.PlainDate.from(
    from < config.startsOn ? config.startsOn : from,
  );
  for (
    let i = 0;
    i < 5845 * Math.min(limit, 10) &&
    result.length < Math.min(limit, config.maxOccurrences ?? limit);
    i++, d = d.add({ days: 1 })
  ) {
    const key = d.toString();
    if (config.endsOn && key > config.endsOn) break;
    if (recurrenceMatches(config, key))
      result.push({ key, at: zonedInstant(key, config.time, config.timezone) });
  }
  return result;
}
