import { useEffect, useState } from 'react'
import type { StylePreference } from './styles'
import {
  applyTheme,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  type ThemePreference,
} from './theme'

/** התצוגה הבהירה או הכהה. "לפי הסגנון" תלויה בסגנון שנבחר (v2.1.0) */
export function useTheme(style: StylePreference) {
  const [preference, setPreference] = useState<ThemePreference>(loadThemePreference)

  useEffect(() => {
    applyTheme(resolveTheme(preference, style))
  }, [preference, style])

  const choose = (pref: ThemePreference) => {
    saveThemePreference(pref)
    setPreference(pref)
  }

  return { preference, setPreference: choose }
}
