import { NextRequest, NextResponse } from "next/server";
import { matches, token, sameOrigin } from "@/lib/server-access";
const attempts = new Map<string, { count: number; until: number }>();
export async function POST(req: NextRequest) {
  if (!sameOrigin(req))
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const now = Date.now();
  for (const [k, v] of attempts) if (v.until < now) attempts.delete(k);
  const key = req.headers.get("x-forwarded-for") ?? "local";
  const entry = attempts.get(key) ?? { count: 0, until: now + 60000 };
  attempts.set(key, entry);
  if (++entry.count > 5)
    return NextResponse.json(
      { error: "Too many attempts. Try again in a minute." },
      { status: 429 },
    );
  try {
    const body = await req.json();
    const secret = process.env.APP_ACCESS_PASSWORD;
    if (
      !secret ||
      typeof body.password !== "string" ||
      !matches(body.password, secret)
    )
      return NextResponse.json(
        { error: "Incorrect workspace password." },
        { status: 401 },
      );
    const res = NextResponse.json({ ok: true });
    res.cookies.set("hamid-access", token(secret), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 86400,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
