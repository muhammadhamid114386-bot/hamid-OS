import test from "node:test";
import assert from "node:assert/strict";
import { releaseAnnouncementSchema, updatePush } from "../src/lib/mobile-push";
test("update announcements accept only bounded native/compatible release metadata and a trusted Firebase link", () => {
  const android = {
    kind: "android",
    id: "3snt8idvt73p0",
    version: "1.0.3",
    build: 4,
    installUrl:
      "https://appdistribution.firebase.google.com/testerapps/app/releases/release",
  };
  assert.equal(releaseAnnouncementSchema.safeParse(android).success, true);
  for (const installUrl of [
    "invalid",
    "javascript:alert(1)",
    "https://appdistribution.firebase.google.com.evil.test",
    "https://appdistribution.firebase.google.com:1234",
  ])
    assert.equal(
      releaseAnnouncementSchema.safeParse({ ...android, installUrl }).success,
      false,
    );
  assert.equal(
    releaseAnnouncementSchema.safeParse({
      ...android,
      message: "arbitrary broadcast",
    }).success,
    false,
  );
  assert.equal(
    releaseAnnouncementSchema.safeParse({ ...android, build: -1 }).success,
    false,
  );
  assert.equal(
    releaseAnnouncementSchema.safeParse({
      kind: "ota",
      id: "0bc0d82f-140a-456d-9860-234a4728f74b",
      updateId: "01a25b8e-0b19-7285-939d-a3a33c7e0147",
      version: "1.0.3",
      runtimeVersion: "76340253de8166d6e52fc6634b9fa522decfc614",
    }).success,
    true,
  );
});
test("app-update push content contains only a generic preview and an account-bound update link", () => {
  const input = releaseAnnouncementSchema.parse({
    kind: "android",
    id: "3snt8idvt73p0",
    version: "1.0.3",
    build: 4,
    installUrl:
      "https://appdistribution.firebase.google.com/testerapps/app/releases/release",
  });
  const push = updatePush("owner-id", {
    ...input,
    createdAt: "2026-12-09T16:00:00Z",
  });
  assert.equal(push.data.href, "/updates");
  assert.equal(push.data.userId, "owner-id");
  assert.equal(push.channelId, "app-updates");
  assert.deepEqual(Object.keys(push.data).sort(), [
    "href",
    "kind",
    "releaseId",
    "userId",
  ]);
});
