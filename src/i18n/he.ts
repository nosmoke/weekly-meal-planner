/** כל מחרוזות הממשק במקום אחד (DESIGN §7). */
export const he = {
  appName: 'מתכנן ארוחות שבועי',
  signIn: {
    title: 'ברוכים הבאים',
    subtitle: 'תכנון ארוחות לשבוע, במקום אחד ומשותף.',
    button: 'התחברות עם Google',
    inProgress: 'מתחבר…',
    error: 'ההתחברות נכשלה. נסו שוב.',
    errors: {
      'auth/unauthorized-domain':
        'הכתובת של האתר לא מורשית בהגדרות ההתחברות של Firebase (Authorized domains).',
      'auth/operation-not-allowed': 'ההתחברות עם Google לא מופעלת בהגדרות של Firebase.',
      'auth/popup-blocked': 'הדפדפן חסם את חלון ההתחברות. אפשרו חלונות קופצים לאתר ונסו שוב.',
      'auth/network-request-failed': 'אין חיבור לרשת. בדקו את החיבור ונסו שוב.',
      'auth/internal-error': 'אירעה שגיאה פנימית בהתחברות. נסו שוב.',
      'auth/invalid-api-key': 'מפתח ה-API של Firebase לא תקין.',
    },
    errorCode: 'קוד שגיאה:',
  },
  signOut: 'התנתקות',
  loading: 'טוען…',
  home: {
    greeting: (name: string) => `שלום, ${name}`,
    comingSoon: 'האפליקציה בבנייה. בגרסאות הבאות יגיעו כאן הלוח, המאגר והתפריט השבועי.',
  },
  notConfigured: 'האפליקציה עדיין לא מחוברת ל-Firebase.',
  theme: {
    label: 'תצוגה',
    system: 'לפי המכשיר',
    light: 'בהיר',
    dark: 'כהה',
  },
  footer: {
    builtBy: (name: string) => `נבנה על ידי ${name}`,
    version: (version: string) => `גרסה ${version}`,
  },
  releaseNotes: {
    title: 'מה חדש',
    close: 'סגירה',
    current: 'הגרסה הנוכחית',
    viewOnGitHub: 'כל הגרסאות בגיטהאב',
    empty: 'אין עדיין גרסאות מתועדות.',
  },
} as const
