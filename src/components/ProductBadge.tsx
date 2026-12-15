import { cn } from 'cn'
import { Badge } from '@/components/ui/badge'
import type { Product } from '@/data/products'

/** "Хит" / "Новинка" label shown over a product photo. */
export function ProductBadge({ badge, className }: { badge: NonNullable<Product['badge']>; className?: string }) {
  return (
    <Badge
      className={cn(
        'absolute top-2.5 left-2.5 h-6 px-2.5 font-bold',
        badge === 'Новинка' && 'bg-foreground text-background',
        className,
      )}
    >
      {badge}
    </Badge>
  )
}
