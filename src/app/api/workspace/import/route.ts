import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/server-access";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { loadWorkspace, databaseError } from "@/lib/supabase/workspace";
import { changesSchema } from "@/lib/workspace-changes";
import { validDate } from "@/lib/intelligence";
import type { Json } from "@/lib/supabase/database.types";
import { workspaceFailure } from "../route";
const schema = z
  .object({
    revision: z.number().int().nonnegative(),
    operation: z.uuid(),
    changes: changesSchema,
    sessions: z
      .array(
        z.object({
          id: z.uuid(),
          date: z.string().refine(validDate),
          minutes: z.number().positive().max(360),
          taskId: z.uuid().optional(),
        }),
      )
      .max(200),
  })
  .strict();
export async function POST(req: NextRequest) {
  const denied = guard(req, 10, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      raw = await req.text();
    if (raw.length > 512000)
      throw new WorkspaceError(
        "Select fewer records to import at once.",
        413,
        "validation",
      );
    const parsed = schema.safeParse(JSON.parse(raw));
    if (!parsed.success)
      throw new WorkspaceError(
        "Review the selected records before importing.",
        422,
        "validation",
      );
    const p = parsed.data,
      client = await serverSupabase();
    const { error } = await client.rpc("hamid_import_workspace", {
      p_workspace: identity.workspaceId,
      p_revision: p.revision,
      p_operation: p.operation,
      p_changes: p.changes as unknown as Json,
      p_sessions: p.sessions as unknown as Json,
    });
    if (error) databaseError(error);
    return NextResponse.json(await loadWorkspace(client, identity), {
      headers: privateHeaders,
    });
  } catch (e) {
    return workspaceFailure(e);
  }
}
