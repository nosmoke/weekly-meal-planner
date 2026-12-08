# מסמך תכנון: מתכנן ארוחות שבועי

> סטטוס: טיוטה לאישור · עודכן: 2026-12-08
>
> המסמך הזה הוא מקור האמת לתכנון. כל שינוי מהותי בארכיטקטורה, במודל הנתונים או בכללי האבטחה מתעדכן כאן באותו PR של הקוד.

## 1. מטרה

אפליקציית ווב בעברית שעוזרת לתכנן ארוחות לשבוע: מכירה מאכלים לפי קטגוריות, ממליצה על תפריט לכל ארוחה, שומרת את התפריטים ואת ההיסטוריה שלהם, ומאפשרת לשתף את התכנון עם אחרים בהרשאת צפייה או עריכה.

### דרישות

| # | דרישה | איפה במסמך |
|---|-------|------------|
| R1 | התחברות עם חשבון Google (Firebase Authentication) | §3, §6 |
| R2 | כל המידע נשמר ב-Firebase (Firestore) | §4 |
| R3 | מאגר מאכלים לפי קטגוריות (חלבון, פחמימה, ירק וכו׳) | §4.3, §7 |
| R4 | המלצה על תפריט לארוחות בוקר, צהריים וערב | §5 |
| R5 | שמירת התפריט והיסטוריית תפריטים | §4.4 |
| R6 | הזנה ועריכה ידנית של תפריטים | §4.4, §8 |
| R7 | שיתוף חשבון תפריטים בהרשאת צפייה או עריכה | §4.2, §6 |
| R8 | בחירת היום שבו מתחיל השבוע | §4.2, §4.4 |
| R9 | קוד מנוהל ב-GitHub, האתר רץ על GitHub Pages | §3, §9 |
| R10 | כל גרסה מופצת עם מספר גרסה, טאג ו-release notes, וקישור אליהם בתחתית העמוד עם קרדיט | §10 |

### מחוץ להיקף (בגרסה הראשונה)

רשימת קניות, ערכים תזונתיים וקלוריות, מתכונים מלאים, אפליקציית מובייל נייטיב, המלצות מבוססות AI. אפשר להוסיף אותם בהמשך (ראו מפת הדרכים). חיבור לפפריקה (Paprika Recipe Manager) מתוכנן כשלב 8 במפת הדרכים, אחרי שהאפליקציה עצמה שלמה. בשביל זה כל מאכל יכול לשמור מזהה חיצוני (`external: { source: 'paprika', id, url }`).

## 2. מושגים

- **משתמש (User)**: אדם שמתחבר עם Google.
- **לוח תכנון (Planner)**: "חשבון התפריטים" המשותף. מכיל מאגר מאכלים, הגדרות ותפריטים. לכל לוח יש בעלים אחד, ויכולים להיות לו חברים נוספים.
- **תפקיד (Role)**: הרשאה של משתמש בלוח: `owner` (בעלים), `editor` (עורך), `viewer` (צופה).
- **מאכל (Food)**: פריט במאגר, עם קטגוריה אחת או יותר ועם הארוחות שהוא מתאים להן.
- **ארוחה (Meal)**: בוקר, צהריים או ערב ביום מסוים. מכילה רשימת מאכלים.
- **יום (Day)**: שלוש הארוחות של תאריך אחד.
- **שבוע**: תצוגה של 7 ימים רצופים שמתחילה ביום שנבחר בהגדרות.

## 3. ארכיטקטורה וטכנולוגיות

```
 דפדפן (GitHub Pages, סטטי)
 ┌───────────────────────────────┐
 │ React + TypeScript (Vite)     │
 │  ├─ Firebase Auth (Google)    │──► Firebase Authentication
 │  └─ Firestore SDK             │──► Cloud Firestore  ◄── Security Rules
 └───────────────────────────────┘
```

אין שרת משלנו. האתר הוא קבצים סטטיים, וכל ההגנה על המידע נעשית ב-Firestore Security Rules.

| שכבה | בחירה | נימוק |
|------|-------|-------|
| שפה | TypeScript | טיפוסים למודל הנתונים מונעים שגיאות בין הקוד ל-Firestore |
| UI | React | אקוסיסטם רחב, קל לתחזוקה |
| Build | Vite | מהיר, פלט סטטי שמתאים ל-Pages |
| ניתוב | Hash router (`/#/week`) | GitHub Pages לא תומך בניתוב SPA, וכך אין שגיאות 404 ברענון |
| עיצוב | CSS רגיל עם CSS variables ו-logical properties | תמיכה טבעית ב-RTL בלי תלות כבדה |
| Firebase | Firebase JS SDK (modular), גרסה אחרונה שננעלת ב-`package.json` | Tree-shaking, גודל קטן |
| בדיקות | Vitest ללוגיקה, Firebase Emulator עם `@firebase/rules-unit-testing` לכללי האבטחה | כללי האבטחה הם החלק הקריטי ביותר ולכן נבדקים אוטומטית |
| CI/CD | GitHub Actions: build ובדיקות בכל PR, ופריסה ל-Pages רק כשמפרסמים גרסה (§10) | כל מה שרץ באתר הוא גרסה מתועדת |

### הגדרות Firebase בקוד

ה-`firebaseConfig` של אפליקציית ה-Web נשמר בקובץ `src/firebase/config.ts` בריפו. הוא לא סוד: הוא מזהה את הפרויקט בלבד. האבטחה נשענת על Security Rules ועל רשימת הדומיינים המורשים ב-Authentication (`nosmoke.github.io` ו-`localhost`).

## 4. מודל נתונים (Firestore)

```
users/{uid}
planners/{plannerId}
planners/{plannerId}/foods/{foodId}
planners/{plannerId}/days/{YYYY-MM-DD}
invites/{inviteId}
```

### 4.1 `users/{uid}`

פרופיל ורשימת הלוחות של המשתמש. רק המשתמש עצמו קורא וכותב.

```ts
{
  displayName: string,
  email: string,
  photoURL?: string,
  defaultPlannerId: string,   // הלוח שנפתח בכניסה
  createdAt: Timestamp,
}
```

### 4.2 `planners/{plannerId}`

```ts
{
  name: string,                       // למשל "הבית שלנו"
  ownerId: string,
  members: {                          // uid -> role, כולל הבעלים
    [uid: string]: 'owner' | 'editor' | 'viewer'
  },
  memberInfo: {                       // לתצוגה בלבד
    [uid: string]: { displayName: string, email: string }
  },
  settings: {
    weekStartDay: 0 | 1 | 2 | 3 | 4 | 5 | 6,   // 0 = ראשון (ברירת מחדל), 6 = שבת
    meals: ['breakfast', 'lunch', 'dinner'],  // סדר והפעלה של ארוחות
    mealTemplates: MealTemplates,             // ראו §5
  },
  createdAt: Timestamp,
  updatedAt: Timestamp,
}
```

ההרשאות נשמרות כ-map בתוך מסמך הלוח, כדי שכללי האבטחה יוכלו לבדוק תפקיד בקריאה אחת (`get`). כדי למצוא "את כל הלוחות שלי" נשתמש בשאילתה `where('members.' + uid, 'in', ['owner','editor','viewer'])`. אם השאילתה הזו תדרוש אינדקס לכל משתמש, נוסיף שדה `memberIds: string[]` ונשתמש ב-`array-contains`. ההחלטה תיבדק בשלב 2.

### 4.3 `planners/{plannerId}/foods/{foodId}`

```ts
{
  name: string,                        // "חזה עוף"
  categories: Category[],              // ['protein']
  mealTypes: MealType[],               // ['lunch', 'dinner']
  tags?: string[],                     // 'vegetarian', 'dairy', 'meat', 'quick' ...
  favorite?: boolean,
  archived?: boolean,                  // מחיקה רכה, כדי לא לשבור היסטוריה
  createdAt, updatedAt, updatedBy,
}

type Category = 'protein' | 'carb' | 'vegetable' | 'fruit' | 'dairy' | 'fat' | 'other'
type MealType = 'breakfast' | 'lunch' | 'dinner'
```

הקטגוריות קבועות בקוד בגרסה הראשונה, עם שמות תצוגה בעברית. אם יהיה צורך בקטגוריות מותאמות, נעביר אותן ל-`settings`.

**מאגר התחלתי**: האפליקציה כוללת קובץ JSON עם כ-60 מאכלים נפוצים. בעת יצירת לוח חדש הם מועתקים ללוח, וכך כל לוח יכול לערוך אותם בחופשיות.

### 4.4 `planners/{plannerId}/days/{YYYY-MM-DD}`

מסמך לכל תאריך שיש בו תכנון.

```ts
{
  date: 'YYYY-MM-DD',
  meals: {
    breakfast?: MealEntry,
    lunch?: MealEntry,
    dinner?: MealEntry,
  },
  updatedAt: Timestamp,
  updatedBy: string,         // uid
}

type MealEntry = {
  items: Array<{
    foodId?: string,         // ריק עבור פריט חופשי שאינו במאגר
    name: string,            // עותק של השם, כדי שההיסטוריה תישמר גם אם המאכל ישתנה
    categories: Category[],
  }>,
  note?: string,             // "אוכלים אצל סבתא"
  source: 'manual' | 'recommended',
}
```

**למה מסמך ליום ולא ליום-שבוע?** כי יום תחילת השבוע הוא הגדרת תצוגה. אם נשמור לפי שבוע, שינוי של יום ההתחלה ישבור את החלוקה של כל ההיסטוריה. כשכל יום עומד בפני עצמו, "שבוע" הוא שאילתה על טווח תאריכים (`date >= start && date < start + 7`), ושינוי ההגדרה פשוט משנה את הטווח.

**היסטוריה**: כל הימים שעברו הם ההיסטוריה. מסך ההיסטוריה מאפשר לדפדף אחורה לפי שבועות ולהעתיק שבוע או יום ישן לתאריך חדש. בגרסה הראשונה לא נשמרות גרסאות קודמות של אותו יום. אם יהיה צורך ב"מי שינה מה", נוסיף תת-אוסף `days/{date}/revisions`.

**אזור זמן**: תאריכים נשמרים כמחרוזת `YYYY-MM-DD` לפי השעון המקומי של המשתמש, כדי למנוע הזזה של ימים בגלל UTC.

### 4.5 `invites/{inviteId}`

```ts
{
  plannerId: string,
  plannerName: string,
  email: string,              // באותיות קטנות
  role: 'editor' | 'viewer',
  invitedBy: string,          // uid
  status: 'pending' | 'accepted' | 'revoked',
  createdAt: Timestamp,
}
```

## 5. לוגיקת ההמלצות

ההמלצות מבוססות כללים ורצות בדפדפן. אין צורך בשרת או במודל AI.

### 5.1 תבנית ארוחה

לכל סוג ארוחה מוגדרת תבנית של "משבצות" לפי קטגוריה. ברירת המחדל:

| ארוחה | משבצות |
|-------|--------|
| בוקר | חלבון או מוצר חלב · פחמימה · ירק או פרי |
| צהריים | חלבון · פחמימה · ירק · ירק |
| ערב | חלבון · פחמימה · ירק |

התבניות נשמרות ב-`settings.mealTemplates` ואפשר לערוך אותן.

### 5.2 אלגוריתם

לכל משבצת:

1. **מועמדים**: מאכלים לא מאורכבים, שהקטגוריה שלהם מתאימה למשבצת וה-`mealTypes` שלהם כולל את הארוחה.
2. **ניקוד** לכל מועמד:
   - עונש על שימוש אחרון: ככל שהמאכל הופיע לאחרונה (לפי ההיסטוריה של 14 הימים האחרונים), הניקוד נמוך יותר.
   - עונש חזק על חזרה באותו יום, ובינוני על חזרה באותו שבוע.
   - בונוס למועדפים.
   - כללי התאמה אופציונליים, למשל הפרדת בשרי וחלבי באותה ארוחה (לפי `tags`).
3. **בחירה**: הגרלה משוקללת לפי הניקוד, כדי שההמלצות יהיו מגוונות ולא תמיד אותן.

### 5.3 חוויית משתמש

- "המלץ" על ארוחה אחת, על יום, או על כל השבוע.
- אפשר **לנעול** פריטים שהמשתמש בחר ולהגריל מחדש רק את השאר.
- ההמלצה מוצגת כטיוטה ונשמרת רק באישור.

הלוגיקה תיכתב כפונקציה טהורה (`recommend(foods, history, template, rng)`) עם בדיקות יחידה, ותקבל מחולל מספרים אקראיים כפרמטר כדי שהבדיקות יהיו דטרמיניסטיות.

## 6. הרשאות וכללי אבטחה

| פעולה | owner | editor | viewer |
|-------|:-----:|:------:|:------:|
| צפייה בתפריטים, במאגר ובהגדרות | ✓ | ✓ | ✓ |
| עריכת תפריטים ומאכלים | ✓ | ✓ | |
| שינוי הגדרות הלוח (יום תחילת שבוע, תבניות) | ✓ | ✓ | |
| הזמנה, הסרה ושינוי תפקיד של חברים | ✓ | | |
| מחיקת הלוח | ✓ | | |

### עקרונות לכללים (`firestore.rules`)

```
function signedIn() { return request.auth != null; }
function role(pid) {
  return get(/databases/$(database)/documents/planners/$(pid)).data.members[request.auth.uid];
}
function canRead(pid)  { return signedIn() && role(pid) in ['owner', 'editor', 'viewer']; }
function canWrite(pid) { return signedIn() && role(pid) in ['owner', 'editor']; }
function isOwner(pid)  { return signedIn() && role(pid) == 'owner'; }
```

- `users/{uid}`: קריאה וכתיבה רק כאשר `request.auth.uid == uid`.
- `planners/{pid}`:
  - יצירה: רק אם `ownerId == request.auth.uid` ו-`members` מכיל רק את היוצר כ-`owner`.
  - עדכון על ידי editor: מותר לשנות רק `settings`, `name` ו-`updatedAt` (בדיקה עם `diff().affectedKeys()`).
  - עדכון `members` ו-`memberInfo`: רק owner, וה-owner לא יכול להסיר את עצמו.
  - חריג אחד לקבלת הזמנה: משתמש יכול להוסיף את עצמו ל-`members` רק אם קיימת הזמנה `pending` לכתובת המייל שלו (`request.auth.token.email`) ללוח הזה, ובדיוק בתפקיד שבהזמנה.
- `planners/{pid}/foods/*` ו-`days/*`: קריאה עם `canRead`, כתיבה עם `canWrite`, ואימות מבנה בסיסי (שדות חובה, סוגים, גודל מערכים).
- `invites/{id}`: יצירה וביטול על ידי owner של הלוח. קריאה על ידי ה-owner או על ידי מי שהמייל המאומת שלו תואם (`request.auth.token.email_verified == true`). המוזמן יכול רק לשנות `status` ל-`accepted`.

### זרימת שיתוף

1. הבעלים מזין כתובת Gmail ותפקיד. נוצר מסמך `invites`.
2. האפליקציה מציגה קישור לשיתוף (`.../#/join/{inviteId}`) שהבעלים שולח בעצמו (וואטסאפ, מייל). בגרסה הראשונה אין שליחת מייל אוטומטית, כי זה דורש שרת.
3. המוזמן מתחבר עם Google. אם המייל תואם, הוא מאשר, ובטרנזקציה אחת מתווסף ל-`members` וההזמנה מסומנת `accepted`.
4. משתמש שחבר בכמה לוחות יכול לעבור ביניהם מהתפריט העליון.

## 7. עברית ו-RTL

- `<html lang="he" dir="rtl">`.
- שימוש ב-CSS logical properties (`margin-inline-start` וכו׳) במקום left/right.
- תאריכים ושמות ימים עם `Intl.DateTimeFormat('he-IL')`.
- כל המחרוזות בקובץ אחד (`src/i18n/he.ts`), כדי שיהיה קל להוסיף שפה בעתיד, בלי ספריית i18n בשלב זה.
- גופן מערכת עם תמיכה טובה בעברית (למשל Rubik או Assistant מ-Google Fonts).
- עיצוב Mobile-first: רוב השימוש צפוי מהטלפון.

## 8. מסכים

| מסך | תיאור |
|-----|-------|
| כניסה | כפתור "התחברות עם Google" |
| שבוע (ראשי) | 7 ימים × 3 ארוחות, ניווט לשבוע קודם או הבא, כפתור "המלץ על השבוע" |
| עריכת ארוחה | הוספה מהמאגר עם חיפוש, פריט חופשי, הערה, המלצה למשבצות, נעילה |
| מאגר מאכלים | רשימה עם סינון לפי קטגוריה, הוספה, עריכה, ארכוב, מועדף |
| היסטוריה | דפדוף לשבועות קודמים, העתקת שבוע או יום |
| הגדרות | שם הלוח, יום תחילת שבוע, תבניות ארוחה |
| שיתוף | רשימת חברים ותפקידים, הזמנות פתוחות, יצירת הזמנה |

## 9. פריסה וסביבות

- **ריפו**: `nosmoke/weekly-meal-planner`. ענף `main` מוגן, כל שינוי דרך PR.
- **אתר**: `https://nosmoke.github.io/weekly-meal-planner/`. Vite מוגדר עם `base: '/weekly-meal-planner/'`.
- **GitHub Pages**: מקור הפריסה הוא GitHub Actions (Settings → Pages → Source: GitHub Actions).
- **Firebase**: פרויקט `weekly-meal-planner-27213`.
  - Authentication: ספק Google מופעל, דומיינים מורשים `nosmoke.github.io` ו-`localhost`.
  - Firestore: במצב production, באזור קרוב (למשל `europe-west`).
  - פריסת הכללים: בהתחלה דרך הקונסול או `firebase deploy --only firestore:rules` מהמחשב שלך. בהמשך אפשר להוסיף פריסה אוטומטית מ-CI עם Service Account שנשמר כ-GitHub Secret.
- **פריסה**: רק מגרסה מתויגת, לפי §10. merge ל-`main` לבד לא משנה את האתר.
- **פיתוח מקומי**: `npm run dev` מול Firebase Emulator Suite, כדי לא לגעת בנתונים אמיתיים.

## 10. גרסאות ושחרורים

כל גרסה שעולה לאתר היא גרסה מתועדת: יש לה מספר, טאג ב-git, ו-release notes. תחתית כל עמוד מציגה קרדיט ומספר גרסה, עם קישור לרשומות של אותה גרסה.

### מספור

- [SemVer](https://semver.org/lang/he/): `MAJOR.MINOR.PATCH`. עד סוף מפת הדרכים הגרסאות הן `0.x.y`, והשחרור המלא בסוף שלב 7 הוא `1.0.0`.
- MINOR עולה בכל שלב או פיצ׳ר שמגיע לאתר, ו-PATCH בתיקוני באגים.
- מקור האמת הוא השדה `version` ב-`package.json`. הטאג הוא אותו מספר עם `v` לפניו, למשל `v0.3.0`.

### Release notes

- `CHANGELOG.md` בשורש הריפו, בפורמט [Keep a Changelog](https://keepachangelog.com/he/1.1.0/), בעברית.
- כל PR שמשנה התנהגות מוסיף שורה תחת `## [Unreleased]`.
- בשחרור, הקטע `Unreleased` הופך ל-`## [0.3.0] - 2027-01-15`, והטקסט שלו נכנס כגוף ה-GitHub Release.

### תהליך שחרור

1. PR שחרור: מעלה את `version` ב-`package.json` ומעביר את `Unreleased` בקובץ `CHANGELOG.md` לכותרת של הגרסה.
2. אחרי merge, נוצר טאג `vX.Y.Z` על הקומיט ב-`main`.
3. Workflow ב-GitHub Actions שמופעל על push של טאג `v*`:
   - בודק שהטאג תואם ל-`version` ב-`package.json`, ונכשל אם לא.
   - מריץ בדיקות ו-build.
   - יוצר GitHub Release עם ה-release notes מתוך `CHANGELOG.md`.
   - פורס ל-GitHub Pages.

כך אי אפשר שגרסה תגיע לאתר בלי טאג ו-release notes.

### תחתית העמוד

- רכיב `Footer` שמופיע בכל המסכים, כולל מסך הכניסה.
- הטקסט: `נבנה על ידי גיא הראל-עילם · גרסה 0.3.0`, והוא כולו קישור ל-`https://github.com/nosmoke/weekly-meal-planner/releases/tag/v0.3.0`.
- מספר הגרסה מוזרק בזמן build מתוך `package.json` (Vite `define`, למשל `__APP_VERSION__`), ולכן תמיד תואם לגרסה שנפרסה. בפיתוח מקומי מוצג `dev` במקום מספר.
- שם הקרדיט נשמר כקבוע אחד בקוד (`src/config/credits.ts`), כדי שיהיה קל לשנות אותו.

## 11. סיכונים ושאלות פתוחות

| נושא | הערה |
|------|------|
| הפרדת בשרי וחלבי | האם להפעיל כברירת מחדל בהמלצות? |
| ארוחות נוספות | האם צריך גם ארוחת ביניים או נשנוש? המבנה תומך בהוספה. |
| כמויות | האם לשמור כמויות או מנות לכל פריט? כרגע לא. |
| מספר לוחות | האם משתמש צריך לנהל יותר מלוח אחד משלו? המבנה תומך. |
| מכסות Firebase | השימוש הצפוי רחוק מאוד ממגבלות החינם (Spark). |
| ריפו ציבורי | הקוד וה-`firebaseConfig` גלויים לכולם. זה תקין, כל עוד כללי האבטחה הדוקים. |
