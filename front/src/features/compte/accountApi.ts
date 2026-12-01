import { apiRequest } from '../../api/client'
import type { CurrentUser, EnrolmentPayload, UserLanguage } from '../../api/types'

type Options = { signal?: AbortSignal; fetchFn?: typeof fetch }

export type ProfileInput = { prenom: string; nom: string; email: string; langue: UserLanguage; motDePasseActuel?: string }

/** PATCH /api/moi (US-24) : le mot de passe actuel n'est exigé que si l'e-mail change. */
export async function updateProfile(input: ProfileInput, options: Options = {}): Promise<CurrentUser> {
  return (await apiRequest<{ utilisateur: CurrentUser }>('moi', { method: 'PATCH', body: input, ...options })).utilisateur
}

/** GET /api/moi : l'utilisateur à jour (après l'activation ou le retrait de l'A2F). */
export async function fetchMe(options: Options = {}): Promise<CurrentUser> {
  return (await apiRequest<{ utilisateur: CurrentUser }>('moi', options)).utilisateur
}

/** GET /api/moi/export (US-25) : profil et commandes, sans aucune valeur de clé ni secret. */
export function exportData(options: Options = {}): Promise<unknown> {
  return apiRequest<unknown>('moi/export', options)
}

/** POST /api/moi/suppression : anonymisation du compte (CDC §12.1), confirmée par le mot de passe. */
export function deleteAccount(motDePasse: string, options: Options = {}): Promise<void> {
  return apiRequest<void>('moi/suppression', { method: 'POST', body: { motDePasse }, ...options })
}

/** POST /api/moi/a2f/enrolement (P-06) : secret et QR code, montrés le temps de l'écran. */
export function startClientA2f(options: Options = {}): Promise<EnrolmentPayload> {
  return apiRequest<EnrolmentPayload>('moi/a2f/enrolement', { method: 'POST', ...options })
}

/** POST /api/moi/a2f/activation : premier code, puis les 10 codes de secours (une seule fois). */
export async function activateClientA2f(code: string, options: Options = {}): Promise<string[]> {
  return (await apiRequest<{ codesSecours: string[] }>('moi/a2f/activation', { method: 'POST', body: { code }, ...options })).codesSecours
}

/** POST /api/moi/a2f/desactivation (US-22) : mot de passe ET code exigés. */
export function deactivateClientA2f(motDePasse: string, code: string, options: Options = {}): Promise<void> {
  return apiRequest<void>('moi/a2f/desactivation', { method: 'POST', body: { motDePasse, code }, ...options })
}
