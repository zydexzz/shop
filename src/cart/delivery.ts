// Delivery rules shared by the cart page and the consultant Worker (no React imports here).

export const FREE_DELIVERY_FROM = 50000
export const DELIVERY_PRICE = 2490

export function deliveryPrice(subtotal: number): number {
  return subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_PRICE
}
