import { createContext, useContext } from 'react'
import { getProduct, type Product } from '../data/products'

/** productId → quantity */
export type CartState = Record<string, number>

export type CartAction =
  | { type: 'add'; id: string; quantity: number }
  | { type: 'set'; id: string; quantity: number }
  | { type: 'remove'; id: string }
  | { type: 'clear' }

export interface CartLine {
  product: Product
  quantity: number
  total: number
}

export interface CartContextValue {
  lines: CartLine[]
  count: number
  subtotal: number
  quantityOf: (id: string) => number
  add: (id: string, quantity?: number) => void
  setQuantity: (id: string, quantity: number) => void
  remove: (id: string) => void
  clear: () => void
}

export const FREE_DELIVERY_FROM = 50000
export const DELIVERY_PRICE = 2490
export const MAX_QUANTITY = 10

const STORAGE_KEY = 'impulse-cart'

function clamp(id: string, quantity: number): number {
  const product = getProduct(id)
  if (!product) return 0
  return Math.max(0, Math.min(Math.floor(quantity), MAX_QUANTITY, product.stock))
}

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'add':
      return withQuantity(state, action.id, (state[action.id] ?? 0) + action.quantity)
    case 'set':
      return withQuantity(state, action.id, action.quantity)
    case 'remove':
      return withQuantity(state, action.id, 0)
    case 'clear':
      return {}
  }
}

function withQuantity(state: CartState, id: string, quantity: number): CartState {
  const next = { ...state }
  const value = clamp(id, quantity)
  if (value > 0) next[id] = value
  else delete next[id]
  return next
}

export function loadCart(): CartState {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    let state: CartState = {}
    for (const [id, quantity] of Object.entries(raw)) {
      if (typeof quantity === 'number') state = withQuantity(state, id, quantity)
    }
    return state
  } catch {
    return {}
  }
}

export function saveCart(state: CartState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage can be unavailable (private mode, quota): the cart still works in memory.
  }
}

export function deliveryPrice(subtotal: number): number {
  return subtotal === 0 || subtotal >= FREE_DELIVERY_FROM ? 0 : DELIVERY_PRICE
}

export const CartContext = createContext<CartContextValue | null>(null)

export function useCart(): CartContextValue {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside <CartProvider>')
  return value
}
