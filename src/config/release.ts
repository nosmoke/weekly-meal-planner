import { REPO_URL } from './credits'

export const APP_VERSION: string = __APP_VERSION__

/** קישור לדף ה-release של הגרסה, או לרשימת הגרסאות בפיתוח מקומי. */
export function releaseUrl(version: string): string {
  if (!/^\d+\.\d+\.\d+/.test(version)) return `${REPO_URL}/releases`
  return `${REPO_URL}/releases/tag/v${version}`
}
