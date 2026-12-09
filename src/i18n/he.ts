/** כל מחרוזות הממשק במקום אחד (DESIGN §7). */
export const he = {
  appName: 'מתכנן ארוחות שבועי',
  signIn: {
    title: 'ברוכים הבאים',
    subtitle: 'תכנון ארוחות לשבוע, במקום אחד ומשותף.',
    about:
      'בונים תפריט שבועי ממאגר המאכלים שלכם, שומרים היסטוריה ומשתפים את הלוח עם בני הבית. ההתחברות עם Google משמשת רק לזיהוי ולשמירת התכנון שלכם.',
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
    roles: { owner: 'בעלים', editor: 'עורך', viewer: 'צופה' },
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
    invalidName: (max: number) => `שם הלוח צריך להכיל בין 1 ל-${max} תווים.`,
    invalidDiners: (min: number, max: number) => `מספר הסועדים צריך להיות בין ${min} ל-${max}.`,
    snacks: 'ארוחות ביניים',
    snacksHint: 'מוסיף לכל יום ביניים של בוקר וביניים של אחר הצהריים.',
    kosher: 'הפרדת בשרי וחלבי',
    kosherHint: 'ההמלצות לא ישלבו בשרי וחלבי באותה ארוחה, ועורך הארוחה יזהיר כשזה קורה.',
  },
  categories: {
    protein: 'חלבון',
    carb: 'פחמימה',
    vegetable: 'ירק',
    fruit: 'פרי',
    dairy: 'מוצר חלב',
    fat: 'שומן',
    other: 'אחר',
  },
  mealTypes: {
    breakfast: 'בוקר',
    morningSnack: 'ביניים של בוקר',
    lunch: 'צהריים',
    afternoonSnack: 'ביניים של אחר הצהריים',
    dinner: 'ערב',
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
    kosher: 'כשרות',
    kosherTypes: { parve: 'פרווה', meat: 'בשרי', dairy: 'חלבי' },
    kosherUnset: 'לא צוין',
    yieldServings: 'כמה מנות יוצאות מהכנה אחת',
    yieldHint:
      'אם יוצא יותר ממה שאוכלים בארוחה, השאר יוצע כשאריות ליומיים הבאים. ריק = בדיוק לארוחה.',
    invalidYield: 'מספר בין 1 ל-50, או ריק.',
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
  quick: {
    badge: '⚡ מעט זמן',
    toggle: 'מעט זמן',
    fixedHint: 'יום קבוע עם מעט זמן. משנים בהגדרות הלוח.',
    settingsTitle: 'ימים עם מעט זמן',
    settingsHint:
      'בימים האלה ההמלצות בוחרות מאכלים זריזים ושאריות. אפשר גם לסמן יום בודד במסך השבוע.',
    maxMinutes: 'מאכל זריז: עד כמה דקות',
    invalidMax: 'מספר בין 5 ל-240.',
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
    confirmRemove: (name: string) => `להסיר את ${name} מהלוח?`,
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
    title: 'סגנון',
    hint: 'הבחירה אישית. לכל סגנון יש גרסה בהירה וגרסה כהה, לפי בחירת התצוגה.',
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
    kosherClash: 'יש בארוחה גם בשרי וגם חלבי.',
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
      'כמה סועדים בכל ארוחה? המספרים לפי ברירת המחדל של הלוח. 0 או ✕: הארוחה לא רלוונטית ולא תקבל המלצה. ארוחות שכבר מתוכננות מסומנות ב-—.',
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
    system: 'לפי המכשיר',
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
          'ארוחה שלא אוכלים בבית מסמנים "הארוחה לא רלוונטית", והיא לא תקבל המלצה.',
          'החצים בראש המסך עוברים לשבוע הקודם או הבא, כולל שבועות שעברו.',
          '"העתקת היום" ו"העתקת השבוע" מעתיקים את התכנון לתאריך אחר. "ניקוי היום" ו"ניקוי השבוע" מוחקים אותו, ואפשר לבטל מיד אחרי.',
        ],
      },
      {
        title: 'שאריות',
        items: [
          'בעורך המאכל רושמים כמה מנות יוצאות מהכנה אחת. כשמכינים יותר ממה שאוכלים, מה שנשאר מוצע ב"שאריות שאפשר לאכול" ביומיים הבאים.',
          'שאריות מוצעות רק לארוחות שהמאכל מתאים להן, וההמלצות מעדיפות אותן על הכנה חדשה.',
        ],
      },
      {
        title: 'המלצות',
        items: [
          '"המלצה" בעורך הארוחה ממלאת את הארוחה מהמאגר, בגיוון לפי מה שאכלתם בשבועיים האחרונים ועם עדיפות למועדפים.',
          'נועלים פריט עם 🔒, ו"הגרלה מחדש" מחליפה רק את מה שלא נעול.',
          '"המלצה ליום" ו"המלצה לשבוע" ממלאות רק ארוחות ריקות. קודם קובעים בטבלה כמה סועדים בכל ארוחה, ו-0 או ✕ מסמנים ארוחה כלא רלוונטית. אחר כך מוצגת טיוטה לאישור לפני השמירה.',
          'בהגדרות, ב"תבניות ארוחה", קובעים מה כל ארוחה כוללת, למשל ערב: חלבון, פחמימה וירק.',
          'מאכל שיוצאות ממנו יותר מנות ממה שאוכלים: ההמלצה לשבוע משבצת את השאריות שלו בארוחות של היומיים הבאים.',
        ],
      },
      {
        title: 'זמני הכנה וימים עמוסים',
        items: [
          'בעורך המאכל מזינים זמן הכנה, בישול, תנור (טמפרטורה ודקות) והכנה מוקדמת כמו הפשרה או השריה.',
          'בעורך הארוחה קובעים שעת הגשה, ומוצג מתי להתחיל ובאיזה סדר. מאכלים בטמפרטורות שונות נכנסים לתנור אחד אחרי השני.',
          'הכנה מוקדמת מופיעה על היום שבו צריך לעשות אותה, עם השעה.',
          '"מעט זמן" ביום בשבוע, או ימים קבועים בהגדרות הלוח: ההמלצות באותו יום בוחרות מאכלים זריזים ושאריות.',
        ],
      },
      {
        title: 'המאגר',
        items: [
          'במסך "מאגר" מוסיפים מאכלים, מסננים לפי קטגוריה ומסמנים מועדפים.',
          'לכל מאכל אפשר לסמן בשרי, חלבי או פרווה, ולרשום כמה מנות יוצאות ממנו.',
          'ב"איפה המתכון" רושמים ספר ועמוד, אפליקציה, קישור לאתר או הערה. המקור מוצג במאגר ובעורך הארוחה, וקישור נפתח בלחיצה.',
          'ב"ייבוא וייצוא" שבמאגר אפשר לייבא מתכונים מפפריקה: מייצאים מפפריקה קובץ ‎.paprikarecipes‎, בוחרים קטגוריות וארוחות, ומאשרים. מתכון שכבר יובא לא ייובא שוב.',
          'מאכל שכבר לא מכינים מעבירים לארכיון: הוא לא מוצע יותר, אבל נשאר בהיסטוריה.',
        ],
      },
      {
        title: 'הגדרות הלוח',
        items: [
          'ההגדרות מחולקות ל"הלוח", שחל על כל מי שמשתמש בלוח, ול"אישי", שחל רק עליך ובכל הלוחות. כל קובייה בהגדרות נפתחת ונסגרת בלחיצה על הכותרת.',
          'בהגדרות הלוח קובעים כמה סועדים יש בדרך כלל בכל ארוחה, ומפעילים ארוחות ביניים והפרדת בשרי וחלבי. עם ההפרדה, ההמלצות לא משלבות בשרי וחלבי, ועורך הארוחה מזהיר כשזה קורה.',
        ],
      },
      {
        title: 'לוחות ושיתוף',
        items: [
          'לוח הוא תפריט משותף, למשל של הבית. ב"הלוחות שלי" יוצרים לוח נוסף, ובתפריט הצד עוברים ביניהם.',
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
          'לכל סגנון יש גם פריסה משלו. בטלפון, בפופ, בלילה ובפסטל רואים יום אחד בכל פעם ובוחרים יום בפס הימים שלמעלה. בלילה ובפסטל יש גם סרגל ניווט למטה, וכפתור ההמלצה צף על המסך. בפופ ובפסטל מוצג כמה ארוחות כבר מתוכננות. במחשב, הפופ מציג את השבוע בשבעה טורים, הלילה מציג את היום ככרטיס גדול, והפסטל מציג טבלה עם פס צבעוני לכל ארוחה. לחזרה לפריסה הרגילה מבטלים את "פריסה של הסגנון" בכרטיס הסגנון.',
          'בתפריט הצד בוחרים תצוגה בהירה, כהה או לפי המכשיר. בהגדרות האישיות בוחרים סגנון (קלאסי, פופ, לילה או פסטל), רקע, ואת השם שמוצג לאחרים. הרקע "לפי הסגנון" מתאים את עצמו לסגנון.',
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
