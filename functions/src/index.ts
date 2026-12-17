/**
 * Cloud Functions (DESIGN §5.9, v2.0.0). פונקציה מתוזמנת אחת: כל 5 דקות בודקת לכל
 * משתמש שהפעיל התראות אילו תזכורות הגיע זמנן, ושולחת פוש (FCM) ומייל (SMTP).
 * הלוגיקה עצמה ב-src/notify של האפליקציה, ונבדקת שם בבדיקות יחידה.
 */
import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore, type Firestore } from 'firebase-admin/firestore'
import { getMessaging } from 'firebase-admin/messaging'
import { logger } from 'firebase-functions'
import { defineSecret } from 'firebase-functions/params'
import { onSchedule } from 'firebase-functions/scheduler'
import nodemailer, { type Transporter } from 'nodemailer'
import type { Day, Food, Planner, UserProfile } from '../../src/data/types'
import { he } from '../../src/i18n/he'
import { reminderLabels } from '../../src/notify/labels'
import {
  daysToLoad,
  foodIdsIn,
  dueReminders,
  RUN_EVERY_MINUTES,
  type Reminder,
} from '../../src/notify/reminders'
import { signinCodeFunctions } from './signinCode'

initializeApp()

/** נקבע בבנייה (build.mjs): האם סודות המייל קיימים */
declare const __EMAIL_ENABLED__: boolean

/**
 * חשבון Gmail ששולח את המיילים, וסיסמת אפליקציה שלו (Secret Manager). מוגדרים רק
 * כשהם קיימים, כי ה-CLI דורש כל סוד שמוגדר, וכך אפשר לפרוס לפני שהוגדר Gmail
 */
const SMTP_USER = __EMAIL_ENABLED__ ? defineSecret('SMTP_USER') : undefined
const SMTP_PASS = __EMAIL_ENABLED__ ? defineSecret('SMTP_PASS') : undefined

// v2.17.0: כניסה עם קוד במייל (DESIGN §3.4)
export const { requestSigninCode, verifySigninCode } = signinCodeFunctions({
  user: SMTP_USER,
  pass: SMTP_PASS,
})

const APP_URL = 'https://nosmoke.github.io/weekly-meal-planner/'

type Profile = UserProfile & { uid: string }

export const sendReminders = onSchedule(
  {
    schedule: `every ${RUN_EVERY_MINUTES} minutes`,
    timeZone: 'UTC',
    region: 'europe-west1',
    secrets: SMTP_USER && SMTP_PASS ? [SMTP_USER, SMTP_PASS] : [],
    memory: '256MiB',
    // רוב הזמן הפונקציה מחכה ל-Firestore, ולא צריכה מעבד שלם. בלי זה Firebase נותן
    // מעבד שלם (1 vCPU), שהוא רוב העלות של 288 ריצות ביום. gcf_gen1 עם 256MiB הוא
    // שישית מעבד, ומחייב concurrency 1, שממילא מתאים (maxInstances 1, ריצה כל 5 דקות)
    cpu: 'gcf_gen1',
    concurrency: 1,
    maxInstances: 1,
    retryCount: 0,
  },
  async () => {
    const db = getFirestore()
    const now = new Date()
    const users = await db.collection('users').get()
    const recipients: Profile[] = users.docs
      .map((d) => ({ uid: d.id, ...(d.data() as UserProfile) }))
      .filter((u) => u.preferences.notifications?.push || u.preferences.notifications?.email)
    if (recipients.length === 0) return

    // v2.7.1: קודם מי חבר באיזה לוח, ואז כל לוח נקרא פעם אחת, רק בטווח ובמאכלים שצריך
    const byPlanner = new Map<string, { planner: Planner; users: Profile[] }>()
    for (const user of recipients) {
      const memberOf = await db
        .collection('planners')
        .where('memberIds', 'array-contains', user.uid)
        .get()
      for (const doc of memberOf.docs) {
        const entry = byPlanner.get(doc.id) ?? { planner: doc.data() as Planner, users: [] }
        entry.users.push(user)
        byPlanner.set(doc.id, entry)
      }
    }

    let sent = 0
    for (const [plannerId, { planner, users: members }] of byPlanner) {
      const asRecipient = (user: Profile) => ({
        uid: user.uid,
        reminders: user.preferences.reminders,
        notifications: user.preferences.notifications!,
      })
      const range = daysToLoad(now, planner.settings, members.map(asRecipient))
      const data = await loadPlanner(db, plannerId, planner, range)
      for (const user of members) {
        const reminders = dueReminders(
          {
            plannerId,
            plannerName: data.planner.name,
            settings: data.planner.settings,
            days: data.days,
            foodById: data.foodById,
            labels: reminderLabels(data.planner.name),
            appUrl: APP_URL,
          },
          asRecipient(user),
          now,
        )
        for (const reminder of reminders) {
          if (await claim(db, reminder)) {
            await deliver(db, user, reminder)
            sent++
          }
        }
      }
    }
    if (sent > 0) logger.info(`Sent ${sent} reminders`)
  },
)

type PlannerData = {
  planner: Planner
  days: Pick<Day, 'date' | 'meals'>[]
  foodById: Map<string, Pick<Food, 'name' | 'prep'>>
}

async function loadPlanner(
  db: Firestore,
  id: string,
  planner: Planner,
  range: { from: string; to: string },
): Promise<PlannerData> {
  const ref = db.collection('planners').doc(id)
  const days = (
    await ref.collection('days').where('date', '>=', range.from).where('date', '<=', range.to).get()
  ).docs.map((d) => d.data() as Day)
  // v2.7.1: רק המאכלים שבארוחות, ולא כל המאגר. מאכל שנמחק פשוט לא נמצא
  const ids = foodIdsIn(days)
  const foods =
    ids.length > 0 ? await db.getAll(...ids.map((f) => ref.collection('foods').doc(f))) : []
  return {
    planner,
    days,
    foodById: new Map(foods.filter((d) => d.exists).map((d) => [d.id, d.data() as Food])),
  }
}

/** יומן ההתראות: create נכשל אם כבר קיים, ולכן כל תזכורת נשלחת פעם אחת */
async function claim(db: Firestore, reminder: Reminder): Promise<boolean> {
  const id = reminder.id.replace(/[/]/g, '_')
  try {
    await db.collection('notificationLog').doc(id).create({ at: FieldValue.serverTimestamp() })
    return true
  } catch (error) {
    if ((error as { code?: number }).code === 6) return false // ALREADY_EXISTS
    throw error
  }
}

async function deliver(db: Firestore, user: Profile, reminder: Reminder) {
  const prefs = user.preferences.notifications!
  // כל ערוץ בנפרד: כישלון באחד לא עוצר את השני
  if (prefs.push) await sendPush(db, user.uid, reminder).catch((e: unknown) => logger.error(e))
  if (prefs.email && user.email && __EMAIL_ENABLED__)
    await sendEmail(user.email, reminder).catch((e: unknown) => logger.error(e))
}

async function sendPush(db: Firestore, uid: string, reminder: Reminder) {
  const tokens = await db.collection('users').doc(uid).collection('pushTokens').get()
  if (tokens.empty) return
  const result = await getMessaging().sendEachForMulticast({
    tokens: tokens.docs.map((d) => d.id),
    // הודעת data בלבד: ה-service worker מציג אותה (public/push-sw.js)
    data: { title: reminder.title, body: reminder.body, link: reminder.link, tag: reminder.id },
    webpush: { headers: { Urgency: 'high', TTL: '3600' }, fcmOptions: { link: reminder.link } },
  })
  // אסימונים שפגו (המשתמש הסיר את האפליקציה או ביטל הרשאה) נמחקים
  await Promise.all(
    result.responses.map((r, i) => {
      const code = r.error?.code
      return code === 'messaging/registration-token-not-registered' ||
        code === 'messaging/invalid-registration-token'
        ? tokens.docs[i].ref.delete()
        : undefined
    }),
  )
}

let transport: Transporter | undefined

async function sendEmail(to: string, reminder: Reminder) {
  const user = SMTP_USER?.value()
  const pass = SMTP_PASS?.value()
  if (!user || !pass) return
  transport ??= nodemailer.createTransport({ service: 'gmail', auth: { user, pass } })
  const html = `<div dir="rtl" style="font-family:sans-serif">
<p style="font-size:18px"><strong>${escapeHtml(reminder.title)}</strong></p>
<p>${escapeHtml(reminder.body)}</p>
<p><a href="${escapeHtml(reminder.link)}">${escapeHtml(he.appName)}</a></p>
<p style="color:#888;font-size:12px">${escapeHtml(he.notify.emailFooter)}</p>
</div>`
  await transport.sendMail({
    from: { name: he.appName, address: user },
    to,
    subject: reminder.title,
    text: `${reminder.body}\n\n${reminder.link}\n\n${he.notify.emailFooter}`,
    html,
  })
}

function escapeHtml(text: string): string {
  return text.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  )
}
