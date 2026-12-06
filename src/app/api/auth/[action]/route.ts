import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { serverSupabase, privateHeaders } from "@/lib/supabase/server";
import { verifiedWorkspace } from "@/lib/supabase/access";
import { guard } from "@/lib/server-access";
import { supabaseConfig } from "@/lib/supabase/config";
export const dynamic = "force-dynamic";
const input = z.object({
  email: z.email().max(254).optional(),
  password: z.string().max(200).optional(),
});
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ action: string }> },
) {
  const denied = guard(req, 8, { private: false });
  if (denied) return denied;
  const headers = new Headers(privateHeaders);
  if (!supabaseConfig())
    return NextResponse.json(
      { error: "Sign in is being configured. Please try again shortly." },
      { status: 503, headers },
    );
  try {
    const { action } = await params;
    if (!["login", "logout", "recover", "reset"].includes(action))
      return NextResponse.json(
        { error: "Not found" },
        { status: 404, headers },
      );
    const client = await serverSupabase(headers);
    if (action === "logout") {
      const { error } = await client.auth.signOut({ scope: "local" });
      if (error) throw error;
      return NextResponse.json({ ok: true }, { headers });
    }
    const raw = await req.text();
    if (raw.length > 2000) throw Error("Invalid input");
    const { email, password } = input.parse(JSON.parse(raw));
    if (action === "login") {
      if (!email || !password) throw Error("Missing email or password");
      const { error } = await client.auth.signInWithPassword({
        email,
        password,
      });
      if (error)
        return NextResponse.json(
          { error: "The email or password could not be verified." },
          { status: 401, headers },
        );
      try {
        await verifiedWorkspace();
      } catch {
        await client.auth.signOut({ scope: "local" });
        return NextResponse.json(
          { error: "This account does not have access to HAMID OS." },
          { status: 403, headers },
        );
      }
    } else if (action === "recover") {
      if (!email) throw Error("Missing email");
      const origin = process.env.APP_ORIGIN ?? req.nextUrl.origin;
      await client.auth.resetPasswordForEmail(email, {
        redirectTo: `${origin}/auth/callback?next=/auth/reset`,
      });
      // The same reply is used for unknown emails and provider errors.
      return NextResponse.json(
        {
          ok: true,
          message:
            "If this email has access, a recovery link will arrive shortly. Check your inbox and spam folder.",
        },
        { headers },
      );
    } else {
      await verifiedWorkspace();
      if (!password || password.length < 12)
        return NextResponse.json(
          { error: "Use at least 12 characters for your new password." },
          { status: 422, headers },
        );
      const { error } = await client.auth.updateUser({ password });
      if (error) throw error;
    }
    return NextResponse.json({ ok: true }, { headers });
  } catch {
    return NextResponse.json(
      {
        error:
          "The request could not be completed. Check your connection and try again.",
      },
      { status: 400, headers },
    );
  }
}
