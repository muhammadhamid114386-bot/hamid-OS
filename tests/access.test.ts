import test from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { guard, sameOrigin, token, matches } from "../src/lib/server-access";
test("same-origin check works with the browser host and rejects a foreign origin", () => {
  assert.equal(
    sameOrigin(
      new NextRequest("http://localhost:3001/api/assistant", {
        method: "POST",
        headers: { host: "127.0.0.1:3001", origin: "http://127.0.0.1:3001" },
      }),
    ),
    true,
  );
  assert.equal(
    sameOrigin(
      new NextRequest("http://localhost:3001/api/assistant", {
        method: "POST",
        headers: {
          host: "127.0.0.1:3001",
          origin: "https://untrusted.example",
        },
      }),
    ),
    false,
  );
});
test("private integrations require a valid server-issued cookie", () => {
  const previous = process.env.APP_ACCESS_PASSWORD;
  process.env.APP_ACCESS_PASSWORD = "test-only-workspace-password";
  try {
    const denied = guard(new NextRequest("http://localhost/api/weather"));
    assert.equal(denied?.status, 401);
    const allowed = guard(
      new NextRequest("http://localhost/api/weather", {
        headers: {
          cookie: `hamid-access=${token(process.env.APP_ACCESS_PASSWORD)}`,
        },
      }),
    );
    assert.equal(allowed, null);
    assert.equal(matches("short", "longer"), false);
  } finally {
    if (previous === undefined) delete process.env.APP_ACCESS_PASSWORD;
    else process.env.APP_ACCESS_PASSWORD = previous;
  }
});
