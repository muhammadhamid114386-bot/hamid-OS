import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const flag = (name) => args[args.indexOf(name) + 1];
const source = flag("--source"),
  file = flag("--file");
if (!args.includes("--file") || !["eas", "firebase"].includes(source))
  throw Error(
    "Provide --source eas|firebase and --file with the successful CLI result.",
  );
const raw = JSON.parse(
  (await readFile(path.resolve(file), "utf8")).replace(/^\uFEFF/, ""),
);
let announcement;
if (source === "eas") {
  const update = (Array.isArray(raw) ? raw : [raw]).find(
    (item) => item.platform === "android",
  );
  if (!update) throw Error("No Android update is present in this result.");
  const config = await readFile(
    path.join(root, "mobile/app.config.ts"),
    "utf8",
  );
  const version = config.match(/\bversion:\s*"(\d+\.\d+\.\d+)"/)?.[1];
  announcement = {
    kind: "ota",
    id: update.group,
    updateId: update.id,
    runtimeVersion: update.runtimeVersion,
    version,
  };
} else {
  const release = raw.result;
  const url = new URL(release.testingUri);
  url.search = "";
  announcement = {
    kind: "android",
    id: release.name.split("/").at(-1),
    version: release.displayVersion,
    build: Number(release.buildVersion),
    installUrl: url.href,
  };
}
const base = process.env.HAMID_BASE_URL ?? "https://hamid-os.vercel.app";
if (new URL(base).protocol !== "https:")
  throw Error("Release alerts require an HTTPS backend.");
let client,
  token = process.env.HAMID_RELEASE_ACCESS_TOKEN;
try {
  if (!token) {
    const env = Object.fromEntries(
      (await readFile(path.join(root, ".env.local"), "utf8"))
        .split(/\r?\n/)
        .flatMap((line) => {
          const match = /^([A-Z_]+)=(.*)$/.exec(line);
          return match
            ? [[match[1], match[2].replace(/^['"]|['"]$/g, "")]]
            : [];
        }),
    );
    const credentials = await readFile(
      path.join(root, ".hamid-founder-login.txt"),
      "utf8",
    );
    client = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const result = await client.auth.signInWithPassword({
      email: credentials.match(/^Email: (.+)$/m)?.[1].trim() ?? "",
      password: credentials.match(/^Password: (.+)$/m)?.[1].trim() ?? "",
    });
    if (result.error || !result.data.session)
      throw Error(
        "Founder authentication failed. Keep credentials in the private local file.",
      );
    token = result.data.session.access_token;
  }
  const response = await fetch(base + "/api/mobile/release", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(announcement),
    signal: AbortSignal.timeout(60000),
  });
  const result = await response.json();
  if (!response.ok)
    throw Error(result.error ?? "Update notification request failed.");
  await writeFile(
    path.join(root, "mobile/builds", `notification-${source}.json`),
    JSON.stringify({ releaseId: announcement.id, ...result }, null, 2),
  );
  console.log(
    `Update announcement saved. Push accepted: ${result.accepted}; already notified: ${result.skipped}; registered devices: ${result.devices}; failed: ${result.failed}.`,
  );
  if (result.failed)
    throw Error(
      "Some devices could not be notified. Retry this command with the same result file; accepted devices are deduplicated.",
    );
} finally {
  if (client) await client.auth.signOut({ scope: "local" });
}
