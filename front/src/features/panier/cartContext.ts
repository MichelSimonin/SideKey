import { createContext } from 'react'
import { EMPTY_CART, type Cart } from './cartApi'

export type CartContextValue = {
  cart: Cart
  /** Vrai une fois le panier lu au moins une fois (l'écran ne conclut pas « panier vide » avant). */
  loaded: boolean
  /** Relit le panier depuis l'API (après un ajout, une commande, une connexion). */
  refresh: () => Promise<void>
  /** Remplace le panier par celui que vient de renvoyer l'API (évite une seconde requête). */
  replace: (cart: Cart) => void
}

export const CartContext = createContext<CartContextValue>({ cart: EMPTY_CART, loaded: false, refresh: async () => {}, replace: () => {} })

