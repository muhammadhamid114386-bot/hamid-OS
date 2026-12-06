import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
const password = randomBytes(24).toString("hex");
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3002",
  ],
  {
    cwd: process.cwd(),
    env: { ...process.env, APP_ACCESS_PASSWORD: password },
    windowsHide: true,
    stdio: "ignore",
  },
);
const base = "http://127.0.0.1:3002";
try {
  let ready = false;
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(base);
      if (res.ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  assert.ok(ready, "Production server must start");
  const publicWeather = await fetch(base + "/api/weather/current");
  assert.equal(
    publicWeather.status,
    200,
    "Weather must load before unlocking private AI",
  );
  const denied = await fetch(base + "/api/assistant/usage");
  assert.equal(denied.status, 401);
  for (const [route, method] of [
    ["status", "GET"],
    ["synthesize", "POST"],
    ["transcribe", "POST"],
  ]) {
    const speech = await fetch(base + "/api/speech/" + route, {
      method,
      headers: { Origin: base },
    });
    assert.equal(speech.status, 401, "speech is private before unlock");
  }
  const unlock = await fetch(base + "/api/unlock", {
    method: "POST",
    headers: { Origin: base, "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  assert.equal(unlock.status, 200);
  const cookie = unlock.headers.get("set-cookie");
  assert.ok(cookie.includes("HttpOnly"));
  assert.ok(cookie.includes("Secure"));
  assert.ok(cookie.includes("SameSite=strict"));
  const weather = await fetch(base + "/api/weather", {
    headers: { Cookie: cookie.split(";")[0] },
  });
  assert.equal(weather.status, 200);
  assert.equal((await weather.json()).location, "Islamabad");
  const foreign = await fetch(base + "/api/assistant", {
    method: "POST",
    headers: {
      Origin: "https://untrusted.example",
      Cookie: cookie.split(";")[0],
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(foreign.status, 403);
  const foreignSpeech = await fetch(base + "/api/speech/synthesize", {
    method: "POST",
    headers: {
      Origin: "https://untrusted.example",
      Cookie: cookie.split(";")[0],
    },
    body: "{}",
  });
  assert.equal(foreignSpeech.status, 403);
  const speechStatus = await fetch(base + "/api/speech/status", {
    headers: { Cookie: cookie.split(";")[0] },
  });
  assert.equal(speechStatus.status, 200);
  const malformed = await fetch(base + "/api/assistant", {
    method: "POST",
    headers: {
      Origin: base,
      Cookie: cookie.split(";")[0],
      "Content-Type": "application/json",
    },
    body: "{}",
  });
  assert.equal(malformed.status, 400);
  const usage = await fetch(base + "/api/assistant/usage", {
    headers: { Cookie: cookie.split(";")[0] },
  });
  assert.ok([200, 503].includes(usage.status));
  if (usage.status === 503)
    assert.match((await usage.json()).error, /persistent/);
  console.log(
    "PASS: production server, public cached weather, locked private AI, password unlock, HTTP-only secure cookie, cross-origin rejection, and request validation.",
  );
} finally {
  server.kill();
}
