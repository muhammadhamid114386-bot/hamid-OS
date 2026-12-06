import { createHash } from "node:crypto";
import { dateKey } from "./domain";
import { redis, distributedBudgetConfigured } from "./ai-budget";
export function voiceLimits() {
  return {
    requests: Math.max(
      0,
      Math.min(
        100,
        Number(process.env.ELEVENLABS_DAILY_REQUEST_LIMIT ?? 40) || 0,
      ),
    ),
    characters: Math.max(
      0,
      Math.min(
        100000,
        Number(process.env.ELEVENLABS_DAILY_CHARACTER_LIMIT ?? 2000) || 0,
      ),
    ),
  };
}
type Memory = {
  requests: number;
  characters: number;
  reservations: Map<string, { characters: number; done: boolean }>;
};
const memory = new Map<string, Memory>();
function state(key: string) {
  let value = memory.get(key);
  if (!value) {
    value = { requests: 0, characters: 0, reservations: new Map() };
    memory.set(key, value);
    if (memory.size > 20) memory.delete(memory.keys().next().value!);
  }
  return value;
}
export async function reserveVoice(
  id: string,
  characters: number,
  scope?: string,
) {
  if (!Number.isInteger(characters) || characters < 1 || characters > 1200)
    throw Error("Invalid voice length.");
  if (process.env.NODE_ENV === "production" && !distributedBudgetConfigured())
    throw Error(
      "Voice is disabled until the persistent budget service is configured.",
    );
  const limits = voiceLimits(),
    key = `hamid:elevenlabs:${createHash("sha256")
      .update(scope ?? process.env.APP_ACCESS_PASSWORD ?? "local-development")
      .digest("hex")
      .slice(0, 16)}:${dateKey()}`;
  if (distributedBudgetConfigured()) {
    const result = await redis([
      "EVAL",
      `if redis.call('EXISTS',KEYS[2])==1 then return 'duplicate' end;local n=tonumber(redis.call('HGET',KEYS[1],'requests') or '0');local c=tonumber(redis.call('HGET',KEYS[1],'characters') or '0');if n>=tonumber(ARGV[1]) or c+tonumber(ARGV[3])>tonumber(ARGV[2]) then return 'budget' end;redis.call('HINCRBY',KEYS[1],'requests',1);redis.call('HINCRBY',KEYS[1],'characters',ARGV[3]);redis.call('EXPIRE',KEYS[1],172800);redis.call('SET',KEYS[2],'pending','EX',172800);return 'ok'`,
      2,
      key,
      key + ":request:" + id,
      limits.requests,
      limits.characters,
      characters,
    ]);
    if (result !== "ok")
      throw Error(
        result === "budget"
          ? "Your daily ElevenLabs voice allowance has been reached. Browser voice is still available."
          : "This voice request was already received. Please retry with a new request.",
      );
  } else {
    const s = state(key);
    if (s.reservations.has(id))
      throw Error("This voice request was already received.");
    if (
      s.requests >= limits.requests ||
      s.characters + characters > limits.characters
    )
      throw Error(
        "Your daily ElevenLabs voice allowance has been reached. Browser voice is still available.",
      );
    s.requests++;
    s.characters += characters;
    s.reservations.set(id, { characters, done: false });
  }
  return key;
}
export async function settleVoice(
  key: string,
  id: string,
  reserved: number,
  actual: number | undefined,
  failed: boolean,
) {
  // No provider usage means the reservation remains charged conservatively.
  const delta =
    actual === undefined ? 0 : Math.max(0, Math.ceil(actual)) - reserved;
  if (distributedBudgetConfigured())
    await redis([
      "EVAL",
      `if redis.call('GET',KEYS[2])~='pending' then return 0 end;redis.call('SET',KEYS[2],'done','EX',172800);redis.call('HINCRBY',KEYS[1],'characters',ARGV[1]);redis.call('HINCRBY',KEYS[1],'failed',ARGV[2]);redis.call('HINCRBY',KEYS[1],'unreported',ARGV[3]);return 1`,
      2,
      key,
      key + ":request:" + id,
      delta,
      failed ? 1 : 0,
      actual === undefined ? 1 : 0,
    ]);
  else {
    const s = state(key),
      r = s.reservations.get(id);
    if (!r || r.done) return;
    r.done = true;
    s.characters += delta;
  }
}
