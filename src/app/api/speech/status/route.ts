import { NextRequest, NextResponse } from "next/server";
import { integrationAccess } from "@/lib/integration-access";
import { distributedBudgetConfigured } from "@/lib/ai-budget";
import { speechModels } from "@/lib/google-speech";
import { elevenVoice } from "@/lib/elevenlabs-speech";
import { voiceLimits } from "@/lib/voice-budget";
export async function GET(req: NextRequest) {
  const { denied } = await integrationAccess(req, 40);
  if (denied) return denied;
  return NextResponse.json(
    {
      configured: !!process.env.ELEVENLABS_API_KEY,
      ready:
        !!process.env.ELEVENLABS_API_KEY &&
        !!process.env.GEMINI_API_KEY &&
        (process.env.NODE_ENV !== "production" ||
          distributedBudgetConfigured()),
      persistent: distributedBudgetConfigured(),
      models: { tts: elevenVoice().model, asr: speechModels().asr },
      voice: { provider: "elevenlabs", name: elevenVoice().name },
      voiceLimits: voiceLimits(),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
