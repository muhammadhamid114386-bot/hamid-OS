import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import { WorkspaceProvider } from "@/components/provider";
import { Shell } from "@/components/shell";
import { WeatherProvider } from "@/components/weather-provider";
import { AssistantProvider } from "@/components/assistant-provider";
import { BriefingProvider } from "@/components/briefing-provider";
import { SpeechProvider } from "@/components/speech-provider";
import "./globals.css";
import "./reference.css";
import "./phase02.css";
import "./weather-scenes.css";
import "./dashboard-polish.css";
import "./voice-dock.css";
import "./overview-layout.css";
const workspaceFont = Manrope({
  subsets: ["latin"],
  variable: "--font-workspace",
  display: "swap",
});
export const metadata: Metadata = {
  title: "HAMID OS — A calm command center",
  description:
    "A calm command center for ambitious work. Your tasks, projects, focus, and next chapter.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={workspaceFont.variable}>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        <WorkspaceProvider>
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
      </body>
    </html>
  );
}
