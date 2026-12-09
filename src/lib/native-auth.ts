// A bearer request never falls back to a browser cookie. Verification still happens at Supabase.
export function bearerToken(value: string | null): string | null {
  if (!value || value.length > 8192) return null;
  return (
    /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/i.exec(
      value,
    )?.[1] ?? null
  );
}
export function nativeRequest(headers: Pick<Headers, "get">): boolean {
  return (
    headers.get("origin") === null &&
    bearerToken(headers.get("authorization")) !== null
  );
}
