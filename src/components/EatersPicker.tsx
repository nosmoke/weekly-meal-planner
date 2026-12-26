import { eatersTotal, toggleEater, type Eaters } from '../diners/diners'
import { LIMITS, type Diner } from '../data/types'
import { he } from '../i18n/he'

type StepperProps = {
  label: string
  value: number
  max: number
  disabled?: boolean
  onChange: (value: number) => void
}

/** מספר קטן עם מינוס ופלוס, בלי הקלדה */
export function Stepper({ label, value, max, disabled, onChange }: StepperProps) {
  return (
    <span className="stepper" role="group" aria-label={label}>
      <button
        type="button"
        className="icon-button"
        aria-label={he.diners.less(label)}
        disabled={disabled || value <= 0}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output>{value}</output>
      <button
        type="button"
        className="icon-button"
        aria-label={he.diners.more(label)}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </span>
  )
}

type Props = {
  label: string
  diners: Diner[]
  value: Eaters
  /** כמה סועדים בלי שם אפשר לבחור, כשיש גבול (למשל האורחים שבארוחה) */
  guestsMax?: number
  onChange: (value: Eaters) => void
}

/** v2.24.0: מי אוכל: בב לכל סועד מהרשימה, ומספר של סועדים בלי שם (DESIGN §5.17) */
export function EatersPicker({ label, diners, value, guestsMax, onChange }: Props) {
  return (
    <div className="eaters" role="group" aria-label={label}>
      {diners.map((d) => (
        <button
          key={d.id}
          type="button"
          className="chip"
          aria-pressed={value.ids.includes(d.id)}
          onClick={() => {
            const next = toggleEater(value, d.id)
            // לפי הסדר ברשימה, ולא לפי סדר הלחיצות
            onChange({
              ...next,
              ids: diners.map((x) => x.id).filter((id) => next.ids.includes(id)),
            })
          }}
        >
          {d.name}
        </button>
      ))}
      {guestsMax !== 0 && (
        <span className="eaters-guests">
          <span className="small">{he.diners.guests}</span>
          <Stepper
            label={he.diners.guestsOf(label)}
            value={value.guests}
            max={guestsMax ?? value.guests + LIMITS.dinersMax - eatersTotal(value)}
            onChange={(guests) => onChange({ ...value, guests })}
          />
        </span>
      )}
    </div>
  )
}
