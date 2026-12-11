import { MAX_QUANTITY, useCart } from '../cart/cart'
import { getCategory, type Product } from '../data/products'
import { CartIcon } from './icons'
import { Link } from './Link'
import { Price } from './Price'
import { QuantityStepper } from './QuantityStepper'
import { Rating } from './Rating'

export function ProductCard({ product }: { product: Product }) {
  const { quantityOf, add, setQuantity } = useCart()
  const quantity = quantityOf(product.id)
  const href = `/product/${product.id}`

  return (
    <article className="card">
      <Link to={href} className="card__media" tabIndex={-1} aria-hidden="true">
        <img src={product.image} alt="" width={900} height={900} loading="lazy" decoding="async" />
        {product.badge && <span className={`badge badge--${product.badge === 'Хит' ? 'hit' : 'new'}`}>{product.badge}</span>}
      </Link>

      <div className="card__body">
        <span className="card__category">{getCategory(product.category).name}</span>
        <h3 className="card__title">
          <Link to={href}>{product.name}</Link>
        </h3>
        <Rating value={product.rating} reviews={product.reviews} />
        <Price price={product.price} oldPrice={product.oldPrice} />
      </div>

      <div className="card__actions">
        {quantity > 0 ? (
          <QuantityStepper
            value={quantity}
            max={Math.min(MAX_QUANTITY, product.stock)}
            onChange={(value) => setQuantity(product.id, value)}
            label={`Количество: ${product.name}`}
          />
        ) : (
          <button type="button" className="button button--primary button--block" onClick={() => add(product.id)}>
            <CartIcon width={18} height={18} />
            В корзину
          </button>
        )}
      </div>
    </article>
  )
}
