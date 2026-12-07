import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { verifiedWorkspace, WorkspaceError } from "@/lib/supabase/access";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { businessDatabaseError as databaseError } from "@/lib/business/errors";
import { workspaceFailure } from "../../../workspace/route";
import { commercialPdf, type PdfSnapshot } from "@/lib/business/pdf";
import type { BusinessPage } from "@/lib/business/domain";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const identity = await verifiedWorkspace(),
      id = z.uuid().parse((await params).id),
      client = await serverSupabase(),
      receipt = req.nextUrl.searchParams.get("receipt") === "1";
    let snapshot: PdfSnapshot,
      draft = false,
      status = "",
      refunds: { date: string; amount: string; reason: string }[] = [];
    if (receipt) {
      const { data, error } = await client.rpc("hamid_business_read", {
        p_workspace: identity.workspaceId,
        p_resource: "payments",
        p_id: id,
      });
      if (error) databaseError(error);
      const page = data as unknown as BusinessPage,
        row = page.rows[0];
      if (!row || row.status === "Pending verification")
        throw new WorkspaceError("A verified receipt is required.", 404);
      snapshot = {
        ...(row.snapshot as unknown as PdfSnapshot),
        kind: "receipt",
        number: "RCPT-" + id.toUpperCase(),
      };
      status = String(row.status);
      refunds = (page.detail?.refunds ?? []) as typeof refunds;
    } else {
      const { data: record, error: recordError } = await client
        .from("commercial_documents")
        .select("kind")
        .eq("id", id)
        .eq("workspace_id", identity.workspaceId)
        .maybeSingle();
      if (recordError) databaseError(recordError);
      if (!record) throw new WorkspaceError("Document not found.", 404);
      const { data, error } = await client.rpc("hamid_business_read", {
        p_workspace: identity.workspaceId,
        p_resource:
          record.kind === "quote"
            ? "quotes"
            : record.kind === "invoice"
              ? "invoices"
              : "credits",
        p_id: id,
      });
      if (error) databaseError(error);
      const page = data as unknown as BusinessPage,
        row = page.rows[0];
      if (!row) throw new WorkspaceError("Document not found.", 404);
      draft = row.status === "Draft";
      status = String(row.status);
      if (draft) {
        const sender = page.options.profiles.find(
            (p) => p.id === row.profile_id,
          ),
          recipient = page.options.clients.find((c) => c.id === row.client_id);
        if (!sender || !recipient)
          throw new WorkspaceError("Sender or client unavailable.", 422);
        const { calculateDocument } = await import("@/lib/business/money");
        snapshot = {
          kind: String(row.kind),
          currency: row.currency as PdfSnapshot["currency"],
          date: String(row.date),
          dueDate: row.due_date as string | undefined,
          sender,
          client: recipient,
          details: row.details,
          calculation: calculateDocument(
            row.currency as PdfSnapshot["currency"],
            page.detail?.items as Parameters<typeof calculateDocument>[1],
            String(row.discount_rate),
          ),
        };
      } else snapshot = row.snapshot as unknown as PdfSnapshot;
    }
    let logo: Buffer | undefined;
    const logoId = snapshot.sender.details?.logoDocumentId;
    if (typeof logoId === "string" && z.uuid().safeParse(logoId).success) {
      const { data } = await client
        .from("client_documents")
        .select("object_path,content_type,state")
        .eq("workspace_id", identity.workspaceId)
        .eq("id", logoId)
        .maybeSingle();
      if (
        data?.state === "Ready" &&
        ["image/png", "image/jpeg"].includes(data.content_type)
      ) {
        const file = await client.storage
          .from("hamid-business")
          .download(data.object_path);
        if (file.data) logo = Buffer.from(await file.data.arrayBuffer());
      }
    }
    const buffer = await commercialPdf(snapshot, {
        draft,
        status,
        logo,
        refunds,
      }),
      name =
        (snapshot.number ?? "draft-" + id.slice(0, 8)).replace(
          /[^A-Za-z0-9_-]/g,
          "_",
        ) + ".pdf";
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        ...privateHeaders,
        "Content-Type": "application/pdf",
        "Content-Disposition":
          (req.nextUrl.searchParams.get("download") === "1"
            ? "attachment"
            : "inline") +
          '; filename="' +
          name +
          '"',
        "Content-Length": String(buffer.length),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return workspaceFailure(e);
  }
}
