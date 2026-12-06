import type { Metadata } from "next";
import { Roboto } from "next/font/google";
import { WorkspaceProvider } from "@/components/provider";
import { Shell } from "@/components/shell";
import "./globals.css";
import "./reference.css";
const workspaceFont = Roboto({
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
          <Shell>{children}</Shell>
        </WorkspaceProvider>
      </body>
    </html>
  );
}
