import { NextResponse } from "next/server";
import { verifiedWorkspace } from "@/lib/supabase/access";
import { privateHeaders } from "@/lib/supabase/headers";
import { androidRelease } from "@/lib/mobile-release";
import { workspaceFailure } from "../../workspace/route";

export async function GET() {
  try {
    await verifiedWorkspace();
    return NextResponse.json(
      { android: androidRelease },
      { headers: privateHeaders },
    );
  } catch (error) {
    return workspaceFailure(error);
  }
}
