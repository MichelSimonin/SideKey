import { apiRequest } from '../../api/client'
import type {
  AdminGame,
  AdminGamePage,
  AdminOffer,
  AdminOrder,
  AdminOrderPage,
  AdminAccountPage,
  AuditCriteria,
  Dashboard,
  Role,
  AuditPage,
  ImportReport,
  GameInput,
  GameStatus,
  GenreOption,
  OfferInput,
  OrderStatusFilter,
  Platform,
  Publisher,
} from './types'

type Options = { signal?: AbortSignal; fetchFn?: typeof fetch }

/** Les identifiants viennent de l'URL ou de la liste : encodés avant d'entrer dans un chemin. */
const id = (value: string) => encodeURIComponent(value)

// --- Éditeurs ---------------------------------------------------------------------------------------

export async function fetchPublishers(options: Options = {}): Promise<Publisher[]> {
  return (await apiRequest<{ editeurs: Publisher[] }>('admin/editeurs', options)).editeurs
}

export function createPublisher(nom: string, options: Options = {}): Promise<Publisher> {
  return apiRequest<Publisher>('admin/editeurs', { method: 'POST', body: { nom }, ...options })
}

export function updatePublisher(publisherId: string, nom: string, options: Options = {}): Promise<Publisher> {
  return apiRequest<Publisher>(`admin/editeurs/${id(publisherId)}`, { method: 'PUT', body: { nom }, ...options })
}

export function deletePublisher(publisherId: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/editeurs/${id(publisherId)}`, { method: 'DELETE', ...options })
}

// --- Plateformes ------------------------------------------------------------------------------------

export async function fetchPlatforms(options: Options = {}): Promise<Platform[]> {
  return (await apiRequest<{ plateformes: Platform[] }>('admin/plateformes', options)).plateformes
}

export function createPlatform(code: string, libelle: string, options: Options = {}): Promise<Platform> {
  return apiRequest<Platform>('admin/plateformes', { method: 'POST', body: { code, libelle }, ...options })
}

/** Seul le libellé se modifie : le code d'une plateforme est immuable. */
export function updatePlatform(platformId: string, libelle: string, options: Options = {}): Promise<Platform> {
  return apiRequest<Platform>(`admin/plateformes/${id(platformId)}`, { method: 'PUT', body: { libelle }, ...options })
}

export function deletePlatform(platformId: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/plateformes/${id(platformId)}`, { method: 'DELETE', ...options })
}

// --- Jeux -------------------------------------------------------------------------------------------

export async function fetchGenres(options: Options = {}): Promise<GenreOption[]> {
  return (await apiRequest<{ genres: GenreOption[] }>('admin/genres', options)).genres
}

export function fetchAdminGames(
  criteria: { q: string; statut: GameStatus; page: number },
  options: Options = {},
): Promise<AdminGamePage> {
  const params = new URLSearchParams()
  if (criteria.q.trim() !== '') params.set('q', criteria.q.trim())
  if (criteria.statut !== 'tous') params.set('statut', criteria.statut)
  if (criteria.page > 1) params.set('page', String(criteria.page))
  const query = params.toString()
  return apiRequest<AdminGamePage>(`admin/jeux${query === '' ? '' : `?${query}`}`, options)
}

export function fetchAdminGame(gameId: string, options: Options = {}): Promise<AdminGame> {
  return apiRequest<AdminGame>(`admin/jeux/${id(gameId)}`, options)
}

export function createGame(input: GameInput, options: Options = {}): Promise<AdminGame> {
  return apiRequest<AdminGame>('admin/jeux', { method: 'POST', body: input, ...options })
}

export function updateGame(gameId: string, input: GameInput, options: Options = {}): Promise<AdminGame> {
  return apiRequest<AdminGame>(`admin/jeux/${id(gameId)}`, { method: 'PUT', body: input, ...options })
}

/** Suppression logique : le jeu est désactivé, ses offres et son historique restent. */
export function deactivateGame(gameId: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/jeux/${id(gameId)}`, { method: 'DELETE', ...options })
}

/** Suppression définitive d'un jeu créé par erreur : refusée (409) tant qu'une offre ou un avis s'y rattache. */
export function deleteGame(gameId: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/jeux/${id(gameId)}/definitif`, { method: 'DELETE', ...options })
}

// --- Jaquette ---------------------------------------------------------------------------------------

/** Téléverse l'image dans le champ « jaquette » d'un formulaire multipart. */
export function uploadCover(gameId: string, file: File, options: Options = {}): Promise<AdminGame> {
  const form = new FormData()
  form.append('jaquette', file)
  return apiRequest<AdminGame>(`admin/jeux/${id(gameId)}/jaquette`, { method: 'POST', body: form, ...options })
}

export function removeCover(gameId: string, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/jeux/${id(gameId)}/jaquette`, { method: 'DELETE', ...options })
}

// --- Offres -----------------------------------------------------------------------------------------

export function createOffer(
  gameId: string,
  platformId: string,
  input: Pick<OfferInput, 'prix' | 'seuilAlerte'>,
  options: Options = {},
): Promise<AdminOffer> {
  return apiRequest<AdminOffer>(`admin/jeux/${id(gameId)}/offres`, {
    method: 'POST',
    body: { plateformeId: platformId, ...input },
    ...options,
  })
}

/** La version lue avec l'offre est rendue : si un collègue est passé avant, l'API répond 409. */
export function updateOffer(offerId: string, input: OfferInput, version: number, options: Options = {}): Promise<AdminOffer> {
  return apiRequest<AdminOffer>(`admin/offres/${id(offerId)}`, { method: 'PUT', body: { ...input, version }, ...options })
}

// --- Commandes (F-10) -------------------------------------------------------------------------------

export function fetchAdminOrders(
  criteria: { q: string; statut: OrderStatusFilter; page: number },
  options: Options = {},
): Promise<AdminOrderPage> {
  const params = new URLSearchParams()
  if (criteria.statut !== 'tous') params.set('statut', criteria.statut)
  if (criteria.q.trim() !== '') params.set('q', criteria.q.trim())
  if (criteria.page > 1) params.set('page', String(criteria.page))
  const query = params.toString()
  return apiRequest<AdminOrderPage>(`admin/commandes${query === '' ? '' : `?${query}`}`, options)
}

export function fetchAdminOrder(reference: string, options: Options = {}): Promise<AdminOrder> {
  return apiRequest<AdminOrder>(`admin/commandes/${id(reference)}`, options)
}

/** File « à vérifier » : la commande devient payée, ses clés vendues et révélables par le client. */
export function approveOrder(reference: string, options: Options = {}): Promise<AdminOrder> {
  return apiRequest<AdminOrder>(`admin/commandes/${id(reference)}/validation`, { method: 'POST', ...options })
}

/** File « à vérifier » : la commande est remboursée, ses clés reviennent en stock. */
export function rejectOrder(reference: string, options: Options = {}): Promise<AdminOrder> {
  return apiRequest<AdminOrder>(`admin/commandes/${id(reference)}/refus`, { method: 'POST', ...options })
}

// --- Import de clés (F-08, écran E13) -----------------------------------------------------------------

/** POST /api/admin/offres/{offreId}/cles : envoi multipart du CSV ; les clés sont chiffrées par l'API. */
export function importKeys(offerId: string, file: File, options: Options = {}): Promise<ImportReport> {
  const form = new FormData()
  form.append('fichier', file)
  return apiRequest<ImportReport>(`admin/offres/${id(offerId)}/cles`, { method: 'POST', body: form, ...options })
}

// --- Journal d'audit (F-10, P-11) --------------------------------------------------------------------

export function fetchAuditLog(criteria: AuditCriteria, options: Options = {}): Promise<AuditPage> {
  const params = new URLSearchParams()
  if (criteria.action !== '') params.set('action', criteria.action)
  if (criteria.auteur.trim() !== '') params.set('auteur', criteria.auteur.trim())
  if (criteria.du !== '') params.set('du', criteria.du)
  if (criteria.au !== '') params.set('au', criteria.au)
  if (criteria.page > 1) params.set('page', String(criteria.page))
  const query = params.toString()
  return apiRequest<AuditPage>(`admin/journal-audit${query === '' ? '' : `?${query}`}`, options)
}

// --- Tableau de bord (P-12) et comptes (US-55) ----------------------------------------------------------

export function fetchDashboard(options: Options = {}): Promise<Dashboard> {
  return apiRequest<Dashboard>('admin/tableau-de-bord', options)
}

export function fetchAccounts(criteria: { q: string; page: number }, options: Options = {}): Promise<AdminAccountPage> {
  const params = new URLSearchParams()
  if (criteria.q.trim() !== '') params.set('q', criteria.q.trim())
  if (criteria.page > 1) params.set('page', String(criteria.page))
  const query = params.toString()
  return apiRequest<AdminAccountPage>(`admin/utilisateurs${query === '' ? '' : `?${query}`}`, options)
}

/** PUT /api/admin/utilisateurs/{id}/role : remplace le rôle ; l'API refuse de changer son propre rôle (409). */
export function changeRole(accountId: string, role: Role, options: Options = {}): Promise<void> {
  return apiRequest<void>(`admin/utilisateurs/${id(accountId)}/role`, { method: 'PUT', body: { role }, ...options })
}
