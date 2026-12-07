import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { businessDatabaseError as databaseError } from "@/lib/business/errors";
import { workspaceFailure } from "../workspace/route";
import { guard } from "@/lib/server-access";
import { businessCommandSchema } from "@/lib/business/domain";
import type { Json } from "@/lib/supabase/database.types";
const readSchema = z.object({
  resource: z.enum([
    "dashboard",
    "revenue",
    "interactions",
    "profiles",
    "clients",
    "contacts",
    "services",
    "leads",
    "quotes",
    "invoices",
    "credits",
    "payments",
    "expenses",
    "projects",
    "changes",
    "activity",
    "documents",
    "retainers",
  ]),
  id: z.uuid().optional(),
  page: z.coerce.number().int().min(0).max(10000).default(0),
  query: z.string().max(180).default(""),
  sort: z.enum(["recent", "name", "amount"]).default("recent"),
  filters: z.record(z.string(), z.union([z.string(), z.boolean()])).default({}),
});
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  try {
    const identity = await verifiedWorkspace(),
      params = Object.fromEntries(req.nextUrl.searchParams),
      p = readSchema.parse({
        ...params,
        filters: JSON.parse(params.filters ?? "{}"),
      }),
      client = await serverSupabase();
    const { data, error } = await client.rpc("hamid_business_read", {
      p_workspace: identity.workspaceId,
      p_resource: p.resource,
      ...(p.id ? { p_id: p.id } : {}),
      p_page: p.page,
      p_query: p.query,
      p_filters: p.filters as Json,
      p_sort: p.sort,
    });
    if (error) databaseError(error);
    return NextResponse.json(data, { headers: privateHeaders });
  } catch (e) {
    return workspaceFailure(e);
  }
}
export async function POST(req: NextRequest) {
  const denied = guard(req, 40, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace(),
      raw = await req.text();
    if (raw.length > 128000)
      throw new WorkspaceError(
        "Save fewer details at once.",
        413,
        "validation",
      );
    const p = z
        .object({
          revision: z.number().int().nonnegative(),
          operation: z.uuid(),
          command: businessCommandSchema,
        })
        .strict()
        .parse(JSON.parse(raw)),
      client = await serverSupabase();
    const { data, error } = await client.rpc("hamid_business_command", {
      p_workspace: identity.workspaceId,
      p_revision: p.revision,
      p_operation: p.operation,
      p_command: p.command as unknown as Json,
    });
    if (error) databaseError(error);
    const { data: settings, error: readError } = await client
      .from("business_settings")
      .select("revision")
      .eq("workspace_id", identity.workspaceId)
      .single();
    if (readError) databaseError(readError);
    return NextResponse.json(
      { result: data, revision: settings!.revision },
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceFailure(e);
  }
}
