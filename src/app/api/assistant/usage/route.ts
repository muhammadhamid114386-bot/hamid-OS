import { NextRequest, NextResponse } from "next/server";
import { integrationAccess } from "@/lib/integration-access";
import { readUsage } from "@/lib/ai-budget";
export async function GET(req: NextRequest) {
  const { denied, scope } = await integrationAccess(req, 30);
  if (denied) return denied;
  try {
    return NextResponse.json(await readUsage("ai", scope), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Budget service unavailable.",
      },
      { status: 503 },
    );
  }
}
