/** רקעים לבחירה (DESIGN §7.1). רקע חדש: תמונות ב-public/backgrounds/{id}/ ושורה כאן. */

export type BackgroundVariant = `${'portrait' | 'landscape'}-${'light' | 'dark'}`

export type Background = {
  id: string
  /** הגרסאות שקיימות בתיקייה. גרסה חסרה מוחלפת בקיימת הקרובה. */
  variants: readonly BackgroundVariant[]
}

export const BACKGROUNDS: readonly Background[] = [
  {
    id: 'vegetables',
    variants: ['portrait-light', 'portrait-dark', 'landscape-light', 'landscape-dark'],
  },
  {
    id: 'dogs',
    variants: ['portrait-light', 'portrait-dark', 'landscape-light', 'landscape-dark'],
  },
  {
    id: 'happy-vegetables',
    variants: ['portrait-light', 'portrait-dark', 'landscape-light', 'landscape-dark'],
  },
  {
    id: 'kitchen-tools',
    variants: ['portrait-light', 'portrait-dark', 'landscape-light', 'landscape-dark'],
  },
]

/** 'auto' (לפי הסגנון), 'none' או מזהה של רקע */
export type BackgroundPreference = string

export const NO_BACKGROUND = 'none'
/** v1.3.0: הרקע המומלץ לסגנון שנבחר (DESIGN §7.2) */
export const AUTO_BACKGROUND = 'auto'
export const DEFAULT_BACKGROUND: BackgroundPreference = AUTO_BACKGROUND

const STORAGE_KEY = 'background'
const ALL_VARIANTS: readonly BackgroundVariant[] = [
  'portrait-light',
  'portrait-dark',
  'landscape-light',
  'landscape-dark',
]

export function findBackground(pref: BackgroundPreference): Background | undefined {
  return BACKGROUNDS.find((b) => b.id === pref)
}

/** מזהה לא מוכר נחשב "ללא רקע". */
export function normalizeBackground(value: unknown): BackgroundPreference {
  if (value === undefined || value === null) return DEFAULT_BACKGROUND
  if (value === AUTO_BACKGROUND) return AUTO_BACKGROUND
  return typeof value === 'string' && findBackground(value) ? value : NO_BACKGROUND
}

/** הרקע שמוצג בפועל: "לפי הסגנון" הופך לרקע המומלץ לסגנון */
export function resolveBackground(
  pref: BackgroundPreference,
  recommended: BackgroundPreference,
): BackgroundPreference {
  return pref === AUTO_BACKGROUND ? recommended : pref
}

/**
 * הקובץ לכל גרסה. גרסה חסרה לוקחת קודם את אותו כיוון בתצוגה השנייה, ואחר כך כל
 * גרסה קיימת, כדי שהמסך יתאים קודם לצורה ורק אחר כך לצבע.
 */
export function backgroundFiles(
  background: Background,
): Record<BackgroundVariant, BackgroundVariant> {
  const pick = (variant: BackgroundVariant): BackgroundVariant => {
    if (background.variants.includes(variant)) return variant
    const orientation = variant.split('-')[0]
    return background.variants.find((v) => v.startsWith(orientation)) ?? background.variants[0]
  }
  return Object.fromEntries(ALL_VARIANTS.map((v) => [v, pick(v)])) as Record<
    BackgroundVariant,
    BackgroundVariant
  >
}

export function loadBackgroundPreference(): BackgroundPreference {
  try {
    return normalizeBackground(localStorage.getItem(STORAGE_KEY) ?? undefined)
  } catch {
    return DEFAULT_BACKGROUND
  }
}

export function saveBackgroundPreference(pref: BackgroundPreference): void {
  try {
    localStorage.setItem(STORAGE_KEY, pref)
  } catch {
    // localStorage לא זמין. הבחירה תחול רק עד רענון.
  }
}

/**
 * מגדיר את ארבע התמונות כמשתני CSS. ה-CSS בוחר אחת לפי כיוון המסך והתצוגה, והדפדפן
 * מוריד רק אותה.
 */
export function applyBackground(pref: BackgroundPreference): void {
  const root = document.documentElement
  const background = findBackground(pref)
  if (!background) {
    delete root.dataset.background
    for (const v of ALL_VARIANTS) root.style.removeProperty(`--bg-${v}`)
    return
  }
  const files = backgroundFiles(background)
  const base = `${import.meta.env.BASE_URL}backgrounds/${background.id}/`
  for (const v of ALL_VARIANTS)
    root.style.setProperty(`--bg-${v}`, `url('${base}${files[v]}.webp')`)
  root.dataset.background = background.id
}
