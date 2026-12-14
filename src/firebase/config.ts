import type { FirebaseOptions } from 'firebase/app'

/**
 * הגדרות אפליקציית ה-Web של Firebase. הן לא סוד: הן מזהות את הפרויקט בלבד,
 * והאבטחה נשענת על Security Rules ועל הדומיינים המורשים (DESIGN §3).
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyBFNBGDSJanqUJyWG47ZQ52CrAOZPUV05s',
  // v2.14.0: ההתחברות עוברת דרך הדומיין של האתר, עם קבצי העזר של Firebase שמתארחים ב-nosmoke/nosmoke.github.io.
  // כך כניסה בהעברת עמוד עובדת גם באייפון, שמפריד את האחסון בין אתרים (DESIGN §3.3).
  authDomain: 'nosmoke.github.io',
  projectId: 'weekly-meal-planner-27213',
  storageBucket: 'weekly-meal-planner-27213.firebasestorage.app',
  messagingSenderId: '966950198503',
  appId: '1:966950198503:web:a7bbaa7b5adc2394881642',
}

/**
 * מפתח האתר של reCAPTCHA Enterprise ל-Firebase App Check (DESIGN §6). גם הוא לא סוד.
 * כל עוד הוא ריק, App Check כבוי.
 */
export const appCheckSiteKey = '6LdHvUIuAAAAAORlNMW4J-3z9gTnBGCKW1_WJbc5'

/**
 * v2.0.0: המפתח הציבורי של Web Push (VAPID) להתראות בטלפון (DESIGN §5.9). גם הוא לא סוד.
 * נוצר בקונסול: Project settings → Cloud Messaging → Web Push certificates.
 * כל עוד הוא ריק, התראות בטלפון כבויות (המייל עובד בלעדיו).
 */
export const webPushVapidKey =
  'BC2rNdMPwIzLer-M7hK6tyOrDm5DZYAIsLUndZXBgHKCA44ldJGG7c6C8dUQXezPN5_Kugj0IF1zX_ENi9jRDRI'
