import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { supabaseConfig } from "./config";
export { privateHeaders } from "./headers";
export async function serverSupabase(headers?: Headers) {
  const config = supabaseConfig();
  if (!config) throw Error("Sign in is not available yet.");
  const jar = await cookies();
  return createServerClient<Database>(config.url, config.key, {
    cookieOptions: {
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values, cacheHeaders) {
        try {
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Proxy performs cookie refresh for Server Components. */
        }
        if (headers)
          Object.entries(cacheHeaders).forEach(([key, value]) =>
            headers.set(key, value),
          );
      },
    },
  });
}
