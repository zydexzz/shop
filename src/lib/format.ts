// Some browsers render the KZT currency code as "KZT" instead of the ₸ sign, so the sign is added by hand.
const numberFormatter = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 0 })

export function formatPrice(value: number): string {
  return `${numberFormatter.format(value)}\u00a0₸`
}

/** Russian plural: plural(5, ['товар', 'товара', 'товаров']) → 'товаров' */
export function plural(count: number, forms: [one: string, few: string, many: string]): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}

export function discountPercent(price: number, oldPrice?: number): number | undefined {
  if (!oldPrice || oldPrice <= price) return undefined
  return Math.round((1 - price / oldPrice) * 100)
}

const dateFormatter = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
const timeFormatter = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' })

export const formatDate = (time: number) => dateFormatter.format(time)
export const formatTime = (time: number) => timeFormatter.format(time)
