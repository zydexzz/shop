import { discountPercent, formatPrice } from '../lib/format'

interface PriceProps {
  price: number
  oldPrice?: number
  size?: 'md' | 'lg'
}

export function Price({ price, oldPrice, size = 'md' }: PriceProps) {
  const discount = discountPercent(price, oldPrice)
  return (
    <div className={`price price--${size}`}>
      <span className="price__current">{formatPrice(price)}</span>
      {discount !== undefined && oldPrice && (
        <>
          <s className="price__old" aria-label={`Старая цена ${formatPrice(oldPrice)}`}>
            {formatPrice(oldPrice)}
          </s>
          <span className="price__discount">−{discount}%</span>
        </>
      )}
    </div>
  )
}
