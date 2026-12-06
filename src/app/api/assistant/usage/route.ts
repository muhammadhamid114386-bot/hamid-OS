import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/server-access";
import { readUsage } from "@/lib/ai-budget";
export async function GET(req: NextRequest) {
  const denied = guard(req, 30);
  if (denied) return denied;
  try {
    return NextResponse.json(await readUsage(), {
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
