import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { developmentDemo, supabaseConfig } from "@/lib/supabase/config";
import { privateHeaders } from "@/lib/supabase/headers";
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  if (developmentDemo()) return response;
  const config = supabaseConfig(),
    pathname = request.nextUrl.pathname;
  const publicPage = pathname === "/login" || pathname.startsWith("/auth/");
  const publicApi =
    pathname.startsWith("/api/weather") || pathname.startsWith("/api/auth/");
  // Native API clients use a verified bearer session in each route, not a browser cookie refresh.
  if (pathname.startsWith("/api/") && request.headers.has("authorization"))
    return NextResponse.next({ request, headers: privateHeaders });
  if (!config) {
    if (!publicPage && !pathname.startsWith("/api/"))
      return NextResponse.redirect(new URL("/login", request.url));
    return response;
  }
  const client = createServerClient(config.url, config.key, {
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(values, cacheHeaders) {
        values.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        values.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(cacheHeaders).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });
  const { data } = await client.auth.getClaims();
  if (
    !data?.claims &&
    !publicPage &&
    !publicApi &&
    !pathname.startsWith("/api/")
  ) {
    const url = new URL("/login", request.url);
    url.searchParams.set("next", pathname + request.nextUrl.search);
    const redirect = NextResponse.redirect(url);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    Object.entries(privateHeaders).forEach(([key, value]) =>
      redirect.headers.set(key, value),
    );
    return redirect;
  }
  if (!publicApi)
    Object.entries(privateHeaders).forEach(([key, value]) =>
      response.headers.set(key, value),
    );
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|images/|brand/|icon.png|favicon.ico|robots.txt).*)",
  ],
};
