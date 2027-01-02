/** כל מחרוזות הממשק במקום אחד (DESIGN §7). */
export const he = {
  appName: 'מתכנן ארוחות שבועי',
  signIn: {
    title: 'ברוכים הבאים',
    subtitle: 'תכנון ארוחות לשבוע, במקום אחד ומשותף.',
    about:
      'בונים תפריט שבועי ממאגר המאכלים שלכם, שומרים היסטוריה ומשתפים את הלוח עם בני הבית. ההתחברות עם Google, Microsoft או קוד במייל משמשת רק לזיהוי ולשמירת התכנון שלכם.',
    button: 'התחברות עם Google',
    microsoftButton: 'התחברות עם Microsoft',
    providerName: { google: 'Google', microsoft: 'Microsoft' },
    linkNeeded: (existing: string, attempted: string) =>
      `כבר נכנסת עם המייל הזה דרך ${existing}. התחברו עם ${existing} פעם אחת, והחשבון יחובר גם ל-${attempted}. מהפעם הבאה אפשר להיכנס בשתי הדרכים.`,
    cancelLink: 'ביטול',
    inProgress: 'מתחבר…',
    error: 'ההתחברות נכשלה. נסו שוב.',
    errors: {
      'auth/unauthorized-domain':
        'הכתובת של האתר לא מורשית בהגדרות ההתחברות של Firebase (Authorized domains).',
      'auth/operation-not-allowed': 'שיטת ההתחברות הזו לא מופעלת בהגדרות של Firebase.',
      'auth/account-exists-with-different-credential':
        'כבר יש חשבון עם המייל הזה, דרך שיטת התחברות אחרת. התחברו בדרך שבה נכנסתם בפעם הראשונה.',
      'auth/popup-blocked': 'הדפדפן חסם את חלון ההתחברות. אפשרו חלונות קופצים לאתר ונסו שוב.',
      'auth/network-request-failed': 'אין חיבור לרשת. בדקו את החיבור ונסו שוב.',
      'auth/internal-error': 'אירעה שגיאה פנימית בהתחברות. נסו שוב.',
      'auth/invalid-api-key': 'מפתח ה-API של Firebase לא תקין.',
    },
    errorCode: 'קוד שגיאה:',
    // v2.17.0: כניסה עם קוד במייל (DESIGN §3.4)
    code: {
      button: 'כניסה עם קוד במייל',
      emailLabel: 'כתובת המייל שלך',
      send: 'שליחת קוד',
      sending: 'שולח…',
      back: 'חזרה',
      sent: (email: string) => `שלחנו קוד בן 6 ספרות ל-${email}. הוא תקף ל-5 דקות.`,
      codeLabel: 'הקוד מהמייל',
      verify: 'כניסה',
      verifying: 'בודק…',
      resend: 'שליחת קוד חדש',
      resendIn: (sec: number) => `קוד חדש אפשר לבקש בעוד ${sec} שניות`,
      otherEmail: 'מייל אחר',
      emailSubject: (code: string) => `${code} הוא קוד הכניסה שלך`,
      emailBody: (code: string) =>
        code
          ? `קוד הכניסה שלך למתכנן הארוחות: ${code}. הוא תקף ל-5 דקות.`
          : 'קוד הכניסה שלך למתכנן הארוחות:',
      emailFooter: 'הקוד תקף ל-5 דקות. אם לא ביקשת אותו, אפשר להתעלם מהמייל הזה.',
      errors: {
        'bad-email': 'כתובת המייל לא תקינה.',
        'not-allowed': 'המייל הזה עדיין לא מורשה להשתמש באפליקציה. בקשו מהמנהל להוסיף אותו.',
        cooldown: 'נשלח קוד ממש עכשיו. אפשר לבקש קוד חדש בעוד חצי דקה.',
        'daily-limit': 'הגעת למספר הקודים המרבי להיום. נסו שוב מחר, או היכנסו בדרך אחרת.',
        'send-failed': 'לא הצלחנו לשלוח את המייל. נסו שוב בעוד רגע.',
        'bad-code': 'הקוד הוא 6 ספרות.',
        'no-code': 'אין קוד פעיל למייל הזה. בקשו קוד חדש.',
        expired: 'הקוד פג. בקשו קוד חדש.',
        'too-many': 'יותר מדי ניסיונות שגויים. הקוד נמחק, בקשו קוד חדש.',
        unavailable: 'כניסה עם קוד במייל עדיין לא מופעלת.',
        server: 'משהו השתבש בשרת. הקוד עדיין בתוקף, נסו שוב בעוד רגע.',
      },
      wrong: (left: number) =>
        left === 1 ? 'הקוד שגוי. נשאר ניסיון אחד.' : `הקוד שגוי. נשארו ${left} ניסיונות.`,
    },
  },
  signOut: 'התנתקות',
  update: {
    available: 'יש גרסה חדשה של האפליקציה',
    now: 'לעדכן עכשיו',
    updating: 'מעדכן…',
    later: 'אחר כך',
  },
  signOutConfirm: {
    title: 'התנתקות',
    question: 'להתנתק מהחשבון? כדי לחזור צריך להתחבר שוב.',
    confirm: 'כן, להתנתק',
  },
  loading: 'טוען…',
  menu: {
    toggle: 'תפריט',
    label: 'תפריט ראשי',
    bottomNav: 'ניווט',
  },
  nav: {
    home: 'תפריט',
    foods: 'מאגר',
    planners: 'הלוחות שלי',
    settings: 'הגדרות',
    signins: 'כניסות',
    currentPlanner: 'הלוח הנוכחי',
    switchPlanner: 'החלפת לוח',
    managePlanners: 'כל הלוחות…',
  },
  signins: {
    title: 'כניסות',
    hint: 'כל פתיחה של האפליקציה נספרת פעם אחת. רענון של הדף לא נספר שוב. רק את/ה רואה את המסך הזה.',
    summary: (users: number, total: number) => `${users} משתמשים · ${total} כניסות`,
    email: 'אימייל',
    count: 'כניסות',
    last: 'כניסה אחרונה',
    first: 'כניסה ראשונה',
    empty: 'עוד אין כניסות.',
    refresh: 'רענון',
    loading: 'טוען…',
    error: 'הטעינה נכשלה. נסו שוב.',
    limit: (n: number) => `מוצגים ${n} המשתמשים שנכנסו לאחרונה.`,
  },
  shortcuts: {
    title: 'קיצורי מקלדת',
    hint: 'הקיצורים לא פועלים בזמן הקלדה בשדה או כשחלונית פתוחה.',
    keyHeader: 'מקש',
    actionHeader: 'פעולה',
    list: [
      { keys: ['→'], action: 'השבוע הקודם' },
      { keys: ['←'], action: 'השבוע הבא' },
      { keys: ['T'], action: 'חזרה לשבוע הנוכחי' },
      { keys: ['R'], action: 'המלצה לשבוע' },
      { keys: ['/'], action: 'חיפוש במאגר המאכלים' },
      { keys: ['Ctrl', 'Z'], action: 'ביטול הפעולה האחרונה' },
      { keys: ['?'], action: 'החלונית הזו' },
    ],
    undone: {
      meal: 'בוטל: שינוי בארוחה',
      recommend: 'בוטל: ההמלצה',
      copy: 'בוטל: ההעתקה',
      clear: 'בוטל: הניקוי',
    },
    nothingToUndo: 'אין מה לבטל',
    undoFailed: 'הביטול נכשל. נסו שוב.',
  },
  verifyEmail: {
    title: 'אימות כתובת המייל',
    body: (email: string) =>
      `כדי להשתמש באפליקציה צריך לאמת שהכתובת ${email} שלך. שלחו מייל אימות, לחצו על הקישור שבו, וחזרו לכאן.`,
    send: 'שליחת מייל אימות',
    sending: 'שולח…',
    sent: (email: string) => `נשלח מייל אימות ל-${email}. אם הוא לא מגיע, בדקו גם בספאם.`,
    check: 'אימתתי, להמשיך',
    checking: 'בודק…',
    notYet: 'המייל עדיין לא אומת. לחצו על הקישור שבמייל ונסו שוב.',
    error: 'הפעולה נכשלה. נסו שוב בעוד רגע.',
    noEmail: 'לחשבון הזה אין כתובת מייל, ולכן אי אפשר להשתמש בו באפליקציה. התחברו עם חשבון אחר.',
  },
  noAccess: {
    title: 'אין לך הרשאה',
    body: (email: string) =>
      `החשבון ${email} עדיין לא אושר לשימוש באפליקציה. בקשו מהמנהל להוסיף אותו, ואז התחברו שוב.`,
    switchAccount: 'התחברות עם חשבון אחר',
  },
  sessionError: {
    title: 'משהו השתבש',
    body: 'לא הצלחנו לטעון את הנתונים. נסו לרענן את הדף.',
    retry: 'רענון',
  },
  planners: {
    firstPlannerName: 'הלוח שלי',
    title: 'הלוחות שלי',
    intro: 'כל לוח הוא תכנון נפרד, עם מאגר מאכלים ותפריטים משלו.',
    active: 'פעיל',
    open: 'מעבר ללוח',
    createTitle: 'לוח חדש',
    namePlaceholder: 'למשל: הבית שלנו',
    withSeed: 'להתחיל עם המאגר הבסיסי של מאכלים',
    create: 'יצירה',
    creating: 'יוצר…',
    noPlanner: 'אין לך כרגע אף לוח. צרו לוח חדש כדי להתחיל.',
    roles: { owner: 'בעלים', editor: 'עורך', requester: 'מבקש', viewer: 'צופה' },
  },
  settingsGroups: {
    board: (name: string) => `הלוח "${name}"`,
    boardHint: 'ההגדרות כאן חלות על כל מי שמשתמש בלוח הזה.',
    personal: 'אישי',
    personalHint: 'ההגדרות כאן שלך בלבד, והן חלות בכל הלוחות.',
  },
  settings: {
    title: 'הגדרות הלוח',
    name: 'שם הלוח',
    weekStartDay: 'השבוע מתחיל ביום',
    mealDiners: 'סועדים בכל ארוחה',
    mealDinersHint:
      'כמה אנשים אוכלים בדרך כלל בכל ארוחה, למשל 2 בצהריים ו-3 בערב. אפשר לשנות בכל ארוחה בנפרד.',
    save: 'שמירה',
    saving: 'שומר…',
    saved: 'נשמר',
    error: 'השמירה נכשלה. נסו שוב.',
    viewerNotice: 'יש לך הרשאת צפייה בלבד בלוח הזה.',
    requesterNotice: 'בתפקיד מבקש אפשר לצפות בהגדרות, בלי לשנות אותן.',
    invalidName: (max: number) => `שם הלוח צריך להכיל בין 1 ל-${max} תווים.`,
    invalidDiners: (min: number, max: number) => `מספר הסועדים צריך להיות בין ${min} ל-${max}.`,
    shownMeals: 'הארוחות בלוח',
    shownMealsHint: 'אילו ארוחות מופיעות בכל יום: בלוח, בהמלצות ובהדפסה.',
    pickShownMeal: 'צריך לבחור לפחות ארוחה אחת.',
  },
  categories: {
    protein: 'חלבון',
    carb: 'פחמימה',
    vegetable: 'ירק',
    fruit: 'פרי',
    dairy: 'מוצר חלב',
    fat: 'שומן',
    sauce: 'רוטב',
    other: 'אחר',
  },
  mealTypes: {
    breakfast: 'בוקר',
    morningSnack: 'ביניים של בוקר',
    lunch: 'צהריים',
    afternoonSnack: 'ביניים של אחה״צ',
    dinner: 'ערב',
  },
  /** v2.6.0: שם קצר בשתי שורות, לתווית הצבעונית של היום בסגנון לילה */
  mealTypesShort: {
    morningSnack: 'ביניים\nבוקר',
    afternoonSnack: 'ביניים\nאחה״צ',
  },
  foods: {
    title: 'מאגר המאכלים',
    count: (shown: number, total: number) =>
      shown === total ? `${total} מאכלים` : `${shown} מתוך ${total} מאכלים`,
    search: 'חיפוש מאכל',
    all: 'הכל',
    favoritesOnly: 'מועדפים',
    showArchived: 'מאורכבים',
    add: 'הוספת מאכל',
    edit: 'עריכה',
    favorite: 'מועדף',
    addFavorite: 'הוספה למועדפים',
    removeFavorite: 'הסרה מהמועדפים',
    archived: 'מאורכב',
    noResults: 'לא נמצאו מאכלים.',
    empty: 'המאגר של הלוח הזה ריק.',
    loadSeed: 'טעינת המאגר הבסיסי',
    loadingSeed: 'טוען…',
    more: 'ייבוא וייצוא',
    exportFile: 'ייצוא לקובץ',
    importFile: 'ייבוא מקובץ',
    copyFromPlanner: 'העתקה מלוח אחר',
    importPaprika: 'ייבוא מפפריקה',
    error: 'הפעולה נכשלה. נסו שוב.',
    viewerNotice: 'יש לך הרשאת צפייה בלבד, ולכן אי אפשר לערוך את המאגר.',
    requesterNotice: 'בתפקיד מבקש אי אפשר לערוך את המאגר. אפשר לבקש מאכלים במסך השבוע.',
  },
  foodEditor: {
    addTitle: 'מאכל חדש',
    editTitle: 'עריכת מאכל',
    name: 'שם',
    categories: 'קטגוריות',
    mealTypes: 'מתאים לארוחות',
    favorite: 'מועדף',
    save: 'שמירה',
    saving: 'שומר…',
    archive: 'העברה לארכיון',
    restore: 'החזרה מהארכיון',
    archiveHint: 'מאכל בארכיון לא מוצע בתכנון, אבל נשאר בהיסטוריה.',
    nameRequired: 'צריך שם, עד 100 תווים.',
    duplicateName: 'כבר יש מאכל בשם הזה.',
    pickCategory: 'בחרו לפחות קטגוריה אחת.',
    pickMeal: 'בחרו לפחות ארוחה אחת.',
    yieldServings: 'כמה מנות יוצאות מהכנה אחת',
    yieldHint:
      'אם יוצא יותר ממה שאוכלים בארוחה, השאר יוצע כשאריות בימים הבאים. ריק = בדיוק לארוחה.',
    invalidYield: 'מספר בין 1 ל-50, או ריק.',
  },
  /** v2.8.0: רטבים (DESIGN §5.11) */
  sauces: {
    keepsDays: 'כמה ימים השאריות טובות',
    keepsHint:
      'למשל רוטב שמחזיק כמה ימים במקרר. 0 = אי אפשר לשמור, ומה שנשאר מוצע רק בהמשך אותו יום. ריק = יומיים.',
    invalidKeep: (max: number) => `מספר בין 0 ל-${max}, או ריק.`,
    pairsWith: 'הולך טוב עם',
    pairsHint: 'בחרו מאכלים שהרוטב מתאים להם, למשל פסטה וטופו.',
    pairsSearch: 'הוספת מאכל שהרוטב הולך איתו',
    removePair: (name: string) => `הסרת ${name}`,
    pairedSauces: (names: string) => `רטבים שהולכים איתו: ${names}`,
    suggestions: 'הולך טוב עם מה שבארוחה',
  },
  // v2.15.0: שדרוגים למנה (DESIGN §5.13)
  upgrades: {
    title: 'שדרוגים',
    hint: 'מה אפשר להוסיף למנה רק בחלק מהארוחות, למשל טורטיה לשיפודים. שדרוג שהוא פחמימה, ירק או חלבון ממלא את המקום שלו בארוחה.',
    search: 'הוספת שדרוג למנה',
    remove: (name: string) => `הסרת השדרוג ${name}`,
    upgradeOf: (names: string) => `שדרוג של: ${names}`,
    suggestions: 'שדרוגים למנה',
    // v2.16.0
    only: 'רק כשדרוג למנה',
    onlyHint: 'לא מוצע לבד באף ארוחה, רק עם המנות שהוא שדרוג שלהן.',
    tag: 'שדרוג',
    create: (name: string) => `שדרוג חדש: ${name}`,
    createAs: 'סוג השדרוג החדש',
  },
  prep: {
    title: 'זמני הכנה',
    activeMinutes: 'הכנה (דקות)',
    cookMinutes: 'בישול (דקות)',
    hint: 'הכנה: הזמן שהידיים עסוקות. בישול: על הכיריים או המתנה. ריק אם לא רלוונטי.',
    oven: 'נכנס לתנור',
    ovenTemp: 'טמפרטורה (°C)',
    ovenMinutes: 'בתנור (דקות)',
    advance: 'הכנה מוקדמת',
    noAdvance: 'אין',
    advanceKinds: { thaw: 'הפשרה', soak: 'השריה', marinate: 'מרינדה', other: 'אחר' },
    hoursBefore: 'כמה שעות מראש',
    invalidMinutes: 'דקות: מספר שלם בין 1 ל-600, או ריק.',
    invalidOven: 'תנור: טמפרטורה בין 50 ל-300 ודקות בין 1 ל-600.',
    invalidAdvance: 'הכנה מוקדמת: מספר שעות בין 1 ל-72.',
    minutes: (n: number) =>
      n < 60
        ? `${n} דק׳`
        : n % 60 === 0
          ? `${n / 60} ש׳`
          : `${Math.floor(n / 60)} ש׳ ${n % 60} דק׳`,
  },
  search: {
    chips: 'סוג המאכל',
    all: 'הכול',
    missing: '(חסר בארוחה)',
    recent: 'אחרונים',
    suggested: 'מתאים לארוחה',
    results: 'מאכלים',
    servings: (n: number) => `${n} מנות`,
    lastServed: (days?: number) =>
      days === undefined
        ? 'לא הוגש לאחרונה'
        : days === 0
          ? 'הוגש היום'
          : days === 1
            ? 'הוגש אתמול'
            : `הוגש לפני ${days} ימים`,
    create: (name: string, category: string) => `יצירת "${name}" במאגר (${category})`,
  },
  /** v2.9.0: הדפסת השבוע (DESIGN §8.2) */
  print: {
    button: 'הדפסה',
    title: (planner: string, from: string, to: string) => `${planner} · ${from} – ${to}`,
    meal: 'ארוחה',
    ahead: 'להכין מראש',
    leftover: '(שאריות)',
    servings: (n: number) => `(${n} מנות)`,
  },
  calendar: {
    export: 'ליומן',
    name: (planner: string) => `תפריט · ${planner}`,
    startCooking: 'מתחילים ב-',
    advanceSummary: (kind: string, name: string, meal: string, day: string) =>
      `${kind}: ${name}, ל${meal} של ${day}`,
    settingsTitle: 'תזכורות ביומן',
    settingsHint:
      '"ליומן" במסך השבוע מוריד את השבוע כקובץ יומן, עם התראה לפני שמתחילים לבשל ולפני הכנה מוקדמת. בטלפון היומן נפתח ומציע להוסיף את האירועים.',
    leadMinutes: 'התראה לפני תחילת ההכנה (דקות)',
    eveningTime: 'תזכורת בערב להכנה בלילה או מוקדם בבוקר',
    invalidLead: 'מספר בין 0 ל-120.',
    defaultPrep: 'זמן הכנה כשלא צוין (דקות)',
    defaultPrepHint:
      'בארוחה שלאף מאכל בה לא צוין זמן הכנה, מתחילים להכין כמה דקות כאלה לפני שעת הארוחה. ההתראה מגיעה לפני כן, לפי השדה שלמעלה.',
    invalidPrep: 'מספר בין 0 ל-240.',
    save: 'שמירה',
    saved: 'נשמר',
    error: 'השמירה נכשלה. נסו שוב.',
  },
  cooks: {
    settingsTitle: 'מי מבשל בכל ארוחה',
    settingsHint:
      'ברירת המחדל לכל ארוחה בכל יום בשבוע. אפשר לשנות בכל ארוחה בנפרד. ההמלצות מציעות רק מאכלים שהמבשל יודע להכין.',
    any: 'לא משנה',
    cell: (meal: string, day: string) => `מי מבשל ב${meal} של יום ${day}`,
    foodTitle: 'מי יודע להכין',
    foodHint: 'בלי סימון: כל אחד.',
    mealCook: 'מי מבשל',
    byDefault: (name: string) => `ברירת מחדל (${name})`,
    filter: 'מבשל',
    filterAll: 'כולם',
    badge: (name: string) => `👩‍🍳 ${name}`,
    gap: (name: string) => `אין מספיק מאכלים ברשימה של ${name} כדי למלא את כל הארוחה.`,
  },
  dayMenu: {
    label: (day: string) => `פעולות ל${day}`,
  },
  // v2.24.0: סועדים בשמות (DESIGN §5.17, §5.18)
  diners: {
    title: 'סועדים',
    hint: 'מי אוכל בבית. בכל מאכל במאגר מסמנים מי אוהב אותו, וההמלצות בוחרות לכל ארוחה מאכלים שמתאימים למי שאוכל בה.',
    empty: 'אין עדיין סועדים ברשימה. בינתיים קובעים רק מספר סועדים, ב"הגדרות הלוח".',
    name: 'שם הסועד',
    add: 'הוספה',
    fromBoard: 'מהלוח:',
    rename: 'שינוי שם',
    renameButton: (name: string) => `שינוי השם של ${name}`,
    renameOf: (name: string) => `שם חדש ל${name}`,
    save: 'שמירה',
    cancel: 'ביטול',
    remove: 'מחיקה',
    removeOf: (name: string) => `מחיקת ${name}`,
    confirmRemove: (name: string) =>
      `למחוק את ${name}? הסימונים במאכלים יורדים. ארוחות שכבר נשמרו נשארות עם אותו מספר סועדים.`,
    yesRemove: 'כן, למחוק',
    invalidName: 'שם של עד 40 תווים.',
    duplicate: 'כבר יש סועד בשם הזה.',
    full: 'אפשר עד 30 סועדים.',
    error: 'השמירה נכשלה. נסו שוב.',
    defaultsTitle: 'מי אוכל בכל ארוחה',
    defaultsHint:
      'ברירת המחדל לכל ארוחה. אפשר לשנות לשבוע מסוים בטבלה של "המלצה לשבוע", או בארוחה עצמה. אורחים: סועדים בלי שם. השינויים נשמרים מיד.',
    eats: (name: string, meal: string) => `${name} ב${meal}`,
    guests: 'אורחים',
    guestsOf: (label: string) => `אורחים: ${label}`,
    guestCount: (n: number) => (n === 1 ? 'אורח' : `${n} אורחים`),
    more: (label: string) => `עוד אחד, ${label}`,
    less: (label: string) => `אחד פחות, ${label}`,
    everyone: 'כולם',
    nobody: 'אף אחד',
    who: 'מי אוכל',
    pickOne: 'צריך לבחור לפחות סועד אחד.',
    change: (label: string, who: string) => `${label}: ${who}`,
    inSettings: 'מי אוכל בכל ארוחה קובעים בכרטיס "סועדים".',
    foodTitle: 'מי אוהב לאכול',
    foodHint: 'לא סומן אף אחד: מתאים לכולם. ההמלצות לא יציעו את המאכל למי שלא סומן.',
    foodTag: (names: string) => `😋 ${names}`,
    forWhom: (names: string) => `ל${names}`,
    forAll: 'לכולם',
    itemWho: (item: string) => `בשביל מי ${item}`,
    notFor: (names: string) => `לא מתאים ל${names}`,
    leftOut: (names: string) => `אין מאכל מתאים ל${names} באחת המנות.`,
    gap: 'לא נמצא מאכל שמתאים לכל הסועדים לאחת המנות.',
  },
  guestCooks: {
    title: 'מבשלים בלי חשבון',
    hint: 'למשל ילדים, או מי שעוד לא הצטרף ללוח. הם מופיעים בכל מקום שבוחרים בו מבשל, אבל לא מקבלים התראות. כשמישהו מהם מצטרף ללוח, מחברים אותו לחשבון שלו, וכל הסימונים שלו נשארים.',
    empty: 'אין עדיין מבשלים בלי חשבון.',
    name: 'שם המבשל',
    add: 'הוספה',
    rename: 'שינוי שם',
    renameOf: (name: string) => `שם חדש ל${name}`,
    save: 'שמירה',
    cancel: 'ביטול',
    remove: 'מחיקה',
    removeOf: (name: string) => `מחיקת ${name}`,
    confirmRemove: (name: string) => `למחוק את ${name}? במאכלים ובארוחות שסומן בהם יופיע "?".`,
    yesRemove: 'כן, למחוק',
    linkOf: (name: string) => `לחבר את ${name} לחשבון`,
    linkPlaceholder: 'לחבר לחשבון…',
    linked: (name: string) => `מחובר לחשבון של ${name}`,
    noAccount: 'בלי חשבון',
    invalidName: 'שם של עד 40 תווים.',
    duplicate: 'כבר יש מבשל בשם הזה.',
    full: 'אפשר עד 30 מבשלים בלי חשבון.',
    error: 'השמירה נכשלה. נסו שוב.',
  },
  notify: {
    settingsTitle: 'התראות בטלפון ובמייל',
    settingsHint:
      'תזכורת כשמגיע הזמן להתחיל להכין, ובערב לפני הכנה מוקדמת (הפשרה, השריה). השעות לפי "תזכורות ביומן". ארוחה שנקבע לה מבשל: רק למבשל.',
    push: 'התראה בטלפון',
    pushHint: 'במכשיר הזה. באייפון: רק כשהאפליקציה נוספה למסך הבית (iOS 16.4 ומעלה).',
    email: 'מייל',
    emailHint: (email: string) => `ל-${email}`,
    weekPlan: 'תזכורת לתכנן את השבוע הבא',
    weekPlanHint: 'בערב שלפני תחילת השבוע, אם עוד לא תוכנן כלום.',
    save: 'שמירה',
    saved: 'נשמר',
    error: 'השמירה נכשלה. נסו שוב.',
    pushUnsupported:
      'הדפדפן הזה לא תומך בהתראות. באייפון: מוסיפים את האפליקציה למסך הבית ופותחים משם.',
    pushNotConfigured: 'התראות בטלפון עוד לא הופעלו באפליקציה.',
    pushDenied: 'ההתראות חסומות בהגדרות המכשיר. מאפשרים אותן שם ומנסים שוב.',
    pushFailed: 'לא הצלחנו להפעיל התראות במכשיר הזה. נסו שוב.',
    pushOtherDevices: 'התראות פעילות במכשיר אחר. אפשר להפעיל גם כאן.',
    test: 'שליחת התראת בדיקה',
    startTitle: (meal: string) => `מתחילים להכין: ${meal}`,
    weekPlanTitle: 'עוד לא תכננת את השבוע הבא',
    weekPlanBody: (planner: string) => `בלוח "${planner}". אפשר לבקש המלצה לשבוע.`,
    emailFooter: 'אפשר לכבות את המיילים בהגדרות האפליקציה.',
  },
  // v2.22.0: כמה זמן יש להכין כל ארוחה (DESIGN §5.5)
  time: {
    levels: { little: 'מעט', normal: 'רגיל', lots: 'הרבה' },
    badges: { little: '⚡ מעט זמן', lots: '⏳ הרבה זמן' },
    meal: 'כמה זמן יש להכין',
    mealHint: (minutes: number | undefined) =>
      minutes === undefined
        ? 'ההמלצה בוחרת מכל המאכלים, בלי הגבלת זמן.'
        : `ההמלצה מעדיפה מאכלים שמוכנים עד ${minutes} דקות.`,
    cell: (meal: string, day: string) => `כמה זמן יש ל${meal}, ${day}`,
    dayToggle: 'מעט זמן בכל הארוחות',
    fixedHint: 'כל הארוחות ביום הזה קבועות עם מעט זמן. משנים בהגדרות הלוח.',
    settingsTitle: 'זמן ותנור לכל ארוחה',
    settingsCell: (meal: string, day: string) => `כמה זמן יש ל${meal} של יום ${day}`,
    settingsHint:
      'ההמלצות בוחרות מאכלים לפי הזמן. "הרבה": בלי הגבלה. "בלי תנור": בלי מאכלים שנכנסים לתנור. אפשר לשנות לשבוע מסוים בטבלה של "המלצה לשבוע", או בארוחה עצמה.',
    littleMax: '"מעט": מאכלים עד כמה דקות',
    normalMax: '"רגיל": מאכלים עד כמה דקות',
    invalidMax: 'מספר בין 5 ל-240.',
    invalidNormalMax: 'מספר בין 5 ל-240, ולא פחות מהזמן של "מעט".',
  },
  // v2.7.0: נעילת יום או שבוע (DESIGN §5.10)
  lock: {
    day: 'נעילת היום',
    dayHint: 'אי אפשר לשנות את הארוחות עד שפותחים',
    badge: '🔒 נעול',
    week: 'נעילת השבוע',
    unlockWeek: 'פתיחת השבוע',
    editorNotice: 'היום נעול. כדי לשנות, פותחים את הנעילה מהתפריט של היום.',
    weekLocked: 'השבוע נעול. כדי לשנות ארוחות, פותחים את הנעילה.',
    // v2.18.0: שבוע שעבר ננעל אוטומטית
    pastWeekLocked: 'שבוע שעבר ננעל אוטומטית. כדי לשנות ארוחות, פותחים את הנעילה.',
  },
  schedule: {
    title: 'לוח זמנים',
    serveTime: 'שעת הגשה',
    noTimes: 'למאכלים בארוחה אין זמני הכנה. אפשר להוסיף אותם במאגר.',
    startAt: (time: string, total: string) => `מתחילים ב-${time} · ${total} עד ההגשה`,
    step: (s: {
      kind: 'active' | 'cook' | 'oven' | 'serve'
      name?: string
      minutes?: number
      tempC?: number
    }) => {
      const len = (n?: number) => (n ? ` (${n} דק׳)` : '')
      switch (s.kind) {
        case 'active':
          return `הכנה: ${s.name}${len(s.minutes)}`
        case 'cook':
          return `בישול: ${s.name}${len(s.minutes)}`
        case 'oven':
          return `לתנור ב-${s.tempC}°: ${s.name}${len(s.minutes)}`
        case 'serve':
          return 'הגשה'
      }
    },
    aheadTitle: 'להכין מראש',
    ahead: (time: string, kind: string, name: string, meal: string) =>
      `⏰ ${time} ${kind}: ${name}, ל${meal}`,
    advance: (dayOffset: number, time: string, kind: string, name: string) => {
      const day =
        dayOffset === 0 ? 'היום' : dayOffset === -1 ? 'יום קודם' : `${-dayOffset} ימים קודם`
      return `${kind} של ${name}: ${day} ב-${time}`
    },
  },
  recipe: {
    title: 'איפה המתכון',
    kindLabel: 'סוג המקור',
    none: 'לא צוין',
    kinds: { book: 'ספר', app: 'אפליקציה', link: 'קישור לאתר', note: 'הערה' },
    bookTitle: 'שם הספר',
    appTitle: 'שם האפליקציה',
    page: 'עמוד',
    url: 'קישור',
    note: 'הערה',
    preview: 'יוצג כך:',
    invalidUrl: 'קישור צריך להתחיל ב-https:// או ב-http://.',
    opensInNewTab: '(נפתח בלשונית חדשה)',
    describe: (r: {
      kind: 'book' | 'app' | 'link' | 'note'
      title?: string
      page?: string
      url?: string
      note?: string
    }) => {
      const parts: string[] = []
      if (r.kind === 'book') {
        parts.push(`📖 ${r.title ?? 'ספר'}`)
        if (r.page) parts.push(`עמ' ${r.page}`)
      } else if (r.kind === 'app') parts.push(`📱 ${r.title ?? 'אפליקציה'}`)
      else if (r.kind === 'link') {
        let host = 'מתכון'
        try {
          host = new URL(r.url ?? '').hostname.replace(/^www\./, '')
        } catch {
          // קישור לא תקין: נשאר "מתכון"
        }
        parts.push(`🔗 ${host}`)
      } else parts.push('📝')
      if (r.note) parts.push(r.note)
      return parts.join(', ')
    },
  },
  paprika: {
    title: 'ייבוא מפפריקה',
    chooseFile:
      'בפפריקה בוחרים מתכונים, ואז "Export" בפורמט Paprika Recipe Format. בוחרים כאן את הקובץ שנוצר (סיומת ‎.paprikarecipes‎). הקובץ נקרא רק בדפדפן.',
    fileLabel: 'קובץ ייצוא של פפריקה',
    errors: {
      notZip: 'הקובץ לא נקרא. ודאו שזה קובץ ‎.paprikarecipes‎ מפפריקה.',
      empty: 'לא נמצאו מתכונים בקובץ.',
      tooBig: 'הקובץ גדול מדי (עד 50MB). נסו לייצא פחות מתכונים בכל פעם.',
    },
    summary: (fresh: number, imported: number) =>
      imported > 0
        ? `${fresh} מתכונים לייבוא, ו-${imported} שכבר יובאו בעבר.`
        : `${fresh} מתכונים לייבוא.`,
    mappingTitle: 'איזו קטגוריה מתאימה לכל קטגוריה של פפריקה?',
    noCategory: 'בלי קטגוריה',
    mealsTitle: 'לאילו ארוחות המאכלים מתאימים?',
    recipesTitle: 'אילו מתכונים לייבא?',
    status: { imported: 'כבר יובא', sameName: 'יש מאכל בשם הזה', new: '' },
    confirm: (n: number) => (n === 1 ? 'ייבוא מתכון אחד' : `ייבוא ${n} מתכונים`),
    done: (n: number) => (n === 1 ? 'יובא מתכון אחד.' : `יובאו ${n} מתכונים.`),
    // v1.11.0: שיתוף מפפריקה באייפון דרך קיצור
    fromShortcut: 'המתכונים מפפריקה מוכנים בלוח ההעתקה. לוחצים כדי להדביק אותם כאן.',
    paste: 'הדבקת המתכונים מהקיצור',
    pasting: 'קורא…',
    orFile: 'או בוחרים קובץ:',
    pasteErrors: {
      denied: 'הדפדפן לא אישר לקרוא את לוח ההעתקה. לוחצים שוב ובוחרים "הדבקה".',
      empty: 'לוח ההעתקה ריק. מריצים שוב את הקיצור מתפריט השיתוף של פפריקה.',
      invalid: 'מה שבלוח ההעתקה הוא לא קובץ מפפריקה. בדקו שהקיצור מקודד את הקובץ ל-Base64.',
      tooBig: 'הקובץ גדול מדי (עד 50MB). נסו לשתף פחות מתכונים בכל פעם.',
    },
    shortcutTitle: 'שיתוף ישיר מפפריקה באייפון',
    shortcutIntro:
      'עם קיצור באפליקציית "קיצורים" אפשר לשתף מתכונים מפפריקה ישר לכאן, בלי לשמור קובץ. מכינים אותו פעם אחת:',
    shortcutSteps: [
      'פותחים את "קיצורים" ויוצרים קיצור חדש (+).',
      'בהגדרות הקיצור (ⓘ) מפעילים "הצגה בגיליון השיתוף" (Show in Share Sheet), ובסוגי הקלט משאירים רק "קבצים".',
      'מוסיפים את הפעולה "קידוד Base64" (Base64 Encode) על קלט הקיצור.',
      'מוסיפים את הפעולה "העתקה ללוח" (Copy to Clipboard).',
      'מוסיפים את הפעולה "פתיחת כתובות URL" (Open URLs) עם הכתובת שלמטה.',
      'קוראים לקיצור "לתכנון הארוחות" ושומרים.',
    ],
    shortcutUse:
      'בפפריקה: בוחרים מתכונים, "Share" או "Export", ו-Paprika Recipe Format. בגיליון השיתוף בוחרים "לתכנון הארוחות". האפליקציה נפתחת ב-Safari, ושם לוחצים "הדבקה".',
    shortcutSafari:
      'הקיצור פותח את Safari ולא את האפליקציה שבמסך הבית, ולכן בפעם הראשונה צריך להתחבר גם ב-Safari.',
    shortcutUrl: 'הכתובת לקיצור',
    copyUrl: 'העתקה',
    copied: 'הועתק',
  },
  foodImport: {
    fileTitle: 'ייבוא מאגר מקובץ',
    copyTitle: 'העתקת מאכלים מלוח אחר',
    chooseFile: 'בחרו קובץ JSON שיוצא מהאפליקציה.',
    choosePlanner: 'מאיזה לוח להעתיק?',
    noOtherPlanners: 'אין לך לוחות אחרים להעתיק מהם.',
    choosePlannerButton: 'בחירה',
    showNames: 'הצגת השמות',
    loading: 'טוען…',
    errors: {
      invalidJson: 'הקובץ לא נקרא. ודאו שזה קובץ JSON.',
      wrongFormat: 'זה לא קובץ מאגר של האפליקציה.',
      newerVersion: 'הקובץ נוצר בגרסה חדשה יותר של האפליקציה. עדכנו את הדף ונסו שוב.',
    },
    summaryFresh: (n: number) => `${n} מאכלים חדשים`,
    summaryDuplicates: (n: number) => `${n} מאכלים שכבר קיימים בשם הזה`,
    summarySkipped: (n: number) => `${n} פריטים לא תקינים ידולגו`,
    duplicatesQuestion: 'מה לעשות עם מאכלים שכבר קיימים?',
    modes: {
      skip: 'לדלג ולהשאיר את הקיימים',
      replace: 'להחליף את הקיימים בפרטים מהקובץ',
      add: 'להוסיף בכל זאת, כמאכל נוסף',
    },
    nothingToImport: 'אין מה לייבא.',
    confirm: 'ייבוא',
    importing: 'מייבא…',
    done: (added: number, replaced: number, skipped: number) =>
      `נוספו ${added}, הוחלפו ${replaced}, דולגו ${skipped}.`,
  },
  sharing: {
    title: 'חברים ושיתוף',
    intro: 'כל החברים בלוח רואים את התפריטים ואת המאגר. עורכים יכולים גם לשנות אותם.',
    me: '(אני)',
    roleOf: (name: string) => `התפקיד של ${name}`,
    remove: 'הסרה',
    confirmRemove: (name: string) => `להסיר את ${name} מהלוח? הוא יישאר מבשל בלי חשבון.`,
    yesRemove: 'כן, להסיר',
    cancel: 'ביטול',
    leave: 'עזיבת הלוח',
    confirmLeave: 'לעזוב את הלוח? הגישה אליו תחזור רק בהזמנה חדשה.',
    yesLeave: 'כן, לעזוב',
    inviteTitle: 'הזמנה ללוח',
    email: 'כתובת Gmail',
    emailPlaceholder: 'name@gmail.com',
    role: 'תפקיד',
    roleHints: {
      editor: 'אפשר לצפות ולערוך תפריטים, מאכלים והגדרות.',
      requester: 'אפשר לצפות בהכול ולבקש מאכלים לשבוע, בלי לערוך.',
      viewer: 'אפשר לצפות בהכול, בלי לערוך.',
    },
    invite: 'יצירת הזמנה',
    inviting: 'יוצר…',
    invalidEmail: 'כתובת המייל לא תקינה.',
    alreadyMember: 'הכתובת הזו כבר חברה בלוח.',
    allowlistHint: 'מי שתזמינו יקבל גישה לאפליקציה כשיצטרף דרך הקישור.',
    linkReady: (email: string) => `ההזמנה ל-${email} מוכנה. שלחו את הקישור:`,
    linkLabel: 'קישור הצטרפות',
    copy: 'העתקת הקישור',
    copied: 'הועתק',
    share: 'שליחה',
    shareText: (planner: string) => `הוזמנת לתכנן איתי ארוחות בלוח "${planner}":`,
    pendingTitle: 'הזמנות שממתינות',
    pendingRole: (role: string) => `הזמנה בתור ${role}`,
    cancelInvite: 'ביטול הזמנה',
    error: 'הפעולה נכשלה. נסו שוב.',
  },
  join: {
    title: 'הצטרפות ללוח',
    loading: 'בודק את ההזמנה…',
    invited: (planner: string, by: string) => `הוזמנת ללוח "${planner}" על ידי ${by}.`,
    role: (role: string) => `התפקיד שלך יהיה: ${role}.`,
    accept: 'הצטרפות',
    joining: 'מצטרף…',
    decline: 'לא עכשיו',
    notFound: (email: string) =>
      `לא מצאנו הזמנה פעילה לכתובת ${email} בלוח הזה. בקשו מבעלי הלוח לשלוח הזמנה לכתובת הזו.`,
    alreadyMember: 'כבר יש לך גישה ללוח הזה.',
    open: 'מעבר ללוח',
    continue: 'המשך לאפליקציה',
    error: 'ההצטרפות נכשלה. נסו שוב.',
  },
  connection: {
    offline: 'אין חיבור לרשת. אפשר להמשיך לעבוד, והשינויים יישמרו כשהחיבור יחזור.',
    writeFailed: 'שינוי שנעשה בלי רשת לא נשמר. בדקו את התפריט ונסו שוב.',
  },
  install: {
    title: 'התקנה למסך הבית',
    description: 'האפליקציה תיפתח כמו אפליקציה רגילה, במסך מלא, ותעבוד גם בלי חיבור לרשת.',
    button: 'התקנה',
    ios: 'באייפון: לוחצים על "שיתוף" בספארי, ואז על "הוספה למסך הבית".',
  },
  style: {
    title: 'מראה',
    hint: 'סגנון. הבחירה אישית, ולכל סגנון יש גרסה בהירה וגרסה כהה.',
    themeHint: 'בהיר או כהה. "לפי הסגנון": כל סגנון בתצוגה שמתאימה לו.',
    previewTitle: 'תצוגה מקדימה',
    previewChip: 'ערב',
    names: { classic: 'קלאסי', pop: 'פופ', night: 'לילה', pastel: 'פסטל' },
    layout: 'פריסה של הסגנון',
    layoutHint:
      'בטלפון: יום אחד בכל פעם עם פס ימים למעלה, ובלילה ובפסטל גם סרגל ניווט למטה. כבוי: הפריסה הרגילה בכל סגנון.',
  },
  background: {
    title: 'רקע',
    hint: 'הבחירה אישית, ומשתנה לפי כיוון המסך והתצוגה הבהירה או הכהה.',
    none: 'ללא רקע',
    auto: 'לפי הסגנון',
    recommended: 'מומלץ לסגנון',
    names: {
      vegetables: 'ירקות',
      dogs: 'כלבים',
      'happy-vegetables': 'ירקות שמחים',
      'kitchen-tools': 'כלי מטבח',
    } as Record<string, string>,
  },
  profile: {
    title: 'הפרופיל שלי',
    displayName: 'השם שמוצג באפליקציה',
    displayNameHint: 'כך יראו אותך אחרים בלוחות משותפים.',
    invalid: (max: number) => `השם צריך להכיל בין 1 ל-${max} תווים.`,
  },
  week: {
    title: 'התפריט השבועי',
    dayStrip: 'ימי השבוע',
    progress: (planned: number, total: number) => `${planned} מתוך ${total} ארוחות מתוכננות`,
    progressLabel: 'השבוע מתמלא',
    previous: 'השבוע הקודם',
    next: 'השבוע הבא',
    thisWeek: 'השבוע',
    range: (from: string, to: string) => `${from} – ${to}`,
    today: 'היום',
    empty: 'אין תכנון',
    emptyWeekHint:
      'השבוע עוד ריק. לוחצים על ארוחה כדי להוסיף לה מאכלים, או על "המלצה לשבוע" כדי למלא את כל השבוע בבת אחת.',
    add: 'הוספה',
    copyWeek: 'העתקת השבוע',
    copyDay: 'העתקת היום',
    clearWeek: 'ניקוי השבוע',
    clearDay: 'ניקוי היום',
    dinersBadge: (n: number) => `${n} סועדים`,
    leftover: 'שאריות',
    skipped: 'לא רלוונטית',
    error: 'לא הצלחנו לטעון את התפריט. נסו לרענן.',
    viewerNotice: 'יש לך הרשאת צפייה בלבד בלוח הזה.',
    requesterNotice:
      'בתפקיד מבקש אפשר לבקש מאכלים לשבוע, למטה ב"בקשות לשבוע". מי שעורך את הלוח יתחשב בהם בתפריט.',
    relative: (weeks: number) =>
      weeks === 0
        ? 'השבוע'
        : weeks === 1
          ? 'בשבוע הבא'
          : weeks === -1
            ? 'בשבוע שעבר'
            : weeks > 0
              ? `בעוד ${weeks} שבועות`
              : `לפני ${-weeks} שבועות`,
  },
  mealEditor: {
    title: (meal: string, day: string) => `${meal}, ${day}`,
    items: 'מה אוכלים',
    noItems: 'עוד לא נבחר כלום.',
    search: 'חיפוש במאגר או שם חופשי',
    addFree: (name: string) => `הוספת "${name}" כפריט חופשי`,
    freeItem: 'פריט חופשי',
    leftoverTag: 'שאריות',
    leftoversTitle: 'שאריות שאפשר לאכול',
    leftoverOption: (name: string, day: string, servings: number) =>
      `${name} · מ${day}, ${servings === 1 ? 'מנה אחת' : `${servings} מנות`}`,
    skipped: 'הארוחה לא רלוונטית',
    skippedHint: 'למשל כשלא אוכלים בבית. הארוחה לא תקבל המלצה.',
    remove: (name: string) => `הסרת ${name}`,
    servings: 'מנות',
    servingsHint:
      'כמה מנות מכינים מכל פריט. מתמלא לפי המאכל או לפי מספר הסועדים. יותר מהסועדים: השאר יוצע כשאריות. פחות: כדאי להשלים במאכל נוסף.',
    servingsShort: (n: number) => (n === 1 ? 'חסרה מנה אחת' : `חסרות ${n} מנות`),
    servingsExtra: (n: number) => (n === 1 ? 'מנה אחת לשאריות' : `${n} מנות לשאריות`),
    diners: 'סועדים',
    note: 'הערה',
    notePlaceholder: 'למשל: אוכלים אצל סבתא',
    save: 'שמירה',
    saving: 'שומר…',
    clear: 'ניקוי הארוחה',
    recommend: 'המלצה',
    reroll: 'הגרלה מחדש',
    recommending: 'ממליץ…',
    lock: (name: string) => `נעילת ${name}`,
    lockHint: 'פריט נעול נשאר בהגרלה מחדש.',
    noMatch: 'אין במאגר מאכלים שמתאימים לתבנית של הארוחה הזו. אפשר לשנות את התבנית בהגדרות.',
    error: 'השמירה נכשלה. נסו שוב.',
  },
  // v2.19.0: חלבון מבשר ולא מבשר (DESIGN §5.1)
  protein: {
    meatFood: 'החלבון הוא בשר',
    meatTag: 'חלבון · בשר',
    slotLabel: (n: number) => `איזה חלבון במשבצת ${n}`,
    kinds: { any: 'כל חלבון', meat: 'בשר', nonMeat: 'לא בשר' },
    slotHint: 'ההמלצה בוחרת רק חלבון מהסוג הזה. חלבון אחר שמוסיפים ידנית עדיין ממלא את המשבצת.',
    noMeatFoods:
      'אף מאכל במאגר לא מסומן "החלבון הוא בשר", ולכן ההמלצה תשאיר את המשבצת ריקה. מסמנים בעורך המאכל.',
  },
  // v2.20.0: פחמימה קטנה או גדולה (DESIGN §5.1)
  carb: {
    foodSize: 'גודל הפחמימה',
    unset: 'לא צוין',
    foodSizes: { small: 'קטנה', large: 'גדולה' },
    tags: { small: 'פחמימה · קטנה', large: 'פחמימה · גדולה' },
    slotLabel: (n: number) => `איזו פחמימה במשבצת ${n}`,
    kinds: { any: 'כל פחמימה', small: 'פחמימה קטנה', large: 'פחמימה גדולה' },
    slotHint:
      'ההמלצה בוחרת רק פחמימה שמסומנת בגודל הזה. פחמימה אחרת שמוסיפים ידנית עדיין ממלאת את המשבצת.',
    noFoods:
      'אף פחמימה במאגר לא מסומנת בגודל הזה, ולכן ההמלצה תשאיר את המשבצת ריקה. מסמנים בעורך המאכל.',
  },
  // v2.20.0: ימים מותרים וארוחות בלי תנור (DESIGN §5.14)
  limits: {
    foodDays: 'באילו ימים מכינים',
    foodDaysHint:
      'בלי סימון: בכל יום. ההמלצות מציעות את המאכל רק בימים שסומנו. שאריות שלו מוצעות גם אחריהם.',
    onlyDays: (days: string) => `רק בימים: ${days}`,
    prepMeals: 'לאילו ארוחות מכינים',
    prepMealsHint:
      'בלי סימון: לכל הארוחות שהמאכל מתאים להן. סימנתם רק חלק? בשאר הארוחות יוצעו רק שאריות שלו. למשל סלט שמכינים לערב, והשאריות גם לצהריים.',
    onlyMeals: (meals: string) => `מכינים רק ל: ${meals}`,
    noOven: 'בלי תנור',
    noOvenMealHint: 'ההמלצה לא תבחר לארוחה הזו מאכלים שנכנסים לתנור.',
    noOvenCell: (meal: string, day: string) => `בלי תנור ב${meal}, ${day}`,
    noOvenDefault: (meal: string, day: string) => `בלי תנור ב${meal} של יום ${day}`,
    noOvenFoods:
      'אף מאכל במאגר לא מסומן "נכנס לתנור", ולכן זה עוד לא ישפיע. מסמנים בעורך המאכל, תחת "זמני הכנה".',
    needsOven: 'נכנס לתנור',
    foodWeekMax: 'עד כמה פעמים בשבוע',
    foodWeekMaxHint:
      'ריק: בלי הגבלה. נספר רק מה שמכינים, ושאריות לא נספרות. ההמלצות לא יעברו את המספר.',
    invalidWeekMax: (max: number) => `מספר שלם בין 1 ל-${max}, או ריק.`,
    weekMax: (n: number) => (n === 1 ? 'עד פעם בשבוע' : `עד ${n} פעמים בשבוע`),
    // v2.26.0: אותה מנה לא חוזרת באותו יום (DESIGN §5.19)
    sameDay: 'כבר בארוחה אחרת באותו יום',
    weekMaxReached: (n: number) => (n === 1 ? 'כבר בתפריט השבוע' : `כבר ${n} פעמים השבוע`),
    countedIn: (limit: string) => `נספר יחד עם מאכלים אחרים. ${limit}`,
    shared: (name: string, text: string) => `${name}: ${text}`,
  },
  templates: {
    title: 'תבניות ארוחה',
    intro: 'ההמלצות ממלאות כל ארוחה לפי התבנית שלה: כל משבצת היא מאכל אחד, מאחת הקטגוריות שבחרתם.',
    slot: (n: number) => `משבצת ${n}`,
    removeSlot: (meal: string, n: number) => `הסרת משבצת ${n} מ${meal}`,
    addSlot: 'הוספת משבצת',
    reset: 'חזרה לברירת המחדל',
    empty: 'אין משבצות. ההמלצה לא תמלא את הארוחה הזו.',
    pickCategory: 'בחרו לפחות קטגוריה אחת בכל משבצת.',
  },
  recommend: {
    day: 'המלצה ליום',
    week: 'המלצה לשבוע',
    dayTitle: (day: string) => `המלצה ל${day}`,
    weekTitle: 'המלצה לשבוע',
    intro: 'ההמלצה ממלאת רק ארוחות ריקות, ונשמרת רק כשמאשרים. אפשר לערוך כל ארוחה אחר כך.',
    nothingEmpty: 'כל הארוחות כבר מתוכננות.',
    setupIntro:
      'כמה סועדים בכל ארוחה? המספרים לפי ברירת המחדל של הלוח. 0 או ✕: הארוחה לא רלוונטית ולא תקבל המלצה. מתחת למספר בוחרים כמה זמן יש להכין. ארוחות שכבר מתוכננות מסומנות ב-—.',
    setupIntroNamed:
      'מי אוכל בכל ארוחה? השמות לפי ברירת המחדל של הלוח, ולחיצה עליהם משנה אותם. ✕: הארוחה לא רלוונטית ולא תקבל המלצה. מתחת לשמות בוחרים כמה זמן יש להכין. ארוחות שכבר מתוכננות מסומנות ב-—.',
    dayColumn: 'יום',
    planned: 'כבר מתוכננת',
    dinersCell: (meal: string, day: string) => `סועדים ב${meal}, ${day}`,
    skip: (label: string) => `לא רלוונטית: ${label}`,
    skipHint: 'ארוחה לא רלוונטית',
    invalidDiners: (max: number) => `מספר הסועדים צריך להיות בין 0 ל-${max}.`,
    next: 'להמלצה',
    back: 'חזרה',
    noMatch: 'אין מאכל מתאים',
    reroll: 'הגרלה מחדש',
    save: 'שמירת ההמלצה',
    saving: 'שומר…',
    error: 'הפעולה נכשלה. נסו שוב.',
    // v2.13.0: בקשות לשבוע (DESIGN §5.12)
    requestsTitle: 'בקשות לשבוע',
    requestsHint:
      'מאכל מבוקש נכנס לארוחה מתאימה לפני ההגרלה. אפשר לדלג על בקשה בהמלצה הזו בלי למחוק אותה.',
    useRequest: (food: string, by: string) => `${food} (${by})`,
    requested: 'בקשה',
    requestedBy: (by: string) => `בקשה של ${by}`,
    unplacedTitle: 'בקשות שלא נכנסו',
    unplaced: {
      missing: 'המאכל כבר לא במאגר',
      noMeal: 'אין ארוחה ריקה שמתאימה לו',
      prepMeal: 'לא מכינים אותו לארוחה הזו',
      day: 'לא מכינים אותו ביום הזה',
      oven: 'הוא נכנס לתנור, והארוחה בלי תנור',
      cook: 'המבשל לא יודע להכין אותו',
      meat: 'הבשר לא זמין השבוע',
      diners: 'אף אחד מהסועדים לא אוהב אותו',
      weekMax: 'הוא כבר בתפריט כמספר הפעמים שמותר בשבוע',
      sameDay: 'הוא כבר בארוחה אחרת באותו יום',
    },
  },
  // v2.23.0: מגבלות משותפות לכמה מאכלים, בהגדרות (DESIGN §5.16)
  weekLimits: {
    title: 'מגבלות שבועיות משותפות',
    hint: 'כמה מאכלים שנספרים יחד. למשל "ביצה" עד 3 פעמים בשבוע, עם חביתה ושקשוקה. שאריות לא נספרות. למאכל אחד קובעים את המספר בעורך המאכל.',
    empty: 'אין עדיין מגבלות משותפות.',
    add: 'הוספת מגבלה',
    name: 'שם המגבלה',
    namePlaceholder: 'למשל: ביצה',
    max: 'עד כמה פעמים בשבוע, יחד',
    foods: 'המאכלים שנספרים יחד',
    foodsHint: 'חפשו והוסיפו לפחות שני מאכלים.',
    search: 'הוספת מאכל למגבלה',
    removeFood: (name: string) => `הסרת ${name}`,
    edit: 'עריכה',
    editOf: (name: string) => `עריכת המגבלה ${name}`,
    remove: 'מחיקה',
    removeOf: (name: string) => `מחיקת המגבלה ${name}`,
    confirmRemove: (name: string) => `למחוק את המגבלה ${name}?`,
    yesRemove: 'כן, למחוק',
    save: 'שמירה',
    cancel: 'ביטול',
    invalidName: 'שם של עד 40 תווים.',
    duplicate: 'כבר יש מגבלה בשם הזה.',
    invalidMax: (max: number) => `מספר שלם בין 1 ל-${max}.`,
    pickFoods: 'בחרו לפחות שני מאכלים.',
    full: 'אפשר עד 20 מגבלות משותפות.',
    error: 'השמירה נכשלה. נסו שוב.',
  },
  // v2.13.0: בקשות למאכלים לשבוע, במסך השבוע (DESIGN §5.12)
  requests: {
    title: 'בקשות לשבוע',
    hint: 'מאכלים מהמאגר שביקשו לשבוע הזה. ההמלצה לשבוע וליום מכניסה אותם לתפריט.',
    empty: 'אין בקשות לשבוע הזה.',
    add: 'בקשת מאכל',
    addTitle: 'בקשת מאכל לשבוע',
    search: 'איזה מאכל?',
    noResults: 'אין מאכל כזה במאגר.',
    chosen: (name: string) => `נבחר: ${name}`,
    change: 'החלפה',
    day: 'באיזה יום?',
    anyDay: 'מתי שנוח',
    meal: 'לאיזו ארוחה?',
    anyMeal: 'כל ארוחה',
    save: 'בקשה',
    saving: 'שומר…',
    chooseFood: 'בחרו מאכל מהמאגר.',
    error: 'הבקשה לא נשמרה. נסו שוב.',
    removeError: 'הבקשה לא נמחקה. נסו שוב.',
    remove: (name: string) => `מחיקת הבקשה: ${name}`,
    by: (name: string) => `ביקש: ${name}`,
    inMenu: (where: string) => `בתפריט: ${where}`,
    missingFood: 'מאכל שכבר לא במאגר',
    count: (n: number) => (n === 1 ? 'בקשה אחת' : `${n} בקשות`),
  },
  // v2.21.0: בשר זמין לשבוע (DESIGN §5.15)
  meat: {
    title: 'בשר לשבוע',
    hint: 'אילו מנות בשר יש לכם השבוע. ההמלצות וההצעות משתמשות רק בהן.',
    unlimited: 'עוד לא בחרתם, ולכן כל מנות הבשר במאגר זמינות.',
    none: 'שבוע בלי בשר.',
    count: (n: number, total: number) => `${n} מתוך ${total}`,
    choose: 'בחירת בשר',
    dialogTitle: 'איזה בשר זמין השבוע?',
    dialogHint:
      'סמנו את מה שיש בבית או שתקנו לשבוע הזה. ברשימה מופיעים מאכלים שמסומן בהם "החלבון הוא בשר".',
    group: 'מנות בשר',
    selectAll: 'סימון הכול',
    clearAll: 'ניקוי הכול',
    save: 'שמירה',
    saving: 'שומר…',
    reset: 'ביטול הבחירה',
    error: 'הבחירה לא נשמרה. נסו שוב.',
    unavailable: 'לא זמין השבוע',
    conflicts: (names: string[]) => `בתפריט אבל לא זמין השבוע: ${names.join(', ')}`,
    inRecommend: (names: string[]) =>
      names.length === 0 ? 'שבוע בלי בשר.' : `בשר זמין השבוע: ${names.join(', ')}`,
  },
  copy: {
    dayTitle: (day: string) => `העתקת ${day}`,
    weekTitle: 'העתקת השבוע',
    toDate: 'לאיזה תאריך?',
    toWeek: 'לאיזה שבוע? (בחרו יום כלשהו בשבוע)',
    weekTarget: (from: string, to: string) => `השבוע של ${from} – ${to}`,
    overwriteWarning: 'התכנון הקיים ביעד יוחלף.',
    confirm: 'העתקה',
    copying: 'מעתיק…',
    sameTarget: 'בחרו יעד אחר מהמקור.',
    done: 'הועתק.',
    doneSkipped: (n: number) =>
      n === 1 ? 'הועתק, חוץ מיום אחד נעול.' : `הועתק, חוץ מ-${n} ימים נעולים.`,
    error: 'ההעתקה נכשלה. נסו שוב.',
  },
  clear: {
    dayTitle: (day: string) => `ניקוי ${day}`,
    weekTitle: (from: string, to: string) => `ניקוי השבוע ${from} – ${to}`,
    question: (meals: number) =>
      meals === 1 ? 'למחוק את הארוחה המתוכננת?' : `למחוק את כל ${meals} הארוחות המתוכננות?`,
    undoHint: 'אפשר לבטל מיד אחרי המחיקה.',
    confirm: 'מחיקה',
    clearing: 'מוחק…',
    error: 'המחיקה נכשלה. נסו שוב.',
    cleared: (meals: number) => (meals === 1 ? 'ארוחה אחת נמחקה.' : `${meals} ארוחות נמחקו.`),
    undo: 'ביטול',
    undoing: 'משחזר…',
    undoError: 'השחזור נכשל. נסו שוב.',
  },
  weekDaysShort: ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'],
  weekDays: ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'],
  notConfigured: 'האפליקציה עדיין לא מחוברת ל-Firebase.',
  theme: {
    label: 'תצוגה',
    style: 'לפי הסגנון',
    light: 'בהיר',
    dark: 'כהה',
  },
  footer: {
    builtBy: (name: string) => `נבנה על ידי ${name}`,
    version: (version: string) => `גרסה ${version}`,
    privacy: 'מדיניות פרטיות',
    guide: 'מדריך',
  },
  guide: {
    title: 'מדריך קצר',
    sections: [
      {
        title: 'התפריט השבועי',
        items: [
          'לוחצים על ארוחה כדי להוסיף לה מאכלים מהמאגר. אפשר גם לכתוב פריט חופשי שלא נמצא במאגר.',
          'לכל ארוחה קובעים מספר סועדים והערה. מנות של כל פריט מתמלאות לבד: כמה שיוצא מהמאכל, ואם לא צוין, כמספר הסועדים. אפשר לשנות אותן.',
          'אם מכינים יותר מנות מהסועדים, העודף מוצע כשאריות. אם פחות, עורך הארוחה מציין כמה מנות חסרות.',
          'בהגדרות, בכרטיס "סועדים", מכניסים את שמות הסועדים ומי אוכל בכל ארוחה. בכל מאכל במאגר מסמנים מי אוהב לאכול אותו, וההמלצות בוחרות מאכלים שכל מי שאוכל בארוחה אוהב.',
          'כשאין מאכל אחד שמתאים לכולם, ההמלצה מפצלת מנה אחת בארוחה לכמה מאכלים, אם כל הארוחה עדיין מוכנה בזמן שיש לה. בעורך הארוחה אפשר לשנות בשביל מי כל מאכל.',
          'ארוחה שלא אוכלים בבית מסמנים "הארוחה לא רלוונטית", והיא לא תקבל המלצה.',
          'החצים בראש המסך עוברים לשבוע הקודם או הבא, כולל שבועות שעברו.',
          'ב"בשר לשבוע", מתחת לימים, בוחרים אילו מנות בשר יש השבוע. ההמלצות וההצעות משתמשות רק בהן. בלי בחירה כל הבשר זמין.',
          'לחיצה על שם היום פותחת תפריט קטן עם הפעולות של אותו יום: מעט זמן בכל הארוחות, המלצה ליום, העתקה, נעילה וניקוי.',
          '"נעילת היום" בתפריט של היום, או "נעילת השבוע" בראש המסך, מונעים כל שינוי בארוחות עד שפותחים את הנעילה. ביום נעול רואים את הארוחות, בלי תיבות להוספת אוכל, והעתקה וניקוי של השבוע מדלגים עליו.',
          '"העתקת היום" ו"העתקת השבוע" מעתיקים את התכנון לתאריך אחר. "ניקוי היום" ו"ניקוי השבוע" מוחקים אותו, ואפשר לבטל מיד אחרי.',
        ],
      },
      {
        title: 'שאריות',
        items: [
          'בעורך המאכל רושמים כמה מנות יוצאות מהכנה אחת. כשמכינים יותר ממה שאוכלים, מה שנשאר מוצע ב"שאריות שאפשר לאכול" ביומיים הבאים.',
          'שאריות מוצעות רק לארוחות שהמאכל מתאים להן, וההמלצות מעדיפות אותן על הכנה חדשה.',
          'כשהשאריות לא מספיקות לכולם, ההמלצות מוסיפות עוד מאכל מאותו סוג למנות שחסרות.',
          'בתפריט השבועי מאכל שהוא שאריות מסומן במדבקה "שאריות" ליד שמו.',
        ],
      },
      {
        title: 'הוספת מאכל לארוחה',
        items: [
          'עוד לפני שמקלידים מוצגים מאכלים שמתאימים לארוחה, קודם מה שעוד חסר בה ומה שלא אכלתם מזמן. "אחרונים" מוסיפים בלחיצה אחת.',
          "הצ'יפים מסננים לפי סוג המאכל. מה שעוד חסר בארוחה לפי התבנית מסומן.",
          'החיפוש סולח על שגיאות הקלדה ועל כתיב מלא או חסר, ומבין שמות כלליים: "דג" מוצא גם סלמון.',
          'Enter מוסיף את התוצאה הראשונה. מאכל שלא קיים אפשר ליצור במאגר מתוך הארוחה.',
        ],
      },
      {
        title: 'עדכון לגרסה חדשה',
        items: [
          'כשעולה גרסה חדשה מופיעה למעלה ההודעה "יש גרסה חדשה של האפליקציה". לוחצים "לעדכן עכשיו", והאפליקציה נטענת מחדש באותו מסך.',
          'האפליקציה בודקת כשפותחים אותה, כשחוזרים אליה מהרקע, ופעם ברבע שעה. "אחר כך" סוגר את ההודעה עד הבדיקה הבאה.',
        ],
      },
      {
        title: 'התראות בטלפון ובמייל',
        items: [
          'בהגדרות, "התראות בטלפון ובמייל": מפעילים כל ערוץ בנפרד. ההגדרה אישית.',
          'ההתראה מגיעה כשמגיע הזמן להתחיל להכין, ובערב לפני הכנה מוקדמת כמו הפשרה. ארוחה שנקבע לה מבשל: רק למבשל.',
          'באייפון התראות בטלפון עובדות רק כשהאפליקציה נוספה למסך הבית, ומפעילים אותן מתוכה.',
        ],
      },
      {
        title: 'שיתוף מפפריקה באייפון',
        items: [
          'במאגר, "עוד" ואז "ייבוא מפפריקה": שם מוסבר איך מכינים פעם אחת קיצור באפליקציית "קיצורים".',
          'אחר כך משתפים מתכונים מפפריקה ל"לתכנון הארוחות", והאפליקציה נפתחת עם מסך הייבוא. לוחצים "הדבקה" ומאשרים.',
        ],
      },
      {
        title: 'מי מבשל',
        items: [
          'בעורך המאכל מסמנים מי יודע להכין אותו. בלי סימון, כל אחד.',
          'בהגדרות, ב"מבשלים בלי חשבון", מוסיפים מבשל לפי שם, למשל ילד. הוא מופיע בכל מקום שבוחרים מבשל, אבל לא מקבל התראות. כשהוא מצטרף ללוח, מחברים אותו לחשבון שלו, וכל הסימונים שלו נשארים.',
          'מי שעוזב את הלוח או מוסר ממנו נשאר מבשל בלי חשבון, עם אותו השם והסימונים. אם הוא חוזר ללוח, הוא מתחבר אליהם מחדש.',
          'בהגדרות הלוח קובעים מי מבשל בדרך כלל בכל ארוחה בכל יום, או "לא משנה". בעורך הארוחה אפשר לבחור מבשל אחר לארוחה מסוימת.',
          'ההמלצות מציעות רק מאכלים שהמבשל יודע להכין. אם חסר מאכל מתאים, מוצגת הערה.',
          'במאגר ובמסך השבוע אפשר לסנן לפי מבשל.',
        ],
      },
      {
        title: 'המלצות',
        items: [
          '"המלצה" בעורך הארוחה ממלאת את הארוחה מהמאגר, בגיוון לפי מה שאכלתם בשבועיים האחרונים ועם עדיפות למועדפים.',
          'אותה מנה לא מומלצת בשתי ארוחות באותו יום, גם לא כשאריות. אם אין מאכל אחר שמתאים, המקום נשאר ריק, ואפשר להוסיף ידנית.',
          'ההמלצות גם נמנעות מלהכין את אותה מנה יום אחרי יום, אלא אם אין מאכל אחר שמתאים. שאריות מיום קודם כן מומלצות.',
          'נועלים פריט עם 🔒, ו"הגרלה מחדש" מחליפה רק את מה שלא נעול.',
          '"המלצה ליום" ו"המלצה לשבוע" ממלאות רק ארוחות ריקות. קודם קובעים בטבלה כמה סועדים בכל ארוחה, ו-0 או ✕ מסמנים ארוחה כלא רלוונטית. אחר כך מוצגת טיוטה לאישור לפני השמירה.',
          'בהגדרות, ב"תבניות ארוחה", קובעים מה כל ארוחה כוללת, למשל ערב: חלבון, פחמימה וירק. אפשר לבחור גם חלבון מבשר או לא, ופחמימה קטנה או גדולה, לפי הסימון בעורך המאכל.',
          '"בלי תנור" מסמנים לארוחה מסוימת בטבלה של "המלצה לשבוע" או בעורך הארוחה, וההמלצה לא תבחר לה מאכלים שנכנסים לתנור. ארוחה שהיא כזו בכל שבוע, למשל שלישי בערב, מסמנים בהגדרות הלוח.',
          'מאכל שמכינים רק בחלק מהימים, למשל רק בסוף השבוע: מסמנים בעורך המאכל את הימים, והוא יומלץ רק בהם.',
          'מאכל שמכינים רק לארוחה אחת אבל אוכלים את השאריות שלו גם באחרת, למשל סלט: מסמנים את שתי הארוחות ב"מתאים לארוחות", ואת הארוחה שמכינים אותו לה ב"לאילו ארוחות מכינים".',
          'מאכל שיוצאות ממנו יותר מנות ממה שאוכלים: ההמלצה לשבוע משבצת את השאריות שלו בארוחות של היומיים הבאים.',
        ],
      },
      {
        title: 'זמני הכנה וימים עמוסים',
        items: [
          'בעורך המאכל מזינים זמן הכנה, בישול, תנור (טמפרטורה ודקות) והכנה מוקדמת כמו הפשרה או השריה.',
          'בעורך הארוחה קובעים שעת הגשה, ומוצג מתי להתחיל ובאיזה סדר. מאכלים בטמפרטורות שונות נכנסים לתנור אחד אחרי השני.',
          'הכנה מוקדמת מופיעה על היום שבו צריך לעשות אותה, עם השעה.',
          'לכל ארוחה קובעים כמה זמן יש להכין: מעט, רגיל או הרבה, וההמלצות בוחרות מאכלים שמספיקים להכין. קובעים בטבלה של "המלצה לשבוע", בעורך הארוחה, או לכל השבועות בהגדרות הלוח, ושם גם כמה דקות כל רמה.',
        ],
      },
      {
        title: 'תזכורות ביומן',
        items: [
          '"ליומן" במסך השבוע מוריד את השבוע כקובץ יומן. בטלפון היומן נפתח ומציע להוסיף את האירועים.',
          'לכל ארוחה יש אירוע שמתחיל כשצריך להתחיל לבשל, ולכל הכנה מוקדמת אירוע משלה. אחרי שינוי בתפריט מורידים שוב.',
          'בהגדרות האישיות, ב"תזכורות ביומן", קובעים כמה דקות מראש מגיעה ההתראה, ובאיזו שעה בערב מזכירים הכנה שצריך לעשות בלילה או מוקדם בבוקר.',
          'שם גם "זמן הכנה כשלא צוין" (30 דקות אם לא שינו): ארוחה שלאף מאכל בה אין זמן הכנה מתחילה כך לפני שעת הארוחה, וההתראה מגיעה לפני כן.',
        ],
      },
      {
        title: 'המאגר',
        items: [
          'במסך "מאגר" מוסיפים מאכלים, מסננים לפי קטגוריה ומסמנים מועדפים.',
          'לכל מאכל אפשר לרשום כמה מנות יוצאות ממנו.',
          'ב"איפה המתכון" רושמים ספר ועמוד, אפליקציה, קישור לאתר או הערה. המקור מוצג במאגר ובעורך הארוחה, וקישור נפתח בלחיצה.',
          'ב"ייבוא וייצוא" שבמאגר אפשר לייבא מתכונים מפפריקה: מייצאים מפפריקה קובץ ‎.paprikarecipes‎, בוחרים קטגוריות וארוחות, ומאשרים. מתכון שכבר יובא לא ייובא שוב.',
          'מאכל שכבר לא מכינים מעבירים לארכיון: הוא לא מוצע יותר, אבל נשאר בהיסטוריה.',
        ],
      },
      {
        title: 'הגדרות הלוח',
        items: [
          'ההגדרות מחולקות ל"הלוח", שחל על כל מי שמשתמש בלוח, ול"אישי", שחל רק עליך ובכל הלוחות. כל קובייה בהגדרות נפתחת ונסגרת בלחיצה על הכותרת.',
          'בהגדרות הלוח קובעים כמה סועדים יש בדרך כלל בכל ארוחה, ומפעילים ארוחות ביניים.',
        ],
      },
      {
        title: 'לוחות ושיתוף',
        items: [
          'לוח הוא תפריט משותף, למשל של הבית. ב"הלוחות שלי" יוצרים לוח נוסף, ועוברים ביניהם בלחיצה על שם הלוח בראש המסך.',
          'בהגדרות, ב"שיתוף", מזמינים בני בית לפי כתובת Gmail ושולחים להם את הקישור. עורך יכול לתכנן, וצופה רק רואה.',
        ],
      },
      {
        title: 'קיצורי מקלדת',
        items: [
          'במחשב: חצים לשבוע הקודם והבא, T לשבוע הנוכחי, R להמלצה לשבוע, / לחיפוש במאגר, ו-Ctrl+Z לביטול הפעולה האחרונה (גם אחרי שמירת ארוחה, המלצה, העתקה או ניקוי). ? מציג את כל הקיצורים.',
        ],
      },
      {
        title: 'התאמה אישית',
        items: [
          'כפתור שלושת הקווים פותח את תפריט הצד. במחשב ובטאבלט הוא מתקפל לפס אייקונים.',
          'לכל סגנון יש גם פריסה משלו. בטלפון, בפופ, בלילה ובפסטל רואים יום אחד בכל פעם ובוחרים יום בפס הימים שלמעלה. בלילה ובפסטל יש גם סרגל ניווט למטה, וכפתור ההמלצה צף על המסך. בפופ ובפסטל מוצג כמה ארוחות כבר מתוכננות. במחשב, הפופ מציג את השבוע בשבעה טורים, הלילה מציג את היום ככרטיס גדול, והפסטל מציג טבלה עם פס צבעוני לכל ארוחה. לחזרה לפריסה הרגילה מבטלים את "פריסה של הסגנון" בכרטיס "מראה".',
          'בהגדרות האישיות, בכרטיס "מראה", בוחרים סגנון (קלאסי, פופ, לילה או פסטל) ותצוגה בהירה, כהה או לפי הסגנון (פופ ופסטל בהירים, לילה וקלאסי כהים), ורואים תצוגה מקדימה. שם גם בוחרים רקע ואת השם שמוצג לאחרים. הרקע "לפי הסגנון" מתאים את עצמו לסגנון.',
          'אפשר להתקין את האפליקציה למסך הבית, והיא עובדת גם בלי חיבור לרשת. השינויים נשמרים כשהחיבור חוזר.',
        ],
      },
    ],
  },
  modal: {
    close: 'סגירה',
    cancel: 'ביטול',
  },
  privacy: {
    title: 'מדיניות פרטיות',
    openAsPage: 'פתיחה כדף נפרד',
  },
  releaseNotes: {
    title: 'מה חדש',
    current: 'הגרסה הנוכחית',
    viewOnGitHub: 'כל הגרסאות בגיטהאב',
    empty: 'אין עדיין גרסאות מתועדות.',
  },
} as const
