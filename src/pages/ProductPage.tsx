import { useState } from 'react'
import { MAX_QUANTITY, useCart } from '../cart/cart'
import { getCategory, getProduct, products, type Product } from '../data/products'
import { ArrowLeftIcon, CartIcon, CheckIcon, ShieldIcon, TruckIcon } from '../components/icons'
import { Link } from '../components/Link'
import { Price } from '../components/Price'
import { ProductCard } from '../components/ProductCard'
import { QuantityStepper } from '../components/QuantityStepper'
import { Rating } from '../components/Rating'
import { formatPrice } from '../lib/format'
import { useDocumentTitle } from '../lib/useDocumentTitle'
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

  return (
    <div className="product-page">
      <nav className="breadcrumbs" aria-label="Навигация">
        <Link to="/" className="breadcrumbs__back">
          <ArrowLeftIcon width={16} height={16} />
          Каталог
        </Link>
        <span aria-hidden="true">/</span>
        <Link to={`/?cat=${category.id}`}>{category.name}</Link>
      </nav>

      <div className="product">
        <div className="product__media">
          <img src={product.image} alt={product.name} width={900} height={900} fetchPriority="high" />
          {product.badge && (
            <span className={`badge badge--${product.badge === 'Хит' ? 'hit' : 'new'}`}>{product.badge}</span>
          )}
        </div>

        <div className="product__info">
          <span className="product__brand">{product.brand}</span>
          <h1 className="product__title">{product.name}</h1>
          <Rating value={product.rating} reviews={product.reviews} />
          <p className="product__summary">{product.summary}</p>

          <div className="buybox">
            <Price price={product.price} oldPrice={product.oldPrice} size="lg" />
            <p className={`stock ${product.stock <= 5 ? 'stock--low' : ''}`}>
              <CheckIcon width={16} height={16} />
              {product.stock <= 5 ? `Осталось ${product.stock} шт.` : 'В наличии'}
            </p>

            <div className="buybar">
              {inCart > 0 ? (
                <>
                  <QuantityStepper
                    value={inCart}
                    max={max}
                    onChange={(value) => setQuantity(product.id, value)}
                    label="Количество в корзине"
                    size="lg"
                  />
                  <Link to="/cart" className="button button--primary button--lg buybar__main">
                    Перейти в корзину
                  </Link>
                </>
              ) : (
                <>
                  <QuantityStepper
                    value={quantity}
                    min={1}
                    max={max}
                    onChange={setLocalQuantity}
                    label="Количество"
                    size="lg"
                  />
                  <button
                    type="button"
                    className="button button--primary button--lg buybar__main"
                    onClick={() => add(product.id, quantity)}
                  >
                    <CartIcon width={18} height={18} />
                    <span>
                      В корзину <span className="buybar__sum">· {formatPrice(product.price * quantity)}</span>
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>

          <ul className="product__perks">
            <li>
              <TruckIcon />
              Доставка 1–3 дня, бесплатно от 50 000 ₸
            </li>
            <li>
              <ShieldIcon />
              Гарантия 12 месяцев, возврат в течение 14 дней
            </li>
          </ul>
        </div>
      </div>

      <section className="details" aria-labelledby="details-title">
        <h2 id="details-title" className="section-title">
          Описание
        </h2>
        <p className="details__text">{product.description}</p>
        <h3 className="details__subtitle">Характеристики</h3>
        <dl className="specs">
          {product.specs.map(([label, value]) => (
            <div key={label} className="specs__row">
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="related" aria-labelledby="related-title">
          <h2 id="related-title" className="section-title">
            Похожие товары
          </h2>
          <div className="grid">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
