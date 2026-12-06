export function safeReturnPath(value: unknown, fallback = "/") {
  if (
    typeof value !== "string" ||
    value.length > 1000 ||
    !value.startsWith("/") ||
    /[\\\u0000-\u0020]/.test(value)
  )
    return fallback;
  try {
    const base = new URL("https://hamid.invalid"),
      target = new URL(value, base);
    if (
      target.origin !== base.origin ||
      target.pathname.startsWith("//") ||
      target.pathname === "/login"
    )
      return fallback;
    return target.pathname + target.search;
  } catch {
    return fallback;
  }
}
