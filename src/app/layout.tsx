import "@fontsource-variable/instrument-sans";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/toast";
import { themeScript } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: { default: "DataPulse: find what is wrong with your spreadsheet, then see what it says", template: "%s | DataPulse" },
  description: "Open a CSV, find duplicates, blanks and mixed formats, fix them, and explore the results. Files never leave your browser.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f6f3" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1613" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // The theme script sets data-theme before React starts, so the two differ on purpose.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a href="#main" className="sr-only z-50 bg-ink px-4 py-3 text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
