import "react-native-url-polyfill/auto";
import "./native-crypto";
import { createClient } from "@supabase/supabase-js";
import { secureSession, AUTH_STORAGE_KEY } from "./secure-session";
import { publicUrl, publicKey } from "./config";
export const configured = !!publicUrl && !!publicKey;
export const supabase = createClient(
  publicUrl || "https://unconfigured.supabase.co",
  publicKey || "unconfigured",
  {
    auth: {
      storage: secureSession,
      storageKey: AUTH_STORAGE_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      flowType: "pkce",
    },
  },
);
