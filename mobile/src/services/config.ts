export const apiUrl = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://hamid-os.vercel.app"
).replace(/\/$/, "");
export const publicUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const publicKey = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const isDesignPreview =
  __DEV__ && process.env.EXPO_PUBLIC_DESIGN_PREVIEW === "true";
if (!__DEV__ && !apiUrl.startsWith("https://"))
  throw Error("A release build requires an HTTPS backend.");
