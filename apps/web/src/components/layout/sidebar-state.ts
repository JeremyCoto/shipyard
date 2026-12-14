/** The sidebar's open state lives in a cookie so the server renders it right the first time. */
export const SIDEBAR_COOKIE = "shipyard_sidebar"
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function isSidebarCollapsed(value: string | undefined): boolean {
  return value === "collapsed"
}

export function sidebarCookie(collapsed: boolean): string {
  const value = collapsed ? "collapsed" : "expanded"
  return `${SIDEBAR_COOKIE}=${value}; path=/; max-age=${String(ONE_YEAR_SECONDS)}; samesite=lax`
}
