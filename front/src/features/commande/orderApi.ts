import { apiRequest } from '../../api/client'

export type OrderStatus = 'EN_ATTENTE_PAIEMENT' | 'PAYEE' | 'A_VERIFIER' | 'ANNULEE' | 'EXPIREE' | 'REMBOURSEE'

export type OrderKey = { id: string; revelee: boolean; reveleeLe: string | null }

export type OrderLine = {
  offreId: string
  titre: string
  /** Slug du jeu : lien vers sa fiche et son formulaire d'avis (E09 → E03). */
  slug: string
  plateforme: string
  quantite: number
  prixUnitaire: string
  sousTotal: string
  /** Identifiants des clés de la ligne : leur valeur ne vient que de la révélation (F-08). */
  cles: OrderKey[]
}

export type Order = {
  reference: string
  statut: OrderStatus
  total: string
  creeeLe: string
  expireLe: string | null
  secondesRestantes: number | null
  payeeLe: string | null
  lignes: OrderLine[]
}

export type OrderSummary = { reference: string; statut: OrderStatus; total: string; articles: number; creeeLe: string }

export type PaymentResult = { commande: Order; paiement: { statut: 'ACCEPTE'; derniersChiffres: string; rejeu: boolean } }

export type RevealedKey = { id: string; cle: string; reveleeLe: string }

type Options = { signal?: AbortSignal; fetchFn?: typeof fetch }

/** POST /api/commandes (F-06) : transforme le panier en commande et réserve les clés 15 minutes. */
export function placeOrder(confirmeMajeur: boolean, options: Options = {}): Promise<Order> {
  return apiRequest<Order>('commandes', { method: 'POST', body: { confirmeMajeur }, ...options })
}

export function fetchOrder(reference: string, options: Options = {}): Promise<Order> {
  return apiRequest<Order>(`commandes/${encodeURIComponent(reference)}`, options)
}

export function fetchOrders(options: Options = {}): Promise<{ commandes: OrderSummary[] }> {
  return apiRequest<{ commandes: OrderSummary[] }>('commandes', options)
}

/** POST /api/commandes/{reference}/annulation : libère les clés réservées. */
export function cancelOrder(reference: string, options: Options = {}): Promise<Order> {
  return apiRequest<Order>(`commandes/${encodeURIComponent(reference)}/annulation`, { method: 'POST', ...options })
}

/**
 * POST /api/commandes/{reference}/paiement (F-07). La clé d'idempotence est tirée une fois par tentative : un
 * renvoi de la même tentative (double clic, réseau) ne débite jamais deux fois. Les données de carte ne sont ni
 * stockées ni journalisées côté front : elles ne vivent que le temps du formulaire.
 */
export function payOrder(
  reference: string,
  card: { numeroCarte: string; expiration: string; cryptogramme: string },
  idempotencyKey: string,
  options: Options = {},
): Promise<PaymentResult> {
  return apiRequest<PaymentResult>(`commandes/${encodeURIComponent(reference)}/paiement`, {
    method: 'POST',
    body: card,
    headers: { 'Idempotency-Key': idempotencyKey },
    ...options,
  })
}

/** POST /api/cles/{id}/revelation (F-08) : la clé en clair, pour son acheteur seulement ; chaque affichage est journalisé. */
export function revealKey(id: string, options: Options = {}): Promise<RevealedKey> {
  return apiRequest<RevealedKey>(`cles/${encodeURIComponent(id)}/revelation`, { method: 'POST', ...options })
}

/** Clé d'idempotence de 32 caractères hexadécimaux (16 à 64 caractères acceptés par l'API). */
export function newIdempotencyKey(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
