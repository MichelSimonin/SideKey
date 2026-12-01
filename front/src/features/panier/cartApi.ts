import { apiRequest } from '../../api/client'

/** Une ligne du panier telle que l'API la renvoie (F-05) : prix et totaux sont calculés côté serveur (RG-11). */
export type CartLine = {
  offreId: string
  titre: string
  plateforme: string
  prixUnitaire: string
  quantite: number
  /** Plafond de la ligne : 5 clés par offre (RG-14), limité au stock disponible. */
  quantiteMax: number
  /** Vrai si l'API a réduit la quantité (stock ou plafond atteint). */
  quantiteAjustee: boolean
  sousTotal: string
}

export type Cart = {
  lignes: CartLine[]
  nombreArticles: number
  total: string
  /** Titres des offres retirées du panier (offre désactivée ou en rupture) : le client en est informé. */
  offresRetirees: string[]
}

export const EMPTY_CART: Cart = { lignes: [], nombreArticles: 0, total: '0.00', offresRetirees: [] }

type Options = { signal?: AbortSignal; fetchFn?: typeof fetch }

/** GET /api/panier : le panier du visiteur (cookie opaque) ou du client connecté. */
export function fetchCart(options: Options = {}): Promise<Cart> {
  return apiRequest<Cart>('panier', options)
}

/** PATCH /api/panier/lignes/{offreId} : nouvelle quantité, revérifiée par l'API (plafond, stock). */
export function updateCartLine(offerId: string, quantity: number, options: Options = {}): Promise<Cart> {
  return apiRequest<Cart>(`panier/lignes/${encodeURIComponent(offerId)}`, { method: 'PATCH', body: { quantite: quantity }, ...options })
}

/** DELETE /api/panier/lignes/{offreId} : retire l'offre du panier. */
export function removeCartLine(offerId: string, options: Options = {}): Promise<Cart> {
  return apiRequest<Cart>(`panier/lignes/${encodeURIComponent(offerId)}`, { method: 'DELETE', ...options })
}
