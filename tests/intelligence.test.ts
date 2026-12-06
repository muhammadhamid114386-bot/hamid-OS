import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import {
  dailyBriefing,
  selectReminders,
  localCommand,
  scopedData,
  validDate,
  assistantContext,
} from "../src/lib/intelligence";
import { applyAction, proposalSchema } from "../src/lib/assistant-actions";
import {
  weatherCategory,
  normalizeWeather,
  fetchWeather,
  staleWeather,
  atmosphereWeather,
} from "../src/lib/weather";
import { moodForHour } from "../src/lib/domain";
import { speechError, voiceTransitions } from "../src/lib/speech";
const now = new Date("2026-12-06T08:00:00Z");
const weatherRaw = {
  location: { name: "Islamabad", tz_id: "Asia/Karachi" },
  current: {
    temp_c: 9,
    feelslike_c: 7,
    condition: { code: 1183, text: "Light rain" },
    humidity: 80,
    wind_kph: 9,
    cloud: 90,
    precip_mm: 1.2,
    is_day: 1,
    last_updated_epoch: Math.floor(now.getTime() / 1000),
  },
};
test("weather uses numeric codes, validates fields and never substitutes a temperature", async () => {
  assert.equal(weatherCategory(1000), "clear");
  assert.equal(weatherCategory(1183), "rain");
  assert.equal(weatherCategory(1282), "snow");
  assert.equal(weatherCategory(1036), "fog");
  assert.equal(weatherCategory(9999), "unknown");
  const w = normalizeWeather(weatherRaw, now);
  assert.equal(atmosphereWeather(w), "rainy");
  assert.equal(
    atmosphereWeather({ ...w, category: "clear", temperatureC: 2 }),
    "cold",
  );
  assert.equal(staleWeather(w, now.getTime()), false);
  assert.equal(staleWeather(w, now.getTime() + 26 * 60000), true);
  assert.throws(() =>
    normalizeWeather(
      { ...weatherRaw, current: { ...weatherRaw.current, temp_c: "fake" } },
      now,
    ),
  );
  assert.throws(() => normalizeWeather({}));
  await assert.rejects(
    fetchWeather("x", async () =>
      Response.json({ error: { code: 2007 } }, { status: 403 }),
    ),
    /quota/,
  );
  await assert.rejects(
    fetchWeather("x", async () => {
      throw Error("offline");
    }),
    /network/,
  );
  await assert.rejects(
    fetchWeather("", async () => Response.json({})),
    /configured/,
  );
  const live = await fetchWeather("x", async () => Response.json(weatherRaw));
  assert.equal(live.temperatureC, 9);
});
test("time windows cross midnight and preserve the planned evening", () => {
  assert.equal(moodForHour(4), "night");
  assert.equal(moodForHour(5), "morning");
  assert.equal(moodForHour(10), "morning");
  assert.equal(moodForHour(11), "afternoon");
  assert.equal(moodForHour(17), "evening");
  assert.equal(moodForHour(20), "night");
  assert.equal(moodForHour(0), "night");
});
test("briefing handles empty, completed, blocked, invalid deadlines and the Islamabad date boundary", () => {
  const d = createSeed(now);
  d.tasks = [];
  assert.match(dailyBriefing(d, now).summary, /clear/);
  const seed = createSeed(now);
  const base = seed.tasks[0];
  d.tasks = [
    {
      ...base,
      id: "overdue",
      due: "2026-12-05",
      status: "To do",
      priority: "High",
    },
    {
      ...base,
      id: "blocked",
      due: "2026-12-01",
      status: "Blocked",
      priority: "High",
    },
    { ...base, id: "today", due: "2026-12-06", status: "To do" },
    {
      ...base,
      id: "done",
      due: "2026-12-06",
      status: "Done",
      completedAt: "2026-12-05T20:00:00Z",
    },
    { ...base, id: "invalid", due: "", status: "To do", priority: "Low" },
  ];
  const b = dailyBriefing(d, now);
  assert.equal(b.tasksDueToday, 2);
  assert.equal(b.tasksCompletedToday, 1);
  assert.equal(b.overdueTasks, 2);
  assert.equal(b.recommendedTaskId, "overdue");
  assert.equal(b.reminders.length, 3);
  d.tasks[3].completedAt = undefined;
  assert.equal(dailyBriefing(d, now).tasksCompletedToday, 0);
  assert.equal(validDate("2026-02-30"), false);
});
test("reminder snooze/dismiss is separate from deadlines, deduplicates and resurfaces", () => {
  const d = createSeed(now);
  const before = JSON.stringify(d.tasks);
  const r = selectReminders(d, now)[0];
  const acks = {
    [r.id]: { until: now.getTime() + 3600000, action: "snooze" as const },
  };
  assert.ok(!selectReminders(d, now, acks).some((x) => x.id === r.id));
  assert.ok(
    selectReminders(d, new Date(now.getTime() + 3600001), acks).some(
      (x) => x.id === r.id,
    ),
  );
  assert.equal(JSON.stringify(d.tasks), before);
  assert.equal(
    new Set(selectReminders(d, now).map((r) => r.id)).size,
    selectReminders(d, now).length,
  );
});
test("local commands are conservative, support Roman Urdu and avoid reasoning misroutes", () => {
  const d = createSeed(now);
  assert.match(
    localCommand("Agla kaam kya hai?", d, now, null)!.reply,
    /Next:/,
  );
  assert.equal(
    localCommand("Open my projects.", d, now, null)?.route,
    "/projects",
  );
  assert.equal(
    localCommand("Please do not open my projects", d, now, null),
    null,
  );
  assert.equal(
    localCommand("Analyze why my project is behind schedule", d, now, null),
    null,
  );
  assert.match(
    localCommand("What time is it?", d, now, null)!.reply,
    /Islamabad/,
  );
  assert.match(
    localCommand("Read my daily briefing", d, now, null)!.reply,
    /Hamid/,
  );
});
test("workspace context excludes foreign/private member data and descriptions", () => {
  const d = createSeed(now);
  d.tasks.push({ ...d.tasks[0], id: "foreign", workspaceId: "someone-else" });
  d.tasks[0].description = "password=secret";
  assert.ok(!scopedData(d).tasks.some((t) => t.id === "foreign"));
  assert.equal(
    scopedData(d, {
      workspaceId: "hamid-personal",
      userId: "member-1",
      role: "member",
    }).tasks.length,
    0,
  );
  const context = assistantContext(d, now, "Plan my day", null);
  assert.ok(context.tasks.length <= 12);
  assert.ok(!JSON.stringify(context).includes("password=secret"));
});
test("approved task operations validate IDs/dates/workspace, handle deleted records and are idempotent", () => {
  const d = createSeed(now);
  const p = proposalSchema.parse({
    id: "proposal-1",
    workspaceId: "hamid-personal",
    action: {
      type: "create_task",
      fields: {
        title: "Launch review",
        description: "",
        due: "2026-12-07",
        priority: "Medium",
        projectId: d.projects[0].id,
      },
    },
  });
  assert.equal(
    d.tasks.some((t) => t.title === "Launch review"),
    false,
  );
  const next = applyAction(d, p, now);
  assert.equal(next.tasks.length, d.tasks.length + 1);
  assert.equal(applyAction(next, p, now), next);
  assert.throws(() => proposalSchema.parse({ ...p, workspaceId: "foreign" }));
  assert.throws(() =>
    proposalSchema.parse({
      ...p,
      action: { type: "create_task", fields: { title: "Incomplete" } },
    }),
  );
  assert.throws(() =>
    applyAction(d, {
      ...p,
      action: { type: "complete_task", taskId: "deleted" },
    }),
  );
  const complete = {
    ...p,
    id: "complete-1",
    action: {
      type: "complete_task" as const,
      taskId: d.tasks.find((t) => t.status !== "Done")!.id,
    },
  };
  const changed = applyAction(d, complete, now);
  assert.ok(
    changed.tasks.find((t) => t.id === complete.action.taskId)?.completedAt,
  );
  assert.equal(applyAction(changed, complete, now), changed);
  assert.throws(() =>
    applyAction(d, {
      ...p,
      action: {
        type: "reschedule_task",
        taskId: d.tasks[0].id,
        due: "2026-02-30",
      },
    }),
  );
});
test("speech errors have useful fallbacks and cancellation transitions always permit idle", () => {
  assert.match(speechError("not-allowed"), /denied/);
  assert.match(speechError("no-speech"), /No speech/);
  assert.ok(voiceTransitions.listening.includes("transcribing"));
  assert.ok(voiceTransitions.speaking.includes("paused"));
  assert.ok(voiceTransitions.paused.includes("idle"));
});
