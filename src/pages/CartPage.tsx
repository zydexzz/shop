import { useState } from 'react'
import { deliveryPrice, FREE_DELIVERY_FROM, MAX_QUANTITY, useCart } from '../cart/cart'
import { CartIcon, CheckIcon, TrashIcon } from '../components/icons'
import { Link } from '../components/Link'
import { QuantityStepper } from '../components/QuantityStepper'
import { formatPrice, plural } from '../lib/format'
import { useDocumentTitle } from '../lib/useDocumentTitle'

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
      <div className="state">
        <span className="state__icon state__icon--success">
          <CheckIcon width={28} height={28} />
        </span>
        <h1 className="state__title">Заказ №{order.number} оформлен</h1>
        <p className="muted">
          Сумма заказа: {formatPrice(order.total)}. Это демонстрационный магазин: оплата и доставка не подключены, деньги
          не списываются.
        </p>
        <Link to="/" className="button button--primary">
          Вернуться в каталог
        </Link>
      </div>
    )
  }

  if (lines.length === 0) {
    return (
      <div className="state">
        <span className="state__icon">
          <CartIcon width={28} height={28} />
        </span>
        <h1 className="state__title">Корзина пуста</h1>
        <p className="muted">Добавьте товары из каталога, и они появятся здесь.</p>
        <Link to="/" className="button button--primary">
          Перейти в каталог
        </Link>
      </div>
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
    <div className="cart-page">
      <div className="cart-page__head">
        <h1 className="page-title">
          Корзина <span className="muted">{count}</span>
        </h1>
        <button type="button" className="button button--ghost button--sm" onClick={clear}>
          Очистить
        </button>
      </div>

      <div className="cart-layout">
        <ul className="cart-list">
          {lines.map(({ product, quantity, total: lineTotal }) => (
            <li key={product.id} className="cart-item">
              <Link to={`/product/${product.id}`} className="cart-item__media" tabIndex={-1} aria-hidden="true">
                <img src={product.image} alt="" width={900} height={900} loading="lazy" decoding="async" />
              </Link>
              <div className="cart-item__info">
                <Link to={`/product/${product.id}`} className="cart-item__title">
                  {product.name}
                </Link>
                <span className="muted cart-item__unit">{formatPrice(product.price)} / шт.</span>
              </div>
              <div className="cart-item__controls">
                <QuantityStepper
                  value={quantity}
                  min={1}
                  max={Math.min(MAX_QUANTITY, product.stock)}
                  onChange={(value) => setQuantity(product.id, value)}
                  label={`Количество: ${product.name}`}
                />
                <span className="cart-item__total">{formatPrice(lineTotal)}</span>
                <button
                  type="button"
                  className="icon-button icon-button--danger"
                  onClick={() => remove(product.id)}
                  aria-label={`Удалить ${product.name} из корзины`}
                  title="Удалить"
                >
                  <TrashIcon width={18} height={18} />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <aside className="summary" aria-label="Итого">
          <h2 className="summary__title">Ваш заказ</h2>
          <dl className="summary__rows">
            <div>
              <dt>
                {count} {plural(count, ['товар', 'товара', 'товаров'])}
              </dt>
              <dd>{formatPrice(subtotal)}</dd>
            </div>
            <div>
              <dt>Доставка</dt>
              <dd>{delivery === 0 ? 'Бесплатно' : formatPrice(delivery)}</dd>
            </div>
          </dl>

          {leftForFree > 0 && (
            <div className="free-delivery">
              <p>
                До бесплатной доставки: <b>{formatPrice(leftForFree)}</b>
              </p>
              <div
                className="progress"
                role="progressbar"
                aria-label="Прогресс до бесплатной доставки"
                aria-valuemin={0}
                aria-valuemax={FREE_DELIVERY_FROM}
                aria-valuenow={subtotal}
              >
                <span style={{ width: `${(subtotal / FREE_DELIVERY_FROM) * 100}%` }} />
              </div>
            </div>
          )}

          <div className="summary__total">
            <span>Итого</span>
            <span>{formatPrice(total)}</span>
          </div>
          <button type="button" className="button button--primary button--lg button--block" onClick={placeOrder}>
            Оформить заказ
          </button>
          <p className="summary__note muted">Демо-магазин: оплата не подключена, заказ ни к чему не обязывает.</p>
        </aside>
      </div>
    </div>
  )
}
