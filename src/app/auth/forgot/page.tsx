import { AuthForm } from "@/components/auth-form";
import { supabaseConfig } from "@/lib/supabase/config";
export default function Forgot() {
  return <AuthForm mode="recover" configured={!!supabaseConfig()} />;
}
