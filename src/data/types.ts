/**
 * טיפוסים לכל מודל הנתונים ב-Firestore (DESIGN §4), כולל שדות של גרסאות עתידיות.
 * שדות עתידיים הם אופציונליים, כדי שגרסאות מתקדמות יוסיפו שדות בלי להעביר נתונים.
 */
import type { Timestamp } from 'firebase/firestore'
import type { StoredThemePreference } from '../theme/theme'

/** v2.13.0: 'requester' (מבקש): רואה הכול, ויכול רק לבקש מאכלים לשבוע (DESIGN §6) */
export type Role = 'owner' | 'editor' | 'requester' | 'viewer'

/** תפקיד שאפשר להזמין אליו או לשנות אליו חבר */
export type MemberRole = Exclude<Role, 'owner'>

/** מי עורך תפריטים, מאכלים והגדרות */
export function canEditRole(role: Role): boolean {
  return role === 'owner' || role === 'editor'
}

/** v2.13.0: מי יכול לבקש מאכלים לשבוע */
export function canRequestRole(role: Role): boolean {
  return role !== 'viewer'
}

export const CATEGORIES = [
  'protein',
  'carb',
  'vegetable',
  'fruit',
  'dairy',
  'fat',
  'sauce',
  'other',
] as const
export type Category = (typeof CATEGORIES)[number]

export const MEAL_TYPES = [
  'breakfast',
  'morningSnack',
  'lunch',
  'afternoonSnack',
  'dinner',
] as const
export type MealType = (typeof MEAL_TYPES)[number]
export const SNACK_MEAL_TYPES: readonly MealType[] = ['morningSnack', 'afternoonSnack']

export type WeekDay = 0 | 1 | 2 | 3 | 4 | 5 | 6

/**
 * v2.19.0: איזה חלבון ההמלצה שמה במשבצת: רק בשר, או רק חלבון שאינו בשר. חסר: כל חלבון
 * (DESIGN §5.1)
 */
export type ProteinKind = 'meat' | 'nonMeat'
export const PROTEIN_KINDS: readonly ProteinKind[] = ['meat', 'nonMeat']

/** v2.20.0: פחמימה קטנה או גדולה: במאכל, ובמשבצת של תבנית הארוחה (DESIGN §5.1) */
export type CarbSize = 'small' | 'large'
export const CARB_SIZES: readonly CarbSize[] = ['small', 'large']

/**
 * משבצת בתבנית ארוחה: אחת מהקטגוריות האלה (DESIGN §5.1). v2.19.0: `protein` רק כשיש
 * בה 'protein', וקובע רק מה ההמלצה בוחרת. כל חלבון שמוסיפים ידנית ממלא את המשבצת.
 * v2.20.0: `carb` אותו דבר, רק כשיש בה 'carb'.
 */
export type MealSlot = { categories: Category[]; protein?: ProteinKind; carb?: CarbSize }

/**
 * v2.19.0: מאכל (או שאריות שלו) מתאים למשבצת: לפי הקטגוריות, ובחלבון גם לפי הבשר.
 * v2.20.0: בפחמימה גם לפי הגודל. פחמימה בלי גודל מתאימה רק למשבצת של כל פחמימה.
 */
export function fitsSlot(
  slot: MealSlot,
  categories: readonly string[],
  kind: Pick<Food, 'meat' | 'carbSize'> | undefined,
): boolean {
  return categories.some(
    (c) =>
      (slot.categories as readonly string[]).includes(c) &&
      (c !== 'protein' || !slot.protein || (slot.protein === 'meat') === Boolean(kind?.meat)) &&
      (c !== 'carb' || !slot.carb || slot.carb === kind?.carbSize),
  )
}

/**
 * v2.17.2: מסמן את המשבצות שפריט מכסה (DESIGN §5.1). מאכל עם כמה סוגים מכסה משבצת
 * אחת לכל סוג שלו: לכל סוג, המשבצת הפנויה הראשונה שיש בה את הסוג הזה. לכן פשטידה
 * של חלבון ופחמימה ממלאת גם את משבצת החלבון וגם את משבצת הפחמימה.
 */
export function coverSlots(
  template: readonly MealSlot[],
  categories: readonly string[],
  covered: Set<number>,
): void {
  for (const category of categories) {
    const slot = template.findIndex(
      (s, i) => !covered.has(i) && (s.categories as readonly string[]).includes(category),
    )
    if (slot >= 0) covered.add(slot)
  }
}

/**
 * v2.24.0: מסמן את המשבצות שכל הפריטים מכסים. מנה שפוצלה בין סועדים (`MealItem.dinerIds`)
 * היא כמה מאכלים באותה משבצת: מאכל לסועדים אחרים מאותו סוג לא תופס משבצת נוספת (DESIGN §5.18)
 */
export function coverItems(
  template: readonly MealSlot[],
  items: readonly Pick<MealItem, 'categories' | 'dinerIds'>[],
  covered: Set<number>,
): void {
  items.forEach((item, index) => {
    const ids = item.dinerIds
    const shared = (category: Category) =>
      ids !== undefined &&
      items
        .slice(0, index)
        .some(
          (o) =>
            o.dinerIds !== undefined &&
            o.categories.includes(category) &&
            !o.dinerIds.some((id) => ids.includes(id)),
        )
    coverSlots(
      template,
      item.categories.filter((c) => !shared(c)),
      covered,
    )
  })
}

/**
 * תבנית לכל סוג ארוחה. נשמר כרשימת מפות ולא כרשימה של רשימות, כי Firestore
 * לא שומר מערך בתוך מערך.
 */
export type MealTemplates = Partial<Record<MealType, MealSlot[]>>

/** v2.22.0: כמה זמן יש להכין ארוחה: מעט, רגיל או הרבה (DESIGN §5.5) */
export const TIME_LEVELS = ['little', 'normal', 'lots'] as const
export type TimeLevel = (typeof TIME_LEVELS)[number]
/** "יום-ארוחה", למשל '0-dinner' = ראשון בערב. מפה שטוחה, בשביל מגבלת הביטויים בכללים */
/** ארוחה ביום מסוים בשבוע: '0-dinner' = ראשון בערב */
export type WeekMeal = `${WeekDay}-${MealType}`
export type MealTimes = Partial<Record<WeekMeal, TimeLevel>>

export type PlannerSettings = {
  weekStartDay: WeekDay
  /** עד v2.9: ארוחות ביניים כן או לא. מ-v2.10 נשמר לפי `shownMeals`, בשביל גרסאות ישנות */
  snacksEnabled: boolean
  /** v2.10.0: אילו ארוחות מוצגות בלוח, 1 עד 5, לפי הסדר ביום. חסר = לפי `snacksEnabled` (DESIGN §4.2) */
  shownMeals?: MealType[]
  /** v2.4.0: לא בשימוש. נשאר בכללים רק בשביל לוחות שכבר שמרו אותו */
  kosherSeparation?: boolean
  /** v1.4.0: לא מוצג יותר בהגדרות. נשאר רק לגיבוי ללוחות ישנים שאין להם mealDiners */
  defaultDiners: number
  /** v1.2.0: מספר סועדים ברירת מחדל לכל ארוחה. מ-v1.4.0 נשמר לכל הארוחות */
  mealDiners?: Partial<Record<MealType, number>>
  /**
   * v2.24.0: רשימת הסועדים, עד 30 (DESIGN §5.17). `mealDiners` נשאר מספר הסועדים הכולל
   * בכל ארוחה, גם עם סועדים בלי שם
   */
  diners?: Diner[]
  mealTemplates?: MealTemplates
  /** v2.20.0: סוגי ארוחה בלי תנור. מ-v2.25.0 נקרא רק כשאין `noOvenSlots`, ונמחק בשמירת ההגדרות */
  noOvenMeals?: MealType[]
  /** v2.25.0: ארוחות מסוימות בשבוע בלי תנור, למשל '2-dinner' = שלישי בערב (DESIGN §5.14) */
  noOvenSlots?: WeekMeal[]
  /** v2.22.0: כמה זמן יש לכל ארוחה בכל יום בשבוע: '0-dinner' = ראשון בערב. חסר: רגיל (DESIGN §5.5) */
  mealTimes?: MealTimes
  /** v1.7.0: ימים שלמים עם מעט זמן. מ-v2.22.0 נקרא רק כשאין `mealTimes`, ונמחק בשמירת ההגדרות */
  quickDays?: WeekDay[]
  /** v1.7.0: עד כמה דקות מכינים מאכל בארוחה עם מעט זמן. ברירת מחדל: 30 */
  quickMaxMinutes?: number
  /** v2.22.0: עד כמה דקות מכינים מאכל בארוחה עם זמן רגיל. ברירת מחדל: 60 */
  normalMaxMinutes?: number
  /** v1.10.0: לא בשימוש מ-v1.10.1. נשאר בכללים רק בשביל לוחות שכבר שמרו אותו */
  dayCooks?: Partial<Record<`${WeekDay}`, string>>
  /** v1.10.1: מי מבשל בדרך כלל בכל ארוחה, לפי יום בשבוע ('0' = ראשון) -> סוג ארוחה -> uid (DESIGN §5.8) */
  mealCooks?: Partial<Record<`${WeekDay}`, Partial<Record<MealType, string>>>>
  /** v2.5.0: מבשלים בלי חשבון, לפי מזהה (DESIGN §5.8) */
  guestCooks?: Record<string, GuestCook>
  /** v2.23.0: מגבלות משותפות לכמה מאכלים, לפי מזהה (DESIGN §5.16) */
  weekLimits?: Record<string, WeekLimit>
}

/** v2.23.0: כל המאכלים האלה יחד עד `max` פעמים בשבוע, למשל "ביצה": חביתה ושקשוקה */
export type WeekLimit = { name: string; max: number; foods: string[] }

/** v2.5.0: מבשל בלי חשבון. `uid`: החשבון שחובר אליו, אם חובר */
export type GuestCook = { name: string; uid?: string }

/**
 * v2.24.0: סועד בשם (DESIGN §5.17). `meals`: הארוחות שהוא אוכל בהן בדרך כלל, לברירת המחדל
 * של כל ארוחה. המזהה קבוע, ומופיע ב-`Food.likedBy` וב-`MealEntry.dinerIds`
 */
export type Diner = { id: string; name: string; meals: MealType[] }

/**
 * כמה סועדים בדרך כלל בארוחה הזו. v2.24.0: בלוח עם רשימת סועדים, לא פחות ממי שמסומן
 * לארוחה, ו-0 כשאף אחד לא אוכל בה בדרך כלל
 */
export function dinersFor(settings: PlannerSettings, mealType: MealType): number {
  const count = settings.mealDiners?.[mealType]
  if (!settings.diners?.length) return count ?? settings.defaultDiners
  return Math.max(count ?? 0, settings.diners.filter((d) => d.meals.includes(mealType)).length)
}

/**
 * הארוחות שמוצגות בלוח, לפי הסדר ביום. v2.10.0: כל צירוף של 1 עד 5 ארוחות
 * (`shownMeals`). לוח שעוד לא שמר בחירה: בוקר, צהריים וערב, ועם ארוחות ביניים כל החמש.
 */
export function visibleMealTypes(
  settings: Pick<PlannerSettings, 'snacksEnabled' | 'shownMeals'>,
): MealType[] {
  const chosen = settings.shownMeals
  if (chosen && chosen.some((m) => MEAL_TYPES.includes(m))) {
    return MEAL_TYPES.filter((m) => chosen.includes(m))
  }
  return MEAL_TYPES.filter((m) => settings.snacksEnabled || !SNACK_MEAL_TYPES.includes(m))
}

/** users/{uid} */
export type UserProfile = {
  displayName: string
  email: string
  photoURL?: string
  defaultPlannerId: string
  /** background: מזהה רקע או 'none' (DESIGN §7.1). בלי ערך: הבחירה שבמכשיר */
  preferences: {
    theme: StoredThemePreference
    background?: string
    style?: string
    layout?: string
    /** v1.8.0: תזכורות ביומן (DESIGN §5.6) */
    reminders?: ReminderPreferences
    /** v2.0.0: התראות בטלפון ובמייל (DESIGN §5.9) */
    notifications?: NotificationPreferences
  }
  createdAt: Timestamp
}

/** planners/{plannerId} */
export type Planner = {
  name: string
  ownerId: string
  members: Record<string, Role>
  /** אותם מזהים כמו המפתחות של members, לשאילתת "הלוחות שלי" (array-contains). */
  memberIds: string[]
  memberInfo: Record<string, { displayName: string; email: string }>
  settings: PlannerSettings
  createdAt: Timestamp
  updatedAt: Timestamp
}

export type PlannerWithId = Planner & { id: string }

/** planners/{plannerId}/invites/{email}. מזהה המסמך הוא המייל באותיות קטנות. */
export type Invite = {
  plannerName: string
  email: string
  role: MemberRole
  invitedBy: string
  invitedByName: string
  status: 'pending' | 'accepted'
  createdAt: Timestamp
  updatedAt: Timestamp
}

/** v1.4.0: איפה המתכון של מאכל (DESIGN §4.3) */
export type RecipeSource = {
  kind: 'book' | 'app' | 'link' | 'note'
  /** שם הספר או האפליקציה */
  title?: string
  /** עמוד בספר, טקסט חופשי (למשל "12–13") */
  page?: string
  /** קישור למתכון, http או https */
  url?: string
  note?: string
}

/** planners/{plannerId}/foods/{foodId} */
export type Food = {
  name: string
  categories: Category[]
  mealTypes: MealType[]
  /** v2.4.0: לא בשימוש. נשאר בכללים רק בשביל מאכלים שכבר שמרו אותו */
  kosherType?: 'meat' | 'dairy' | 'parve'
  tags?: string[]
  favorite?: boolean
  archived?: boolean
  /** v1.1: כמה מנות יוצאות מהכנה אחת. מנות שנשארות הן שאריות ליומיים הבאים (DESIGN §5.4) */
  yieldServings?: number
  /** v2.8.0: כמה ימים השאריות טובות (0–7, 0: רק באותו יום). חסר: יומיים (DESIGN §5.4) */
  keepsDays?: number
  /** v2.8.0: ברוטב: המאכלים שהוא הולך איתם (מזהים, עד 30) (DESIGN §5.11) */
  pairsWith?: string[]
  /**
   * v2.15.0: שדרוגים: מאכלים שאפשר להוסיף למנה בחלק מהארוחות שלה, למשל טורטיה לשיפודים
   * (מזהים, עד 30) (DESIGN §5.13)
   */
  upgrades?: string[]
  /**
   * v2.16.0: רק כשדרוג למנה, ולא מוצע לבד בשום ארוחה. אז `mealTypes` ריק (DESIGN §5.13)
   */
  upgradeOnly?: true
  /** v2.19.0: חלבון שהוא בשר (עוף, בקר...). רק במאכל מסוג חלבון. חסר: חלבון שאינו בשר (DESIGN §5.1) */
  meat?: true
  /** v2.20.0: פחמימה קטנה או גדולה. רק במאכל מסוג פחמימה. חסר: לא צוין (DESIGN §5.1) */
  carbSize?: CarbSize
  /** v2.20.0: מכינים רק בימים האלה (0 = ראשון), 1 עד 6 ימים. חסר: בכל יום (DESIGN §5.14) */
  allowedDays?: WeekDay[]
  /**
   * v2.20.0: לאילו ארוחות מכינים את המאכל, מתוך `mealTypes`. בשאר הארוחות שלו רק שאריות,
   * למשל סלט שמכינים לערב ואוכלים גם בצהריים. חסר: לכל הארוחות שלו (DESIGN §5.14)
   */
  prepMeals?: MealType[]
  /** v2.23.0: עד כמה פעמים בשבוע מכינים אותו, בלי שאריות (1–20). חסר: בלי הגבלה (DESIGN §5.16) */
  maxPerWeek?: number
  /** v1.7.0: זמני הכנה ותנור (DESIGN §5.5) */
  prep?: {
    activeMinutes?: number
    cookMinutes?: number
    oven?: { tempC: number; minutes: number }
    advance?: { kind: 'thaw' | 'soak' | 'marinate' | 'other'; hoursBefore: number }
  }
  /** v1.10.0: מי מחברי הלוח יודע להכין (uid). ריק או חסר: כל אחד */
  cooks?: string[]
  /** v2.24.0: מי מהסועדים אוהב לאכול (מזהים, עד 30). ריק או חסר: כולם (DESIGN §5.17) */
  likedBy?: string[]
  /** v1.4: איפה המתכון */
  recipe?: RecipeSource
  /** v1.4: מקור חיצוני, למשל פפריקה */
  external?: { source: 'paprika'; id: string; url?: string }
  createdAt: Timestamp
  updatedAt: Timestamp
  updatedBy: string
}

export type MealItem = {
  foodId?: string
  name: string
  categories: Category[]
  servings?: number
  /** v1.1: הפריט הוא שאריות מהכנה בתאריך הזה (DESIGN §5.4) */
  leftoverFrom?: string
  /**
   * v2.24.0: מנה שפוצלה: המאכל הזה רק לסועדים האלה, ולאחרים יש מאכל אחר מאותו סוג
   * (DESIGN §5.18). חסר: לכל הסועדים בארוחה
   */
  dinerIds?: string[]
  /** v2.24.0: במנה שפוצלה: כמה סועדים בלי שם אוכלים את המאכל הזה */
  guests?: number
}

export type MealEntry = {
  items: MealItem[]
  /** כמה סועדים, כולל סועדים בלי שם */
  diners: number
  /**
   * v2.24.0: מי מהסועדים שברשימה אוכל (DESIGN §5.17). חסר: ארוחה שנשמרה לפני שהייתה
   * רשימה, וידוע רק המספר. מה שמעבר לרשימה ב-`diners`: סועדים בלי שם
   */
  dinerIds?: string[]
  note?: string
  source: 'manual' | 'recommended'
  /** v1.7: שעת הגשה רצויה, "HH:MM" */
  serveTime?: string
  /** v1.2.0: ארוחה לא רלוונטית (לא אוכלים בבית). בלי פריטים, ולא מקבלת המלצה */
  skipped?: true
  /** v1.10.0: מי מבשל (uid), או 'any' = לא משנה. חסר: לפי settings.mealCooks */
  cook?: string
  /** v2.20.0: הארוחה הזו בלי תנור, או כן עם תנור. חסר: לפי settings.noOvenSlots (DESIGN §5.14) */
  noOven?: boolean
  /** v2.22.0: כמה זמן יש להכין את הארוחה הזו. חסר: לפי היום והגדרות הלוח (DESIGN §5.5) */
  time?: TimeLevel
}

/** planners/{plannerId}/days/{YYYY-MM-DD} */
export type Day = {
  date: string
  meals: Partial<Record<MealType, MealEntry>>
  /** v1.7.0: מעט זמן בכל הארוחות של היום. ארוחה יכולה לקבוע אחרת (`MealEntry.time`) */
  quick?: true
  /**
   * v2.7.0: יום נעול. אי אפשר לשנות את הארוחות עד שפותחים.
   * v2.18.0: false: יום משבוע שעבר שפתחו במפורש. בלי ערך: נעול רק אם השבוע עבר (§5.10)
   */
  locked?: boolean
  updatedAt: Timestamp
  updatedBy: string
}

/**
 * v2.13.0: planners/{plannerId}/requests/{requestId}: בקשה למאכל מהמאגר לשבוע (DESIGN §4.9).
 * נפרדת מההמלצה: אחד מבקש, ומי שבונה את התפריט רואה את הבקשות ומתחשב בהן.
 */
export type FoodRequest = {
  foodId: string
  /** תחילת השבוע (לפי weekStartDay) כשנוצרה הבקשה. לשאילתה לפי שבוע */
  week: string
  /** יום רצוי בתוך השבוע. חסר: מתי שנוח */
  date?: string
  /** ארוחה רצויה. חסר: כל ארוחה שהמאכל מתאים לה */
  mealType?: MealType
  requestedBy: string
  createdAt: Timestamp
}

export type FoodRequestWithId = FoodRequest & { id: string }

/**
 * v2.21.0: planners/{plannerId}/weeks/{YYYY-MM-DD}: מה שנקבע לשבוע שלם (DESIGN §4.10).
 * המזהה הוא תחילת השבוע. בלי מסמך: כל הבשר זמין
 */
export type Week = {
  week: string
  /** מזהי מנות הבשר שזמינות השבוע. ריק: שבוע בלי בשר */
  meatFoodIds: string[]
  updatedAt: Timestamp
  updatedBy: string
}

export const DEFAULT_SETTINGS: PlannerSettings = {
  weekStartDay: 0,
  snacksEnabled: false,
  defaultDiners: 2,
}

export const LIMITS = {
  guestCookNameMax: 40,
  guestCooksMax: 30,
  weekLimitNameMax: 40,
  weekLimitsMax: 20,
  weekLimitFoodsMax: 50,
  plannerNameMax: 60,
  dinersMin: 1,
  dinersMax: 30,
  dinerNameMax: 40,
} as const

/** v1.8.0: כמה דקות לפני תחילת ההכנה מגיעה ההתראה, ומתי מזכירים בערב הכנה מוקדמת ללילה או לבוקר */
export type ReminderPreferences = {
  leadMinutes: number
  eveningTime: string
  /** v2.3.0: כמה דקות לוקחת ארוחה שלאף מאכל בה לא צוין זמן הכנה. בלי ערך: 30 */
  defaultPrepMinutes?: number
}

/**
 * v2.0.0: התראות מהשרת (DESIGN §5.9). כל ערוץ בנפרד. timeZone: אזור הזמן של
 * המכשיר שבו נשמרה ההגדרה, כי התאריכים והשעות בתפריט הם מקומיים.
 */
export type NotificationPreferences = {
  push: boolean
  email: boolean
  /** "עוד לא תכננת את השבוע הבא", בערב שלפני תחילת השבוע */
  weekPlan?: boolean
  timeZone: string
}
