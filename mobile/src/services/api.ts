import { supabase } from "./supabase";
import { apiUrl } from "./config";
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}
export async function apiResponse(
  path: string,
  init: RequestInit = {},
  providedToken?: string,
) {
  if (!path.startsWith("/api/")) throw new ApiError("Untrusted API path.", 400);
  const token =
    providedToken ??
    (await supabase.auth.getSession()).data.session?.access_token;
  if (!token)
    throw new ApiError(
      "Your session has expired. Sign in again.",
      401,
      "session",
    );
  const headers = new Headers(init.headers);
  headers.set("Authorization", "Bearer " + token);
  headers.set("Accept", "application/json");
  if (init.body && typeof init.body === "string")
    headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(apiUrl + path, {
      ...init,
      headers,
      signal: init.signal ?? AbortSignal.timeout(45000),
    });
  } catch {
    throw new ApiError(
      "Connection unavailable. Your personal drafts stay on this device.",
      0,
      "network",
    );
  }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new ApiError(
      error.error ?? "The request could not be completed.",
      response.status,
      error.code,
    );
  }
  return response;
}
export async function api<T>(
  path: string,
  body?: unknown,
  token?: string,
): Promise<T> {
  return (
    await apiResponse(
      path,
      {
        method: body === undefined ? "GET" : "POST",
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      },
      token,
    )
  ).json();
}
