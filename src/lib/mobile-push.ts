import { createHash } from "node:crypto";
import { z } from "zod";
import { redis, distributedBudgetConfigured } from "./ai-budget";
import { WorkspaceError, type WorkspaceIdentity } from "./supabase/access";
import { serverSupabase } from "./supabase/server";

const firebaseUrl = z.url().refine((value) => {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "appdistribution.firebase.google.com" &&
      !url.port &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
});
const version = z.string().regex(/^\d+\.\d+\.\d+$/);
export const releaseAnnouncementSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("android"),
      id: z.string().regex(/^[a-zA-Z0-9-]{8,80}$/),
      version,
      build: z.number().int().positive(),
      installUrl: firebaseUrl,
    })
    .strict(),
  z
    .object({
      kind: z.literal("ota"),
      id: z.uuid(),
      version,
      runtimeVersion: z.string().regex(/^[a-f0-9]{40}$/),
      updateId: z.uuid(),
    })
    .strict(),
]);
export type ReleaseAnnouncement = z.infer<typeof releaseAnnouncementSchema> & {
  createdAt: string;
};
type Device = { installation_id: string; expo_push_token: string };
const prefix = (workspace: string) => `hamid:mobile-updates:${workspace}`;
function requireStore() {
  if (!distributedBudgetConfigured())
    throw new WorkspaceError(
      "Update notifications are temporarily unavailable.",
    );
}
export async function latestMobileRelease(workspace: string) {
  if (!distributedBudgetConfigured())
    return { announcement: null, android: null };
  try {
    const values = await Promise.all([
      redis(["GET", prefix(workspace) + ":latest"]),
      redis(["GET", prefix(workspace) + ":android"]),
    ]);
    const parse = (value: unknown): ReleaseAnnouncement | null => {
      if (typeof value !== "string") return null;
      const raw = JSON.parse(value);
      const { createdAt, ...input } = raw;
      const release = releaseAnnouncementSchema.parse(input);
      return { ...release, createdAt: z.iso.datetime().parse(createdAt) };
    };
    return { announcement: parse(values[0]), android: parse(values[1]) };
  } catch {
    return { announcement: null, android: null };
  }
}
export function updatePush(userId: string, announcement: ReleaseAnnouncement) {
  return {
    title: "HAMID OS update",
    body:
      announcement.kind === "android"
        ? `Android ${announcement.version} is available. Open HAMID OS to update.`
        : "New improvements are ready. Open HAMID OS to update.",
    data: {
      userId,
      href: "/updates",
      releaseId: announcement.id,
      kind: "app_update",
    },
    channelId: "app-updates",
    priority: "default",
    ttl: 86400,
  };
}
async function sendPush(token: string, content: Record<string, unknown>) {
  const response = await fetch("https://exp.host/--/api/v2/push/send", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ to: token, ...content }),
    signal: AbortSignal.timeout(12000),
    cache: "no-store",
  });
  const payload = await response.json();
  if (
    !response.ok ||
    payload.data?.status !== "ok" ||
    typeof payload.data.id !== "string"
  )
    throw new WorkspaceError(
      "Notification delivery could not be requested. Try again shortly.",
    );
  return payload.data.id as string;
}
export async function announceMobileRelease(
  identity: WorkspaceIdentity,
  input: z.infer<typeof releaseAnnouncementSchema>,
) {
  requireStore();
  const root = prefix(identity.workspaceId);
  const stored = await latestMobileRelease(identity.workspaceId);
  if (
    input.kind === "android" &&
    stored.android?.kind === "android" &&
    input.build < stored.android.build
  )
    throw new WorkspaceError(
      "A newer Android release is already published.",
      409,
      "stale",
    );
  let announcement: ReleaseAnnouncement = {
    ...input,
    createdAt: new Date().toISOString(),
  };
  const claim = await redis([
    "SET",
    `${root}:lock:${input.id}`,
    "1",
    "NX",
    "EX",
    90,
  ]);
  if (claim !== "OK")
    throw new WorkspaceError(
      "This update is already being announced. Try again shortly.",
      409,
      "busy",
    );
  try {
    const recordKey = `${root}:event:${input.id}`;
    const existing = await redis(["GET", recordKey]);
    if (typeof existing === "string") {
      const previous = JSON.parse(existing) as ReleaseAnnouncement;
      const { createdAt, ...payload } = previous;
      if (JSON.stringify(payload) !== JSON.stringify(input))
        throw new WorkspaceError(
          "This release ID already belongs to another update.",
          409,
          "release",
        );
      announcement = { ...input, createdAt };
    } else
      await redis([
        "SET",
        recordKey,
        JSON.stringify(announcement),
        "EX",
        12960000,
      ]);
    const client = await serverSupabase();
    const { data, error } = await client
      .from("mobile_devices")
      .select("installation_id,expo_push_token")
      .eq("workspace_id", identity.workspaceId)
      .eq("user_id", identity.userId)
      .eq("platform", "android")
      .limit(100);
    if (error)
      throw new WorkspaceError("Your registered devices could not be loaded.");
    if (input.kind === "android") {
      // The comparison and write stay atomic if two native releases finish together.
      const applied = await redis([
        "EVAL",
        "local old=redis.call('GET',KEYS[1]);if old then local o=cjson.decode(old);if tonumber(o.build)>tonumber(ARGV[1]) then return 0 end;if tonumber(o.build)==tonumber(ARGV[1]) and o.id~=ARGV[3] then return 0 end end;redis.call('SET',KEYS[1],ARGV[2],'EX',12960000);return 1",
        1,
        `${root}:android`,
        input.build,
        JSON.stringify(announcement),
        input.id,
      ]);
      if (applied !== 1)
        throw new WorkspaceError(
          "A newer Android build is already published. Increase the build number for a replacement APK.",
          409,
          "stale",
        );
    }
    await redis([
      "EVAL",
      "local old=redis.call('GET',KEYS[1]);if old and cjson.decode(old).createdAt>ARGV[1] then return 0 end;redis.call('SET',KEYS[1],ARGV[2],'EX',12960000);return 1",
      1,
      `${root}:latest`,
      announcement.createdAt,
      JSON.stringify(announcement),
    ]);
    let accepted = 0,
      skipped = 0,
      failed = 0;
    const tickets: string[] = [];
    const devices = (data ?? []) as Device[];
    for (let start = 0; start < devices.length; start += 25) {
      await Promise.all(
        devices.slice(start, start + 25).map(async (device) => {
          const key = `${root}:sent:${input.id}:${createHash("sha256").update(device.expo_push_token).digest("hex").slice(0, 24)}`;
          if ((await redis(["GET", key])) === "accepted") {
            skipped++;
            return;
          }
          try {
            const ticket = await sendPush(
              device.expo_push_token,
              updatePush(identity.userId, announcement),
            );
            await redis(["SET", key, "accepted", "EX", 12960000]);
            tickets.push(ticket);
            accepted++;
          } catch {
            failed++;
          }
        }),
      );
    }
    return {
      ok: true,
      accepted,
      skipped,
      failed,
      devices: data?.length ?? 0,
      tickets,
    };
  } finally {
    await redis(["DEL", `${root}:lock:${input.id}`]).catch(() => {});
  }
}
export async function testDeviceNotification(
  identity: WorkspaceIdentity,
  installation: string,
  testId: string,
) {
  requireStore();
  const rate = await redis([
    "SET",
    `${prefix(identity.workspaceId)}:test:${installation}`,
    "1",
    "NX",
    "EX",
    30,
  ]);
  if (rate !== "OK")
    throw new WorkspaceError(
      "Wait 30 seconds before sending another test.",
      429,
      "rate_limit",
    );
  const client = await serverSupabase();
  const { data, error } = await client
    .from("mobile_devices")
    .select("expo_push_token")
    .eq("installation_id", installation)
    .eq("workspace_id", identity.workspaceId)
    .eq("user_id", identity.userId)
    .maybeSingle();
  if (error || !data)
    throw new WorkspaceError(
      "Enable reminders on this device first.",
      422,
      "device",
    );
  const ticket = await sendPush(data.expo_push_token, {
    title: "HAMID OS",
    body: "Your test notification has arrived.",
    data: { userId: identity.userId, href: "/notifications", testId },
    channelId: "personal-reminders",
    priority: "high",
    ttl: 120,
  });
  return { ok: true, ticket };
}
