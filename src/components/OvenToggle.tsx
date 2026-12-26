import { he } from '../i18n/he'

type Props = {
  /** לאיזו ארוחה, לקורא מסך */
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (noOven: boolean) => void
}

/** v2.25.0: "בלי תנור" לארוחה אחת, בתא של טבלת ימים מול ארוחות (DESIGN §5.14) */
export function OvenToggle({ label, checked, disabled, onChange }: Props) {
  return (
    <label className={checked ? 'oven-toggle on' : 'oven-toggle'}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      {he.limits.noOven}
    </label>
  )
}
