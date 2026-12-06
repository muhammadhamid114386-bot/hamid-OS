import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { integrationAccess } from "@/lib/integration-access";
import { speechTextSchema, SpeechFailure } from "@/lib/google-speech";
import {
  elevenVoice,
  elevenVoiceSettings,
  speechLanguage,
  synthesizeEleven,
} from "@/lib/elevenlabs-speech";
import { reserveVoice, settleVoice } from "@/lib/voice-budget";
import { cachedAnswer, saveAnswer } from "@/lib/ai-budget";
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
  const reserve = input.text.length;
  let reservation: string | undefined,
    characters: number | undefined,
    settled = false;
  const voice = elevenVoice(),
    language = speechLanguage(input.text, input.language),
    key =
      "eleven-tts-v1-" +
      createHash("sha256")
        .update(
          JSON.stringify({
            voice,
            settings: elevenVoiceSettings,
            language,
            text: input.text,
            format: "mp3_44100_128",
          }),
        )
        .digest("hex");
  try {
    const cached = (await cachedAnswer(key, "speech", scope)) as {
      audio: string;
    } | null;
    if (cached)
      return new Response(Buffer.from(cached.audio, "base64"), {
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
          "X-Speech-Source": "elevenlabs-cache",
          "X-Speech-Language": language,
        },
      });
    reservation = await reserveVoice(input.requestId, reserve, scope);
    const result = await synthesizeEleven(input.text, language);
    characters = result.characters;
    await settleVoice(reservation, input.requestId, reserve, characters, false);
    settled = true;
    await saveAnswer(
      key,
      { audio: result.audio.toString("base64") },
      "speech",
      scope,
    );
    return new Response(new Uint8Array(result.audio), {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "no-store",
        "X-Speech-Source": "elevenlabs",
        "X-Speech-Language": language,
      },
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Speech request failed.";
    return NextResponse.json(
      { error: message },
      {
        status:
          error instanceof SpeechFailure
            ? error.status
            : /allowance|already received/.test(message)
              ? 429
              : 503,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  } finally {
    if (reservation && !settled)
      await settleVoice(
        reservation,
        input.requestId,
        reserve,
        characters,
        true,
      ).catch(() => {});
  }
}
