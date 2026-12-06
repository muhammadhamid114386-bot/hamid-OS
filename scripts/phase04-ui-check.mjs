// Actual founder Auth, isolated browser fixtures. No hosted business data is changed.
import { chromium } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3002",
  credentials = await readFile(".hamid-founder-login.txt", "utf8"),
  browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  }),
  page = await context.newPage(),
  errors = [],
  commands = [];
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(60000);
page.on("pageerror", (e) => errors.push(e.message));
try {
  const login = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: credentials.match(/^Email: (.+)$/m)[1],
      password: credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  const response = await context.request.get(base + "/api/workspace");
  assert.equal(response.status(), 200);
  const actual = await response.json(),
    project = crypto.randomUUID(),
    today = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Karachi",
    }).format(new Date()),
    tomorrow = new Date(today + "T12:00Z");
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const next = tomorrow.toISOString().slice(0, 10);
  const task = (title, minutes = 30) => ({
    id: crypto.randomUUID(),
    workspaceId: actual.identity.workspaceId,
    ownerId: actual.identity.userId,
    title,
    description: "",
    projectId: project,
    status: "To do",
    priority: "High",
    due: next,
    minutes,
    category: "Development",
    tags: [],
    checklist: [],
    repeat: "Never",
    visibility: "personal",
    notificationEpoch: 0,
  });
  let state = {
    ...actual,
    preferences: {
      ...actual.preferences,
      voiceGreeting: false,
      speakBriefing: false,
    },
    revision: 0,
    tasks: [task("Build the AI module"), task("Review website", 0)],
    projects: [
      {
        id: project,
        workspaceId: actual.identity.workspaceId,
        name: "HAMID OS launch",
        description: "",
        category: "Development",
        status: "Active",
        start: "",
        target: next,
        notes: "",
        milestones: [],
      },
    ],
    sessions: [],
    activity: [],
    intelligence: {
      rules: [],
      plans: [],
      workflows: [],
      workflowRuns: [],
      traits: {},
      notifications: [],
      reflections: [],
      planningSettings: {
        workdays: [0, 1, 2, 3, 4, 5, 6],
        focusMinutes: 50,
        breakMinutes: 10,
        defaultMinutes: 30,
        bufferPercent: 10,
        deepStart: "09:00",
        deepEnd: "12:00",
        timezone: "Asia/Karachi",
      },
    },
  };
  const event = {
    id: crypto.randomUUID(),
    logical_key: "fixture",
    kind: "today",
    title: state.tasks[0].title,
    detail: "Due today",
    href: "/tasks",
    task_id: state.tasks[0].id,
    project_id: project,
    milestone_id: null,
    plan_id: null,
    task_epoch: 0,
    status: "delivered",
    score: 80,
    scheduled_at: new Date().toISOString(),
    delivered_at: new Date().toISOString(),
    read_at: null,
    snoozed_until: null,
    browser_claimed_at: null,
    expires_at: null,
    created_at: new Date().toISOString(),
  };
  state.intelligence.notifications = [event];
  state.intelligence.unreadCount = 1;
  await page.route("**/api/workspace", (r) => r.fulfill({ json: state }));
  await page.route("**/api/workspace/action", async (route) => {
    const p = route.request().postDataJSON().proposal;
    commands.push({ feature: "assistant", proposal: p });
    state = {
      ...state,
      revision: state.revision + 1,
      appliedActionIds: [...(state.appliedActionIds ?? []), p.id],
    };
    if (p.plan)
      state.intelligence.plans = [
        {
          id: crypto.randomUUID(),
          date: p.plan.date,
          revision: 2,
          timezone: p.plan.timezone,
          capacity: p.plan.capacity,
          blocks: p.plan.blocks,
          updatedAt: new Date().toISOString(),
        },
      ];
    await route.fulfill({ json: state });
  });
  await page.route("**/api/intelligence/**", async (route) => {
    const feature = new URL(route.request().url()).pathname.split("/").at(-1);
    if (route.request().method() === "GET")
      return route.fulfill({
        json: feature === "health" ? { enabled: false, lastRunAt: null } : [],
      });
    const payload = route.request().postDataJSON();
    commands.push({ feature, ...payload });
    const c = payload.command;
    state = { ...state, revision: state.revision + 1 };
    if (feature === "recurrence" && c.action === "create")
      state.intelligence.rules.push({
        id: c.id,
        workspace_id: state.identity.workspaceId,
        project_id: c.projectId || null,
        template: c.template,
        config: c.config,
        enabled: c.enabled,
        archived_at: null,
        generated_count: 0,
        next_date: c.config.startsOn,
        last_error: null,
        failure_count: 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      });
    if (feature === "planner" && c.action === "accept")
      state.intelligence.plans = [
        {
          id: crypto.randomUUID(),
          date: c.date,
          revision: 1,
          timezone: "Asia/Karachi",
          capacity: 324,
          blocks: c.blocks,
          updatedAt: new Date().toISOString(),
        },
      ];
    if (feature === "notifications" && c.action === "snooze")
      state.intelligence.notifications = state.intelligence.notifications.map(
        (e) =>
          e.id === c.id
            ? { ...e, status: "snoozed", snoozed_until: c.until }
            : e,
      );
    if (feature === "workflows" && c.action === "save")
      state.intelligence.workflows.push({
        id: c.id,
        name: c.name,
        config: c.config,
        enabled: c.enabled,
        activated_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      });
    if (feature === "workflows" && c.action === "set_enabled")
      state.intelligence.workflows = state.intelligence.workflows.map((r) =>
        r.id === c.id ? { ...r, enabled: c.enabled } : r,
      );
    return route.fulfill({ json: state });
  });
  await page.addInitScript(() => {
    sessionStorage.setItem("hamid-os.intro-seen", "1");
  });
  await mkdir("artifacts", { recursive: true });
  await page.goto(base + "/tasks");
  await page
    .getByRole("button", { name: "New task", exact: true })
    .waitFor({ timeout: 60000 });
  await page
    .locator(".cinematic-intro")
    .waitFor({ state: "hidden", timeout: 15000 })
    .catch(() => {});
  const rail = await page.locator(".nav-rail").boundingBox();
  await page.getByRole("button", { name: "New task", exact: true }).click();
  await page.getByLabel("Task name", { exact: true }).fill("Month-end review");
  await page.getByLabel(/^Schedule/).selectOption("recurring");
  await page.getByLabel(/^Repeats/).selectOption("monthly");
  await page.getByLabel(/^Day of month/).selectOption("31");
  assert.equal(
    await page.getByLabel("Enable automatic task generation").isChecked(),
    false,
  );
  await page.getByRole("button", { name: "Create task", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(commands.at(-1).command.enabled, false);
  assert.equal(commands.at(-1).command.config.monthDay, 31);
  await page.locator(".recurrence-panel summary").click();
  await page.getByText("Month-end review", { exact: true }).waitFor();
  await page.screenshot({
    path: "artifacts/phase04-tasks.png",
    fullPage: true,
  });
  await page.goto(base + "/today");
  const planner = page.getByRole("region", { name: "Smart daily planner" });
  await planner.getByLabel("Plan date", { exact: true }).fill(next);
  await planner.getByRole("button", { name: "Build a draft" }).click();
  await planner.getByLabel("I reviewed these estimated durations").check();
  await planner.getByRole("button", { name: "Approve & save plan" }).click();
  await planner.getByText("Approved · revision 1").waitFor();
  assert.equal(commands.at(-1).feature, "planner");
  assert.equal(commands.at(-1).command.acknowledgeAssumptions, true);
  await planner.getByRole("button", { name: "Edit approved plan" }).click();
  await planner
    .getByRole("button", { name: "Lock Build the AI module", exact: true })
    .click();
  await planner.getByRole("button", { name: "Approve & save plan" }).click();
  await planner.getByText("Approved · revision 1").waitFor();
  assert.ok(commands.at(-1).command.blocks.some((b) => b.locked));
  await page.screenshot({
    path: "artifacts/phase04-today-desktop.png",
    fullPage: true,
  });
  const afterRail = await page.locator(".nav-rail").boundingBox();
  assert.ok(
    Math.abs(rail.height - afterRail.height) < 2,
    "Sidebar height must be independent of page length",
  );
  await page
    .getByRole("button", { name: "Notifications", exact: true })
    .click();
  await page.getByLabel("Snooze Build the AI module", { exact: true }).click();
  await page.getByRole("button", { name: "15 minutes", exact: true }).click();
  await page.getByRole("button", { name: "Snoozed", exact: true }).click();
  await page
    .locator(".notification-popover")
    .getByText(/snoozed ·/)
    .waitFor();
  assert.equal(commands.at(-1).feature, "notifications");
  await page.getByRole("button", { name: "Close notifications" }).click();
  await page.goto(base + "/settings");
  await page.evaluate(() => {
    window.__notificationRequests = 0;
    Object.defineProperty(window, "Notification", {
      configurable: true,
      value: class {
        static permission = "default";
        static async requestPermission() {
          window.__notificationRequests++;
          return "denied";
        }
      },
    });
  });
  assert.equal(await page.evaluate(() => window.__notificationRequests), 0);
  await page
    .getByRole("button", { name: "Enable browser notifications", exact: true })
    .click();
  await page
    .getByText(
      "Browser permission was not granted. In-app reminders continue to work.",
      { exact: true },
    )
    .waitFor();
  assert.equal(await page.evaluate(() => window.__notificationRequests), 1);
  await page.getByRole("button", { name: "New rule" }).click();
  const builder = page.locator(".workflow-builder");
  await builder
    .getByLabel("Name", { exact: true })
    .fill("Review completed work");
  await builder.getByRole("button", { name: "Save disabled workflow" }).click();
  await page.getByText("Review completed work", { exact: true }).waitFor();
  assert.equal(commands.at(-1).command.enabled, false);
  await page.getByRole("button", { name: "Enable…", exact: true }).click();
  await page
    .getByRole("button", { name: "Confirm enable", exact: true })
    .click();
  assert.equal(commands.at(-1).command.confirmed, true);
  await page.screenshot({
    path: "artifacts/phase04-workflows.png",
    fullPage: true,
  });
  await page.goto(base + "/assistant");
  await page.getByLabel("Message HAMID AI").fill("Plan tomorrow");
  await page.getByRole("button", { name: "Send message", exact: true }).click();
  const proposal = page.locator(".intelligence-proposal");
  await proposal.getByRole("heading", { name: "plan day" }).waitFor();
  await proposal
    .getByLabel("I reviewed the assumed and estimated durations")
    .check();
  await proposal.getByRole("button", { name: "Approve & save" }).click();
  await proposal.getByText("Approved and saved", { exact: true }).waitFor();
  assert.equal(commands.at(-1).feature, "assistant");
  assert.equal(commands.at(-1).proposal.action.type, "plan_day");
  await page.screenshot({
    path: "artifacts/phase04-assistant.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["today", "tasks", "planner", "settings", "analytics"]) {
    await page.goto(base + "/" + path);
    await page.locator(".workspace-page").waitFor();
    assert.equal(
      await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
      false,
      `No horizontal scroll on ${path}`,
    );
    if (path === "today" || path === "settings")
      await page.screenshot({
        path: `artifacts/phase04-${path}-mobile.png`,
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(base);
  await page.getByRole("heading", { name: /Good / }).waitFor();
  assert.ok(
    await page
      .locator("body")
      .evaluate((e) => e.scrollHeight <= innerHeight + 2),
    "Overview fits a laptop viewport",
  );
  await page.screenshot({ path: "artifacts/phase04-overview.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Phase 04 UI passed: recurrence defaults/monthly builder, reviewed plan/locks, snooze, workflow activation, fixed sidebar, 390px routes and one-screen overview. No hosted business writes.",
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  await page.screenshot({
    path: "artifacts/phase04-ui-failure.png",
    fullPage: true,
  });
  console.error(
    (
      await page
        .locator("body")
        .innerText({ timeout: 2000 })
        .catch(() => "Page unavailable")
    ).slice(0, 1800),
  );
  throw error;
} finally {
  await browser.close();
}
