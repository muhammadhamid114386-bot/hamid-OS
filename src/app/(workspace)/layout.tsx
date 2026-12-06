import { redirect } from "next/navigation";
import { WorkspaceProvider } from "@/components/provider";
import { Shell } from "@/components/shell";
import { WeatherProvider } from "@/components/weather-provider";
import { AssistantProvider } from "@/components/assistant-provider";
import { BriefingProvider } from "@/components/briefing-provider";
import { SpeechProvider } from "@/components/speech-provider";
import { developmentDemo } from "@/lib/supabase/config";
import { verifiedWorkspace } from "@/lib/supabase/access";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const demo = developmentDemo();
  let identity;
  if (!demo) {
    try {
      identity = await verifiedWorkspace();
    } catch {
      redirect("/login?reason=access");
    }
  }
  return (
    <WorkspaceProvider mode={demo ? "demo" : "cloud"} identity={identity}>
      <WeatherProvider>
        <BriefingProvider>
          <AssistantProvider>
            <SpeechProvider>
              <Shell>{children}</Shell>
            </SpeechProvider>
          </AssistantProvider>
        </BriefingProvider>
      </WeatherProvider>
    </WorkspaceProvider>
  );
}
