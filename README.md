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
2. אחרי merge, דחיפת טאג `vX.Y.Z` על `main`.
3. ה-workflow `Release` בודק שהטאג תואם לגרסה, פורס ל-GitHub Pages ויוצר GitHub Release עם ה-release notes.
