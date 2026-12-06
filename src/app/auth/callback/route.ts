import { NextRequest, NextResponse } from "next/server";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { safeReturnPath } from "@/lib/auth-path";
export async function GET(req: NextRequest) {
  const headers = new Headers(privateHeaders);
  const code = req.nextUrl.searchParams.get("code");
  if (code) {
    const client = await serverSupabase(headers);
    const { error } = await client.auth.exchangeCodeForSession(code);
    if (!error)
      return NextResponse.redirect(
        new URL(safeReturnPath(req.nextUrl.searchParams.get("next")), req.url),
        { headers },
      );
  }
  return NextResponse.redirect(new URL("/login?reason=recovery", req.url), {
    headers,
  });
}
