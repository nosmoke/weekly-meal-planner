/**
 * שיתוף מפפריקה באייפון דרך קיצור (DESIGN §4.3, v1.11.0). Safari לא מאפשר לאתר
 * להופיע בתפריט השיתוף, ולכן קיצור של "קיצורים" מקבל את קובץ הייצוא, מקודד אותו
 * ל-Base64, מעתיק ללוח ופותח את הכתובת הזו. האפליקציה קוראת את הלוח בלחיצה.
 */

/** הכתובת שהקיצור פותח */
export const PAPRIKA_SHORTCUT_HASH = '#/foods/paprika'

/** הכתובת המלאה, כמו שהיא בדפדפן עכשיו, להעתקה לקיצור */
export function shortcutUrl(location: Pick<Location, 'origin' | 'pathname'>): string {
  return `${location.origin}${location.pathname}${PAPRIKA_SHORTCUT_HASH}`
}

export type DecodeResult =
  { ok: true; bytes: Uint8Array } | { ok: false; reason: 'empty' | 'invalid' | 'tooBig' }

/**
 * מפענח את מה שהקיצור העתיק: Base64, עם או בלי שורות חדשות (ברירת המחדל של
 * "קידוד Base64" היא שורה כל 76 תווים), ועם או בלי קידומת data:.
 */
export function decodeBase64File(text: string, maxBytes: number): DecodeResult {
  const clean = text
    .trim()
    .replace(/^data:[^,]*,/, '')
    .replace(/\s+/g, '')
  if (!clean) return { ok: false, reason: 'empty' }
  if (!/^[A-Za-z0-9+/_-]+={0,2}$/.test(clean)) return { ok: false, reason: 'invalid' }
  if (Math.floor((clean.length * 3) / 4) > maxBytes) return { ok: false, reason: 'tooBig' }
  try {
    const binary = atob(clean.replace(/-/g, '+').replace(/_/g, '/'))
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return { ok: true, bytes }
  } catch {
    return { ok: false, reason: 'invalid' }
  }
}
