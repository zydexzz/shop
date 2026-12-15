import { MinusIcon, PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'

interface QuantityStepperProps {
  value: number
  min?: number
  max: number
  onChange: (value: number) => void
  label: string
  size?: 'md' | 'lg'
  className?: string
}

export function QuantityStepper({ value, min = 0, max, onChange, label, size = 'md', className }: QuantityStepperProps) {
  // The border adds 2px, so the inner buttons are 2px smaller than the 44/52px control.
  const buttonClass = cn('rounded-full', size === 'lg' ? 'size-[50px]' : 'size-[42px]')

  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        'inline-flex items-center justify-between rounded-full border bg-card',
        size === 'lg' ? 'h-[52px]' : 'h-11',
        className,
      )}
    >
      <Button
        variant="ghost"
        className={buttonClass}
        onClick={() => onChange(value - 1)}
        disabled={value <= min}
        aria-label="Уменьшить количество"
      >
        <MinusIcon />
      </Button>
      <output className="min-w-7 text-center font-bold tabular-nums" aria-live="polite">
        {value}
      </output>
      <Button
        variant="ghost"
        className={buttonClass}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label="Увеличить количество"
      >
        <PlusIcon />
      </Button>
    </div>
  )
}
