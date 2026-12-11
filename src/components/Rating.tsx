import { plural } from '../lib/format'
import { StarIcon } from './icons'

export function Rating({ value, reviews }: { value: number; reviews: number }) {
  return (
    <span className="rating">
      <StarIcon className="rating__star" width={16} height={16} />
      <span className="rating__value">{value.toFixed(1)}</span>
      <span className="rating__reviews">
        {reviews} {plural(reviews, ['отзыв', 'отзыва', 'отзывов'])}
      </span>
    </span>
  )
}
