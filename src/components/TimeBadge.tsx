import type { TimeLevel } from '../data/types'
import { he } from '../i18n/he'

/** v2.22.0: סטיקר של כמה זמן יש להכין (DESIGN §5.5). זמן רגיל: בלי סטיקר */
export function TimeBadge({ level, className }: { level?: TimeLevel; className: string }) {
  if (!level || level === 'normal') return null
  return (
    <span className={`${className} ${level === 'little' ? 'quick-badge' : 'lots-badge'}`}>
      {he.time.badges[level]}
    </span>
  )
}
