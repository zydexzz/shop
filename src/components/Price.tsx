import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import { discountPercent, formatPrice } from '@/lib/format'

interface PriceProps {
  price: number
  oldPrice?: number
  size?: 'md' | 'lg'
  className?: string
}

export function Price({ price, oldPrice, size = 'md', className }: PriceProps) {
  const discount = discountPercent(price, oldPrice)
  const large = size === 'lg'

  return (
    <div className={cn('flex flex-wrap items-baseline gap-x-2 gap-y-0.5', className)}>
      <span
        className={cn(
          'font-extrabold tracking-tight whitespace-nowrap',
          large ? 'text-[2rem] leading-tight' : 'text-[1.0625rem]',
        )}
      >
        {formatPrice(price)}
      </span>
      {discount !== undefined && oldPrice && (
        <>
          <s
            className={cn('whitespace-nowrap text-muted-foreground', large ? 'text-base' : 'text-[0.8125rem]')}
            aria-label={`Старая цена ${formatPrice(oldPrice)}`}
          >
            {formatPrice(oldPrice)}
          </s>
          <Badge variant="destructive" className={cn('font-bold', large && 'h-6 px-2.5 text-sm')}>
            −{discount}%
          </Badge>
        </>
      )}
    </div>
  )
}
