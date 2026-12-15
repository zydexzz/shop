import { ShoppingCartIcon } from 'lucide-react'
import { MAX_QUANTITY, useCart } from '@/cart/cart'
import { Button } from '@/components/ui/button'
import { getCategory, type Product } from '@/data/products'
import { Link } from './Link'
import { Price } from './Price'
import { ProductImage } from './ProductImage'
import { ProductBadge } from './ProductBadge'
import { QuantityStepper } from './QuantityStepper'
import { Rating } from './Rating'

export function ProductCard({ product }: { product: Product }) {
  const { quantityOf, add, setQuantity } = useCart()
  const quantity = quantityOf(product.id)
  const href = `/product/${product.id}`

  return (
    <article className="group flex flex-col overflow-hidden rounded-lg border bg-card text-card-foreground transition-[translate,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:shadow-lg">
      <Link to={href} className="relative block aspect-square overflow-hidden bg-muted" tabIndex={-1} aria-hidden="true">
        <ProductImage
          name={product.image}
          layout="card"
          loading="lazy"
          decoding="async"
          className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {product.badge && <ProductBadge badge={product.badge} />}
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 px-3 pt-3 pb-2.5 sm:px-4 sm:pt-3.5 sm:pb-3">
        <span className="truncate text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {getCategory(product.category).name}
        </span>
        <h3 className="line-clamp-2 text-[0.9375rem] leading-snug font-semibold">
          <Link to={href} className="underline-offset-3 hover:underline">
            {product.name}
          </Link>
        </h3>
        <Rating value={product.rating} reviews={product.reviews} />
        <Price price={product.price} oldPrice={product.oldPrice} className="mt-auto pt-1" />
      </div>

      <div className="px-3 pb-3 sm:px-4 sm:pb-4">
        {quantity > 0 ? (
          <QuantityStepper
            className="w-full"
            value={quantity}
            max={Math.min(MAX_QUANTITY, product.stock)}
            onChange={(value) => setQuantity(product.id, value)}
            label={`Количество: ${product.name}`}
          />
        ) : (
          <Button className="w-full px-3" onClick={() => add(product.id)}>
            <ShoppingCartIcon />
            В корзину
          </Button>
        )}
      </div>
    </article>
  )
}
