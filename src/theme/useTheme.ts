import { useEffect, useState } from 'react'
import {
  applyTheme,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  type ThemePreference,
} from './theme'

const DARK_QUERY = '(prefers-color-scheme: dark)'

export function useTheme() {
  const [preference, setPreference] = useState<ThemePreference>(loadThemePreference)

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY)
    const update = () => applyTheme(resolveTheme(preference, media.matches))
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [preference])

  const choose = (pref: ThemePreference) => {
    saveThemePreference(pref)
    setPreference(pref)
  }

  return { preference, setPreference: choose }
}
