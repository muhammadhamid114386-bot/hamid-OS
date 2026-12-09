import type { WorkspaceData } from "@hamid/domain";

export function assertCurrentRecord(
  incoming: { id: string; updatedAt?: string },
  current: { id: string; updatedAt?: string } | undefined,
  label: string,
) {
  if (
    current
      ? current.updatedAt !== incoming.updatedAt
      : incoming.updatedAt !== undefined
  ) {
    throw Error(
      `${label} changed on another device. Reopen it and review the latest version before saving.`,
    );
  }
}
export function assertCurrentSnapshot(
  incoming: WorkspaceData,
  current: WorkspaceData,
) {
  if (
    !incoming.identity ||
    !current.identity ||
    incoming.identity.userId !== current.identity.userId ||
    incoming.identity.workspaceId !== current.identity.workspaceId ||
    incoming.revision !== current.revision
  ) {
    throw Error(
      "Your workspace changed. Refresh and review this change before saving.",
    );
  }
}
