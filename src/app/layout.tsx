import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";

import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SkipLink, mainContentId } from "@/components/layout/skip-link";

import { brandColour } from "./manifest";
import "./globals.css";

// Served from our own site: no request goes to a font company.
const inter = localFont({
  src: "./fonts/inter-latin.woff2",
  weight: "100 900",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: {
    default: "Year 8 Learning Adventure",
    template: "%s | Year 8 Learning Adventure",
  },
  description: "Curriculum-aligned learning for Year 8 students in England.",
  applicationName: "Year 8 Learning Adventure",
  appleWebApp: { capable: true, title: "Learning Adventure" },
};

export const viewport: Viewport = {
  themeColor: brandColour,
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-GB" className={`${inter.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <SkipLink />
        <SiteHeader />
        <main
          id={mainContentId}
          tabIndex={-1}
          className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-4 px-4 py-8 focus:outline-none"
        >
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
