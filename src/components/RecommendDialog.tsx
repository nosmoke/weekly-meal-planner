import { useEffect, useState } from 'react'
import { saveMeals } from '../data/days'
import type { FoodWithId } from '../data/foods'
import type { Day, MealItem, PlannerSettings } from '../data/types'
import { he } from '../i18n/he'
import { loadUsage } from '../recommend/history'
import { recommendMany, targetKey, type PlanTarget, type Usage } from '../recommend/recommend'
import type { ISODate } from '../week/dates'
import { formatDayTitle } from '../week/format'
import { Modal } from './Modal'
import { writeOrQueue } from '../net/offline'
import { leftoversFor } from '../week/leftovers'

type Props = {
  plannerId: string
  uid: string
  kind: 'day' | 'week'
  /** הימים שההמלצה עליהם (גם אם אין בהם ארוחה ריקה) */
  dates: ISODate[]
  /** הארוחות הריקות שממליצים עליהן, לפי הסדר */
  targets: PlanTarget[]
  foods: FoodWithId[]
  /** הימים הטעונים, לחישוב שאריות (DESIGN §5.4) */
  days: Day[]
  settings: PlannerSettings
  onClose: () => void
}

type Draft = { key: string; plan: Map<string, MealItem[]> }

/**
 * המלצה ליום או לשבוע (DESIGN §5.3): ממלאת רק ארוחות ריקות, מוצגת כטיוטה,
 * ונשמרת רק באישור. "הגרלה מחדש" מחליפה את כל הטיוטה.
 */
export function RecommendDialog({
  plannerId,
  uid,
  kind,
  dates,
  targets,
  foods,
  days,
  settings,
  onClose,
}: Props) {
  const [usage, setUsage] = useState<Usage>()
  const [draft, setDraft] = useState<Draft>()
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle')
  const targetsKey = targets.map(targetKey).join(',')

  const roll = (history: Usage) =>
    setDraft({
      key: targetsKey,
      plan: recommendMany(targets, {
        foods,
        usage: history,
        kosherSeparation: settings.kosherSeparation,
        rng: Math.random,
        templates: settings.mealTemplates,
        diners: settings.defaultDiners,
        leftoversFor: (t) => leftoversFor(t, days, foods),
      }),
    })

  useEffect(() => {
    let cancelled = false
    loadUsage(plannerId, targets)
      .then((history) => {
        if (cancelled) return
        setUsage(history)
        roll(history)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!cancelled) setStatus('error')
      })
    return () => {
      cancelled = true
    }
    // הטיוטה נבנית פעם אחת בפתיחה; הגרלה מחדש היא פעולה של המשתמש
  }, [plannerId, targetsKey]) // oxlint-disable-line react-hooks/exhaustive-deps

  const plan = draft?.key === targetsKey ? draft.plan : undefined
  const filled = targets.filter((t) => (plan?.get(targetKey(t))?.length ?? 0) > 0)

  const save = async () => {
    if (!plan) return
    setStatus('saving')
    try {
      await writeOrQueue(
        saveMeals(
          plannerId,
          uid,
          filled.map((t) => ({
            ...t,
            entry: {
              items: plan.get(targetKey(t))!,
              diners: settings.defaultDiners,
              source: 'recommended' as const,
            },
          })),
        ),
      )
      onClose()
    } catch (error) {
      console.error(error)
      setStatus('error')
    }
  }

  return (
    <Modal
      open
      title={
        kind === 'day' ? he.recommend.dayTitle(formatDayTitle(dates[0])) : he.recommend.weekTitle
      }
      onClose={onClose}
      width={34}
      footer={
        <>
          <button
            type="button"
            className="button-primary"
            disabled={!plan || filled.length === 0 || status === 'saving'}
            onClick={save}
          >
            {status === 'saving' ? he.recommend.saving : he.recommend.save}
          </button>
          <button
            type="button"
            className="button-secondary"
            disabled={!usage || status === 'saving'}
            onClick={() => usage && roll(usage)}
          >
            {he.recommend.reroll}
          </button>
          <button type="button" className="button-secondary" onClick={onClose}>
            {he.modal.cancel}
          </button>
        </>
      }
    >
      {targets.length === 0 ? (
        <p>{he.recommend.nothingEmpty}</p>
      ) : !plan ? (
        status === 'error' ? null : (
          <p className="muted">{he.loading}</p>
        )
      ) : (
        <>
          <p className="muted small">{he.recommend.intro}</p>
          <ul className="plan-preview">
            {dates
              .filter((date) => targets.some((t) => t.date === date))
              .map((date) => (
                <li key={date}>
                  <h3>{formatDayTitle(date)}</h3>
                  <dl>
                    {targets
                      .filter((t) => t.date === date)
                      .map((t) => {
                        const items = plan.get(targetKey(t)) ?? []
                        return (
                          <div key={t.mealType} style={{ display: 'contents' }}>
                            <dt>{he.mealTypes[t.mealType]}</dt>
                            <dd>
                              {items.length > 0 ? (
                                items
                                  .map((i) =>
                                    i.leftoverFrom ? `${i.name} (${he.week.leftover})` : i.name,
                                  )
                                  .join(' · ')
                              ) : (
                                <span className="muted">{he.recommend.noMatch}</span>
                              )}
                            </dd>
                          </div>
                        )
                      })}
                  </dl>
                </li>
              ))}
          </ul>
        </>
      )}
      {status === 'error' && (
        <p className="error" role="alert">
          {he.recommend.error}
        </p>
      )}
    </Modal>
  )
}
