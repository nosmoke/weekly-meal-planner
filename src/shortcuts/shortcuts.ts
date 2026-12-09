/**
 * קיצורי מקלדת (DESIGN §8.1, v1.6.0). App מאזין למקלדת ומפיץ פעולה, והמסך שמטפל בה
 * מאזין לה. פעולה שנשלחה לפני שהמסך עלה (למשל R ממסך המאגר) נשמרת עד שהוא לוקח אותה.
 */
export type ShortcutAction =
  'prevWeek' | 'nextWeek' | 'today' | 'recommend' | 'search' | 'undo' | 'help'

/** הפעולה של לחיצת מקש, או undefined. לפי event.code, כדי שיעבוד גם במקלדת עברית */
export function actionFor(event: {
  key: string
  code: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
}): ShortcutAction | undefined {
  if (event.altKey) return undefined
  if (event.ctrlKey || event.metaKey) {
    return event.code === 'KeyZ' && !event.shiftKey ? 'undo' : undefined
  }
  if (event.key === '?' || (event.code === 'Slash' && event.shiftKey)) return 'help'
  if (event.shiftKey) return undefined
  if (event.key === '/' || event.code === 'Slash') return 'search'
  switch (event.code) {
    case 'KeyT':
      return 'today'
    case 'KeyR':
      return 'recommend'
    // RTL: חץ ימינה הוא אחורה בזמן, כמו כפתור "השבוע הקודם"
    case 'ArrowRight':
      return 'prevWeek'
    case 'ArrowLeft':
      return 'nextWeek'
  }
  return undefined
}

/** האם הקיצורים צריכים לשתוק: הקלדה בשדה, או חלונית פתוחה */
export function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

const listeners = new Set<(action: ShortcutAction) => boolean>()
let pending: ShortcutAction | undefined

/** מפיץ פעולה. אם אף מאזין לא טיפל בה, היא נשמרת למסך הבא שיעלה */
export function emitShortcut(action: ShortcutAction): void {
  for (const l of listeners) if (l(action)) return
  pending = action
}

/** מאזין לפעולות. המאזין מחזיר true כשטיפל בפעולה */
export function onShortcut(listener: (action: ShortcutAction) => boolean): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** לוקח פעולה שחיכתה, אם היא אחת מאלה */
export function takePending(...actions: ShortcutAction[]): ShortcutAction | undefined {
  if (pending && actions.includes(pending)) {
    const a = pending
    pending = undefined
    return a
  }
  return undefined
}
