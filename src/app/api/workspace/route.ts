import { NextRequest, NextResponse } from "next/server";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { commitSchema } from "@/lib/workspace-changes";
import { guard } from "@/lib/server-access";
import type { Json } from "@/lib/supabase/database.types";
import { ZodError } from "zod";
export const dynamic = "force-dynamic";
export function workspaceFailure(error: unknown) {
  const e =
    error instanceof WorkspaceError
      ? error
      : error instanceof ZodError || error instanceof SyntaxError
        ? new WorkspaceError(
            "Check the fields before saving.",
            422,
            "validation",
          )
        : new WorkspaceError(
            "Your workspace could not be loaded. Please try again.",
          );
  return NextResponse.json(
    { error: e.message, code: e.code },
    { status: e.status, headers: privateHeaders },
  );
}
export async function GET() {
  try {
    const identity = await verifiedWorkspace();
    return NextResponse.json(
      await loadWorkspace(await serverSupabase(), identity),
      { headers: privateHeaders },
    );
  } catch (error) {
    return workspaceFailure(error);
  }
}
export async function POST(req: NextRequest) {
  const denied = guard(req, 40, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace();
    const raw = await req.text();
    if (raw.length > 512000)
      throw new WorkspaceError(
        "Save fewer records at once.",
        413,
        "validation",
      );
    const parsed = commitSchema.safeParse(JSON.parse(raw));
    if (!parsed.success)
      throw new WorkspaceError(
        "Check the fields before saving.",
        422,
        "validation",
      );
    const p = parsed.data,
      client = await serverSupabase();
    const { error } = await client.rpc("hamid_commit_workspace", {
      p_workspace: identity.workspaceId,
      p_revision: p.revision,
      p_operation: p.operation,
      p_changes: p.changes as unknown as Json,
      p_kind: p.kind,
    });
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (error) {
    return workspaceFailure(error);
  }
}
