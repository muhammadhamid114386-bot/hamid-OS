import { AuthForm } from "@/components/auth-form";
import { supabaseConfig } from "@/lib/supabase/config";
export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reason?: string }>;
}) {
  const p = await searchParams;
  return (
    <AuthForm
      next={p.next}
      configured={!!supabaseConfig()}
      initialMessage={
        p.reason === "recovery"
          ? "This recovery link could not be verified. Request a fresh link."
          : p.reason === "access"
            ? "Please sign in with your founder account to continue."
            : ""
      }
    />
  );
}
