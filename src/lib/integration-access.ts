import { NextRequest, NextResponse } from "next/server";
import { guard } from "./server-access";
import { developmentDemo } from "./supabase/config";
import {
  verifiedWorkspace,
  WorkspaceError,
  type WorkspaceIdentity,
} from "./supabase/access";
import { privateHeaders } from "./supabase/headers";
export async function integrationAccess(
  req: NextRequest,
  limit: number,
): Promise<{
  denied: NextResponse | null;
  identity?: WorkspaceIdentity;
  scope?: string;
}> {
  if (developmentDemo()) return { denied: guard(req, limit) };
  const denied = guard(req, limit, { private: false });
  if (denied) return { denied };
  try {
    const identity = await verifiedWorkspace();
    return {
      denied: null,
      identity,
      scope: `${identity.userId}:${identity.workspaceId}`,
    };
  } catch (error) {
    const e =
      error instanceof WorkspaceError
        ? error
        : new WorkspaceError(
            "Sign in to use this integration.",
            401,
            "session",
          );
    return {
      denied: NextResponse.json(
        { error: e.message, code: e.code },
        { status: e.status, headers: privateHeaders },
      ),
    };
  }
}
