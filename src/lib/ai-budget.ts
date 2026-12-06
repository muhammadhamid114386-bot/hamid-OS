import { createHash } from "node:crypto";
import { dateKey } from "./domain";
export function aiLimits(channel: "ai" | "speech" = "ai") {
  return {
    requests: Math.max(
      0,
      Math.min(
        100,
        Number(
          (channel === "speech"
            ? process.env.SPEECH_DAILY_REQUEST_LIMIT
            : process.env.AI_DAILY_REQUEST_LIMIT) ??
            (channel === "speech" ? 60 : 8),
        ) || 0,
      ),
    ),
    tokens: Math.max(
      0,
      Math.min(
        100000,
        Number(
          (channel === "speech"
            ? process.env.SPEECH_DAILY_TOKEN_BUDGET
            : process.env.AI_DAILY_TOKEN_BUDGET) ??
            (channel === "speech" ? 50000 : 10000),
        ) || 0,
      ),
    ),
    output: Math.max(
      150,
      Math.min(1000, Number(process.env.AI_MAX_OUTPUT_TOKENS ?? 300) || 300),
    ),
  };
}
export const budgetMessage =
  "Your AI usage budget has been reached. Your task dashboard and local assistant commands are still available.";
export function distributedBudgetConfigured() {
  return !!(process.env.KV_REST_API_URL && process.env.KV_REST_API_TOKEN);
}
type Usage = {
  requests: number;
  failed: number;
  cached: number;
  inputTokens: number;
  outputTokens: number;
  thinkingTokens: number;
  totalTokens: number;
  reservedTokens: number;
  unreported: number;
  lastAt?: string;
  model?: string;
};
const empty = (): Usage => ({
  requests: 0,
  failed: 0,
  cached: 0,
  inputTokens: 0,
  outputTokens: 0,
  thinkingTokens: 0,
  totalTokens: 0,
  reservedTokens: 0,
  unreported: 0,
});
const memory = new Map<
  string,
  {
    usage: Usage;
    events: { at: string; model: string }[];
    pending: Set<string>;
    lock?: string;
    until?: number;
    cache: Map<string, { until: number; value: unknown }>;
  }
>();
function scopeKey(channel: "ai" | "speech" = "ai", ownerScope?: string) {
  return `hamid:${channel}:${createHash("sha256")
    .update(
      ownerScope ?? process.env.APP_ACCESS_PASSWORD ?? "local-development",
    )
    .digest("hex")
    .slice(0, 16)}:${dateKey()}`;
}
function local(key = scopeKey()) {
  if (memory.size > 3)
    for (const k of memory.keys())
      if (k !== key) {
        memory.delete(k);
        break;
      }
  let state = memory.get(key);
  if (!state) {
    state = {
      usage: empty(),
      events: [],
      pending: new Set(),
      cache: new Map(),
    };
    memory.set(key, state);
  }
  return state;
}
export async function redis(command: (string | number)[]) {
  const response = await fetch(process.env.KV_REST_API_URL!, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.KV_REST_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  const result = await response.json();
  if (!response.ok || result.error)
    throw Error(
      "The persistent AI budget service is unavailable. Local commands still work.",
    );
  return result.result;
}
function requireStore() {
  if (process.env.NODE_ENV === "production" && !distributedBudgetConfigured())
    throw Error(
      "Live AI is disabled until a persistent server-side budget store is configured. Local commands still work.",
    );
}
export async function readUsage(
  channel: "ai" | "speech" = "ai",
  ownerScope?: string,
) {
  requireStore();
  let usage = empty();
  if (distributedBudgetConfigured()) {
    const values = (await redis([
      "HGETALL",
      scopeKey(channel, ownerScope),
    ])) as string[];
    const raw: Record<string, string> = {};
    for (let i = 0; i < values.length; i += 2) raw[values[i]] = values[i + 1];
    for (const k of Object.keys(usage))
      usage[k as keyof Usage] = Number(raw[k] ?? 0) as never;
    usage.model = raw.model;
    usage.lastAt = raw.lastAt;
  } else usage = { ...local(scopeKey(channel, ownerScope)).usage };
  return {
    ...usage,
    recentRequests: distributedBudgetConfigured()
      ? (
          (await redis([
            "LRANGE",
            scopeKey(channel, ownerScope) + ":events",
            0,
            11,
          ])) as string[]
        ).map((value) => JSON.parse(value))
      : local(scopeKey(channel, ownerScope)).events,
    limits: aiLimits(channel),
    persistent: distributedBudgetConfigured(),
    date: dateKey(),
  };
}
export async function reserveBudget(
  id: string,
  reserve: number,
  model: string,
  channel: "ai" | "speech" = "ai",
  ownerScope?: string,
) {
  requireStore();
  const limits = aiLimits(channel),
    key = scopeKey(channel, ownerScope);
  if (distributedBudgetConfigured()) {
    const result = await redis([
      "EVAL",
      `if redis.call('EXISTS',KEYS[3])==1 then return 'duplicate' end;local n=tonumber(redis.call('HGET',KEYS[1],'requests') or '0'); local t=tonumber(redis.call('HGET',KEYS[1],'totalTokens') or '0')+tonumber(redis.call('HGET',KEYS[1],'reservedTokens') or '0'); if n>=tonumber(ARGV[1]) or t+tonumber(ARGV[3])>tonumber(ARGV[2]) then return 'budget' end; if redis.call('EXISTS',KEYS[2])==1 then return 'busy' end; redis.call('SET',KEYS[2],ARGV[4],'EX',50);redis.call('SET',KEYS[3],'pending','EX',172800);redis.call('HINCRBY',KEYS[1],'requests',1);redis.call('HINCRBY',KEYS[1],'reservedTokens',ARGV[3]);redis.call('HSET',KEYS[1],'model',ARGV[5],'lastAt',ARGV[6]);redis.call('EXPIRE',KEYS[1],172800);redis.call('LPUSH',KEYS[1]..':events',cjson.encode({at=ARGV[6],model=ARGV[5]}));redis.call('LTRIM',KEYS[1]..':events',0,11);redis.call('EXPIRE',KEYS[1]..':events',172800);return 'ok'`,
      3,
      key,
      key + (channel === "speech" ? ":lock:" + id : ":lock"),
      key + ":request:" + id,
      limits.requests,
      limits.tokens,
      reserve,
      id,
      model,
      new Date().toISOString(),
    ]);
    if (result !== "ok")
      throw Error(
        result === "budget"
          ? budgetMessage
          : "Another AI request is in progress. Please wait.",
      );
  } else {
    const state = local(key);
    if (
      state.usage.requests >= limits.requests ||
      state.usage.totalTokens + state.usage.reservedTokens + reserve >
        limits.tokens
    )
      throw Error(budgetMessage);
    if (channel !== "speech" && state.lock && (state.until ?? 0) > Date.now())
      throw Error("Another AI request is in progress. Please wait.");
    if (state.pending.has(id))
      throw Error("This request is already in progress.");
    state.pending.add(id);
    state.lock = id;
    state.until = Date.now() + 50000;
    state.usage.requests++;
    state.usage.reservedTokens += reserve;
    state.usage.model = model;
    state.usage.lastAt = new Date().toISOString();
    state.events = [{ at: state.usage.lastAt, model }, ...state.events].slice(
      0,
      12,
    );
  }
  return key;
}
export type ProviderUsage = {
  promptTokenCount?: number;
  candidatesTokenCount?: number;
  thoughtsTokenCount?: number;
  totalTokenCount?: number;
};
export async function settleBudget(
  id: string,
  reserve: number,
  tokens: ProviderUsage | undefined,
  failed: boolean,
  reservationKey = scopeKey(),
) {
  const actual = tokens?.totalTokenCount;
  const changes = {
    reservedTokens: -reserve + (actual === undefined ? reserve : 0),
    failed: failed ? 1 : 0,
    unreported: actual === undefined ? 1 : 0,
    inputTokens: tokens?.promptTokenCount ?? 0,
    outputTokens: tokens?.candidatesTokenCount ?? 0,
    thinkingTokens: tokens?.thoughtsTokenCount ?? 0,
    totalTokens: actual ?? 0,
  };
  if (distributedBudgetConfigured()) {
    const args = Object.entries(changes).flatMap(([k, v]) => [k, v]);
    await redis([
      "EVAL",
      `if redis.call('GET',KEYS[3])~='pending' then return 0 end;redis.call('SET',KEYS[3],'done','EX',172800);for i=1,#ARGV-1,2 do redis.call('HINCRBY',KEYS[1],ARGV[i],ARGV[i+1]) end; if redis.call('GET',KEYS[2])==ARGV[#ARGV] then redis.call('DEL',KEYS[2]) end;return 1`,
      3,
      reservationKey,
      reservationKey +
        (reservationKey.startsWith("hamid:speech:") ? ":lock:" + id : ":lock"),
      reservationKey + ":request:" + id,
      ...args,
      id,
    ]);
  } else {
    const state = local(reservationKey);
    if (!state.pending.delete(id)) return;
    for (const [k, v] of Object.entries(changes))
      state.usage[k as keyof Usage] = (((state.usage[
        k as keyof Usage
      ] as number) || 0) + v) as never;
    if (state.lock === id) state.lock = undefined;
  }
}
export async function cachedAnswer(
  key: string,
  channel: "ai" | "speech" = "ai",
  ownerScope?: string,
): Promise<unknown> {
  requireStore();
  if (distributedBudgetConfigured()) {
    const result = await redis([
      "GET",
      `${scopeKey(channel, ownerScope)}:answer:${key}`,
    ]);
    if (result) {
      await redis(["HINCRBY", scopeKey(channel, ownerScope), "cached", 1]);
      return JSON.parse(result);
    }
  } else {
    const state = local(scopeKey(channel, ownerScope)),
      cached = state.cache.get(key);
    if (cached && cached.until > Date.now()) {
      state.usage.cached++;
      return cached.value;
    }
    state.cache.delete(key);
  }
  return null;
}
export async function saveAnswer(
  key: string,
  value: unknown,
  channel: "ai" | "speech" = "ai",
  ownerScope?: string,
) {
  if (distributedBudgetConfigured())
    await redis([
      "SET",
      `${scopeKey(channel, ownerScope)}:answer:${key}`,
      JSON.stringify(value),
      "EX",
      600,
    ]);
  else {
    const cache = local(scopeKey(channel, ownerScope)).cache;
    cache.set(key, { until: Date.now() + 600000, value });
    if (cache.size > 30) cache.delete(cache.keys().next().value!);
  }
}
