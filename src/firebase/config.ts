import type { FirebaseOptions } from 'firebase/app'

/**
 * הגדרות אפליקציית ה-Web של Firebase. הן לא סוד: הן מזהות את הפרויקט בלבד,
 * והאבטחה נשענת על Security Rules ועל הדומיינים המורשים (DESIGN §3).
 */
export const firebaseConfig: FirebaseOptions = {
  apiKey: 'AIzaSyBFNBGDSJanqUJyWG47ZQ52CrAOZPUV05s',
  authDomain: 'weekly-meal-planner-27213.firebaseapp.com',
  projectId: 'weekly-meal-planner-27213',
  storageBucket: 'weekly-meal-planner-27213.firebasestorage.app',
  messagingSenderId: '966950198503',
  appId: '1:966950198503:web:a7bbaa7b5adc2394881642',
}
