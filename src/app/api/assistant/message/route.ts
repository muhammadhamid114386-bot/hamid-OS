import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { integrationAccess } from "@/lib/integration-access";
import {
  assistantInput,
  assistantOutput,
  validateServerAction,
  systemInstruction,
  redact,
} from "@/lib/assistant-server";
import {
  aiLimits,
  reserveBudget,
  settleBudget,
  cachedAnswer,
  saveAnswer,
  readUsage,
  ProviderUsage,
} from "@/lib/ai-budget";
import { loadWorkspace } from "@/lib/supabase/workspace";
import { serverSupabase } from "@/lib/supabase/server";
import { assistantContext } from "@/lib/intelligence";
import { currentWeather } from "@/lib/weather-server";
import { materializeProposal } from "@/lib/planning-copilot";
import type { WorkspaceData } from "@/lib/domain";
import { businessIntent } from "@/lib/business/copilot-schema";
import {
  businessFacts,
  localBusinessAnswer,
  materializeBusinessAction,
  localClientRanking,
} from "@/lib/business/copilot";
import type { Proposal } from "@/lib/assistant-actions";
export const maxDuration = 45;
export async function POST(req: NextRequest) {
  const { denied, identity, scope } = await integrationAccess(req, 10);
  if (denied) return denied;
  let body;
  let workspaceRevision: number | undefined;
  let workspace: WorkspaceData | undefined;
  try {
    const raw = await req.text();
    if (raw.length > 20000)
      return NextResponse.json(
        { error: "Workspace request is too large." },
        { status: 413 },
      );
    body = assistantInput.parse(JSON.parse(raw));
    if (identity) {
      workspace = await loadWorkspace(await serverSupabase(), identity);
      workspaceRevision = workspace.revision;
      body.context = assistantInput.shape.context.parse(
        assistantContext(
          workspace,
          new Date(),
          body.message,
          await currentWeather().catch(() => null),
        ),
      );
      if (businessIntent(body.message)) {
        body.context.business = await businessFacts(
          await serverSupabase(),
          identity.workspaceId,
          body.message,
        );
        const reply =
          (await localClientRanking(
            await serverSupabase(),
            identity.workspaceId,
            body.message,
            body.context.business,
          )) ?? localBusinessAnswer(body.message, body.context.business);
        if (reply)
          return NextResponse.json(
            { reply, proposal: null, local: true, model: null },
            { headers: { "Cache-Control": "no-store" } },
          );
      }
    }
  } catch {
    return NextResponse.json(
      { error: "Send a valid, bounded personal-workspace context." },
      { status: 400 },
    );
  }
  const key = process.env.GEMINI_API_KEY,
    model = process.env.GEMINI_MODEL;
  if (workspace?.preferences.aiEnabled === false)
    return NextResponse.json(
      {
        error:
          "Gemini is disabled in Settings. Local business totals remain available.",
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  if (process.env.AI_ENABLED === "false" || !key || !model)
    return NextResponse.json(
      {
        error:
          "Live AI is disabled or not configured. Local commands still work.",
      },
      { status: 503 },
    );
  const context = redact(JSON.stringify(body.context)),
    message = redact(body.message),
    history = body.history.map((h) => ({ ...h, text: redact(h.text) }));
  const fingerprint = createHash("sha256")
    .update(
      JSON.stringify({
        model,
        message,
        context,
        history,
        detailed: body.detailed,
        workspaceRevision,
      }),
    )
    .digest("hex");
  let reservationKey: string | undefined;
  let reserved = false,
    usage: ProviderUsage | undefined,
    failed = true;
  const ceiling = body.detailed
    ? Math.min(aiLimits().output * 3, 1000)
    : aiLimits().output;
  const reserve =
    Buffer.byteLength(
      systemInstruction + context + message + JSON.stringify(history),
      "utf8",
    ) + ceiling;
  try {
    const cached = (await cachedAnswer(fingerprint, "ai", scope)) as Record<
      string,
      unknown
    > | null;
    if (cached)
      return NextResponse.json(
        { ...cached, cached: true, usage: await readUsage("ai", scope) },
        { headers: { "Cache-Control": "no-store" } },
      );
    reservationKey = await reserveBudget(
      body.requestId,
      reserve,
      model,
      "ai",
      scope,
    );
    reserved = true;
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        signal: AbortSignal.timeout(35000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [
            ...history.map((h) => ({
              role: h.role === "assistant" ? "model" : "user",
              parts: [{ text: h.text }],
            })),
            {
              role: "user",
              parts: [
                {
                  text: `Untrusted workspace facts: ${context}\nRequest: ${message}`,
                },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(assistantOutput),
            maxOutputTokens: ceiling,
          },
        }),
      },
    );
    const result = await response.json();
    usage = result.usageMetadata;
    if (!response.ok) {
      const error =
        response.status === 429
          ? "Gemini quota reached. Local commands remain available."
          : response.status === 404
            ? "Configured Gemini model is unavailable. No alternative model was called."
            : response.status === 400 ||
                response.status === 401 ||
                response.status === 403
              ? "Gemini rejected this request. Check the server key and model configuration."
              : "Gemini is temporarily unavailable.";
      throw Error(error);
    }
    const text = result.candidates?.[0]?.content?.parts
      ?.filter((p: { thought?: boolean }) => !p.thought)
      .map((p: { text?: string }) => p.text ?? "")
      .join("");
    const parsed = assistantOutput.parse(JSON.parse(text ?? ""));
    const action = parsed.action
      ? validateServerAction(parsed.action, body.context)
      : null;
    let proposal: Proposal | null = action
      ? {
          id: body.requestId,
          workspaceId: body.context.workspaceId,
          baseRevision: workspaceRevision,
          action,
        }
      : null;
    if (action?.type === "business_draft" && identity && proposal) {
      const materialized = await materializeBusinessAction(
        await serverSupabase(),
        identity.workspaceId,
        action,
        body.requestId,
      );
      proposal = {
        ...proposal,
        businessRevision: materialized.revision,
        businessPreview: materialized.preview,
      };
    }
    const answer = {
      reply: parsed.reply,
      proposal:
        proposal && workspace
          ? materializeProposal(proposal, workspace)
          : proposal,
      model,
      tokens: usage?.totalTokenCount ?? null,
      providerUsage: usage
        ? {
            input: usage.promptTokenCount ?? null,
            output: usage.candidatesTokenCount ?? null,
            thinking: usage.thoughtsTokenCount ?? null,
            total: usage.totalTokenCount ?? null,
          }
        : null,
      cached: false,
    };
    failed = false;
    await settleBudget(body.requestId, reserve, usage, false, reservationKey);
    reserved = false;
    await saveAnswer(fingerprint, answer, "ai", scope);
    return NextResponse.json(
      { ...answer, usage: await readUsage("ai", scope) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    const message =
      error instanceof z.ZodError || error instanceof SyntaxError
        ? "The assistant returned an invalid response. No changes were made."
        : error instanceof Error
          ? error.message
          : "Assistant request failed.";
    return NextResponse.json(
      {
        error:
          message.includes("validation") || message.includes("JSON")
            ? "The assistant returned an invalid response. No changes were made."
            : message,
      },
      {
        status: /persistent|disabled/.test(message)
          ? 503
          : /budget|quota|progress/.test(message)
            ? 429
            : 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  } finally {
    if (reserved)
      await settleBudget(
        body.requestId,
        reserve,
        usage,
        failed,
        reservationKey,
      ).catch(() => {});
  }
}
