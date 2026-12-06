import { AuthForm } from "@/components/auth-form";
import { verifiedWorkspace } from "@/lib/supabase/access";
import { redirect } from "next/navigation";
export default async function Reset() {
  try {
    await verifiedWorkspace();
  } catch {
    redirect("/login?reason=recovery");
  }
  return <AuthForm mode="reset" />;
}
