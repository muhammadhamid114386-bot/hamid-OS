import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { nativeRequest } from "./native-auth";
const requests = new Map<string, { count: number; until: number }>();
export function token(password: string) {
  return createHmac("sha256", password)
    .update("hamid-os-private-workspace-v1")
    .digest("hex");
}
export function matches(a: string, b: string) {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
export function sameOrigin(req: NextRequest) {
  try {
    const origin = new URL(req.headers.get("origin") ?? "");
    return (
      origin.host === req.headers.get("host") &&
      ["http:", "https:"].includes(origin.protocol)
    );
  } catch {
    return false;
  }
}
export function guard(
  req: NextRequest,
  limit = 15,
  options: { private?: boolean } = {},
) {
  const privateAccess = options.private !== false;
  const password = process.env.APP_ACCESS_PASSWORD;
  if (privateAccess && !password && process.env.NODE_ENV === "production")
    return NextResponse.json(
      {
        error:
          "Set APP_ACCESS_PASSWORD on the server to enable live integrations in production.",
      },
      { status: 503 },
    );
  if (
    privateAccess &&
    password &&
    !matches(req.cookies.get("hamid-access")?.value ?? "", token(password))
  )
    return NextResponse.json(
      { error: "Unlock the private integrations in Settings.", locked: true },
      { status: 401 },
    );
  if (req.method === "POST" && !sameOrigin(req) && !nativeRequest(req.headers))
    return NextResponse.json(
      { error: "This request origin is not allowed." },
      { status: 403 },
    );
  const now = Date.now();
  for (const [key, value] of requests)
    if (value.until < now) requests.delete(key);
  const id =
    req.nextUrl.pathname +
    ":" +
    (req.headers.get("x-forwarded-for")?.split(",")[0] ?? "local");
  let bucket = requests.get(id);
  if (!bucket) {
    bucket = { count: 0, until: now + 60000 };
    requests.set(id, bucket);
  }
  if (++bucket.count > limit)
    return NextResponse.json(
      { error: "Please wait a minute before trying again." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  return null;
}
