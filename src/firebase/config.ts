import type { FirebaseOptions } from 'firebase/app'

/**
 * הגדרות אפליקציית ה-Web של Firebase. הן לא סוד: הן מזהות את הפרויקט בלבד,
 * והאבטחה נשענת על Security Rules ועל הדומיינים המורשים (DESIGN §3).
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: '',
  authDomain: 'weekly-meal-planner-27213.firebaseapp.com',
  projectId: 'weekly-meal-planner-27213',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
}
