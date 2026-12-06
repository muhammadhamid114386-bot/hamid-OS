import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { proposalSchema, applyAction } from "@/lib/assistant-actions";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { workspaceChanges } from "@/lib/workspace-changes";
import { guard } from "@/lib/server-access";
import type { Json } from "@/lib/supabase/database.types";
import { workspaceFailure } from "../route";
const schema = z.object({
  revision: z.number().int().nonnegative(),
  proposal: proposalSchema.extend({ id: z.uuid() }),
});
export async function POST(req: NextRequest) {
  const denied = guard(req, 20, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      raw = await req.text();
    if (raw.length > 10000)
      throw new WorkspaceError("Invalid action.", 422, "validation");
    const p = schema.parse(JSON.parse(raw));
    if (p.proposal.workspaceId !== identity.workspaceId)
      throw new WorkspaceError("Unauthorized workspace.", 403, "membership");
    const client = await serverSupabase(),
      before = await loadWorkspace(client, identity);
    if (before.appliedActionIds?.includes(p.proposal.id))
      return NextResponse.json(before, { headers: privateHeaders });
    if (p.revision !== before.revision)
      throw new WorkspaceError(
        "Workspace changed. Ask for a fresh proposal before approving.",
        409,
        "conflict",
      );
    const next = applyAction(before, p.proposal),
      changes = workspaceChanges(before, next);
    const { error } = await client.rpc("hamid_commit_workspace", {
      p_workspace: identity.workspaceId,
      p_revision: p.revision,
      p_operation: p.proposal.id,
      p_kind: "assistant",
      p_changes: changes as unknown as Json,
    });
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (e) {
    return workspaceFailure(e);
  }
}
