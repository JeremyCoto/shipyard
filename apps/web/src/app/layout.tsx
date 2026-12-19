import type { Metadata, Viewport } from "next"
import type { ReactNode } from "react"
import { GeistMono } from "geist/font/mono"
import { GeistSans } from "geist/font/sans"
import { cookies } from "next/headers"
import { AppShell } from "@/components/layout/app-shell"
import { AppSidebar } from "@/components/layout/app-sidebar"
import { isSidebarCollapsed, SIDEBAR_COOKIE } from "@/components/layout/sidebar-state"
import { SkipLink } from "@/components/layout/skip-link"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { PALETTE } from "@/lib/palette"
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
  themeColor: PALETTE.bg,
  colorScheme: "dark",
}

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const collapsed = isSidebarCollapsed((await cookies()).get(SIDEBAR_COOKIE)?.value)
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <SkipLink />
        <TooltipProvider delayDuration={400}>
          <AppShell sidebar={<AppSidebar />} defaultCollapsed={collapsed}>
            {children}
          </AppShell>
        </TooltipProvider>
        <Toaster position="bottom-right" />
      </body>
    </html>
  )
}
