import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '../../api/types'
import { jsonResponse, USER } from '../../test/helpers'
import { MANAGER, renderAt, stubServer } from './adminTestKit'
import type { AdminOrder, AdminOrderRow } from './types'

afterEach(() => {
  vi.unstubAllGlobals()
})

const REF = '3f2504e0-4f89-41d3-9a0c-0305e82c3301'

const ADMIN: CurrentUser = {
  ...USER,
  email: 'admin@sidekey.test',
  roles: ['ADMIN'],
  permissions: ['gerer_catalogue', 'consulter_commandes', 'valider_commande_suspecte', 'moderer', 'gerer_roles_et_audit'],
  a2fActive: true,
}

const row = (extra: Partial<AdminOrderRow> = {}): AdminOrderRow => ({
  reference: REF,
  statut: 'A_VERIFIER',
  total: '320.00',
  articles: 2,
  client: 'lea@example.test',
  creeeLe: '2026-11-30T09:15:00+00:00',
  ...extra,
})

const order = (extra: Partial<AdminOrder> = {}): AdminOrder => ({
  reference: REF,
  statut: 'A_VERIFIER',
  total: '320.00',
  creeeLe: '2026-11-30T09:15:00+00:00',
  payeeLe: null,
  client: { email: 'lea@example.test', compteCreeLe: '2026-11-30T07:00:00+00:00', commandesPrecedentes: 0 },
  lignes: [{ titre: 'Aube Écarlate', plateforme: 'Steam', quantite: 2, prixUnitaire: '160.00', sousTotal: '320.00', clesReservees: 2, clesVendues: 0 }],
  paiements: [{ statut: 'ACCEPTE', codeRetour: 'autorise', derniersChiffres: '4242', creeLe: '2026-11-30T09:16:00+00:00' }],
  historique: [
    { ancienStatut: null, nouveauStatut: 'EN_ATTENTE_PAIEMENT', auteur: 'lea@example.test', le: '2026-11-30T09:15:00+00:00' },
    { ancienStatut: 'EN_ATTENTE_PAIEMENT', nouveauStatut: 'A_VERIFIER', auteur: 'lea@example.test', le: '2026-11-30T09:16:00+00:00' },
  ],
  ...extra,
})

const page = (commandes: AdminOrderRow[], aVerifier = 1) => jsonResponse({ commandes, total: commandes.length, page: 1, nombrePages: 1, aVerifier })

describe('écran E14 — liste des commandes (US-54)', () => {
  it('affiche les commandes avec leur statut écrit, le nombre de résultats et la taille de la file « à vérifier »', async () => {
    stubServer(({ path }) => (path === 'admin/commandes' ? page([row(), row({ reference: 'aaaaaaaa-0000-4000-8000-000000000000', statut: 'PAYEE' })], 3) : undefined))
    renderAt('/admin/commandes')

    const table = await screen.findByRole('table', { name: 'Liste des commandes' })
    expect(within(table).getAllByRole('columnheader').map((h) => h.textContent)).toEqual(['Référence', 'Date', 'Client', 'Clés', 'Montant', 'Statut'])
    expect(within(table).getByRole('link', { name: 'Voir la commande 3F2504E0' })).toHaveAttribute('href', `/admin/commandes/${REF}`)
    expect(within(table).getByText('À vérifier')).toBeInTheDocument()
    expect(within(table).getByText('Payée')).toBeInTheDocument()
    expect(within(table).getAllByText(/320,00/)).toHaveLength(2)
    expect(screen.getByRole('status')).toHaveTextContent('2 commandes')
    expect(screen.getByRole('link', { name: 'File « à vérifier » : 3 commandes' })).toHaveAttribute('href', '/admin/commandes?statut=A_VERIFIER')
  })

  it('filtre par statut et recherche, reflète les critères dans l’URL et les transmet à l’API', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer(() => page([row()]))
    renderAt('/admin/commandes')
    await screen.findByRole('table')

    await user.type(screen.getByLabelText('Référence ou e-mail du client'), ' lea@ ')
    await user.selectOptions(screen.getByLabelText('Statut'), 'A_VERIFIER')
    await user.click(screen.getByRole('button', { name: 'Rechercher' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/admin/commandes?q=lea%40&statut=A_VERIFIER'))
    expect(calls.at(-1)?.path).toBe('admin/commandes?statut=A_VERIFIER&q=lea%40')
  })

  it('refuse l’écran à un compte sans la permission, sans aucune requête', async () => {
    const { calls } = stubServer(() => undefined, USER)
    renderAt('/admin/commandes')

    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent("Votre compte n'a pas le droit de consulter les commandes.")
    expect(calls).toHaveLength(0)
  })

  it('montre l’onglet Commandes dans la navigation du back-office', async () => {
    stubServer(({ path }) => (path === 'admin/commandes' ? page([]) : undefined))
    renderAt('/admin/commandes')

    expect(await screen.findByText('Aucune commande ne correspond à cette recherche.')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: "Sections de l'administration" })
    expect(within(nav).getByRole('link', { name: 'Commandes' })).toHaveAttribute('aria-current', 'page')
  })
})

describe('écran E14 — détail et file « à vérifier » (US-56)', () => {
  it('montre les critères de RG-14 et le contenu, sans clé ni numéro de carte, et sans décision pour un gestionnaire', async () => {
    stubServer(({ path }) => (path === `admin/commandes/${REF}` ? jsonResponse(order()) : undefined), MANAGER)
    renderAt(`/admin/commandes/${REF}`)

    expect(await screen.findByText('2 heures')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Commande 3F2504E0' })).toBeInTheDocument()
    expect(screen.getByText('Aucune : première commande')).toBeInTheDocument()
    expect(screen.getByText('2 réservée(s), 0 vendue(s)')).toBeInTheDocument()
    expect(screen.getByText('se terminant par 4242')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Valider la commande' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Refuser et rembourser' })).not.toBeInTheDocument()
  })

  it('l’administrateur valide après confirmation, puis voit la commande payée', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer(({ method, path }) => {
      if (method === 'GET' && path === `admin/commandes/${REF}`) return jsonResponse(order())
      if (method === 'POST' && path === `admin/commandes/${REF}/validation`) {
        return jsonResponse(order({ statut: 'PAYEE', payeeLe: '2026-11-30T10:00:00+00:00' }))
      }
      return undefined
    }, ADMIN)
    renderAt(`/admin/commandes/${REF}`)

    await user.click(await screen.findByRole('button', { name: 'Valider la commande' }))
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
    expect(screen.getByRole('group', { name: 'Valider cette commande et livrer ses clés au client ?' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))

    expect(await screen.findByText('Commande validée : les clés sont livrées au client.')).toBeInTheDocument()
    expect(screen.getAllByText('Payée').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Valider la commande' })).not.toBeInTheDocument()
  })

  it('l’administrateur refuse ; si un collègue a déjà décidé, le 409 est expliqué et l’état réel rechargé', async () => {
    const user = userEvent.setup()
    let lectures = 0
    stubServer(({ method, path }) => {
      if (method === 'GET' && path === `admin/commandes/${REF}`) {
        lectures += 1
        return jsonResponse(lectures === 1 ? order() : order({ statut: 'PAYEE', payeeLe: '2026-11-30T10:00:00+00:00' }))
      }
      if (method === 'POST' && path === `admin/commandes/${REF}/refus`) {
        return jsonResponse({ message: "Cette commande n'est plus à vérifier : elle a déjà été validée ou refusée, peut-être par un collègue. Rechargez la page." }, 409)
      }
      return undefined
    }, ADMIN)
    renderAt(`/admin/commandes/${REF}`)

    await user.click(await screen.findByRole('button', { name: 'Refuser et rembourser' }))
    await user.click(screen.getByRole('button', { name: 'Confirmer' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('peut-être par un collègue')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Refuser et rembourser' })).not.toBeInTheDocument())
    expect(lectures).toBe(2)
  })
})
