import {
  isPresentValue,
  joinDateRange,
  monthInputToStored,
  splitEditableRange,
  storedToMonthInput
} from './service'
import { Switch } from './ui'

export function TextField({
  label,
  value,
  onChange,
  placeholder
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
}) {
  return (
    <label className="rw-form-row">
      {label && <span className="rw-field-name">{label}</span>}
      <input
        className="rw-input"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}

export function MonthField({
  label,
  value,
  onChange
}: {
  label?: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="rw-form-row">
      {label && <span className="rw-field-name">{label}</span>}
      <input
        type="month"
        className="rw-input"
        value={storedToMonthInput(value)}
        onChange={(event) => onChange(monthInputToStored(event.target.value))}
      />
    </label>
  )
}

export function MonthRangeField({
  label,
  value,
  onChange,
  showPresent = true
}: {
  label?: string
  value: string
  onChange: (value: string) => void
  showPresent?: boolean
}) {
  const { start, end } = splitEditableRange(value)
  const presentOn = isPresentValue(end)

  return (
    <div className="rw-form-row">
      <div className="rw-form-row-head">
        {label && <span className="rw-field-name">{label}</span>}
        {showPresent && (
          <span className="rw-present-toggle">
            <Switch
              checked={presentOn}
              disabled={!presentOn && !start}
              onChange={(checked) => {
                if (checked) onChange(joinDateRange(start, '至今'))
                else onChange(start)
              }}
            />
            <span>至今</span>
          </span>
        )}
      </div>
      <div className="rw-month-range">
        <input
          type="month"
          className="rw-input"
          aria-label="开始时间"
          value={storedToMonthInput(start)}
          onChange={(event) => onChange(joinDateRange(monthInputToStored(event.target.value), end))}
        />
        <span className="rw-range-dash">—</span>
        <input
          type="month"
          className="rw-input"
          aria-label="结束时间"
          value={presentOn ? '' : storedToMonthInput(end)}
          disabled={presentOn}
          onChange={(event) => onChange(joinDateRange(start, monthInputToStored(event.target.value)))}
        />
      </div>
    </div>
  )
}
