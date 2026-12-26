import { useMemo, useState } from 'react'
import type { FoodWithId } from '../data/foods'
import type { Day } from '../data/types'
import { saveAvailableMeat } from '../data/weeks'
import { he } from '../i18n/he'
import { MEAT_IDS_MAX, meatFoods, unavailableInMenu, type AvailableMeat } from '../meat/meat'
import { writeOrQueue } from '../net/offline'
import type { ISODate } from '../week/dates'
import { ChipGroup } from './ChipGroup'
import { Modal } from './Modal'

type Props = {
  plannerId: string
  uid: string
  start: ISODate
  dates: ISODate[]
  days: Record<ISODate, Day | undefined>
  foods: FoodWithId[]
  available: AvailableMeat
  /** עורך או בעלים, ושבוע שלא כולו נעול */
  canChange: boolean
}

/**
 * v2.21.0: "בשר לשבוע" במסך השבוע (DESIGN §5.15): אילו מנות בשר זמינות השבוע. ההמלצות
 * וההצעות משתמשות רק בהן.
 */
export function WeekMeat({
  plannerId,
  uid,
  start,
  dates,
  days,
  foods,
  available,
  canChange,
}: Props) {
  const [choosing, setChoosing] = useState(false)
  const all = useMemo(() => meatFoods(foods), [foods])
  const chosen = available ? all.filter((f) => available.has(f.id)) : all
  const conflicts = unavailableInMenu(days, dates, foods, available)

  // בלי בשר במאגר אין מה לבחור
  if (all.length === 0) return null

  return (
    <section className="week-meat card" aria-labelledby="week-meat-title">
      <div className="week-requests-header">
        <h3 id="week-meat-title">
          {he.meat.title}
          {available && (
            <span className="muted small"> · {he.meat.count(chosen.length, all.length)}</span>
          )}
        </h3>
        {canChange && (
          <button
            type="button"
            className="button-secondary small push-end"
            onClick={() => setChoosing(true)}
          >
            {he.meat.choose}
          </button>
        )}
      </div>
      <p className="muted small">{he.meat.hint}</p>
      {!available ? (
        <p>{he.meat.unlimited}</p>
      ) : chosen.length === 0 ? (
        <p>{he.meat.none}</p>
      ) : (
        <ul className="week-meat-list">
          {chosen.map((f) => (
            <li key={f.id} className="tag">
              {f.name}
            </li>
          ))}
        </ul>
      )}
      {conflicts.length > 0 && (
        <p className="notice-inline">{he.meat.conflicts(conflicts.map((f) => f.name))}</p>
      )}
      {choosing && (
        <MeatDialog
          plannerId={plannerId}
          uid={uid}
          start={start}
          foods={all}
          available={available}
          onClose={() => setChoosing(false)}
        />
      )}
    </section>
  )
}

function MeatDialog({
  plannerId,
  uid,
  start,
  foods,
  available,
  onClose,
}: {
  plannerId: string
  uid: string
  start: ISODate
  foods: FoodWithId[]
  available: AvailableMeat
  onClose: () => void
}) {
  const [selected, setSelected] = useState<string[]>(() =>
    foods.filter((f) => !available || available.has(f.id)).map((f) => f.id),
  )
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const saving = status === 'saving'

  const save = async (ids: string[] | null) => {
    setStatus('saving')
    try {
      await writeOrQueue(saveAvailableMeat(plannerId, uid, start, ids))
      onClose()
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <Modal
      open
      title={he.meat.dialogTitle}
      onClose={onClose}
      width={32}
      variant="sheet"
      footer={
        <>
          <button
            type="button"
            className="button-primary"
            disabled={saving || selected.length > MEAT_IDS_MAX}
            onClick={() => void save(selected)}
          >
            {saving ? he.meat.saving : he.meat.save}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
          {available && (
            <button
              type="button"
              className="button-secondary push-end"
              disabled={saving}
              onClick={() => void save(null)}
            >
              {he.meat.reset}
            </button>
          )}
        </>
      }
    >
      <p className="muted small">{he.meat.dialogHint}</p>
      <div className="toolbar">
        <button
          type="button"
          className="button-secondary small"
          disabled={saving}
          onClick={() => setSelected(foods.map((f) => f.id))}
        >
          {he.meat.selectAll}
        </button>
        <button
          type="button"
          className="button-secondary small"
          disabled={saving}
          onClick={() => setSelected([])}
        >
          {he.meat.clearAll}
        </button>
      </div>
      <ChipGroup
        label={he.meat.group}
        options={foods.map((f) => ({ value: f.id, label: f.name }))}
        selected={selected}
        onChange={setSelected}
        disabled={saving}
      />
      {status === 'error' && (
        <p className="error" role="alert">
          {he.meat.error}
        </p>
      )}
    </Modal>
  )
}
