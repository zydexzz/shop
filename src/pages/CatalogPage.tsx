import { useMemo } from 'react'
import { FREE_DELIVERY_FROM } from '../cart/cart'
import { categories, products, type CategoryId, type Product } from '../data/products'
import { ProductCard } from '../components/ProductCard'
import { SearchIcon, ShieldIcon, TruckIcon } from '../components/icons'
import { formatPrice, plural } from '../lib/format'
import { replaceQuery, useLocation } from '../lib/router'
import { useDocumentTitle } from '../lib/useDocumentTitle'

const sortOptions = {
  popular: { label: 'Популярные', compare: (a: Product, b: Product) => b.reviews - a.reviews },
  'price-asc': { label: 'Сначала дешевле', compare: (a: Product, b: Product) => a.price - b.price },
  'price-desc': { label: 'Сначала дороже', compare: (a: Product, b: Product) => b.price - a.price },
  rating: { label: 'По рейтингу', compare: (a: Product, b: Product) => b.rating - a.rating },
} as const

type SortKey = keyof typeof sortOptions

function isSortKey(value: string | null): value is SortKey {
  return value !== null && value in sortOptions
}

function isCategoryId(value: string | null): value is CategoryId {
  return categories.some((category) => category.id === value)
}

export function CatalogPage() {
  useDocumentTitle()
  const { query } = useLocation()
  const rawCategory = query.get('cat')
  const category = isCategoryId(rawCategory) ? rawCategory : undefined
  const rawSort = query.get('sort')
  const sort: SortKey = isSortKey(rawSort) ? rawSort : 'popular'
  const search = query.get('q') ?? ''

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return products
      .filter((product) => !category || product.category === category)
      .filter(
        (product) =>
          !needle ||
          product.name.toLowerCase().includes(needle) ||
          product.brand.toLowerCase().includes(needle) ||
          product.summary.toLowerCase().includes(needle),
      )
      .sort(sortOptions[sort].compare)
  }, [category, search, sort])

  const resetFilters = () => replaceQuery({ cat: undefined, q: undefined, sort: undefined })

  return (
    <>
      <section className="hero">
        <img className="hero__image" src="/images/hero.webp" alt="" width={1600} height={900} fetchPriority="high" />
        <div className="hero__content">
          <p className="hero__eyebrow">Новая коллекция гаджетов</p>
          <h1 className="hero__title">Техника, которая заряжает</h1>
          <p className="hero__text">Наушники, смартфоны, ноутбуки и аксессуары с честными ценами.</p>
          <a className="button button--primary" href="#catalog">
            Смотреть каталог
          </a>
        </div>
      </section>

      <ul className="perks" aria-label="Преимущества">
        <li>
          <TruckIcon />
          <span>
            Бесплатная доставка от <b>{formatPrice(FREE_DELIVERY_FROM)}</b>
          </span>
        </li>
        <li>
          <ShieldIcon />
          <span>
            Официальная гарантия <b>12 месяцев</b>
          </span>
        </li>
      </ul>

      <section id="catalog" className="catalog" aria-labelledby="catalog-title">
        <div className="catalog__head">
          <h2 id="catalog-title" className="section-title">
            Каталог
          </h2>
          <label className="search">
            <SearchIcon className="search__icon" />
            <span className="visually-hidden">Поиск по каталогу</span>
            <input
              type="search"
              placeholder="Найти товар"
              value={search}
              onChange={(event) => replaceQuery({ q: event.target.value || undefined })}
            />
          </label>
        </div>

        <div className="chips" role="group" aria-label="Категории">
          <button
            type="button"
            className="chip"
            aria-pressed={!category}
            onClick={() => replaceQuery({ cat: undefined })}
          >
            Все
          </button>
          {categories.map((item) => (
            <button
              key={item.id}
              type="button"
              className="chip"
              aria-pressed={category === item.id}
              onClick={() => replaceQuery({ cat: item.id })}
            >
              {item.name}
            </button>
          ))}
        </div>

        <div className="catalog__bar">
          <span className="muted" aria-live="polite">
            {visible.length} {plural(visible.length, ['товар', 'товара', 'товаров'])}
          </span>
          <label className="select">
            <span className="visually-hidden">Сортировка</span>
            <select
              value={sort}
              onChange={(event) =>
                replaceQuery({ sort: event.target.value === 'popular' ? undefined : event.target.value })
              }
            >
              {Object.entries(sortOptions).map(([key, option]) => (
                <option key={key} value={key}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        {visible.length > 0 ? (
          <div className="grid">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p className="empty__title">Ничего не нашли</p>
            <p className="muted">Попробуйте изменить запрос или выбрать другую категорию.</p>
            <button type="button" className="button button--ghost" onClick={resetFilters}>
              Сбросить фильтры
            </button>
          </div>
        )}
      </section>
    </>
  )
}
