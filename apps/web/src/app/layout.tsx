import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import { SiteFooter } from "@/components/layout/site-footer"
import { SiteHeader } from "@/components/layout/site-header"
import { SkipLink } from "@/components/layout/skip-link"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { env } from "@/server/env"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL(env.NEXT_PUBLIC_SITE_URL),
  title: { default: "Shipyard — AI Software Factory", template: "%s · Shipyard" },
  description: "Issues in. Reviewed pull requests out. Humans on the judgment calls.",
  applicationName: "Shipyard",
  openGraph: { type: "website", siteName: "Shipyard" },
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = {
  themeColor: "#0a0d14",
  colorScheme: "dark",
}

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SkipLink />
        <TooltipProvider delayDuration={200}>
          <SiteHeader />
          {/* At least a screen tall, so the footer never sits in view while content streams in. */}
          <main id="main" tabIndex={-1} className="min-h-dvh flex-1 outline-none">
            {children}
          </main>
          <SiteFooter />
        </TooltipProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  )
}
