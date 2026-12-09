/**
 * סגנונות עיצוב (DESIGN §7.2, v1.3.0). כל סגנון הוא סט של משתני CSS (צבעים, גופן,
 * פינות, מסגרות וצללים), עם גרסה בהירה וגרסה כהה. הבחירה נפרדת מבהיר/כהה ומהרקע.
 */
export const STYLES = ['classic', 'pop', 'night', 'pastel'] as const
export type StylePreference = (typeof STYLES)[number]

export const DEFAULT_STYLE: StylePreference = 'classic'

/** הרקע שמתאים לכל סגנון, כשהרקע הוא "לפי הסגנון" */
export const RECOMMENDED_BACKGROUND: Record<StylePreference, string> = {
  classic: 'vegetables',
  pop: 'none',
  night: 'none',
  pastel: 'happy-vegetables',
}

/** שלושה צבעים לתצוגה המקדימה של כל סגנון בהגדרות */
export const STYLE_SWATCHES: Record<StylePreference, readonly string[]> = {
  classic: ['#2f7d4f', '#f7f5f0', '#e2ddd3'],
  pop: ['#FFD43B', '#FF6FB5', '#111111'],
  night: ['#C8F04A', '#17191E', '#9DB2FF'],
  pastel: ['#6C5CE7', '#FFE8C7', '#D9F5E4'],
}

const STORAGE_KEY = 'style'

export function isStylePreference(value: unknown): value is StylePreference {
  return typeof value === 'string' && (STYLES as readonly string[]).includes(value)
}

export function loadStylePreference(): StylePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return isStylePreference(stored) ? stored : DEFAULT_STYLE
  } catch {
    return DEFAULT_STYLE
  }
}

export function saveStylePreference(pref: StylePreference): void {
  try {
    if (pref === DEFAULT_STYLE) localStorage.removeItem(STORAGE_KEY)
    else localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    // localStorage לא זמין. הבחירה תחול רק עד רענון.
  }
}

export function applyStyle(pref: StylePreference): void {
  document.documentElement.dataset.style = pref
}
