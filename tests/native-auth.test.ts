import { test } from "node:test";
import assert from "node:assert/strict";
import { bearerToken, nativeRequest } from "../src/lib/native-auth";
test("native bearer transport requires a bounded token and no browser origin", () => {
  const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJleGFtcGxlIn0.signature";
  assert.equal(bearerToken(`Bearer ${token}`), token);
  for (const invalid of [
    null,
    "",
    "Basic abc",
    "Bearer",
    "Bearer abc",
    `Bearer ${token} extra`,
    "Bearer " + "a".repeat(8200),
  ])
    assert.equal(bearerToken(invalid), null);
  assert.equal(
    nativeRequest(new Headers({ authorization: `Bearer ${token}` })),
    true,
  );
  assert.equal(
    nativeRequest(
      new Headers({
        origin: "https://evil.example",
        authorization: `Bearer ${token}`,
      }),
    ),
    false,
  );
  assert.equal(
    nativeRequest(new Headers({ cookie: "session=example" })),
    false,
  );
});
