# מתכנן ארוחות שבועי

אפליקציית ווב לתכנון ארוחות שבועי, שרצה על GitHub Pages עם התחברות Google ושמירת נתונים ב-Firebase.

מסמך התכנון ומפת הדרכים נמצאים בתיקיית [`docs`](docs/).

## פיתוח

```sh
npm install
npm run dev     # שרת פיתוח מקומי
npm run check   # lint, פורמט, בדיקות ו-build
```

## שחרור גרסה

1. PR שמעלה את `version` ב-`package.json` ומעביר את `Unreleased` ב-`CHANGELOG.md` לכותרת של הגרסה.
2. ה-merge הוא השחרור: ה-workflow `Release` מזהה גרסה שאין לה טאג, פורס ל-GitHub Pages ויוצר טאג ו-GitHub Release עם ה-release notes.
   merge בלי העלאת גרסה לא משנה את האתר.
