import { dateKey, shiftDate, type WorkspaceData } from "./domain";
import { buildPlan } from "./planner";
import {
  defaultRecurrence,
  recurrenceSchema,
  recurrenceTemplateSchema,
} from "./recurrence";
import {
  proposalSchema,
  validateTarget,
  type Proposal,
} from "./assistant-actions";
export function materializeProposal(
  proposal: Proposal,
  data: WorkspaceData,
  now = new Date(),
): Proposal {
  const p = validateTarget(proposalSchema.parse(proposal), data),
    a = p.action;
  if (a.type === "plan_day")
    return {
      ...p,
      plan: buildPlan(data, a.date, {
        now,
        taskIds: a.taskIds.length ? a.taskIds : undefined,
        availableMinutes: a.availableMinutes,
      }),
    };
  if (a.type === "create_recurrence") {
    const next = {
      ...p,
      action: {
        ...a,
        startsOn: a.startsOn ?? dateKey(now),
        timezone: a.timezone ?? "Asia/Karachi",
      },
    };
    recurrenceCommandForProposal(next, now);
    return next;
  }
  return p;
}
export function recurrenceCommandForProposal(p: Proposal, now = new Date()) {
  const a = p.action;
  if (a.type !== "create_recurrence")
    throw Error("Choose a recurrence proposal.");
  const startsOn = a.startsOn ?? dateKey(now),
    config = recurrenceSchema.parse({
      ...defaultRecurrence(startsOn),
      frequency: a.frequency,
      interval: a.interval ?? 1,
      weekdays: a.weekdays ?? [1, 2, 3, 4, 5],
      monthDay: a.monthDay ?? Number(startsOn.slice(8)),
      monthPolicy: a.monthPolicy ?? "last_day",
      yearMonth: a.yearMonth ?? Number(startsOn.slice(5, 7)),
      maxOccurrences: a.maxOccurrences,
      time: a.time,
      timezone: a.timezone ?? "Asia/Karachi",
      endsOn: a.endsOn,
      catchUpDays: a.catchUpDays ?? 0,
    });
  const template = recurrenceTemplateSchema.parse({
    title: a.title,
    description: "",
    priority: "Medium",
    category: "Planning",
    minutes: 0,
    tags: [],
    checklist: [],
  });
  return {
    action: "create" as const,
    id: p.id,
    projectId: a.projectId,
    config,
    template,
    enabled: p.enableRecurrence ?? false,
  };
}
export function localPlanningCommand(
  text: string,
  data: WorkspaceData,
  now: Date,
): { reply: string; proposal?: Proposal; route?: string } | null {
  const s = text
      .toLowerCase()
      .replace(/[?!.,]/g, "")
      .replace(/\s+/g, " ")
      .trim(),
    roman = /\b(aaj|kal|mera|meri|kaam|batao)\b/.test(s);
  const tomorrow = /tomorrow|\bkal\b/.test(s),
    date = tomorrow ? shiftDate(dateKey(now), 1) : dateKey(now);
  if (
    /^(plan (my day|today|tomorrow)|plan my day (today|tomorrow)|(aaj|kal|mera|meri)( ka| ki)? (din|day|plan)( ko)? (plan karo|banao|bana do)|aaj ka plan banao|kal ka plan banao)$/.test(
      s,
    )
  ) {
    const p: Proposal = {
      id: crypto.randomUUID(),
      workspaceId: data.identity?.workspaceId ?? "hamid-personal",
      baseRevision: data.revision,
      action: { type: "plan_day", date, taskIds: [] },
    };
    return {
      reply: roman
        ? "Aap ke asal tasks se plan ka draft tayyar hai. Timeline, estimates aur overflow review karke approve karein."
        : "Here is a draft from your actual tasks. Review the timeline, assumptions and overflow before approving.",
      proposal: materializeProposal(p, data, now),
    };
  }
  if (
    /^(how (busy|full) is (my day|today|tomorrow)|what('s| is) my workload( today| tomorrow)?|mera workload( kya hai| batao)?|aaj kitna kaam hai)$/.test(
      s,
    )
  ) {
    const p = buildPlan(data, date, { now });
    return {
      reply: roman
        ? `${p.capacity} minutes ki capacity mein ${p.used} minutes ka kaam fit hota hai. ${p.overflow.length} tasks is plan se bahar hain. Yeh estimates hain, measured focus time alag hai.`
        : `${p.used} estimated minutes fit within ${p.capacity} available minutes. ${p.overflow.length} tasks remain outside this plan. Estimates and measured focus are separate.`,
      route: "/today",
    };
  }
  if (
    /^(show (my )?(routines|recurring tasks|workflows)|mere recurring tasks|workflows dikhao)$/.test(
      s,
    )
  )
    return {
      reply: "Opening the schedule controls.",
      route: s.includes("workflow") ? "/settings#workflows" : "/tasks",
    };
  return null;
}
