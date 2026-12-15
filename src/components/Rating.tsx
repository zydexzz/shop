import { StarIcon } from 'lucide-react'
import { plural } from '@/lib/format'

export function Rating({ value, reviews }: { value: number; reviews: number }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-[0.8125rem]">
      <StarIcon className="size-4 text-star" fill="currentColor" strokeWidth={0} aria-hidden="true" />
      <span className="font-bold">{value.toFixed(1)}</span>
      <span className="text-muted-foreground">
        {reviews} {plural(reviews, ['отзыв', 'отзыва', 'отзывов'])}
      </span>
    </span>
  )
}
