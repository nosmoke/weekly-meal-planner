import { STYLE_THEME, type StylePreference } from './styles'

/**
 * בחירת תצוגה בהירה או כהה (DESIGN §7). מ-v2.1.0 "לפי הסגנון" (`style`) במקום "לפי
 * המכשיר": לכל סגנון יש תצוגה משלו (פופ ופסטל בהירים, לילה וקלאסי כהים).
 */
export type ThemePreference = 'style' | 'light' | 'dark'
/** מה שאולי שמור בפרופיל או במכשיר: גם 'system' מלפני v2.1.0, שנקרא כ-'style' */
export type StoredThemePreference = ThemePreference | 'system'
export type ResolvedTheme = 'light' | 'dark'

export const DEFAULT_THEME: ThemePreference = 'style'
export const THEME_PREFERENCES: readonly ThemePreference[] = ['style', 'light', 'dark']

const STORAGE_KEY = 'theme'

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'style' || value === 'light' || value === 'dark'
}

/** ערך שמור (גם ישן) לבחירה של היום. ערך לא מוכר: ברירת המחדל */
export function normalizeTheme(value: unknown): ThemePreference {
  return isThemePreference(value) ? value : DEFAULT_THEME
}

export function resolveTheme(pref: ThemePreference, style: StylePreference): ResolvedTheme {
  return pref === 'style' ? STYLE_THEME[style] : pref
}

export function loadThemePreference(): ThemePreference {
  try {
    return normalizeTheme(localStorage.getItem(STORAGE_KEY))
  } catch {
    return DEFAULT_THEME
  }
}

export function saveThemePreference(pref: ThemePreference): void {
  try {
    if (pref === DEFAULT_THEME) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    // localStorage לא זמין (למשל גלישה פרטית). הבחירה תחול רק עד רענון.
  }
}

export function applyTheme(theme: ResolvedTheme): void {
  document.documentElement.dataset.theme = theme
}
