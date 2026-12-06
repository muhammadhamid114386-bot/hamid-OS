// Hosted integration check using two independent Auth sessions. Only a preference
// is changed and restored; no demonstration tasks/projects are saved.
import { createClient } from "@supabase/supabase-js";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const env = await readFile(".env.local", "utf8"),
  login = await readFile(".hamid-founder-login.txt", "utf8");
const value = (name) =>
  env.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim();
const make = () =>
  createClient(
    value("NEXT_PUBLIC_SUPABASE_URL"),
    value("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
const a = make(),
  b = make(),
  anon = make();
let workspace,
  original,
  changed = false;
const snapshot = async (client) => {
  const result = await client.rpc("hamid_workspace_snapshot", {
    p_workspace: workspace,
  });
  assert.equal(result.error, null, "Snapshot must be authorized");
  return result.data;
};
try {
  const credentials = {
    email: login.match(/^Email: (.+)$/m)[1],
    password: login.match(/^Password: (.+)$/m)[1],
  };
  const authA = await a.auth.signInWithPassword(credentials),
    authB = await b.auth.signInWithPassword(credentials);
  assert.equal(authA.error, null);
  assert.equal(authB.error, null);
  assert.notEqual(
    authA.data.session.refresh_token,
    authB.data.session.refresh_token,
  );
  const owned = await a
    .from("workspaces")
    .select("id")
    .eq("type", "personal")
    .single();
  assert.equal(owned.error, null);
  workspace = owned.data.id;
  const first = await snapshot(a),
    second = await snapshot(b);
  assert.equal(first.revision, second.revision);
  original = first.preferences.reducedMotion ?? false;
  const operation = crypto.randomUUID(),
    payload = {
      p_workspace: workspace,
      p_revision: first.revision,
      p_operation: operation,
      p_changes: { preferences: { reducedMotion: !original } },
    };
  const save = await a.rpc("hamid_commit_workspace", payload);
  assert.equal(save.error, null);
  changed = true;
  const retry = await a.rpc("hamid_commit_workspace", payload);
  assert.equal(retry.error, null);
  assert.equal(retry.data.duplicate, true);
  const mobile = await snapshot(b);
  assert.equal(mobile.preferences.reducedMotion, !original);
  assert.ok(mobile.revision > first.revision);
  const stale = await b.rpc("hamid_commit_workspace", {
    ...payload,
    p_operation: crypto.randomUUID(),
    p_revision: first.revision,
    p_changes: { preferences: { reducedMotion: original } },
  });
  assert.equal(stale.error?.code, "40001");
  const back = await b.rpc("hamid_commit_workspace", {
    p_workspace: workspace,
    p_revision: mobile.revision,
    p_operation: crypto.randomUUID(),
    p_changes: { preferences: { reducedMotion: original } },
  });
  assert.equal(back.error, null);
  changed = false;
  assert.equal((await snapshot(a)).preferences.reducedMotion, original);
  const refreshed = await a.auth.refreshSession();
  assert.equal(refreshed.error, null);
  assert.ok(refreshed.data.session);
  assert.equal((await a.auth.getUser()).data.user.id, authA.data.user.id);
  const forbidden = await a.rpc("hamid_workspace_snapshot", {
    p_workspace: crypto.randomUUID(),
  });
  assert.equal(forbidden.error?.code, "42501");
  const anonymous = await anon.from("tasks").select("id");
  assert.equal(anonymous.error?.code, "42501");
  const privateRole = await a.rpc("hamid_provision_founder", {
    p_user_id: authA.data.user.id,
    p_display_name: "Escalation",
  });
  assert.ok(privateRole.error);
  console.log(
    "Hosted sync passed: two independent logins, preference propagation both ways, stale write rejection, idempotent retry, token refresh, foreign workspace and anonymous denial. Preference restored.",
  );
} finally {
  if (changed && workspace) {
    const latest = await snapshot(a);
    const result = await a.rpc("hamid_commit_workspace", {
      p_workspace: workspace,
      p_revision: latest.revision,
      p_operation: crypto.randomUUID(),
      p_changes: { preferences: { reducedMotion: original } },
    });
    if (result.error)
      console.error("Preference restore needs review:", result.error.code);
  }
  await a.auth.signOut({ scope: "local" });
  await b.auth.signOut({ scope: "local" });
}
