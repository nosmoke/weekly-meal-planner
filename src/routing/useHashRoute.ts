import { useEffect, useState } from 'react'

/** ניתוב לפי hash (#/settings), כי GitHub Pages לא תומך בניתוב SPA (DESIGN §3). */
export type Route = 'home' | 'foods' | 'planners' | 'settings' | 'signins' | 'join'

const ROUTES: Record<string, Route> = {
  '': 'home',
  '/': 'home',
  '/foods': 'foods',
  // v1.11.0: הקיצור של פפריקה פותח את המאגר עם מסך הייבוא
  '/foods/paprika': 'foods',
  '/planners': 'planners',
  '/settings': 'settings',
  '/signins': 'signins',
}

const JOIN = /^#?\/join\/([A-Za-z0-9_-]{1,128})$/

/** מזהה הלוח מקישור הצטרפות (#/join/{plannerId}). */
export function parseJoinHash(hash: string): string | undefined {
  return JOIN.exec(hash)?.[1]
}

export function parseHash(hash: string): Route {
  if (parseJoinHash(hash)) return 'join'
  return ROUTES[hash.replace(/^#/, '')] ?? 'home'
}

export function routeHref(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`
}

/** ה-hash הנוכחי, מתעדכן בכל ניווט. */
export function useHash(): string {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}
