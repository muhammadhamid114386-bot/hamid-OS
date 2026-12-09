import test from "node:test";
import assert from "node:assert/strict";
import {
  releaseSchema,
  newerAndroidBuild,
  restartBlock,
} from "../src/lib/app-update";

test("Android update prompts use native build numbers and a trusted tester link", () => {
  const release = releaseSchema.parse({
    android: {
      version: "1.0.2",
      build: 3,
      installUrl:
        "https://appdistribution.firebase.google.com/testerapps/fixture",
    },
  }).android;
  assert.equal(newerAndroidBuild("2", release), true);
  assert.equal(newerAndroidBuild("3", release), false);
  assert.equal(newerAndroidBuild("4", release), false);
  assert.equal(newerAndroidBuild(null, release), false);
  for (const installUrl of [
    "http://appdistribution.firebase.google.com",
    "https://appdistribution.firebase.google.com.evil.test",
    "https://appdistribution.firebase.google.com@evil.test",
    "javascript:alert(1)",
    "https://appdistribution.firebase.google.com:8080",
    "invalid url",
  ]) {
    assert.equal(
      releaseSchema.safeParse({ android: { ...release, installUrl } }).success,
      false,
    );
  }
});
test("app restarts preserve pending offline work and running focus sessions", () => {
  assert.match(restartBlock(1, false), /pending changes/);
  assert.match(restartBlock(0, true), /focus session/);
  assert.equal(restartBlock(0, false), "");
});
