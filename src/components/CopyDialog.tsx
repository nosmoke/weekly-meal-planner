import { useState } from 'react'
import { copyDays, loadDays } from '../data/days'
import type { Day, WeekDay } from '../data/types'
import { he } from '../i18n/he'
import { addDays, isISODate, startOfWeek, today, type ISODate } from '../week/dates'
import { isDayLocked } from '../week/lock'
import { formatDayMonth, formatDayTitle } from '../week/format'
import { keepTimes, planWeekCopy } from '../week/meals'
import { Modal } from './Modal'
import { writeOrQueue } from '../net/offline'
import { loadSnapshot, pushUndo } from '../shortcuts/undo'

type Props =
  | {
      kind: 'day'
      plannerId: string
      uid: string
      from: ISODate
      meals: Day['meals']
      weekStartDay: WeekDay
      onClose: () => void
    }
  | {
      kind: 'week'
      plannerId: string
      uid: string
      from: ISODate
      days: Record<ISODate, Day>
      weekStartDay: WeekDay
      onClose: () => void
    }

function doneMessage(skipped: number): string {
  return skipped > 0 ? he.copy.doneSkipped(skipped) : he.copy.done
}

export function CopyDialog(props: Props) {
  const { kind, plannerId, uid, from, onClose } = props
  const [target, setTarget] = useState(addDays(from, kind === 'week' ? 7 : 1))
  const [status, setStatus] = useState<'idle' | 'copying' | 'done' | 'error'>('idle')
  // v2.7.0: ימים נעולים ביעד לא מקבלים העתקה
  const [skipped, setSkipped] = useState(0)

  const validDate = isISODate(target)
  const targetStart =
    kind === 'week' && validDate ? startOfWeek(target, props.weekStartDay) : target
  const same = targetStart === from
  const canCopy = validDate && !same && status !== 'copying'

  const handleCopy = async () => {
    if (!canCopy) return
    setStatus('copying')
    try {
      const planned =
        props.kind === 'week'
          ? planWeekCopy(from, targetStart, props.days)
          : [{ meals: props.meals, to: targetStart }]
      const targets = planned.map((c) => c.to).sort()
      const existing =
        targets.length > 0
          ? await loadDays(plannerId, targets[0], targets[targets.length - 1]).catch(() => [])
          : []
      // v2.18.0: גם יום משבוע שעבר נעול, אלא אם פתחו אותו
      const byDate = new Map(existing.map((d) => [d.date, d]))
      const todayDate = today()
      const copies = planned
        .filter((c) => !isDayLocked(c.to, byDate.get(c.to), todayDate, props.weekStartDay))
        // v2.22.0: כמה זמן יש שייך ליום ולא לתפריט, ולכן נשאר מה שהיה ביעד
        .map((c) => ({ ...c, meals: keepTimes(c.meals, byDate.get(c.to)?.meals) }))
      setSkipped(planned.length - copies.length)
      // מה שהיה ביעד, לביטול. בלי רשת ממשיכים בלי אפשרות ביטול
      const before = await loadSnapshot(
        plannerId,
        copies.map((c) => c.to),
      ).catch(() => [])
      await writeOrQueue(copyDays(plannerId, uid, copies))
      pushUndo({ kind: 'copy', plannerId, uid, days: before })
      setStatus('done')
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <Modal
      open
      title={kind === 'week' ? he.copy.weekTitle : he.copy.dayTitle(formatDayTitle(from))}
      onClose={onClose}
      width={26}
      footer={
        status === 'done' ? (
          <button type="button" className="button-primary" onClick={onClose}>
            {he.modal.close}
          </button>
        ) : (
          <>
            <button
              type="button"
              className="button-primary"
              disabled={!canCopy}
              onClick={handleCopy}
            >
              {status === 'copying' ? he.copy.copying : he.copy.confirm}
            </button>
            <button type="button" className="button-secondary" onClick={onClose}>
              {he.modal.cancel}
            </button>
          </>
        )
      }
    >
      {status === 'done' ? (
        <p className="success">{doneMessage(skipped)}</p>
      ) : (
        <div className="form">
          <label className="field">
            <span>{kind === 'week' ? he.copy.toWeek : he.copy.toDate}</span>
            <input type="date" value={target} onChange={(e) => setTarget(e.target.value)} />
            {kind === 'week' && validDate && (
              <small className="muted">
                {he.copy.weekTarget(
                  formatDayMonth(targetStart),
                  formatDayMonth(addDays(targetStart, 6)),
                )}
              </small>
            )}
            {same && <small className="error">{he.copy.sameTarget}</small>}
          </label>
          <p className="muted small">{he.copy.overwriteWarning}</p>
          {status === 'error' && (
            <p className="error" role="alert">
              {he.copy.error}
            </p>
          )}
        </div>
      )}
    </Modal>
  )
}
