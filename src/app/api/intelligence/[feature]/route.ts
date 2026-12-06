import { NextRequest, NextResponse } from "next/server";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { intelligenceCommandSchema } from "@/lib/intelligence-types";
import { guard } from "@/lib/server-access";
import { workspaceFailure } from "../../workspace/route";
import type { Json } from "@/lib/supabase/database.types";
export const dynamic = "force-dynamic";
export async function POST(
  req: NextRequest,
  ctx: RouteContext<"/api/intelligence/[feature]">,
) {
  const denied = guard(req, 40, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      { feature } = await ctx.params;
    if (feature !== "recurrence")
      throw new WorkspaceError("Unknown command.", 422, "validation");
    const raw = await req.text();
    if (raw.length > 64000)
      throw new WorkspaceError("Request too large.", 413, "validation");
    const p = intelligenceCommandSchema.parse(JSON.parse(raw)),
      client = await serverSupabase();
    const { error } = await client.rpc("hamid_recurrence_command", {
      p_workspace: identity.workspaceId,
      p_revision: p.revision,
      p_operation: p.operation,
      p_command: p.command as unknown as Json,
    });
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (error) {
    return workspaceFailure(error);
  }
}
