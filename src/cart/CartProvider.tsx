import { useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { getProduct } from '../data/products'
import { CartContext, cartReducer, loadCart, saveCart, type CartContextValue, type CartLine } from './cart'

export function CartProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, undefined, loadCart)

  useEffect(() => saveCart(state), [state])

  const value = useMemo<CartContextValue>(() => {
    const lines: CartLine[] = []
    for (const [id, quantity] of Object.entries(state)) {
      const product = getProduct(id)
      if (product) lines.push({ product, quantity, total: product.price * quantity })
    }
    return {
      lines,
      count: lines.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: lines.reduce((sum, line) => sum + line.total, 0),
      quantityOf: (id) => state[id] ?? 0,
      add: (id, quantity = 1) => dispatch({ type: 'add', id, quantity }),
      setQuantity: (id, quantity) => dispatch({ type: 'set', id, quantity }),
      remove: (id) => dispatch({ type: 'remove', id }),
      clear: () => dispatch({ type: 'clear' }),
    }
  }, [state])

  return <CartContext value={value}>{children}</CartContext>
}
