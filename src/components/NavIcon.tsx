import type { NavRoute } from './nav'

/** אייקוני התפריט, לפי עיצובי הייחוס (DESIGN §7.3, v1.5.1). בכל הסגנונות */
const PATHS: Record<NavRoute | 'signins', React.ReactNode> = {
  home: (
    <>
      <rect x="3" y="4" width="18" height="17" rx="2" />
      <path d="M3 9h18M8 2v4M16 2v4" />
    </>
  ),
  foods: (
    <>
      <path d="M12 7c-3-3-8-1-8 4 0 5 4 10 8 10s8-5 8-10c0-5-5-7-8-4z" />
      <path d="M12 7c0-2 1-4 3-5" />
    </>
  ),
  planners: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  signins: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  settings: (
    <>
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </>
  ),
}

export function NavIcon({ route }: { route: NavRoute | 'signins' }) {
  return (
    <span className="nav-icon" aria-hidden="true">
      <svg
        className="nav-svg"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {PATHS[route]}
      </svg>
    </span>
  )
}

/** v2.6.0: התנתקות, באותו סגנון ובאותו גודל של שאר הסמלים בסרגל */
export function SignOutIcon() {
  return (
    <span className="nav-icon" aria-hidden="true">
      <svg
        className="nav-svg"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
        <path d="M9 16l-4-4 4-4M5 12h10" />
      </svg>
    </span>
  )
}
