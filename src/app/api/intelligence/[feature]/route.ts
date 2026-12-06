import { NextRequest, NextResponse } from "next/server";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import {
  intelligenceCommandSchema,
  recurrenceCommand,
} from "@/lib/intelligence-types";
import { plannerCommand, validatePlan } from "@/lib/planner";
import { notificationCommand } from "@/lib/notifications";
import { reflectionCommand } from "@/lib/productivity";
import { workflowCommand } from "@/lib/workflows";
import { z } from "zod";
import { guard } from "@/lib/server-access";
import { workspaceFailure } from "../../workspace/route";
import type { Json } from "@/lib/supabase/database.types";
export const dynamic = "force-dynamic";
export async function GET(
  req: NextRequest,
  ctx: RouteContext<"/api/intelligence/[feature]">,
) {
  try {
    const identity = await verifiedWorkspace(),
      { feature } = await ctx.params;
    if (feature !== "workflows")
      throw new WorkspaceError("Unknown history.", 422, "validation");
    const before = req.nextUrl.searchParams.get("before"),
      beforeId = req.nextUrl.searchParams.get("beforeId");
    const query = z
      .object({
        before: z.string().datetime({ offset: true }).nullable(),
        beforeId: z.uuid().nullable(),
      })
      .parse({ before, beforeId });
    const client = await serverSupabase();
    const { data, error } = await client.rpc("hamid_workflow_history", {
      p_workspace: identity.workspaceId,
      ...(query.before ? { p_before: query.before } : {}),
      ...(query.beforeId ? { p_before_id: query.beforeId } : {}),
      p_limit: 20,
    });
    if (error) databaseError(error);
    return NextResponse.json(data, { headers: privateHeaders });
  } catch (error) {
    return workspaceFailure(error);
  }
}
export async function POST(
  req: NextRequest,
  ctx: RouteContext<"/api/intelligence/[feature]">,
) {
  const denied = guard(req, 40, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      { feature } = await ctx.params;
    if (
      ![
        "recurrence",
        "planner",
        "notifications",
        "workflows",
        "reflection",
      ].includes(feature)
    )
      throw new WorkspaceError("Unknown command.", 422, "validation");
    const raw = await req.text();
    if (raw.length > 64000)
      throw new WorkspaceError("Request too large.", 413, "validation");
    const p = intelligenceCommandSchema.parse(JSON.parse(raw)),
      client = await serverSupabase();
    const command = (
      feature === "recurrence"
        ? recurrenceCommand
        : feature === "planner"
          ? plannerCommand
          : feature === "notifications"
            ? notificationCommand
            : feature === "workflows"
              ? workflowCommand
              : reflectionCommand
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
          new Date(),
          command.availableMinutes,
        );
      } catch (e) {
        throw new WorkspaceError(
          e instanceof Error ? e.message : "Check the plan.",
          422,
          "validation",
        );
      }
    }
    const { data: result, error } = await client.rpc(
      feature === "recurrence"
        ? "hamid_recurrence_command"
        : feature === "planner"
          ? "hamid_planner_command"
          : feature === "notifications"
            ? "hamid_notification_command"
            : feature === "workflows"
              ? "hamid_workflow_command"
              : "hamid_reflection_command",
      {
        p_workspace: identity.workspaceId,
        p_revision: p.revision,
        p_operation: p.operation,
        p_command: command as unknown as Json,
      },
    );
    if (error) databaseError(error);
    const workspace = await loadWorkspace(client, identity);
    if (
      feature === "notifications" &&
      command.action === "browser_claim" &&
      result &&
      typeof result === "object" &&
      !Array.isArray(result)
    )
      workspace.intelligence!.browserBatch = (result.browserBatch ??
        []) as string[];
    return NextResponse.json(workspace, {
      headers: privateHeaders,
    });
  } catch (error) {
    return workspaceFailure(error);
  }
}
