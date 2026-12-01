import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { EMPTY_CART, fetchCart, type Cart } from './cartApi'
import { CartContext } from './cartContext'

/**
 * Panier partagé par l'en-tête (compteur), la fiche jeu et l'écran E04. La source de vérité reste l'API (Redis) :
 * le front n'additionne jamais de prix, il affiche ce que l'API a calculé (RG-11).
 * Le panier est relu quand l'état de connexion change : le panier invité et celui du compte sont distincts.
 */
export function CartProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const { pathname } = useLocation()
  // Le back-office n'affiche pas le panier : aucune requête de panier n'y part (un client refusé n'envoie rien).
  const backOffice = pathname.startsWith('/admin')
  const [cart, setCart] = useState<Cart>(EMPTY_CART)
  const [loaded, setLoaded] = useState(false)

  const refresh = useCallback(async () => {
    try {
      const fresh = await fetchCart()
      if (Array.isArray(fresh?.lignes)) setCart(fresh)
    } catch {
      // Panier indisponible (Redis, réseau) : le compteur reste à sa dernière valeur, la page Panier affiche l'erreur
    } finally {
      setLoaded(true)
    }
  }, [])

  useEffect(() => {
    if (status === 'loading' || backOffice) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- synchronisation avec l'API (système externe)
    void refresh()
  }, [status, backOffice, refresh])

  const value = useMemo(() => ({ cart, loaded, refresh, replace: setCart }), [cart, loaded, refresh])

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}
