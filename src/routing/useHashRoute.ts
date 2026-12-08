import { useEffect, useState } from 'react'

/** ניתוב לפי hash (#/settings), כי GitHub Pages לא תומך בניתוב SPA (DESIGN §3). */
export type Route = 'home' | 'foods' | 'planners' | 'settings'

const ROUTES: Record<string, Route> = {
  '': 'home',
  '/': 'home',
  '/foods': 'foods',
  '/planners': 'planners',
  '/settings': 'settings',
}

export function parseHash(hash: string): Route {
  return ROUTES[hash.replace(/^#/, '')] ?? 'home'
}

export function routeHref(route: Route): string {
  return route === 'home' ? '#/' : `#/${route}`
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
