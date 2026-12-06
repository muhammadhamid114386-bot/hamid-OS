import { NextRequest, NextResponse } from "next/server";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import {
  intelligenceCommandSchema,
  recurrenceCommand,
} from "@/lib/intelligence-types";
import { plannerCommand, validatePlan } from "@/lib/planner";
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
    if (!["recurrence", "planner"].includes(feature))
      throw new WorkspaceError("Unknown command.", 422, "validation");
    const raw = await req.text();
    if (raw.length > 64000)
      throw new WorkspaceError("Request too large.", 413, "validation");
    const p = intelligenceCommandSchema.parse(JSON.parse(raw)),
      client = await serverSupabase();
    const command = (
      feature === "recurrence" ? recurrenceCommand : plannerCommand
    ).parse(p.command);
    if (feature === "planner" && command.action === "accept") {
      const current = await loadWorkspace(client, identity);
      if (current.revision !== p.revision)
        throw new WorkspaceError(
          "Workspace changed. Review a fresh plan before approving.",
          409,
          "conflict",
        );
      try {
        validatePlan(
          current,
          command.date,
          command.blocks,
          command.unlockIds,
          command.acknowledgeAssumptions,
        );
      } catch (e) {
        throw new WorkspaceError(
          e instanceof Error ? e.message : "Check the plan.",
          422,
          "validation",
        );
      }
    }
    const { error } = await client.rpc(
      feature === "recurrence"
        ? "hamid_recurrence_command"
        : "hamid_planner_command",
      {
        p_workspace: identity.workspaceId,
        p_revision: p.revision,
        p_operation: p.operation,
        p_command: command as unknown as Json,
      },
    );
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (error) {
    return workspaceFailure(error);
  }
}
