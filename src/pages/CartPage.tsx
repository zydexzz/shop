import { useState } from 'react'
import { CheckIcon, ShoppingCartIcon, Trash2Icon } from 'lucide-react'
import { deliveryPrice, FREE_DELIVERY_FROM, MAX_QUANTITY, useCart } from '@/cart/cart'
import { Link } from '@/components/Link'
import { ProductImage } from '@/components/ProductImage'
import { QuantityStepper } from '@/components/QuantityStepper'
import { StatePanel } from '@/components/StatePanel'
import { Button } from '@/components/ui/button'
import { formatPrice, plural } from '@/lib/format'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

interface PlacedOrder {
  number: number
  total: number
}

export function CartPage() {
  useDocumentTitle('Корзина')
  const { lines, count, subtotal, setQuantity, remove, clear } = useCart()
  const [order, setOrder] = useState<PlacedOrder | null>(null)

  if (order) {
    return (
      <StatePanel
        icon={<CheckIcon className="size-7" />}
        tone="success"
        title={`Заказ №${order.number} оформлен`}
        text={`Сумма заказа: ${formatPrice(order.total)}. Это демонстрационный магазин: оплата и доставка не подключены, деньги не списываются.`}
        action={{ to: '/', label: 'Вернуться в каталог' }}
      />
    )
  }

  if (lines.length === 0) {
    return (
      <StatePanel
        icon={<ShoppingCartIcon className="size-7" />}
        title="Корзина пуста"
        text="Добавьте товары из каталога, и они появятся здесь."
        action={{ to: '/', label: 'Перейти в каталог' }}
      />
    )
  }

  const delivery = deliveryPrice(subtotal)
  const total = subtotal + delivery
  const leftForFree = Math.max(0, FREE_DELIVERY_FROM - subtotal)

  const placeOrder = () => {
    setOrder({ number: Math.floor(100000 + Math.random() * 900000), total })
    clear()
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  return (
    <div>
      <div className="mb-5 flex items-center justify-between gap-3">
        <h1 className="text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">
          Корзина <span className="font-semibold text-muted-foreground">{count}</span>
        </h1>
        <Button variant="outline" size="sm" onClick={clear}>
          Очистить
        </Button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-7">
        <ul className="grid gap-3">
          {lines.map(({ product, quantity, total: lineTotal }) => (
            <li
              key={product.id}
              className="grid grid-cols-[76px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-3 rounded-lg border bg-card p-3 sm:grid-cols-[96px_minmax(0,1fr)_auto] sm:py-3.5 sm:pr-4 sm:pl-3.5"
            >
              <Link
                to={`/product/${product.id}`}
                className="aspect-square overflow-hidden rounded-sm bg-muted"
                tabIndex={-1}
                aria-hidden="true"
              >
                <ProductImage
                  name={product.image}
                  layout="cart"
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
              </Link>
              <div className="flex min-w-0 flex-col gap-1">
                <Link to={`/product/${product.id}`} className="leading-snug font-semibold underline-offset-3 hover:underline">
                  {product.name}
                </Link>
                <span className="text-sm text-muted-foreground">{formatPrice(product.price)} / шт.</span>
              </div>
              <div className="col-span-full flex items-center gap-2 sm:col-auto sm:gap-4">
                <QuantityStepper
                  value={quantity}
                  min={1}
                  max={Math.min(MAX_QUANTITY, product.stock)}
                  onChange={(value) => setQuantity(product.id, value)}
                  label={`Количество: ${product.name}`}
                />
                <span className="ml-auto text-[1.0625rem] font-extrabold whitespace-nowrap sm:min-w-[110px] sm:text-right">
                  {formatPrice(lineTotal)}
                </span>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:hover:bg-destructive/20"
                  onClick={() => remove(product.id)}
                  aria-label={`Удалить ${product.name} из корзины`}
                  title="Удалить"
                >
                  <Trash2Icon />
                </Button>
              </div>
            </li>
          ))}
        </ul>

        <aside className="flex flex-col gap-4 rounded-lg border bg-card p-5 lg:sticky lg:top-[84px]" aria-label="Итого">
          <h2 className="text-xl font-extrabold tracking-tight">Ваш заказ</h2>
          <dl className="grid gap-2.5">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                {count} {plural(count, ['товар', 'товара', 'товаров'])}
              </dt>
              <dd className="font-semibold">{formatPrice(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-foreground">Доставка</dt>
              <dd className="font-semibold">{delivery === 0 ? 'Бесплатно' : formatPrice(delivery)}</dd>
            </div>
          </dl>

          {leftForFree > 0 && (
            <div className="grid gap-2 rounded-md bg-muted px-3.5 py-3 text-sm">
              <p>
                До бесплатной доставки: <b>{formatPrice(leftForFree)}</b>
              </p>
              <div
                className="h-1.5 overflow-hidden rounded-full bg-border"
                role="progressbar"
                aria-label="Прогресс до бесплатной доставки"
                aria-valuemin={0}
                aria-valuemax={FREE_DELIVERY_FROM}
                aria-valuenow={subtotal}
              >
                <span
                  className="block h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${(subtotal / FREE_DELIVERY_FROM) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="flex justify-between gap-3 border-t pt-4 text-xl font-extrabold">
            <span>Итого</span>
            <span>{formatPrice(total)}</span>
          </div>
          <Button size="lg" className="w-full" onClick={placeOrder}>
            Оформить заказ
          </Button>
          <p className="text-center text-[0.8125rem] text-muted-foreground">
            Демо-магазин: оплата не подключена, заказ ни к чему не обязывает.
          </p>
        </aside>
      </div>
    </div>
  )
}
