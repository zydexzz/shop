import { DELIVERY_PRICE, deliveryPrice, FREE_DELIVERY_FROM } from '../src/cart/delivery.ts'
import { categories, products, type CategoryId, type Product } from '../src/data/products.ts'
import { formatPrice } from '../src/lib/format.ts'

/** What each category holds, so the model can map "наушники" or "камера" to a category id. */
const categoryHints: Record<CategoryId, string> = {
  audio: 'наушники и портативные колонки',
  mobile: 'смартфоны и планшеты',
  computers: 'ноутбуки, мониторы, клавиатуры и мыши',
  gadgets: 'смарт-часы, фотокамеры и геймпады',
}

const categoryIds = categories.map((category) => category.id)

/** Most names calc_cart_total accepts in one call. */
const MAX_CART_NAMES = 20

/** Tool definitions in the OpenAI-compatible format that Workers AI chat models accept. */
export const findProductsTool = {
  type: 'function',
  function: {
    name: 'find_products',
    description:
      'Ищет товары в каталоге магазина. Вызывай всегда, когда покупатель спрашивает о товарах, ценах, наличии или подарке. Не вызывай для приветствий. Оба фильтра необязательны: без них вернёт весь каталог',
    parameters: {
      type: 'object',
      properties: {
        category: {
          type: 'string',
          enum: categoryIds,
          description: `Категория товара: ${categoryIds.map((id) => `${id} — ${categoryHints[id]}`).join('; ')}`,
        },
        max_price: {
          type: 'number',
          description: 'Максимальная цена в тенге, например 30000',
        },
      },
      required: [],
    },
  },
} as const

export const calcCartTotalTool = {
  type: 'function',
  function: {
    name: 'calc_cart_total',
    description:
      'Считает сумму выбранных товаров и условие бесплатной доставки. Вызывай, когда покупатель просит посчитать стоимость нескольких товаров или спрашивает про доставку. Не вызывай для поиска товаров и приветствий',
    parameters: {
      type: 'object',
      properties: {
        product_names: {
          type: 'array',
          items: { type: 'string' },
          description:
            'Названия товаров из каталога, например ["Беспроводная мышь Glide M2", "Геймпад Volt Pad"]. Одна строка — одна штука: чтобы посчитать две штуки, повтори название дважды.',
        },
      },
      required: ['product_names'],
    },
  },
} as const

export const tools = [findProductsTool, calcCartTotalTool]

type Validation<T> = { ok: true; value: T; ignored: string[] } | { ok: false; error: string }

function extraFields(args: Record<string, unknown>, known: string[]): string[] {
  return Object.keys(args).filter((key) => !known.includes(key))
}

/* ---------- find_products ---------- */

export interface FindProductsFilters {
  category?: CategoryId
  maxPrice?: number
}

/** Checks the parsed arguments of find_products. Unknown fields are ignored, wrong values are rejected. */
export function validateFindProductsArgs(args: Record<string, unknown>): Validation<FindProductsFilters> {
  const filters: FindProductsFilters = {}
  const ignored = extraFields(args, ['category', 'max_price'])

  const category = args.category
  if (category !== undefined && category !== null && category !== '') {
    const wanted = typeof category === 'string' ? category.trim().toLowerCase() : undefined
    const match = categories.find((item) => item.id === wanted || item.name.toLowerCase() === wanted)
    if (!match) {
      return { ok: false, error: `Неизвестная категория ${JSON.stringify(category)}. Допустимые значения: ${categoryIds.join(', ')}.` }
    }
    filters.category = match.id
  }

  const maxPrice = args.max_price
  if (maxPrice !== undefined && maxPrice !== null && maxPrice !== '') {
    const value = typeof maxPrice === 'string' ? Number(maxPrice.replace(/[\s ₸]/g, '')) : maxPrice
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
      return { ok: false, error: `max_price должен быть положительным числом в тенге, получено ${JSON.stringify(maxPrice)}.` }
    }
    filters.maxPrice = value
  }

  return { ok: true, value: filters, ignored }
}

/** The catalog search behind find_products: cheapest first, only the fields the model needs. */
export function findProducts({ category, maxPrice }: FindProductsFilters) {
  return products
    .filter((product) => (category ? product.category === category : true))
    .filter((product) => (maxPrice !== undefined ? product.price <= maxPrice : true))
    .sort((a, b) => a.price - b.price)
    .map((product) => ({
      name: product.name,
      brand: product.brand,
      category: categories.find((item) => item.id === product.category)?.name,
      price_kzt: product.price,
      ...(product.oldPrice ? { old_price_kzt: product.oldPrice } : {}),
      rating: product.rating,
      in_stock: product.stock,
      summary: product.summary,
    }))
}

/* ---------- calc_cart_total ---------- */

/** Checks the parsed arguments of calc_cart_total: a non-empty list of product names. */
export function validateCalcCartTotalArgs(args: Record<string, unknown>): Validation<string[]> {
  const ignored = extraFields(args, ['product_names'])
  const names = args.product_names

  if (!Array.isArray(names)) {
    return { ok: false, error: 'product_names должен быть списком названий товаров, например ["Геймпад Volt Pad"].' }
  }
  if (names.length === 0) {
    return { ok: false, error: 'product_names пустой: передай хотя бы одно название товара.' }
  }
  if (names.length > MAX_CART_NAMES) {
    return { ok: false, error: `Слишком много товаров: не больше ${MAX_CART_NAMES} названий за один вызов.` }
  }
  if (names.some((name) => typeof name !== 'string' || name.trim() === '' || name.length > 120)) {
    return { ok: false, error: 'Каждый элемент product_names должен быть непустой строкой с названием товара.' }
  }
  return { ok: true, value: names.map((name: string) => name.trim()), ignored }
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[«»"'“”„]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

const productWords = products.map((product) => ({ product, words: normalize(product.name).split(' ') }))

type NameMatch = { product: Product } | { options: string[] } | null

/** Finds a product by name: exact match first, then a product whose name contains every word of the query. */
function matchProduct(query: string): NameMatch {
  const wanted = normalize(query)
  const exact = products.find((product) => normalize(product.name) === wanted)
  if (exact) return { product: exact }

  const queryWords = wanted.split(' ').filter(Boolean)
  const candidates = productWords
    .filter(({ words }) => queryWords.length > 0 && queryWords.every((word) => words.includes(word)))
    .map(({ product }) => product)
  if (candidates.length === 1) return { product: candidates[0] }
  if (candidates.length > 1) return { options: candidates.map((product) => product.name) }
  return null
}

/** The calculation behind calc_cart_total: matches names to the catalog, sums prices, applies the delivery rule. */
export function calcCartTotal(names: string[]) {
  const lines = new Map<string, { product: Product; quantity: number }>()
  const notFound: string[] = []
  const ambiguous: { query: string; options: string[] }[] = []

  for (const name of names) {
    const match = matchProduct(name)
    if (match === null) notFound.push(name)
    else if ('options' in match) ambiguous.push({ query: name, options: match.options })
    else {
      const line = lines.get(match.product.id)
      if (line) line.quantity += 1
      else lines.set(match.product.id, { product: match.product, quantity: 1 })
    }
  }

  const items = [...lines.values()].map(({ product, quantity }) => ({
    name: product.name,
    price_kzt: product.price,
    quantity,
    sum_kzt: product.price * quantity,
    in_stock: product.stock,
  }))
  const units = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.sum_kzt, 0)
  const delivery = deliveryPrice(subtotal)

  const result: Record<string, unknown> = {
    count: units,
    items,
    ...(notFound.length > 0 ? { not_found: notFound } : {}),
    ...(ambiguous.length > 0 ? { ambiguous } : {}),
  }
  if (units > 0) {
    Object.assign(result, {
      subtotal_kzt: subtotal,
      free_delivery_from_kzt: FREE_DELIVERY_FROM,
      free_delivery: delivery === 0,
      delivery_kzt: delivery,
      total_with_delivery_kzt: subtotal + delivery,
      ...(delivery > 0 ? { left_for_free_delivery_kzt: FREE_DELIVERY_FROM - subtotal } : {}),
    })
  } else {
    result.note = `Ни один товар не найден в каталоге. Уточни названия через find_products. Доставка бесплатная от ${FREE_DELIVERY_FROM} ₸, иначе ${DELIVERY_PRICE} ₸.`
  }

  const summary =
    units > 0
      ? `сумма ${formatPrice(subtotal)}, доставка ${delivery === 0 ? 'бесплатная' : formatPrice(delivery)}`
      : undefined
  const problems = [
    ...(notFound.length > 0 ? [`не найдены: ${notFound.join(', ')}`] : []),
    ...ambiguous.map(({ query, options }) => `«${query}» подходит к нескольким: ${options.join(', ')}`),
  ]

  return { result, count: units, summary, note: problems.length > 0 ? problems.join('; ') : undefined }
}
