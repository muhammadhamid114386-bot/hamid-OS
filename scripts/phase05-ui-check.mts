// Actual founder browser login; all business fixtures and writes stay in isolated PGlite.
import { chromium } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { businessFixture } from "../tests/helpers/business";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001",
  credentials = await readFile(".hamid-founder-login.txt", "utf8"),
  f = await businessFixture(),
  browser = await chromium.launch({ channel: "chrome", headless: true }),
  context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "reduce",
  }),
  page = await context.newPage(),
  errors: string[] = [],
  commands: string[] = [];
page.on("pageerror", (e) => errors.push(e.message));
page.setDefaultTimeout(20000);
page.setDefaultNavigationTimeout(60000);
try {
  // Layout tests must not spend the user's live speech allowance on every page reload.
  await page.route("**/api/speech/synthesize", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        error: "Speech is isolated in browser layout tests.",
      }),
    }),
  );
  const login = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: credentials.match(/^Email: (.+)$/m)![1],
      password: credentials.match(/^Password: (.+)$/m)![1],
    },
  });
  assert.equal(login.status(), 200);
  const service = crypto.randomUUID(),
    lead = crypto.randomUUID();
  await f.command({
    action: "save_services",
    record: {
      id: service,
      name: "Website design",
      category: "Web",
      billingModel: "Fixed price",
      currency: "USD",
      amount: "500",
      active: true,
      details: {
        deliverables: "Responsive website",
        terms: "Review and approve scope",
      },
    },
  });
  await f.command({
    action: "save_leads",
    record: {
      id: lead,
      name: "Fixture launch lead",
      stage: "Qualified",
      currency: "USD",
      amount: "1500",
      priority: "High",
      followUp: new Date(Date.now() - 3600000).toISOString(),
      details: {
        contactName: "Fixture contact",
        country: "Pakistan",
        source: "Referral",
      },
    },
  });
  const invoice = await f.invoice("500");
  await page.route(/\/api\/business(?:\?.*)?$/, async (route) => {
    const req = route.request();
    try {
      let result: unknown;
      if (req.method() === "GET") {
        const u = new URL(req.url());
        result = (
          await f.db.query<{ r: unknown }>(
            "select public.hamid_business_read($1,$2,$3,$4,$5,$6::jsonb,$7) r",
            [
              f.w,
              u.searchParams.get("resource"),
              u.searchParams.get("id"),
              Number(u.searchParams.get("page") ?? 0),
              u.searchParams.get("query") ?? "",
              u.searchParams.get("filters") ?? "{}",
              u.searchParams.get("sort") ?? "recent",
            ],
          )
        ).rows[0].r;
      } else {
        const p = req.postDataJSON();
        commands.push(p.command.action);
        const r = await f.command(p.command, p.operation, p.revision);
        result = { result: r, revision: (await f.read("profiles")).revision };
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        headers: { "cache-control": "private, no-store" },
        body: JSON.stringify(result),
      });
    } catch (e) {
      const err = e as { code?: string; message: string };
      await route.fulfill({
        status: err.code === "40001" ? 409 : 422,
        contentType: "application/json",
        body: JSON.stringify({ error: err.message }),
      });
    }
  });
  await mkdir("artifacts/phase05-ui", { recursive: true });
  await page.goto(base + "/business");
  await page
    .getByRole("heading", { name: "Business Command Center", exact: true })
    .waitFor();
  await page.getByText("USD business view", { exact: true }).waitFor();
  await page.screenshot({
    path: "artifacts/phase05-ui/desktop.png",
    fullPage: true,
  });
  await page.goto(base + "/business/leads");
  await page.getByText("Fixture launch lead", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Pipeline", exact: true }).click();
  await page.locator(".business-kanban").waitFor();
  await page.screenshot({
    path: "artifacts/phase05-ui/pipeline.png",
    fullPage: true,
  });
  const stage = page.getByLabel("Stage for Fixture launch lead");
  await stage.selectOption("Negotiation");
  await page.waitForTimeout(500);
  assert.equal((await f.read("leads", lead)).rows[0].stage, "Negotiation");
  await page.getByRole("button", { name: "Quick add lead" }).click();
  await page
    .getByLabel("Business / lead name", { exact: true })
    .fill("Browser quick lead");
  await page.getByRole("button", { name: "Save record", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await f.read("leads")).rows.length, 2);
  await page.goto(base + "/business/leads/" + lead);
  await page
    .getByRole("heading", { name: "Fixture launch lead", exact: true })
    .waitFor();
  await page.getByRole("button", { name: "Convert to client…" }).click();
  await page
    .getByRole("button", { name: "Confirm conversion", exact: true })
    .click();
  await page.getByRole("link", { name: "Open linked client" }).waitFor();
  await page.goto(base + "/business/quotes");
  await page.getByRole("button", { name: "New draft", exact: true }).click();
  await page.getByLabel("Client", { exact: true }).selectOption(f.client);
  await page
    .getByLabel("Service template · optional", { exact: true })
    .selectOption(service);
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await page.waitForURL(/\/business\/quotes\/[^/]+$/);
  await page
    .getByRole("heading", { name: "Quote draft", exact: true })
    .waitFor();
  const quote = page.url().split("/").at(-1)!;
  await page.getByRole("button", { name: "Review & issue…" }).click();
  await page
    .getByLabel("Reason / review evidence")
    .fill("Isolated reviewed fixture");
  await page
    .getByLabel("I have reviewed this record and approve this change.")
    .check();
  await page
    .getByRole("button", { name: "Issue document", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal((await f.read("quotes", quote)).rows[0].status, "Issued");
  await page
    .getByRole("button", { name: "Record accepted…", exact: true })
    .click();
  await page
    .getByLabel("Reason / review evidence")
    .fill("Written fixture acceptance");
  await page
    .getByLabel("I have reviewed this record and approve this change.")
    .check();
  await page
    .getByRole("button", { name: "Record accepted", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Create delivery project…" }).click();
  await page
    .getByLabel("Project name", { exact: true })
    .fill("Browser client delivery");
  await page.getByLabel("Milestones · one per line").fill("Design\nBuild");
  await page.getByLabel("Create this project and its milestones.").check();
  await page
    .getByRole("button", { name: "Create project", exact: true })
    .click();
  await page.waitForURL(/\/business\/projects\/[^/]+$/);
  await page
    .getByRole("heading", { name: "Browser client delivery" })
    .waitFor();
  await page.goto(base + "/business/payments");
  await page
    .getByRole("button", { name: "Record payment", exact: true })
    .click();
  await page.getByLabel("Client", { exact: true }).selectOption(f.client);
  await page.getByLabel("Gross received amount").fill("600");
  await page
    .getByLabel("Provider reference · unique when supplied")
    .fill("BROWSER-FIXTURE");
  await page.getByRole("button", { name: "Save pending payment" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  const payment = (await f.read("payments")).rows[0].id;
  await page.goto(base + "/business/payments/" + payment);
  await page.getByRole("button", { name: "Verify received funds…" }).click();
  await page
    .getByLabel("I have reviewed this record and approve this change.")
    .check();
  await page
    .getByRole("button", { name: "Confirm received funds", exact: true })
    .click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  await page.getByRole("button", { name: "Allocate to invoices…" }).click();
  const number = (await f.read("invoices", invoice)).rows[0].name;
  await page.getByLabel("Allocation to " + number).fill("500");
  await page.getByLabel("Replace allocations with this reviewed set.").check();
  await page.getByRole("button", { name: "Save allocations" }).click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert.equal(
    (await f.read("invoices", invoice)).rows[0].paymentState,
    "Settled",
  );
  for (const viewport of [
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const path of [
      "/business",
      "/business/leads",
      "/business/clients/" + f.client,
      "/business/invoices/" + invoice,
      "/business/payments/" + payment,
      "/business/expenses",
      "/business/services",
      "/business/profiles",
      "/business/documents",
      "/business/retainers",
      "/business/automations",
    ]) {
      await page.goto(base + path);
      await page.locator(".business-page,.workflow-settings").first().waitFor();
      await page.waitForTimeout(300);
      assert.equal(
        await page.locator("body").evaluate((e) => e.scrollWidth > innerWidth),
        false,
        viewport.width + " overflow " + path,
      );
    }
    await page.goto(base + "/business");
    await page.getByText("USD business view", { exact: true }).waitFor();
    await page.screenshot({
      path: "artifacts/phase05-ui/overview-" + viewport.width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(base + "/business/quotes");
  await page.getByRole("button", { name: "New draft", exact: true }).click();
  const drawer = page.getByRole("dialog");
  await drawer.waitFor();
  assert.equal(
    await drawer.evaluate((e) => e.scrollWidth > e.clientWidth),
    false,
  );
  await page.getByLabel("Description / deliverables").fill("Unsaved test");
  await page.getByRole("button", { name: "Close business editor" }).click();
  await page.getByText("You have an unsaved draft.").waitFor();
  await page
    .getByRole("button", { name: "Discard draft", exact: true })
    .click();
  await page.goto(base);
  await page.getByRole("heading", { name: /Good / }).waitFor();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.waitForTimeout(400);
  assert.equal(
    await page
      .locator("body")
      .evaluate((e) => e.scrollHeight > innerHeight + 2),
    false,
    "Personal overview stays within one desktop screen",
  );
  assert.deepEqual(errors, []);
  await writeFile(
    "artifacts/phase05-ui/result.json",
    JSON.stringify({ commands, widths: [1366, 768, 390], errors }, null, 2),
  );
  console.log(
    "Phase05 browser checks passed: CRM, conversion, quote issue/acceptance, shared project, verified allocation, responsive views, unsaved draft protection, original overview.",
  );
} catch (e) {
  await page
    .screenshot({ path: "artifacts/phase05-ui/failure.png", fullPage: true })
    .catch(() => {});
  await writeFile("artifacts/phase05-ui/failure.html", await page.content());
  console.error("Browser errors:", errors);
  throw e;
} finally {
  await browser.close();
  await f.db.close();
}
