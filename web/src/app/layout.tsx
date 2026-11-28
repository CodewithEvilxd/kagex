import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SakugaToastHost } from "@/components/ui/sakuga-toast";
import { site } from "@/site.config";
import "@fontsource-variable/nunito";
import "@fontsource-variable/nunito/wght-italic.css";
import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/jetbrains-mono/wght-italic.css";
import "@fontsource/kalam/400.css";
import "@fontsource/kalam/700.css";
import "@fontsource/patrick-hand";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: site.title,
  description: site.description,
  applicationName: site.name,
  authors: [{ name: site.author, url: site.portfolio }],
  creator: site.author,
  publisher: site.author,
  category: "Developer Tools",
  alternates: { canonical: "/" },
  keywords: [
    "Kagex",
    "AI agent sandbox",
    "local sandbox for AI agents",
    "microVM",
    "disposable Linux VM",
    "code execution sandbox",
    "secure code execution",
    "MCP server",
    "Antigravity MCP",
    "Cursor MCP",
    "Claude Code MCP",
    "Codex MCP",
    "E2B alternative",
    "Apple Virtualization.framework",
    "Firecracker KVM",
    "Windows WSL2 sandbox",
    "Linux KVM sandbox",
    "macOS sandbox",
    "open source",
  ],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: site.name,
    title: site.title,
    description: site.description,
  },
  twitter: {
    card: "summary_large_image",
    title: site.title,
    description: site.description,
  },
  // set in Vercel once Google Search Console gives you a verification token
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION && {
    verification: { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION },
  }),
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body className="bg-bg text-fg antialiased">
        {children}
        <SakugaToastHost />
        <Analytics />
      </body>
    </html>
  );
}
