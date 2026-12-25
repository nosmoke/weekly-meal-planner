# מתכנן ארוחות שבועי

אפליקציית ווב לתכנון ארוחות שבועי, שרצה על GitHub Pages עם התחברות דרך Google, Microsoft או קוד במייל, ושמירת נתונים ב-Firebase.

מסמך התכנון ומפת הדרכים נמצאים בתיקיית [`docs`](docs/).

## פיתוח

```sh
npm install
npm run dev     # שרת פיתוח מקומי
npm run check   # lint, פורמט, בדיקות ו-build
npm run test:rules  # בדיקות כללי האבטחה מול ה-Firestore Emulator (דורש Java)
npm run test:e2e    # בדיקות מקצה לקצה מול ה-Emulators (דורש Java, DESIGN §12)
```

פיתוח מול אמולטורים, בלי לגעת בנתונים אמיתיים:

```sh
npm run emulators                       # טרמינל אחד
VITE_USE_EMULATORS=true npm run dev     # טרמינל שני
```

## כללי אבטחה

הכללים נמצאים ב-`firestore.rules`. כל שינוי בהם צריך להגיע גם ל-Firebase:
בקונסול, Firestore Database → Rules → הדבקת התוכן → Publish, או `npx firebase deploy --only firestore:rules`.

## שחרור גרסה

1. PR שמעלה את `version` ב-`package.json` ומעביר את `Unreleased` ב-`CHANGELOG.md` לכותרת של הגרסה.
2. ה-merge הוא השחרור: ה-workflow `Release` מזהה גרסה שאין לה טאג, פורס ל-GitHub Pages ויוצר טאג ו-GitHub Release עם ה-release notes.
   merge בלי העלאת גרסה לא משנה את האתר.
