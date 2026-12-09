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

/** התצוגה של כל סגנון כשהבחירה היא "לפי הסגנון" (v2.1.0) */
export const STYLE_THEME: Record<StylePreference, 'light' | 'dark'> = {
  classic: 'dark',
  pop: 'light',
  night: 'dark',
  pastel: 'light',
}

/** שלושה צבעים לתצוגה המקדימה של כל סגנון בהגדרות */
export const STYLE_SWATCHES: Record<StylePreference, readonly string[]> = {
  classic: ['#2f7d4f', '#f7f5f0', '#e2ddd3'],
  pop: ['#FFD43B', '#FF6FB5', '#111111'],
  night: ['#C8F04A', '#17191E', '#9DB2FF'],
  pastel: ['#6C5CE7', '#FFE8C7', '#D9F5E4'],
}

const STORAGE_KEY = 'style'
const LAYOUT_KEY = 'layout'

/**
 * פריסה (DESIGN §7.3, v1.5.0): "style" היא הפריסה של הסגנון שנבחר, ו-"standard" היא
 * הפריסה הרגילה (של הקלאסי) בכל סגנון.
 */
export const LAYOUTS = ['style', 'standard'] as const
export type LayoutPreference = (typeof LAYOUTS)[number]
export const DEFAULT_LAYOUT: LayoutPreference = 'style'

/** הפריסה שבפועל: הסגנון שהפריסה שלו מוצגת */
export function effectiveLayout(style: StylePreference, layout: LayoutPreference): StylePreference {
  return layout === 'standard' ? 'classic' : style
}

export function isLayoutPreference(value: unknown): value is LayoutPreference {
  return typeof value === 'string' && (LAYOUTS as readonly string[]).includes(value)
}

export function loadLayoutPreference(): LayoutPreference {
  try {
    const stored = localStorage.getItem(LAYOUT_KEY)
    return isLayoutPreference(stored) ? stored : DEFAULT_LAYOUT
  } catch {
    return DEFAULT_LAYOUT
  }
}

export function saveLayoutPreference(pref: LayoutPreference): void {
  try {
    if (pref === DEFAULT_LAYOUT) localStorage.removeItem(LAYOUT_KEY)
    else localStorage.setItem(LAYOUT_KEY, pref)
  } catch {
    // localStorage לא זמין
  }
}

export function applyLayout(layout: StylePreference): void {
  document.documentElement.dataset.layout = layout
}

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
