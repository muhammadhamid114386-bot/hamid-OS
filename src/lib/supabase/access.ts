import { cache } from "react";
import { serverSupabase } from "./server";
import { supabaseConfig } from "./config";
export class WorkspaceError extends Error {
  constructor(
    message: string,
    public status = 503,
    public code = "unavailable",
  ) {
    super(message);
  }
}
export type WorkspaceIdentity = {
  userId: string;
  workspaceId: string;
  displayName: string;
  workspaceName: string;
  email: string;
  role: "founder";
};
export const verifiedWorkspace = cache(async (): Promise<WorkspaceIdentity> => {
  if (!supabaseConfig())
    throw new WorkspaceError("Sign in is not available yet.");
  const client = await serverSupabase();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user)
    throw new WorkspaceError(
      "Your session has expired. Please sign in again.",
      401,
      "session",
    );
  const [profile, workspace] = await Promise.all([
    client
      .from("profiles")
      .select("id,display_name,timezone")
      .eq("id", user.id)
      .single(),
    client
      .from("workspaces")
      .select("id,name,owner_id")
      .eq("owner_id", user.id)
      .eq("type", "personal")
      .single(),
  ]);
  if (profile.error || workspace.error || !profile.data || !workspace.data)
    throw new WorkspaceError(
      "This account does not have access to a private workspace.",
      403,
      "membership",
    );
  // workspaces RLS requires a trusted, active owner membership; no client role grants access.
  return {
    userId: user.id,
    workspaceId: workspace.data.id,
    displayName: profile.data.display_name,
    workspaceName: workspace.data.name,
    email: user.email ?? "",
    role: "founder",
  };
});
