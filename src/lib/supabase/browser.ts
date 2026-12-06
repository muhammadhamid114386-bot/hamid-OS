"use client";
import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";
import { supabaseConfig } from "./config";
let client: ReturnType<typeof createBrowserClient<Database>> | undefined;
export function browserSupabase() {
  const config = supabaseConfig();
  if (!config) throw Error("Sign in is not available yet.");
  client ??= createBrowserClient<Database>(config.url, config.key);
  return client;
}
