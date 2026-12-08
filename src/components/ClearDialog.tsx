import { useState } from 'react'
import { clearDays } from '../data/days'
import { he } from '../i18n/he'
import { mealCount, type ClearedDays } from '../week/meals'
import { Modal } from './Modal'
import { writeOrQueue } from '../net/offline'

type Props = {
  plannerId: string
  title: string
  /** הימים שנמחקים, עם הארוחות שלהם, לצורך ביטול */
  days: ClearedDays
  onCleared: (cleared: ClearedDays) => void
  onClose: () => void
}

/** אישור לפני ניקוי של יום או שבוע. אחרי המחיקה מוצג "ביטול" במסך השבוע. */
export function ClearDialog({ plannerId, title, days, onCleared, onClose }: Props) {
  const [status, setStatus] = useState<'idle' | 'clearing' | 'error'>('idle')
  const count = mealCount(days)

  const handleClear = async () => {
    setStatus('clearing')
    try {
      await writeOrQueue(
        clearDays(
          plannerId,
          days.map((d) => d.to),
        ),
      )
      onCleared(days)
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <Modal
      open
      title={title}
      onClose={onClose}
      width={26}
      footer={
        <>
          <button
            type="button"
            className="button-danger"
            disabled={status === 'clearing'}
            onClick={handleClear}
          >
            {status === 'clearing' ? he.clear.clearing : he.clear.confirm}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
        </>
      }
    >
      <p>{he.clear.question(count)}</p>
      <p className="muted small">{he.clear.undoHint}</p>
      {status === 'error' && (
        <p className="error" role="alert">
          {he.clear.error}
        </p>
      )}
    </Modal>
  )
}
