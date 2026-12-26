import type { FoodWithId } from '../data/foods'
import {
  coverSlots,
  type Category,
  type MealItem,
  type MealSlot,
  type MealType,
} from '../data/types'
import { daysBetween, type ISODate } from '../week/dates'
import { isAvailable, type AvailableMeat } from '../meat/meat'

/**
 * חיפוש חכם בהוספת מאכל לארוחה (DESIGN §5.7, v1.9.0). הכול טהור: אותו קלט נותן
 * תמיד את אותה רשימה, ולכן אפשר לבדוק את זה בבדיקות יחידה.
 */

const FINALS: Record<string, string> = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }

/** אותיות קטנות, בלי ניקוד וסימנים, אותיות סופיות כרגילות ורווח אחד */
export function normalizeText(text: string): string {
  return text
    .toLocaleLowerCase('he')
    .replace(/[֑-ׇ]/g, '')
    .replace(/[ךםןףץ]/g, (c) => FINALS[c])
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** כתיב חסר: בלי ו' ו-י' שאינן בתחילת מילה, ובלי אותיות כפולות (חביתה ~ חבתה) */
export function skeleton(text: string): string {
  return normalizeText(text)
    .split(' ')
    .map(
      (w) =>
        w[0] +
        w
          .slice(1)
          .replace(/[וי]/g, '')
          .replace(/(.)\1+/g, '$1'),
    )
    .join(' ')
}

/** מילים נרדפות ושמות כלליים: חיפוש במילה מוצא גם את אלה */
export const SYNONYMS: Record<string, string[]> = {
  עוף: ['פרגית', 'חזה', 'שניצל', 'כרעיים', 'שוקיים', 'כנפיים'],
  בשר: ['בקר', 'קציצות', 'המבורגר', 'סטייק', 'צלי', 'אנטריקוט', 'כבש', 'טלה'],
  דג: ['דגים', 'סלמון', 'טונה', 'אמנון', 'מושט', 'דניס', 'לברק', 'בורי'],
  פסטה: ['ספגטי', 'מקרוני', 'פנה', 'לזניה', 'אטריות', 'נודלס'],
  ביצה: ['ביצים', 'חביתה', 'שקשוקה'],
  סלט: ['ירקות', 'חסה'],
  תפוח: ['תפוחי אדמה', 'פירה', 'צ׳יפס'],
  מרק: ['ציר'],
  גבינה: ['קוטג׳', 'לבנה', 'צפתית', 'בולגרית', 'מוצרלה'],
  לחם: ['פיתה', 'לחמניה', 'טוסט', 'בגט'],
  קטניות: ['עדשים', 'חומוס', 'שעועית', 'אפונה'],
}

/** מרחק עריכה (כולל החלפת שתי אותיות סמוכות), עם עצירה מוקדמת מעל max */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  )
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
      rowMin = Math.min(rowMin, d[i][j])
    }
    if (rowMin > max) return max + 1
  }
  return d[a.length][b.length]
}

/** כמה טוב השם מתאים לחיפוש. 0: לא מתאים. ככל שגבוה יותר, טוב יותר */
export function matchScore(name: string, search: string): number {
  const term = normalizeText(search)
  if (!term) return 1
  const full = normalizeText(name)
  if (full === term) return 100
  if (full.startsWith(term)) return 90
  const words = full.split(' ')
  if (words.some((w) => w.startsWith(term))) return 80
  if (full.includes(term)) return 70
  const termSkeleton = skeleton(term)
  const nameSkeleton = skeleton(full)
  if (termSkeleton.length >= 2 && nameSkeleton.includes(termSkeleton)) return 60
  for (const [key, list] of Object.entries(SYNONYMS)) {
    const group = [key, ...list].map(normalizeText)
    if (group.some((g) => g === term || (term.length >= 3 && g.startsWith(term)))) {
      if (group.some((g) => full.includes(g))) return 50
    }
  }
  // שגיאות הקלדה: אות אחת למילה קצרה, שתיים לארוכה, מול כל מילה (או תחילתה)
  if (term.length >= 3) {
    const max = term.length >= 6 ? 2 : 1
    for (const w of words) {
      const candidates = [w, w.slice(0, term.length)]
      if (candidates.some((c) => editDistance(c, term, max) <= max)) return 40
    }
  }
  return 0
}

/**
 * מה עוד חסר בארוחה: המשבצות בתבנית שאף פריט לא מכסה, לפי הסדר. כל פריט מכסה
 * משבצת אחת שהקטגוריה שלו מתאימה לה (כמו בהמלצות, DESIGN §5.2).
 */
export function neededCategories(
  template: MealSlot[],
  items: Pick<MealItem, 'categories'>[],
): Category[] {
  const covered = new Set<number>()
  for (const item of items) coverSlots(template, item.categories, covered)
  const out: Category[] = []
  template.forEach((slot, i) => {
    if (covered.has(i)) return
    for (const c of slot.categories) if (!out.includes(c)) out.push(c)
  })
  return out
}

export type SearchInput = {
  foods: FoodWithId[]
  mealType: MealType
  search: string
  /** מאכלים שכבר בארוחה */
  excludeIds: string[]
  /** מה שעוד חסר בארוחה, לפי התבנית (איזון הארוחה) */
  needed: Category[]
  /** צ'יפ שנבחר: רק מאכלים מהסוג הזה */
  category?: Category
  /** מתי כל מאכל הוגש (מההיסטוריה), לבחירת מה שלא אכלו מזמן */
  usage?: Map<string, ISODate[]>
  date: ISODate
  limit?: number
  /** v2.21.0: הבשר שזמין השבוע. בשר אחר מוצג רק כשמחפשים אותו, ובסוף */
  availableMeat?: AvailableMeat
}

export type Suggestion = {
  food: FoodWithId
  /** לפני כמה ימים הוגש, או undefined אם לא בשבועיים האחרונים */
  daysAgo?: number
}

/**
 * ההצעות לחיפוש. בלי טקסט: מאכלים שמתאימים לארוחה ולמה שחסר בה, קודם מה שלא אכלו
 * מזמן. עם טקסט: לפי ההתאמה לשם, ואחר כך אותם שיקולים.
 */
export function searchFoods(input: SearchInput): Suggestion[] {
  const { foods, mealType, needed, usage, date } = input
  const typed = normalizeText(input.search).length > 0
  const lastServed = (id: string) => {
    const past = (usage?.get(id) ?? []).filter((d) => d < date).sort()
    return past.length > 0 ? daysBetween(past[past.length - 1], date) : undefined
  }
  const scored = foods.flatMap((food) => {
    if (food.archived || input.excludeIds.includes(food.id)) return []
    if (input.category && !food.categories.includes(input.category)) return []
    const match = matchScore(food.name, input.search)
    if (match === 0) return []
    const fits = food.mealTypes.includes(mealType)
    // בלי טקסט מציעים רק מה שמתאים לארוחה
    if (!typed && !fits) return []
    const available = isAvailable(food, input.availableMeat)
    if (!typed && !available) return []
    const neededIndex = food.categories.reduce(
      (best, c) => (needed.includes(c) ? Math.min(best, needed.indexOf(c)) : best),
      Infinity,
    )
    const daysAgo = lastServed(food.id)
    const score =
      (available ? 0 : -2000) +
      match * 10 +
      (fits ? 40 : 0) +
      (neededIndex < Infinity ? 30 - neededIndex : 0) +
      (food.favorite ? 8 : 0) +
      // לא הוגש בשבועיים: הכי גבוה. הוגש אתמול: הכי נמוך
      (daysAgo === undefined ? 15 : Math.min(daysAgo, 14))
    return [{ food, daysAgo, score }]
  })
  return scored
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'he'))
    .slice(0, input.limit ?? 8)
    .map(({ food, daysAgo }) => ({ food, daysAgo }))
}

/** מה הוגש לאחרונה, מהחדש לישן, לצ'יפים של "אחרונים" */
export function recentFoods(
  foods: FoodWithId[],
  usage: Map<string, ISODate[]> | undefined,
  date: ISODate,
  excludeIds: string[],
  limit = 6,
): FoodWithId[] {
  if (!usage) return []
  const byId = new Map(foods.map((f) => [f.id, f]))
  return [...usage.entries()]
    .flatMap(([id, dates]) => {
      const past = dates.filter((d) => d < date).sort()
      const food = byId.get(id)
      return food && !food.archived && !excludeIds.includes(id) && past.length > 0
        ? [{ food, last: past[past.length - 1] }]
        : []
    })
    .sort((a, b) => b.last.localeCompare(a.last) || a.food.name.localeCompare(b.food.name, 'he'))
    .slice(0, limit)
    .map((r) => r.food)
}

/** אייקון לכל סוג מאכל, לתוצאות */
export const CATEGORY_ICONS: Record<Category, string> = {
  protein: '🍗',
  carb: '🍚',
  vegetable: '🥗',
  fruit: '🍎',
  dairy: '🧀',
  fat: '🫒',
  sauce: '🥫',
  other: '🍽️',
}
