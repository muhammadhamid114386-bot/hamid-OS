import test from "node:test";
import assert from "node:assert/strict";
import { emptyWorkspace } from "../../src/lib/workspace-defaults";
import {
  assertCurrentRecord,
  assertCurrentSnapshot,
} from "../src/lib/edit-guard";
test("forms opened before a refresh cannot overwrite changed/deleted records", () => {
  const original = { id: "task", updatedAt: "2026-12-09T01:00:00Z" };
  assert.doesNotThrow(() => assertCurrentRecord(original, original, "Task"));
  assert.throws(
    () =>
      assertCurrentRecord(
        original,
        { ...original, updatedAt: "2026-12-09T01:01:00Z" },
        "Task",
      ),
    /changed/,
  );
  assert.throws(
    () => assertCurrentRecord(original, undefined, "Task"),
    /changed/,
  );
  assert.throws(
    () => assertCurrentRecord({ id: "task" }, original, "Task"),
    /changed/,
  );
  assert.doesNotThrow(() =>
    assertCurrentRecord({ id: "new" }, undefined, "Task"),
  );
});
test("stale whole-workspace forms cannot delete records added while a permission dialog was open", () => {
  const current = {
    ...emptyWorkspace(),
    revision: 4,
    identity: {
      userId: "user",
      workspaceId: "workspace",
      displayName: "Fixture",
      workspaceName: "Fixture",
      role: "founder" as const,
      email: "fixture@example.invalid",
    },
  };
  assert.doesNotThrow(() => assertCurrentSnapshot(current, current));
  assert.throws(
    () => assertCurrentSnapshot({ ...current, revision: 3 }, current),
    /workspace changed/,
  );
  assert.throws(
    () =>
      assertCurrentSnapshot(
        { ...current, identity: { ...current.identity, userId: "other" } },
        current,
      ),
    /workspace changed/,
  );
});
