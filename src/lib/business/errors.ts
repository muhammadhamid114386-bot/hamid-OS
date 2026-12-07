import { databaseError } from "../supabase/workspace";
import { WorkspaceError } from "../supabase/access";
export function businessDatabaseError(error: {
  code?: string;
  message: string;
}): never {
  if (
    ["22023", "23514", "23503"].includes(error.code ?? "") &&
    /^(Only |Choose |Enter |Check |Invalid |Source |Allocation |Allocations |Release |Payment |Confirm |Refund |A reversal |Duplicate |Use |Invoice exceeds |Expired quote |Record |Sender or client |Project is |Source quote |Credit |Explicit |Change |Attachment |Upload |File |Paid expense |Confirmed payment |Issued |Commercial |Private file |Inactive )/.test(
      error.message,
    ) &&
    error.message.length <= 220 &&
    !/constraint|syntax|column|relation|violates|SQL|function|table "/i.test(
      error.message,
    )
  )
    throw new WorkspaceError(error.message, 422, "validation");
  if (error.code === "23505")
    throw new WorkspaceError(
      "A record with this email, reference or identifier already exists. Review it before creating another.",
      422,
      "validation",
    );
  return databaseError(error);
}
