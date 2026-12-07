import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  proposalSchema,
  applyAction,
  validateTarget,
} from "@/lib/assistant-actions";
import { validatePlan } from "@/lib/planner";
import { recurrenceCommandForProposal } from "@/lib/planning-copilot";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { workspaceChanges } from "@/lib/workspace-changes";
import { guard } from "@/lib/server-access";
import type { Json } from "@/lib/supabase/database.types";
import { workspaceFailure } from "../route";
import { materializeBusinessAction } from "@/lib/business/copilot";
import { businessCommandSchema } from "@/lib/business/domain";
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
    if (raw.length > 128000)
      throw new WorkspaceError("Invalid action.", 422, "validation");
    const p = schema.parse(JSON.parse(raw));
    if (p.proposal.workspaceId !== identity.workspaceId)
      throw new WorkspaceError("Unauthorized workspace.", 403, "membership");
    const client = await serverSupabase(),
      before = await loadWorkspace(client, identity);
    if (p.proposal.action.type === "business_draft") {
      if (p.proposal.businessRevision === undefined)
        throw new WorkspaceError("Review a fresh business proposal.", 422);
      const action = p.proposal.action,
        table =
          action.draft.kind === "followup"
            ? "crm_activities"
            : "commercial_documents";
      const existing = await client
        .from(table)
        .select("id")
        .eq("workspace_id", identity.workspaceId)
        .eq("id", p.proposal.id)
        .maybeSingle();
      if (existing.error) databaseError(existing.error);
      if (existing.data)
        return NextResponse.json(before, { headers: privateHeaders });
      const materialized = await materializeBusinessAction(
        client,
        identity.workspaceId,
        action,
        p.proposal.id,
      );
      if (materialized.revision !== p.proposal.businessRevision)
        throw new WorkspaceError(
          "Business records changed. Ask for a fresh draft proposal.",
          409,
          "conflict",
        );
      const command = businessCommandSchema.parse(materialized.command);
      if (!["save_draft", "interaction"].includes(command.action))
        throw new WorkspaceError(
          "Only business drafts can be approved here.",
          422,
        );
      const { error } = await client.rpc("hamid_business_command", {
        p_workspace: identity.workspaceId,
        p_revision: p.proposal.businessRevision,
        p_operation: p.proposal.id,
        p_command: command as unknown as Json,
      });
      if (error) databaseError(error);
      return NextResponse.json(await loadWorkspace(client, identity), {
        headers: privateHeaders,
      });
    }
    if (before.appliedActionIds?.includes(p.proposal.id))
      return NextResponse.json(before, { headers: privateHeaders });
    if (p.revision !== before.revision)
      throw new WorkspaceError(
        "Workspace changed. Ask for a fresh proposal before approving.",
        409,
        "conflict",
      );
    if (["plan_day", "create_recurrence"].includes(p.proposal.action.type)) {
      try {
        validateTarget(p.proposal, before);
      } catch (e) {
        throw new WorkspaceError(
          e instanceof Error ? e.message : "Review this proposal.",
          422,
          "validation",
        );
      }
      const a = p.proposal.action;
      let command: unknown;
      if (a.type === "plan_day") {
        const plan = p.proposal.plan;
        if (!plan || plan.date !== a.date || plan.baseRevision !== p.revision)
          throw new WorkspaceError(
            "Review a fresh timeline before approving.",
            422,
            "validation",
          );
        try {
          validatePlan(
            before,
            a.date,
            plan.blocks,
            plan.unlockIds,
            p.proposal.acknowledgeAssumptions,
            new Date(),
            a.availableMinutes,
          );
        } catch (e) {
          throw new WorkspaceError(
            e instanceof Error ? e.message : "Review the timeline.",
            422,
            "validation",
          );
        }
        command = {
          action: "accept",
          date: a.date,
          blocks: plan.blocks,
          unlockIds: plan.unlockIds,
          acknowledgeAssumptions: !!p.proposal.acknowledgeAssumptions,
          ...(a.availableMinutes
            ? { availableMinutes: a.availableMinutes }
            : {}),
        };
      } else command = recurrenceCommandForProposal(p.proposal);
      const { error } = await client.rpc("hamid_approve_intelligence", {
        p_workspace: identity.workspaceId,
        p_revision: p.revision,
        p_operation: p.proposal.id,
        p_feature: a.type === "plan_day" ? "planner" : "recurrence",
        p_command: command as Json,
      });
      if (error) databaseError(error);
      return NextResponse.json(await loadWorkspace(client, identity), {
        headers: privateHeaders,
      });
    }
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
