import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifiedWorkspace } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { guard } from "@/lib/server-access";
import { workspaceFailure } from "../../workspace/route";
import { databaseError } from "@/lib/supabase/workspace";
import { testDeviceNotification } from "@/lib/mobile-push";
const command = z.discriminatedUnion("action", [
  z
    .object({
      action: z.literal("register"),
      installation: z.uuid(),
      token: z
        .string()
        .regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{10,200}\]$/),
      platform: z.enum(["android", "ios"]),
    })
    .strict(),
  z
    .object({ action: z.literal("unregister"), installation: z.uuid() })
    .strict(),
  z
    .object({
      action: z.literal("test"),
      installation: z.uuid(),
      testId: z.uuid(),
    })
    .strict(),
]);
export async function POST(req: NextRequest) {
  const denied = guard(req, 10, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      raw = await req.text();
    if (raw.length > 2000)
      return NextResponse.json(
        { error: "Invalid device request." },
        { status: 422, headers: privateHeaders },
      );
    const input = command.parse(JSON.parse(raw)),
      client = await serverSupabase();
    if (input.action === "test")
      return NextResponse.json(
        await testDeviceNotification(
          identity,
          input.installation,
          input.testId,
        ),
        { headers: privateHeaders },
      );
    const { error } = await client.rpc("hamid_mobile_device_command", {
      p_workspace: identity.workspaceId,
      p_installation: input.installation,
      p_action: input.action,
      ...(input.action === "register"
        ? { p_token: input.token, p_platform: input.platform }
        : {}),
    });
    if (error) databaseError(error);
    return NextResponse.json({ ok: true }, { headers: privateHeaders });
  } catch (error) {
    return workspaceFailure(error);
  }
}
