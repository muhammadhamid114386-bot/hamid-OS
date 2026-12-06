// Copy public Supabase configuration to the existing, explicitly named Vercel project.
import { readFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
const cli =
  process.env.VERCEL_CLI_PATH ??
  "C:/Users/sahar/AppData/Local/npm-cache/_npx/69f9afb961c37556/node_modules/vercel/dist/vc.js";
const env = await readFile(".env.local", "utf8");
for (const name of [
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  "APP_ORIGIN",
]) {
  const value = env.match(new RegExp(`^${name}=(.*)$`, "m"))?.[1]?.trim();
  if (!value) throw Error(`Missing ${name}`);
  const result = spawnSync(
    process.execPath,
    [
      cli,
      "env",
      "add",
      name,
      "--environment",
      "production",
      "--project",
      "prj_hrwUJWxL2pFYWrSmUpuYWAH1wVJ5",
      "--scope",
      "muhammadhamid114386-gmailcoms-projects",
      "--force",
      "--yes",
      "--no-sensitive",
    ],
    { input: value, encoding: "utf8" },
  );
  if (result.status !== 0)
    throw Error(
      `Hosting configuration failed for ${name} (exit ${result.status})`,
    );
  console.log(`${name}: production configuration saved`);
}
