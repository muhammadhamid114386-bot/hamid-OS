import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { integrationAccess } from "@/lib/integration-access";
import {
  speechTextSchema,
  synthesize,
  speechModels,
} from "@/lib/google-speech";
import {
  reserveBudget,
  settleBudget,
  cachedAnswer,
  saveAnswer,
  ProviderUsage,
} from "@/lib/ai-budget";
export const maxDuration = 45;
export async function POST(req: NextRequest) {
  const { denied, scope } = await integrationAccess(req, 20);
  if (denied) return denied;
  let input;
  try {
    if (Number(req.headers.get("content-length")) > 8000)
      return NextResponse.json(
        { error: "Speech text is too long." },
        { status: 413 },
      );
    const raw = await req.text();
    if (raw.length > 8000) throw Error();
    input = speechTextSchema.parse(JSON.parse(raw));
  } catch {
    return NextResponse.json(
      { error: "Send a short speech text and a valid request ID." },
      { status: 400 },
    );
  }
  const reserve = input.text.length * 2 + 2500;
  let reservation: string | undefined,
    usage: ProviderUsage | undefined,
    settled = false;
  const model = speechModels().tts,
    key =
      "tts-" +
      createHash("sha256")
        .update(model + input.language + input.text)
        .digest("hex");
  try {
    const cached = (await cachedAnswer(key, "speech", scope)) as {
      audio: string;
    } | null;
    if (cached)
      return new Response(Buffer.from(cached.audio, "base64"), {
        headers: {
          "Content-Type": "audio/wav",
          "Cache-Control": "no-store",
          "X-Speech-Source": "google-cache",
        },
      });
    reservation = await reserveBudget(
      input.requestId,
      reserve,
      model,
      "speech",
      scope,
    );
    const result = await synthesize(input.text);
    usage = result.usage;
    await settleBudget(input.requestId, reserve, usage, false, reservation);
    settled = true;
    await saveAnswer(
      key,
      { audio: result.audio.toString("base64") },
      "speech",
      scope,
    );
    return new Response(new Uint8Array(result.audio), {
      headers: {
        "Content-Type": "audio/wav",
        "Cache-Control": "no-store",
        "X-Speech-Source": "google",
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Speech request failed.";
    return NextResponse.json(
      { error: message },
      { status: /budget|quota|progress/.test(message) ? 429 : 503 },
    );
  } finally {
    if (reservation && !settled)
      await settleBudget(
        input.requestId,
        reserve,
        usage,
        true,
        reservation,
      ).catch(() => {});
  }
}
