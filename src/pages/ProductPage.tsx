import { useState } from 'react'
import { ArrowLeftIcon, CheckIcon, ShieldCheckIcon, ShoppingCartIcon, TruckIcon } from 'lucide-react'
import { cn } from 'cn'
import { MAX_QUANTITY, useCart } from '@/cart/cart'
import { Link } from '@/components/Link'
import { Price } from '@/components/Price'
import { ProductBadge } from '@/components/ProductBadge'
import { ProductCard } from '@/components/ProductCard'
import { ProductImage } from '@/components/ProductImage'
import { QuantityStepper } from '@/components/QuantityStepper'
import { Rating } from '@/components/Rating'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Button, buttonVariants } from '@/components/ui/button'
import { getCategory, getProduct, products, type Product } from '@/data/products'
import { formatPrice } from '@/lib/format'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { NotFoundPage } from './NotFoundPage'

export function ProductPage({ id }: { id: string }) {
  const product = getProduct(id)
  return product ? <ProductView product={product} /> : <NotFoundPage />
}

function ProductView({ product }: { product: Product }) {
  useDocumentTitle(product.name)
  const { quantityOf, add, setQuantity } = useCart()
  const [quantity, setLocalQuantity] = useState(1)

  const inCart = quantityOf(product.id)
  const max = Math.min(MAX_QUANTITY, product.stock)
  const category = getCategory(product.category)
  const related = products.filter((item) => item.category === product.category && item.id !== product.id).slice(0, 4)
  const lowStock = product.stock <= 5

  return (
    <div>
      <Breadcrumb className="mb-4">
        <BreadcrumbList>
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to="/" />} className="inline-flex items-center gap-1.5 font-semibold text-foreground">
              <ArrowLeftIcon className="size-4" aria-hidden="true" />
              Каталог
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink render={<Link to={`/?cat=${category.id}`} />}>{category.name}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator className="hidden sm:block" />
          <BreadcrumbItem className="hidden sm:inline-flex">
            <BreadcrumbPage className="line-clamp-1">{product.name}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <div className="grid gap-6 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:items-start md:gap-12">
        <div className="relative aspect-square overflow-hidden rounded-lg bg-muted md:sticky md:top-[84px]">
          <ProductImage
            name={product.image}
            layout="page"
            alt={product.name}
            fetchPriority="high"
            className="size-full object-cover"
          />
          {product.badge && <ProductBadge badge={product.badge} className="top-4 left-4 h-7 px-3 text-[0.8125rem]" />}
        </div>

        <div className="flex flex-col gap-3">
          <span className="text-sm font-bold tracking-[0.06em] text-brand uppercase">{product.brand}</span>
          <h1 className="text-[clamp(1.625rem,4vw,2.375rem)] leading-[1.12] font-extrabold tracking-[-0.025em]">
            {product.name}
          </h1>
          <Rating value={product.rating} reviews={product.reviews} />
          <p className="text-[1.0625rem] text-muted-foreground">{product.summary}</p>

          <div className="mt-2 flex flex-col gap-2.5 rounded-lg border bg-card p-5">
            <Price price={product.price} oldPrice={product.oldPrice} size="lg" />
            <p className={cn('inline-flex items-center gap-1.5 text-sm font-semibold', lowStock ? 'text-destructive' : 'text-brand')}>
              <CheckIcon className="size-4" aria-hidden="true" />
              {lowStock ? `Осталось ${product.stock} шт.` : 'В наличии'}
            </p>

            {/* Fixed to the bottom of the screen on phones, inline from tablets up. */}
            <div
              data-slot="buybar"
              className="fixed inset-x-0 bottom-0 z-20 flex gap-2.5 border-t bg-card/90 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-md md:static md:border-0 md:bg-transparent md:p-0 md:pt-1.5 md:backdrop-blur-none"
            >
              {inCart > 0 ? (
                <>
                  <QuantityStepper
                    value={inCart}
                    max={max}
                    onChange={(value) => setQuantity(product.id, value)}
                    label="Количество в корзине"
                    size="lg"
                  />
                  <Link to="/cart" className={cn(buttonVariants({ size: 'lg' }), 'min-w-0 flex-1')}>
                    Перейти в корзину
                  </Link>
                </>
              ) : (
                <>
                  <QuantityStepper value={quantity} min={1} max={max} onChange={setLocalQuantity} label="Количество" size="lg" />
                  <Button size="lg" className="min-w-0 flex-1" onClick={() => add(product.id, quantity)}>
                    <ShoppingCartIcon />
                    <span>
                      В корзину{' '}
                      <span className="font-medium max-[380px]:hidden">· {formatPrice(product.price * quantity)}</span>
                    </span>
                  </Button>
                </>
              )}
            </div>
          </div>

          <ul className="mt-2 grid gap-2.5 text-[0.9375rem] text-muted-foreground">
            <li className="flex items-center gap-2.5">
              <TruckIcon className="size-5 shrink-0 text-brand" aria-hidden="true" />
              Доставка 1–3 дня, бесплатно от 50 000 ₸
            </li>
            <li className="flex items-center gap-2.5">
              <ShieldCheckIcon className="size-5 shrink-0 text-brand" aria-hidden="true" />
              Гарантия 12 месяцев, возврат в течение 14 дней
            </li>
          </ul>
        </div>
      </div>

      <section className="mt-12 max-w-[760px]" aria-labelledby="details-title">
        <h2 id="details-title" className="text-[clamp(1.375rem,3vw,1.625rem)] font-extrabold tracking-tight">
          Описание
        </h2>
        <p className="mt-3 text-[1.0625rem] leading-[1.65]">{product.description}</p>
        <h3 className="mt-7 text-lg font-bold">Характеристики</h3>
        <dl className="mt-3 border-t">
          {product.specs.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 border-b py-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="mt-14" aria-labelledby="related-title">
          <h2 id="related-title" className="text-[clamp(1.375rem,3vw,1.625rem)] font-extrabold tracking-tight">
            Похожие товары
          </h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
