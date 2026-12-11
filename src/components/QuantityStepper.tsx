import { MinusIcon, PlusIcon } from './icons'

interface QuantityStepperProps {
  value: number
  min?: number
  max: number
  onChange: (value: number) => void
  label: string
  size?: 'md' | 'lg'
}

export function QuantityStepper({ value, min = 0, max, onChange, label, size = 'md' }: QuantityStepperProps) {
  return (
    <div className={`stepper stepper--${size}`} role="group" aria-label={label}>
      <button
        type="button"
        className="stepper__button"
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="Уменьшить количество"
      >
        <MinusIcon width={18} height={18} />
      </button>
      <output className="stepper__value" aria-live="polite">
        {value}
      </output>
      <button
        type="button"
        className="stepper__button"
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Увеличить количество"
      >
        <PlusIcon width={18} height={18} />
      </button>
    </div>
  )
}
