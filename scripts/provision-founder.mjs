// Operator-only bootstrap. Run after auditing the target and applying migrations.
// Keys must be in an ignored .env.supabase-admin export from the authorized CLI.
import { readFile, writeFile, unlink } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
const url = "https://sdpzblhoweupdcnopzrk.supabase.co";
const keys = JSON.parse(await readFile(".env.supabase-admin", "utf8"));
const publishable = keys.find(
  (k) => k.type === "publishable" && !k.disabled,
)?.api_key;
const secret = keys.find((k) => k.type === "secret" && !k.disabled)?.api_key;
if (!publishable || !secret) throw Error("Required keys are unavailable");
const admin = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const email = "muhammadhamid4386@gmail.com";
const listed = await admin.auth.admin.listUsers({ perPage: 1000 });
if (listed.error) throw Error("Could not inspect Auth users");
let user = listed.data.users.find((u) => u.email?.toLowerCase() === email);
if (!user) {
  const password = randomBytes(24).toString("base64url") + "aA!9";
  const result = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: "Hamid" },
  });
  if (result.error || !result.data.user)
    throw Error("Founder Auth creation failed");
  user = result.data.user;
  await writeFile(
    ".hamid-founder-login.txt",
    `HAMID OS — private founder login\nURL: https://hamid-os.vercel.app/login\nEmail: ${email}\nPassword: ${password}\n\nKeep this file private. Change the password from your signed-in account.\n`,
    { flag: "wx", mode: 0o600 },
  );
  console.log(
    "Founder Auth user created. Password saved in ignored private file.",
  );
}
const provision = await admin.rpc("hamid_provision_founder", {
  p_user_id: user.id,
  p_display_name: "Hamid",
});
if (provision.error)
  throw Error("Founder workspace provisioning failed: " + provision.error.code);
let env = await readFile(".env.local", "utf8");
env = env.replace(/^NEXT_PUBLIC_SUPABASE_(URL|PUBLISHABLE_KEY)=.*\r?\n/gm, "");
await writeFile(
  ".env.local",
  env.trimEnd() +
    `\nNEXT_PUBLIC_SUPABASE_URL=${url}\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=${publishable}\nAPP_ORIGIN=https://hamid-os.vercel.app\n`,
);
console.log(
  JSON.stringify({
    userId: user.id,
    workspaceId: provision.data,
    publicConfigSaved: true,
  }),
);
await unlink(".env.supabase-admin");
