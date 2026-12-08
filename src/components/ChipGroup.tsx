type Option<T extends string> = { value: T; label: string }

type MultiProps<T extends string> = {
  label: string
  options: Option<T>[]
  selected: T[]
  onChange: (selected: T[]) => void
  disabled?: boolean
}

/** בחירה מרובה כשבבים (checkbox נגיש). */
export function ChipGroup<T extends string>({
  label,
  options,
  selected,
  onChange,
  disabled,
}: MultiProps<T>) {
  const toggle = (value: T) =>
    onChange(selected.includes(value) ? selected.filter((v) => v !== value) : [...selected, value])
  return (
    <fieldset className="chips" disabled={disabled}>
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o.value} className={selected.includes(o.value) ? 'chip selected' : 'chip'}>
          <input
            type="checkbox"
            checked={selected.includes(o.value)}
            onChange={() => toggle(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  )
}
