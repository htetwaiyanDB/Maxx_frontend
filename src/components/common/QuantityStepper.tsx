import { Minus, Plus } from 'lucide-react'

type QuantityStepperProps = {
  value: number
  onChange: (quantity: number) => void
  min?: number
  max?: number
  disabled?: boolean
  decreaseLabel: string
  increaseLabel: string
  label: string
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  disabled = false,
  decreaseLabel,
  increaseLabel,
  label,
}: QuantityStepperProps) {
  const clamp = (next: number) => Math.min(Math.max(next, min), max)
  return (
    <div className="quantity-controls" role="group" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(clamp(value - 1))}
        disabled={disabled || value <= min}
        aria-label={decreaseLabel}
      >
        <Minus size={13} aria-hidden="true" />
      </button>
      <span aria-live="polite">{value}</span>
      <button
        type="button"
        onClick={() => onChange(clamp(value + 1))}
        disabled={disabled || value >= max}
        aria-label={increaseLabel}
      >
        <Plus size={13} aria-hidden="true" />
      </button>
    </div>
  )
}
