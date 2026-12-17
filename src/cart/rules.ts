// Cart rules shared by the cart and the consultant Worker (no React imports here).

export const FREE_DELIVERY_FROM = 50000
export const DELIVERY_PRICE = 2490
/** Most units of one product in the cart (also capped by stock). */
export const MAX_QUANTITY = 10

export function deliveryPrice(subtotal: number): number {
  return subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_PRICE
}
