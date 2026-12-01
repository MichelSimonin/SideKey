import { apiRequest } from '../../api/client'

/** Avis clients et modération (P-01) : contrat des routes /api/jeux/{slug}/avis, /api/moi/avis/{slug} et /api/admin/avis. */

export type ReviewStatus = 'EN_ATTENTE' | 'PUBLIE' | 'REFUSE'
export const REVIEW_STATUSES: ReviewStatus[] = ['EN_ATTENTE', 'PUBLIE', 'REFUSE']

export type PublicReview = { id: string; note: number; commentaire: string; auteur: string; langue: string; creeLe: string }
export type PublicReviewPage = { avis: PublicReview[]; total: number; page: number; nombrePages: number }

export type MyReview = {
  id: string
  note: number
  commentaire: string
  statut: ReviewStatus
  motifRefus: string | null
  creeLe: string
  modifieLe: string | null
}
export type MyReviewState = { peutDonnerAvis: boolean; avis: MyReview | null }

export type ModeratedReview = {
  id: string
  note: number
  commentaire: string
  statut: ReviewStatus
  motifRefus: string | null
  langue: string
  auteur: string
  jeu: { titre: string; slug: string }
  creeLe: string
  modifieLe: string | null
}
export type ModerationPage = {
  avis: ModeratedReview[]
  total: number
  page: number
  nombrePages: number
  compteurs: Record<ReviewStatus, number>
}

type Options = { signal?: AbortSignal; fetchFn?: typeof fetch }
const slugPath = (slug: string) => encodeURIComponent(slug)

export function fetchReviews(slug: string, page: number, options: Options = {}): Promise<PublicReviewPage> {
  return apiRequest<PublicReviewPage>(`jeux/${slugPath(slug)}/avis${page > 1 ? `?page=${page}` : ''}`, options)
}

export function fetchMyReview(slug: string, options: Options = {}): Promise<MyReviewState> {
  return apiRequest<MyReviewState>(`moi/avis/${slugPath(slug)}`, options)
}

/** PUT : crée ou remplace l'avis ; il repart toujours en modération (US-41). */
export function saveReview(slug: string, review: { note: number; commentaire: string }, options: Options = {}): Promise<{ avis: MyReview }> {
  return apiRequest<{ avis: MyReview }>(`moi/avis/${slugPath(slug)}`, { method: 'PUT', body: review, ...options })
}

export function deleteReview(slug: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`moi/avis/${slugPath(slug)}`, { method: 'DELETE', ...options })
}

export function fetchModeration(statut: ReviewStatus, page: number, options: Options = {}): Promise<ModerationPage> {
  const params = new URLSearchParams({ statut })
  if (page > 1) params.set('page', String(page))
  return apiRequest<ModerationPage>(`admin/avis?${params.toString()}`, options)
}

export function publishReview(id: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/avis/${encodeURIComponent(id)}/publication`, { method: 'POST', ...options })
}

export function refuseReview(id: string, motif: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/avis/${encodeURIComponent(id)}/refus`, { method: 'POST', body: { motif }, ...options })
}
