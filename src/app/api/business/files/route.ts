import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { guard } from "@/lib/server-access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { businessDatabaseError as databaseError } from "@/lib/business/errors";
import { workspaceFailure } from "../../workspace/route";
import { validateBusinessFile } from "@/lib/business/files";
import type { Json } from "@/lib/supabase/database.types";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: NextRequest) {
  const denied = guard(req, 12, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace();
    if (Number(req.headers.get("content-length")) > 3300000)
      throw new WorkspaceError("Choose a file under 3 MB.", 413);
    const form = await req.formData(),
      file = form.get("file");
    if (!(file instanceof File))
      throw new WorkspaceError("Choose a file.", 422);
    const fields = z
        .object({
          id: z.uuid(),
          entityId: z.uuid(),
          entityType: z.enum([
            "client",
            "lead",
            "project",
            "quote",
            "invoice",
            "payment",
            "expense",
            "profile",
          ]),
          revision: z.coerce.number().int().nonnegative(),
        })
        .parse(Object.fromEntries(form)),
      bytes = Buffer.from(await file.arrayBuffer());
    let checked;
    try {
      checked = await validateBusinessFile(bytes, file.type, file.name);
    } catch (e) {
      throw new WorkspaceError(
        e instanceof Error ? e.message : "Invalid file.",
        422,
      );
    }
    const client = await serverSupabase(),
      record = {
        id: fields.id,
        entityId: fields.entityId,
        entityType: fields.entityType,
        name: checked.name,
        contentType: file.type,
        size: bytes.length,
        sha256: checked.sha256,
      };
    const invoke = async (
      command: Json,
      revision: number,
      op = crypto.randomUUID(),
    ) => {
      const { data, error } = await client.rpc("hamid_business_command", {
        p_workspace: identity.workspaceId,
        p_revision: revision,
        p_operation: op,
        p_command: command,
      });
      if (error) databaseError(error);
      return data;
    };
    await invoke(
      { action: "reserve_document", record },
      fields.revision,
      fields.id,
    );
    const objectPath =
        identity.workspaceId + "/" + fields.id + checked.extension,
      { error: uploadError } = await client.storage
        .from("hamid-business")
        .upload(objectPath, bytes, {
          contentType: file.type,
          upsert: false,
          cacheControl: "0",
        });
    const { data: settings, error: settingsError } = await client
      .from("business_settings")
      .select("revision")
      .eq("workspace_id", identity.workspaceId)
      .single();
    if (settingsError) databaseError(settingsError);
    if (uploadError) {
      await invoke(
        { action: "finish_document", id: fields.id, state: "Failed" },
        settings!.revision,
      );
      await client.storage.from("hamid-business").remove([objectPath]);
      throw new WorkspaceError(
        "Upload did not finish. Please retry with a new upload.",
        503,
      );
    }
    await invoke(
      { action: "finish_document", id: fields.id, state: "Ready" },
      settings!.revision,
    );
    return NextResponse.json(
      { id: fields.id, saved: true },
      { headers: privateHeaders },
    );
  } catch (e) {
    return workspaceFailure(e);
  }
}
export async function GET(req: NextRequest) {
  try {
    const identity = await verifiedWorkspace(),
      id = z.uuid().parse(req.nextUrl.searchParams.get("id")),
      client = await serverSupabase();
    const { data: record, error } = await client
      .from("client_documents")
      .select("*")
      .eq("id", id)
      .eq("workspace_id", identity.workspaceId)
      .eq("state", "Ready")
      .maybeSingle();
    if (error) databaseError(error);
    if (!record) throw new WorkspaceError("File not found.", 404);
    const { data, error: downloadError } = await client.storage
      .from("hamid-business")
      .download(record.object_path);
    if (downloadError || !data)
      throw new WorkspaceError("File unavailable. Please retry.", 503);
    const bytes = Buffer.from(await data.arrayBuffer()),
      checked = await validateBusinessFile(
        bytes,
        record.content_type,
        record.name,
      );
    if (checked.sha256 !== record.sha256 || bytes.length !== record.size_bytes)
      throw new WorkspaceError("File integrity check failed.", 409);
    return new NextResponse(new Uint8Array(bytes), {
      headers: {
        ...privateHeaders,
        "Content-Type": record.content_type,
        "Content-Disposition":
          'attachment; filename="' + checked.name.replace(/"/g, "_") + '"',
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "sandbox; default-src 'none'",
      },
    });
  } catch (e) {
    return workspaceFailure(e);
  }
}
