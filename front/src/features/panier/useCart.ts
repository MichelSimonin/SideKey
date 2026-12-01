import { useContext } from 'react'
import { CartContext, type CartContextValue } from './cartContext'

/** Panier partagé (voir CartProvider). */
export function useCart(): CartContextValue {
  return useContext(CartContext)
}
