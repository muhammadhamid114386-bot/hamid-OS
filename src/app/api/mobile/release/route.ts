import { NextRequest, NextResponse } from "next/server";
import { verifiedWorkspace } from "@/lib/supabase/access";
import { privateHeaders } from "@/lib/supabase/headers";
import { androidRelease } from "@/lib/mobile-release";
import { workspaceFailure } from "../../workspace/route";
import {
  announceMobileRelease,
  latestMobileRelease,
  releaseAnnouncementSchema,
} from "@/lib/mobile-push";
import { guard } from "@/lib/server-access";
export const maxDuration = 60;

export async function GET() {
  try {
    const identity = await verifiedWorkspace();
    const release = await latestMobileRelease(identity.workspaceId);
    const android =
      release.android?.kind === "android" &&
      release.android.build >= androidRelease.build
        ? release.android
        : androidRelease;
    return NextResponse.json(
      { android, announcement: release.announcement },
      { headers: privateHeaders },
    );
  } catch (error) {
    return workspaceFailure(error);
  }
}
export async function POST(req: NextRequest) {
  const denied = guard(req, 10, { private: false });
  if (denied) return denied;
  try {
    const identity = await verifiedWorkspace();
    const raw = await req.text();
    if (raw.length > 2000)
      return NextResponse.json(
        { error: "Invalid release." },
        { status: 422, headers: privateHeaders },
      );
    const input = releaseAnnouncementSchema.parse(JSON.parse(raw));
    return NextResponse.json(await announceMobileRelease(identity, input), {
      headers: privateHeaders,
    });
  } catch (error) {
    return workspaceFailure(error);
  }
}
