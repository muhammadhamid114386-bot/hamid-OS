import type { Metadata } from "next";
import { Manrope } from "next/font/google";
import "./globals.css";
import "./reference.css";
import "./phase02.css";
import "./weather-scenes.css";
import "./dashboard-polish.css";
import "./voice-dock.css";
import "./overview-layout.css";
import "./auth.css";
import "./intelligence.css";
import "./business.css";
import "./product-motion.css";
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
        {children}
      </body>
    </html>
  );
}
