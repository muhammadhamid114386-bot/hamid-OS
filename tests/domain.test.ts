import test from "node:test";
import assert from "node:assert/strict";
import { createSeed } from "../src/data/seed";
import {
  projectProgress,
  dateKey,
  shiftDate,
  moodForHour,
  weeklyData,
  distribution,
  priorities,
} from "../src/lib/domain";
const seed = createSeed(new Date("2026-12-05T10:00:00Z"));
test("Islamabad date crosses midnight independently of host timezone", () => {
  assert.equal(dateKey(new Date("2026-12-05T20:00:00Z")), "2026-12-06");
  assert.equal(shiftDate("2026-12-31", 1), "2027-01-01");
});
test("project percentages and distribution reconcile with task records", () => {
  for (const p of seed.projects) {
    const tasks = seed.tasks.filter((t) => t.projectId === p.id);
    assert.equal(
      projectProgress(seed.tasks, p.id),
      Math.round(
        (tasks.filter((t) => t.status === "Done").length / tasks.length) * 100,
      ),
    );
  }
  assert.equal(
    distribution(seed.tasks).reduce((s, c) => s + c.value, 0),
    seed.tasks.length,
  );
  assert.equal(projectProgress([], "missing"), 0);
});
test("weekly output uses actual completed dates and Monday boundary", () => {
  const days = weeklyData(seed.tasks, "2026-12-05");
  assert.equal(days[0].date, "2026-11-30");
  assert.equal(days[6].date, "2026-12-06");
  assert.equal(
    days.reduce((s, d) => s + d.completed, 0),
    seed.tasks.filter((t) => t.status === "Done").length,
  );
});
test("priority suggestions exclude blocked and completed work", () => {
  const result = priorities(seed.tasks, "2026-12-05");
  assert.ok(result.every((t) => !["Blocked", "Done"].includes(t.status)));
  assert.ok(result[0].due <= "2026-12-05");
});
test("atmosphere boundary hours are deterministic", () => {
  assert.equal(moodForHour(4), "night");
  assert.equal(moodForHour(5), "morning");
  assert.equal(moodForHour(11), "afternoon");
  assert.equal(moodForHour(17), "evening");
  assert.equal(moodForHour(20), "night");
});
