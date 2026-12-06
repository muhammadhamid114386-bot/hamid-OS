import { NextRequest, NextResponse } from "next/server";
import { integrationAccess } from "@/lib/integration-access";
import { transcribe, speechModels, speechMimeTypes } from "@/lib/google-speech";
import { z } from "zod";
import { reserveBudget, settleBudget, ProviderUsage } from "@/lib/ai-budget";
export const maxDuration = 45;
const metadataSchema = z.object({
  requestId: z.string().uuid(),
  language: z.enum(["en-PK", "ur-PK"]).default("en-PK"),
});
export async function POST(req: NextRequest) {
  const { denied, scope } = await integrationAccess(req, 20);
  if (denied) return denied;
  if (Number(req.headers.get("content-length") ?? 0) > 1250000)
    return NextResponse.json(
      { error: "Microphone clip is too large." },
      { status: 413 },
    );
  let reservation: string | undefined,
    usage: ProviderUsage | undefined,
    id = "",
    settled = false;
  const reserve = 2500;
  try {
    const form = await req.formData(),
      audio = form.get("audio");
    const metadata = metadataSchema.safeParse({
      requestId: form.get("requestId"),
      language: form.get("language") ?? "en-PK",
    });
    if (
      !metadata.success ||
      !(audio instanceof File) ||
      audio.size < 100 ||
      audio.size > 1200000 ||
      !speechMimeTypes.some((type) => type === audio.type.split(";")[0])
    )
      return NextResponse.json(
        { error: "Send a short microphone recording and valid request ID." },
        { status: 400 },
      );
    id = metadata.data.requestId;
    reservation = await reserveBudget(
      id,
      reserve,
      speechModels().asr,
      "speech",
      scope,
    );
    const result = await transcribe(
      Buffer.from(await audio.arrayBuffer()),
      audio.type,
      metadata.data.language,
    );
    usage = result.usage;
    await settleBudget(id, reserve, usage, false, reservation);
    settled = true;
    return NextResponse.json(
      { text: result.text, source: "google" },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Transcription failed.";
    return NextResponse.json(
      { error: message },
      { status: /budget|quota|progress/.test(message) ? 429 : 503 },
    );
  } finally {
    if (reservation && !settled)
      await settleBudget(id, reserve, usage, true, reservation).catch(() => {});
  }
}
