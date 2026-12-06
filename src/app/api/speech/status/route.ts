import { NextRequest, NextResponse } from "next/server";
import { guard } from "@/lib/server-access";
import { distributedBudgetConfigured } from "@/lib/ai-budget";
import { speechModels } from "@/lib/google-speech";
export async function GET(req: NextRequest) {
  const denied = guard(req, 40);
  if (denied) return denied;
  return NextResponse.json(
    {
      configured: !!process.env.GEMINI_API_KEY,
      ready:
        !!process.env.GEMINI_API_KEY &&
        (process.env.NODE_ENV !== "production" ||
          distributedBudgetConfigured()),
      persistent: distributedBudgetConfigured(),
      models: speechModels(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
