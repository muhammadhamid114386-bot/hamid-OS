// Read-only browser verification. Live speech calls are isolated; no records are changed.
import { chromium } from "@playwright/test";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.HAMID_BASE_URL ?? "http://127.0.0.1:3001",
  before = process.argv.includes("--before"),
  folder = "artifacts/dashboard-surfaces/" + (before ? "before" : "after"),
  credentials = await readFile(".hamid-founder-login.txt", "utf8"),
  browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "no-preference",
  }),
  page = await context.newPage(),
  errors = [],
  report = [];
page.setDefaultTimeout(60000);
page.setDefaultNavigationTimeout(60000);
page.on("pageerror", (e) => errors.push(e.message));
await mkdir(folder, { recursive: true });
await page.route("**/api/speech/synthesize", (r) =>
  r.fulfill({
    status: 503,
    json: { error: "Speech isolated for visual checks" },
  }),
);
const settle = async (path) => {
  await page.goto(base + path, { waitUntil: "domcontentloaded" });
  await page.locator(".main-content h1").first().waitFor();
  // Compare the settled weather theme, rather than the initial loading palette.
  await page.waitForFunction(() => {
    const status = document.querySelector(".weather-status")?.textContent;
    return status && status !== "Connecting" && !status.endsWith("loading");
  });
  await page.waitForFunction(() => {
    const image = document.querySelector(".forest-current img");
    return image?.complete && image.naturalWidth > 0;
  });
  if (path.startsWith("/business"))
    await page.locator(".business-loading").waitFor({ state: "hidden" });
  await page.locator(".intro").waitFor({ state: "hidden" });
  const stop = page.getByRole("button", { name: "Stop speaking", exact: true });
  if (await stop.isVisible()) await stop.click();
  await page.mouse.move(900, 30);
  await page.waitForTimeout(750);
};
const surface = () =>
  page.evaluate(() => {
    const el =
        document.querySelector(".distribution-card") ??
        document.querySelector(".main-content .glass"),
      s = el ? getComputedStyle(el) : null,
      box = (e) => {
        const r = e.getBoundingClientRect();
        return {
          x: r.x,
          y: r.y,
          right: r.right,
          width: r.width,
          height: r.height,
        };
      };
    return {
      cardCount: document.querySelectorAll(".main-content .glass").length,
      surface: s
        ? {
            background: s.backgroundImage,
            blur: s.backdropFilter,
            border: s.borderColor,
            radius: s.borderRadius,
            shadow: s.boxShadow,
            font: s.fontFamily,
            titleWeight: getComputedStyle(el.querySelector("h2") ?? el)
              .fontWeight,
          }
        : null,
      rail: box(document.querySelector(".nav-rail")),
      main: box(document.querySelector(".main-content")),
      greeting: box(document.querySelector(".main-content h1")),
      scrollHeight: document.body.scrollHeight,
      scrollWidth: document.body.scrollWidth,
      innerWidth,
      innerHeight,
    };
  });
try {
  const login = await context.request.post(base + "/api/auth/login", {
    headers: { origin: base },
    data: {
      email: credentials.match(/^Email: (.+)$/m)[1],
      password: credentials.match(/^Password: (.+)$/m)[1],
    },
  });
  assert.equal(login.status(), 200);
  await settle("/");
  const canonical = (await surface()).surface;
  const routes = before
    ? ["/", "/today", "/business"]
    : [
        "/",
        "/today",
        "/tasks",
        "/projects",
        "/planner",
        "/analytics",
        "/goals",
        "/activity",
        "/assistant",
        "/settings",
        "/business",
        "/business/leads",
        "/business/clients",
        "/business/quotes",
        "/business/invoices",
        "/business/payments",
        "/business/expenses",
        "/business/services",
      ];
  for (const path of routes) {
    await settle(path);
    const collapsed = await surface(),
      record = { path, collapsed };
    if (["/", "/today", "/business"].includes(path)) {
      await page.screenshot({
        path:
          folder +
          "/" +
          (path === "/" ? "overview" : path.slice(1)) +
          "-collapsed.png",
      });
      if (!before) {
        await page.locator(".nav-rail").evaluate((rail) => {
          rail.addEventListener(
            "mouseenter",
            () => {
              window.__railFrames = [];
              const start = performance.now();
              const sample = () => {
                window.__railFrames.push({
                  time: performance.now() - start,
                  rail: rail.getBoundingClientRect().right,
                  content: document
                    .querySelector(".main-content h1")
                    .getBoundingClientRect().x,
                });
                if (performance.now() - start < 520)
                  requestAnimationFrame(sample);
              };
              requestAnimationFrame(sample);
            },
            { once: true },
          );
        });
      }
      await page.locator(".nav-rail").hover({ position: { x: 25, y: 25 } });
      await page.waitForTimeout(600);
      record.expanded = await surface();
      if (!before)
        record.motion = await page.evaluate(() => window.__railFrames);
      await page.screenshot({
        path:
          folder +
          "/" +
          (path === "/" ? "overview" : path.slice(1)) +
          "-expanded.png",
      });
      await page.mouse.move(1000, 30);
      await page.waitForTimeout(600);
      record.restored = await surface();
    }
    report.push(record);
    if (!before) {
      for (const property of collapsed.surface
        ? ["background", "blur", "border", "radius", "shadow", "font"]
        : [])
        assert.equal(
          collapsed.surface[property],
          canonical[property],
          "Matching overview " + property + ": " + path,
        );
      assert.equal(
        collapsed.scrollWidth <= collapsed.innerWidth,
        true,
        "No horizontal overflow: " + path,
      );
      if (record.expanded) {
        assert.ok(
          record.motion.some(
            (frame) =>
              frame.content > collapsed.greeting.x + 5 &&
              frame.content < record.expanded.greeting.x - 5,
          ),
          "Content animates between positions: " + path,
        );
        assert.ok(
          record.motion.every((frame) => frame.content >= frame.rail + 10),
          "No overlap during animation: " + path,
        );
        assert.ok(
          record.expanded.greeting.x >= record.expanded.rail.right + 10,
          "Sidebar clears greeting: " + path,
        );
        assert.ok(
          record.expanded.greeting.x > collapsed.greeting.x + 90,
          "Content follows expansion: " + path,
        );
        assert.ok(
          Math.abs(record.restored.greeting.x - collapsed.greeting.x) < 1,
          "Returns to original position: " + path,
        );
        await page.evaluate(() =>
          window.scrollTo(0, document.body.scrollHeight),
        );
        const scrolled = await surface();
        assert.equal(
          scrolled.rail.height,
          collapsed.rail.height,
          "Sidebar keeps its height: " + path,
        );
        assert.equal(
          scrolled.rail.y,
          collapsed.rail.y,
          "Sidebar stays fixed while scrolling: " + path,
        );
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      if (path === "/")
        assert.ok(
          collapsed.scrollHeight <= 768 + 2,
          "Overview fits one screen",
        );
    }
    console.log("Checked " + path);
  }
  if (!before) {
    await settle("/");
    await page.keyboard.press("Tab");
    await page.getByRole("link", { name: "Overview", exact: true }).focus();
    await page.waitForTimeout(600);
    const focused = await surface();
    assert.equal(focused.rail.width, 178, "Keyboard focus expands navigation");
    assert.ok(
      focused.greeting.x >= focused.rail.right + 10,
      "Keyboard expansion clears content",
    );
    await page.locator("h1").click();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.locator(".nav-rail").hover();
    assert.equal(
      await page
        .locator(".nav-rail")
        .evaluate((e) => parseFloat(getComputedStyle(e).transitionDuration)),
      0,
      "Reduced motion respected",
    );
    await page.emulateMedia({ reducedMotion: "no-preference" });
    for (const viewport of [
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(viewport);
      for (const path of ["/", "/today", "/business"]) {
        await settle(path);
        if (viewport.width > 700) {
          const collapsed = await surface();
          assert.ok(
            collapsed.greeting.x >= collapsed.rail.right + 10,
            "Collapsed responsive sidebar clears content: " +
              viewport.width +
              " " +
              path,
          );
        }
        assert.equal(
          await page
            .locator("body")
            .evaluate((e) => e.scrollWidth > innerWidth),
          false,
          "Responsive width " + viewport.width + " " + path,
        );
        if (viewport.width > 700) {
          await page.locator(".nav-rail").hover({ position: { x: 25, y: 25 } });
          await page.waitForTimeout(600);
          const expanded = await surface();
          assert.ok(
            expanded.greeting.x >= expanded.rail.right + 10,
            "Responsive sidebar clears content: " + viewport.width + " " + path,
          );
          assert.ok(
            expanded.scrollWidth <= viewport.width,
            "Expanded layout fits width: " + viewport.width + " " + path,
          );
          if (path === "/") {
            if (viewport.width >= 1001)
              assert.ok(
                await page.locator(".distribution-card").evaluate((card) => {
                  const bounds = card.getBoundingClientRect();
                  return [
                    ...card.querySelectorAll(
                      ".chart-legend span, .chart-legend strong",
                    ),
                  ].every((label) => {
                    const r = label.getBoundingClientRect();
                    return (
                      r.left >= bounds.left + 8 &&
                      r.right <= bounds.right - 8 &&
                      r.bottom <= bounds.bottom - 6
                    );
                  });
                }),
                "Distribution labels stay inside their card",
              );
            await page.screenshot({
              path: folder + "/overview-expanded-" + viewport.width + ".png",
            });
          }
          await page.mouse.move(900, 30);
          await page.waitForTimeout(600);
        }
      }
      await page.screenshot({
        path: folder + "/business-" + viewport.width + ".png",
      });
    }
  }
  assert.deepEqual(errors, []);
  await writeFile(
    folder + "/results.json",
    JSON.stringify({ base, canonical, pages: report, errors }, null, 2),
  );
  console.log(
    (before ? "Before captured" : "Surface/sidebar checks passed") +
      " for " +
      routes.length +
      " routes.",
  );
} catch (e) {
  await writeFile(
    folder + "/partial-results.json",
    JSON.stringify({ base, pages: report, errors }, null, 2),
  );
  await page
    .screenshot({ path: folder + "/failure.png", fullPage: true })
    .catch(() => {});
  console.error(errors);
  throw e;
} finally {
  await browser.close();
}
