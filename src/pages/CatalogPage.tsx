import { useMemo } from 'react'
import { SearchIcon, ShieldCheckIcon, TruckIcon } from 'lucide-react'
import { FREE_DELIVERY_FROM } from '@/cart/cart'
import { ProductCard } from '@/components/ProductCard'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { categories, products, type CategoryId, type Product } from '@/data/products'
import { formatPrice, plural } from '@/lib/format'
import { hero } from '@/lib/images'
import { replaceQuery, useLocation } from '@/lib/router'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const sortOptions = {
  popular: { label: 'Популярные', compare: (a: Product, b: Product) => b.reviews - a.reviews },
  'price-asc': { label: 'Сначала дешевле', compare: (a: Product, b: Product) => a.price - b.price },
  'price-desc': { label: 'Сначала дороже', compare: (a: Product, b: Product) => b.price - a.price },
  rating: { label: 'По рейтингу', compare: (a: Product, b: Product) => b.rating - a.rating },
} as const

type SortKey = keyof typeof sortOptions

const ALL = 'all'

function isSortKey(value: string | null): value is SortKey {
  return value !== null && value in sortOptions
}

function isCategoryId(value: unknown): value is CategoryId {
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
      <section className="relative isolate flex min-h-[380px] items-end overflow-hidden rounded-lg bg-neutral-900 md:min-h-[440px] md:items-center">
        <picture>
          <source media={hero.mobileMedia} srcSet={hero.mobileSrcSet} sizes={hero.mobileSizes} width={900} height={900} />
          <img
            className="absolute inset-0 -z-20 size-full object-cover"
            src={hero.src}
            srcSet={hero.srcSet}
            sizes={hero.sizes}
            alt=""
            width={1600}
            height={900}
            fetchPriority="high"
          />
        </picture>
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-black/5 via-black/55 to-black/85 md:bg-linear-to-r md:from-black/85 md:to-black/5" />
        <div className="flex max-w-[560px] flex-col items-start gap-3 p-6 text-white md:p-12">
          <p className="rounded-full bg-white/15 px-3 py-1 text-[0.8125rem] font-semibold backdrop-blur-sm">
            Новая коллекция гаджетов
          </p>
          <h1 className="text-[clamp(2rem,6vw,3.25rem)] leading-[1.05] font-black tracking-[-0.035em]">
            Техника, которая заряжает
          </h1>
          <p className="mb-2 text-white/80">Наушники, смартфоны, ноутбуки и аксессуары с честными ценами.</p>
          <a className={buttonVariants()} href="#catalog">
            Смотреть каталог
          </a>
        </div>
      </section>

      <ul className="mt-4 grid gap-2.5 sm:grid-cols-2" aria-label="Преимущества">
        <li className="flex items-center gap-3 rounded-md border bg-card px-4 py-3.5 text-[0.9375rem]">
          <TruckIcon className="size-5 shrink-0 text-brand" aria-hidden="true" />
          <span>
            Бесплатная доставка от <b>{formatPrice(FREE_DELIVERY_FROM)}</b>
          </span>
        </li>
        <li className="flex items-center gap-3 rounded-md border bg-card px-4 py-3.5 text-[0.9375rem]">
          <ShieldCheckIcon className="size-5 shrink-0 text-brand" aria-hidden="true" />
          <span>
            Официальная гарантия <b>12 месяцев</b>
          </span>
        </li>
      </ul>

      <section id="catalog" className="mt-10" aria-labelledby="catalog-title">
        <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
          <h2 id="catalog-title" className="text-[clamp(1.375rem,3vw,1.625rem)] font-extrabold tracking-tight">
            Каталог
          </h2>
          <label className="relative block md:w-80">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <span className="sr-only">Поиск по каталогу</span>
            <Input
              type="search"
              placeholder="Найти товар"
              className="pl-11"
              value={search}
              onChange={(event) => replaceQuery({ q: event.target.value || undefined })}
            />
          </label>
        </div>

        <div className="no-scrollbar -mx-4 mt-4 overflow-x-auto px-4 py-0.5 md:-mx-6 md:px-6">
          <ToggleGroup
            aria-label="Категории"
            className="w-max"
            value={[category ?? ALL]}
            onValueChange={(value) => {
              const next = value[0]
              replaceQuery({ cat: isCategoryId(next) ? next : undefined })
            }}
          >
            <ToggleGroupItem value={ALL} variant="chip">
              Все
            </ToggleGroupItem>
            {categories.map((item) => (
              <ToggleGroupItem key={item.id} value={item.id} variant="chip">
                {item.name}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="mt-4 mb-3.5 flex items-center justify-between gap-3 text-[0.9375rem]">
          <span className="text-muted-foreground" aria-live="polite">
            {visible.length} {plural(visible.length, ['товар', 'товара', 'товаров'])}
          </span>
          <NativeSelect
            aria-label="Сортировка"
            value={sort}
            onChange={(event) =>
              replaceQuery({ sort: event.target.value === 'popular' ? undefined : event.target.value })
            }
          >
            {Object.entries(sortOptions).map(([key, option]) => (
              <NativeSelectOption key={key} value={key}>
                {option.label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>

        {visible.length > 0 ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 lg:gap-5">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed px-4 py-12 text-center">
            <p className="text-lg font-bold">Ничего не нашли</p>
            <p className="text-muted-foreground">Попробуйте изменить запрос или выбрать другую категорию.</p>
            <Button variant="outline" className="mt-2" onClick={resetFilters}>
              Сбросить фильтры
            </Button>
          </div>
        )}
      </section>
    </>
  )
}
