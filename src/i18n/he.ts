/** כל מחרוזות הממשק במקום אחד (DESIGN §7). */
export const he = {
  appName: 'מתכנן ארוחות שבועי',
  signIn: {
    title: 'ברוכים הבאים',
    subtitle: 'תכנון ארוחות לשבוע, במקום אחד ומשותף.',
    button: 'התחברות עם Google',
    inProgress: 'מתחבר…',
    error: 'ההתחברות נכשלה. נסו שוב.',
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
} as const
