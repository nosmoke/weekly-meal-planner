import type { SeedFood } from './exchange'

/** מאגר התחלתי שמועתק לכל לוח חדש (DESIGN §4.3). כל לוח עורך את העותק שלו. */
export const SEED_FOODS: SeedFood[] = [
  { name: 'חזה עוף', categories: ['protein'], mealTypes: ['lunch', 'dinner'] },
  { name: 'שניצל', categories: ['protein'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'כרעיים עוף בתנור',
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'קציצות בקר',
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'בשר טחון ברוטב',
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
  },
  { name: 'שוקיים', categories: ['protein'], mealTypes: ['lunch'] },
  {
    name: 'סלמון בתנור',
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'פילה אמנון',
    categories: ['protein'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'טונה',
    categories: ['protein'],
    mealTypes: ['breakfast', 'lunch', 'dinner'],
  },
  {
    name: 'ביצה קשה',
    categories: ['protein'],
    mealTypes: ['breakfast', 'dinner'],
  },
  {
    name: 'חביתה',
    categories: ['protein'],
    mealTypes: ['breakfast', 'dinner'],
  },
  {
    name: 'שקשוקה',
    categories: ['protein'],
    mealTypes: ['breakfast', 'dinner'],
  },
  { name: 'עדשים', categories: ['protein'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'חומוס',
    categories: ['protein'],
    mealTypes: ['breakfast', 'lunch', 'dinner'],
  },
  { name: 'טופו', categories: ['protein'], mealTypes: ['lunch', 'dinner'] },
  { name: 'שעועית לבנה ברוטב', categories: ['protein'], mealTypes: ['lunch'] },
  { name: 'פלאפל', categories: ['protein'], mealTypes: ['lunch'] },
  {
    name: 'יוגורט',
    categories: ['dairy'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack'],
  },
  { name: "קוטג'", categories: ['dairy'], mealTypes: ['breakfast', 'dinner'] },
  {
    name: 'גבינה לבנה',
    categories: ['dairy'],
    mealTypes: ['breakfast', 'dinner'],
  },
  {
    name: 'גבינה צהובה',
    categories: ['dairy'],
    mealTypes: ['breakfast', 'dinner'],
  },
  { name: 'לבנה', categories: ['dairy'], mealTypes: ['breakfast', 'dinner'] },
  {
    name: 'בולגרית',
    categories: ['dairy'],
    mealTypes: ['breakfast', 'dinner'],
  },
  { name: 'אורז', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  { name: 'פסטה', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  { name: 'קוסקוס', categories: ['carb'], mealTypes: ['lunch'] },
  { name: 'פתיתים', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  { name: 'בורגול', categories: ['carb'], mealTypes: ['lunch'] },
  { name: 'קינואה', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'תפוחי אדמה אפויים',
    categories: ['carb'],
    mealTypes: ['lunch', 'dinner'],
  },
  { name: 'פירה', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  { name: 'בטטה אפויה', categories: ['carb'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'לחם מלא',
    categories: ['carb'],
    mealTypes: ['breakfast', 'dinner'],
  },
  {
    name: 'פיתה',
    categories: ['carb'],
    mealTypes: ['breakfast', 'lunch', 'dinner'],
  },
  { name: 'לחמניה', categories: ['carb'], mealTypes: ['breakfast', 'dinner'] },
  { name: 'שיבולת שועל', categories: ['carb'], mealTypes: ['breakfast'] },
  {
    name: 'גרנולה',
    categories: ['carb'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack'],
  },
  {
    name: 'פירות יבשים',
    categories: ['fruit'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  {
    name: 'סלט ירקות',
    categories: ['vegetable'],
    mealTypes: ['breakfast', 'lunch', 'dinner'],
  },
  {
    name: 'מלפפון',
    categories: ['vegetable'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack', 'dinner'],
  },
  {
    name: 'עגבנייה',
    categories: ['vegetable'],
    mealTypes: ['breakfast', 'dinner'],
  },
  {
    name: 'גזר',
    categories: ['vegetable'],
    mealTypes: ['morningSnack', 'lunch', 'afternoonSnack', 'dinner'],
  },
  {
    name: 'ברוקולי מאודה',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'שעועית ירוקה',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'ירקות קלויים בתנור',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'סלט כרוב',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'קישואים מוקפצים',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'מרק ירקות',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  { name: 'חסה', categories: ['vegetable'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'פלפל',
    categories: ['vegetable'],
    mealTypes: ['breakfast', 'morningSnack', 'lunch', 'afternoonSnack', 'dinner'],
  },
  {
    name: 'חצילים קלויים',
    categories: ['vegetable'],
    mealTypes: ['lunch', 'dinner'],
  },
  {
    name: 'תפוח',
    categories: ['fruit'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack'],
  },
  {
    name: 'בננה',
    categories: ['fruit'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack'],
  },
  {
    name: 'תפוז',
    categories: ['fruit'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  {
    name: 'ענבים',
    categories: ['fruit'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  {
    name: 'אבטיח',
    categories: ['fruit'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  {
    name: 'פירות יער',
    categories: ['fruit'],
    mealTypes: ['breakfast', 'morningSnack', 'afternoonSnack'],
  },
  { name: 'אבוקדו', categories: ['fat'], mealTypes: ['breakfast', 'dinner'] },
  { name: 'טחינה', categories: ['fat'], mealTypes: ['lunch', 'dinner'] },
  {
    name: 'אגוזים',
    categories: ['fat'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  {
    name: 'שקדים',
    categories: ['fat'],
    mealTypes: ['morningSnack', 'afternoonSnack'],
  },
  { name: 'זיתים', categories: ['fat'], mealTypes: ['breakfast', 'dinner'] },
]
