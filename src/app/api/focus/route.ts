import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/server-access";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { workspaceFailure } from "../workspace/route";
const schema = z
  .object({
    action: z.enum(["start", "pause", "resume", "stop", "heartbeat"]),
    operation: z.uuid(),
    session: z.uuid().optional(),
    task: z.uuid().optional(),
    planned: z.number().int().min(60).max(21600).optional(),
  })
  .strict();
export async function POST(req: NextRequest) {
  const denied = guard(req, 30, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      raw = await req.text();
    if (raw.length > 2000)
      throw new WorkspaceError("Invalid focus request.", 422, "validation");
    const input = schema.safeParse(JSON.parse(raw));
    if (!input.success)
      throw new WorkspaceError("Invalid focus request.", 422, "validation");
    const p = input.data,
      client = await serverSupabase();
    const { error } = await client.rpc("hamid_focus_transition", {
      p_workspace: identity.workspaceId,
      p_action: p.action,
      p_operation: p.operation,
      ...(p.session ? { p_session: p.session } : {}),
      ...(p.task ? { p_task: p.task } : {}),
      ...(p.planned ? { p_planned: p.planned } : {}),
    });
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (e) {
    return workspaceFailure(e);
  }
}
