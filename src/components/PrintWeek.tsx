import { createPortal } from 'react-dom'
import { dinersFor, type Day, type MealType, type PlannerSettings } from '../data/types'
import type { FoodWithId } from '../data/foods'
import { he } from '../i18n/he'
import type { ISODate } from '../week/dates'
import { formatDayMonth, weekdayName } from '../week/format'
import { withCurrentFood } from '../week/meals'
import { arrangeWithSauces } from '../sauces/sauces'
import { formatTime, type AdvanceTask } from '../prep/prep'

type Props = {
  plannerName: string
  dates: ISODate[]
  days: Record<ISODate, Day>
  mealTypes: MealType[]
  foods: FoodWithId[]
  settings: PlannerSettings
  /** שם המבשל של ארוחה, כשיש בלוח יותר ממבשל אחד */
  cookName: (date: ISODate, mealType: MealType) => string | undefined
  tasksByDate: Map<ISODate, AdvanceTask[]>
}

/**
 * v2.9.0: התפריט השבועי להדפסה (DESIGN §8.2). טבלה אחת, טור לכל יום ושורה לכל ארוחה,
 * שמוצגת רק בהדפסה. היא יושבת ישירות ב-body, כדי שה-CSS של ההדפסה יסתיר את כל השאר
 * בלי קשר לסגנון ולפריסה.
 */
export function PrintWeek({
  plannerName,
  dates,
  days,
  mealTypes,
  foods,
  settings,
  cookName,
  tasksByDate,
}: Props) {
  const hasTasks = dates.some((date) => (tasksByDate.get(date) ?? []).length > 0)
  return createPortal(
    <div className="print-sheet" data-testid="print-sheet">
      <h1 className="print-title">
        {he.print.title(plannerName, formatDayMonth(dates[0]), formatDayMonth(dates[6]))}
      </h1>
      <table className="print-table" data-meals={mealTypes.length}>
        <thead>
          <tr>
            <th scope="col">{he.print.meal}</th>
            {dates.map((date) => (
              <th key={date} scope="col">
                {weekdayName(date)}
                <span className="print-date">{formatDayMonth(date)}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mealTypes.map((mealType) => (
            <tr key={mealType}>
              <th scope="row">{he.mealTypes[mealType]}</th>
              {dates.map((date) => {
                const entry = days[date]?.meals[mealType]
                const cook = entry?.skipped ? undefined : cookName(date, mealType)
                return (
                  <td key={date} className="print-meal">
                    {entry?.skipped ? (
                      <span className="print-muted">{he.week.skipped}</span>
                    ) : (
                      entry &&
                      entry.items.length > 0 && (
                        <ul className="print-items">
                          {arrangeWithSauces(withCurrentFood(entry.items, foods), foods).map(
                            ({ item, joined }, n) => (
                              <li key={n} className={joined ? 'print-sauce' : undefined}>
                                {joined && '+ '}
                                {item.name}
                                {item.leftoverFrom && ` ${he.print.leftover}`}
                                {item.servings && item.servings !== entry.diners
                                  ? ` ${he.print.servings(item.servings)}`
                                  : null}
                              </li>
                            ),
                          )}
                        </ul>
                      )
                    )}
                    {entry?.note && <p className="print-note">{entry.note}</p>}
                    {entry && !entry.skipped && entry.diners !== dinersFor(settings, mealType) && (
                      <p className="print-meta">{he.week.dinersBadge(entry.diners)}</p>
                    )}
                    {cook && <p className="print-meta print-cook">{he.cooks.badge(cook)}</p>}
                  </td>
                )
              })}
            </tr>
          ))}
          {hasTasks && (
            <tr>
              <th scope="row">{he.print.ahead}</th>
              {dates.map((date) => (
                <td key={date}>
                  <ul className="print-items print-tasks">
                    {(tasksByDate.get(date) ?? []).map((t, k) => (
                      <li key={k}>
                        {he.schedule.ahead(
                          formatTime(t.at),
                          he.prep.advanceKinds[t.kind],
                          t.name,
                          t.mealDate === date
                            ? he.mealTypes[t.mealType]
                            : `${he.mealTypes[t.mealType]} של ${weekdayName(t.mealDate)}`,
                        )}
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>
          )}
        </tbody>
      </table>
    </div>,
    document.body,
  )
}
