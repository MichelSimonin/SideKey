import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '../../api/types'
import { jsonResponse, USER } from '../../test/helpers'
import { DASHBOARD, MANAGER, noContent, renderAt, stubServer } from './adminTestKit'
import type { AdminAccountPage } from './types'

afterEach(() => {
  vi.unstubAllGlobals()
})

const ADMIN: CurrentUser = {
  ...USER,
  email: 'admin@sidekey.test',
  roles: ['ADMIN'],
  permissions: ['gerer_catalogue', 'consulter_commandes', 'valider_commande_suspecte', 'moderer', 'gerer_roles_et_audit'],
  a2fActive: true,
}

const ACCOUNTS: AdminAccountPage = {
  comptes: [
    { id: USER.id, prenom: 'Léa', nom: 'Roy', email: 'admin@sidekey.test', roles: ['ADMIN'], a2fActive: true, actif: true, derniereConnexion: '2026-12-01T09:00:00+00:00' },
    { id: 'c-2', prenom: 'Hugo', nom: 'Payet', email: 'hugo@example.test', roles: ['CLIENT'], a2fActive: false, actif: true, derniereConnexion: null },
    { id: 'c-3', prenom: 'Inès', nom: 'Hoarau', email: 'ines@example.test', roles: ['MODERATEUR'], a2fActive: false, actif: false, derniereConnexion: null },
    { id: 'c-4', prenom: 'Paul', nom: 'Grondin', email: 'paul@example.test', roles: ['ADMIN'], a2fActive: true, actif: true, derniereConnexion: null },
  ],
  total: 4,
  page: 1,
  nombrePages: 1,
}

describe('écran E11 — tableau de bord', () => {
  it('affiche les indicateurs en texte, le lien vers la file à vérifier et le tableau équivalent au graphique', async () => {
    stubServer(({ path }) => (path === 'admin/tableau-de-bord' ? jsonResponse(DASHBOARD) : undefined))
    renderAt('/admin/tableau-de-bord')

    await screen.findByRole('heading', { level: 1, name: 'Tableau de bord' })
    expect(screen.getByText(/120,00/, { selector: '.kpi-value' })).toBeInTheDocument()
    expect(screen.getByText('+20 % par rapport à hier')).toBeInTheDocument()
    expect(screen.getByText('dont 1 en attente de paiement')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /À vérifier\s*2/ })).toHaveAttribute('href', '/admin/commandes?statut=A_VERIFIER')
    expect(screen.getByText('2 clés restantes')).toBeInTheDocument()
    const table = screen.getByRole('table', { hidden: true })
    expect(within(table).getAllByRole('row', { hidden: true })).toHaveLength(8)
  })

  it('signale l’absence de comparaison et de stock bas, et propose de réessayer après une erreur', async () => {
    const user = userEvent.setup()
    let fail = true
    stubServer(({ path }) => {
      if (path !== 'admin/tableau-de-bord') return undefined
      if (fail) return jsonResponse({ message: 'Erreur' }, 500)
      return jsonResponse({ ...DASHBOARD, chiffreAffairesHier: '0.00', aVerifier: 0, stockBas: [] })
    })
    renderAt('/admin/tableau-de-bord')

    expect(await screen.findByText('Le tableau de bord n’a pas pu être chargé.')).toBeInTheDocument()
    fail = false
    await user.click(screen.getByRole('button', { name: 'Réessayer' }))
    expect(await screen.findByText('Pas de vente hier pour comparer')).toBeInTheDocument()
    expect(screen.getByText('Aucune offre sous son seuil.')).toBeInTheDocument()
  })

  it('reste fermé à un modérateur sans aucune requête', async () => {
    const { calls } = stubServer(() => undefined, { ...USER, roles: ['MODERATEUR'], permissions: ['moderer'], a2fActive: true })
    renderAt('/admin/tableau-de-bord')

    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument()
    expect(calls.filter((c) => c.path.startsWith('admin/'))).toHaveLength(0)
  })
})

describe('écran E16 — comptes et rôles', () => {
  it('liste les comptes, interdit de changer son propre rôle et change celui d’un autre', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/utilisateurs') && req.method === 'GET') return jsonResponse(ACCOUNTS)
      if (req.method === 'PUT' && req.path === 'admin/utilisateurs/c-2/role') return noContent()
      return undefined
    }, ADMIN)
    renderAt('/admin/utilisateurs')

    await screen.findByText('hugo@example.test')
    expect(screen.queryByRole('combobox', { name: 'Rôle de Léa Roy' })).not.toBeInTheDocument()
    expect(screen.getByText('(vous)')).toBeInTheDocument()
    expect(screen.getByText('désactivé')).toBeInTheDocument()
    expect(screen.getByText('Requise à la connexion')).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Sécurité' })).toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Rôle de Hugo Payet' }), 'GESTIONNAIRE')
    await user.click(screen.getByRole('button', { name: /Enregistrer\s*Hugo Payet/ }))

    expect(await screen.findByText('Rôle de Hugo Payet : Gestionnaire.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ role: 'GESTIONNAIRE' })
    expect(screen.queryByRole('button', { name: /Enregistrer\s*Hugo Payet/ })).not.toBeInTheDocument()
  })

  it('ne propose jamais le rôle administrateur et laisse les comptes administrateurs en lecture seule', async () => {
    stubServer((req) => (req.path.startsWith('admin/utilisateurs') && req.method === 'GET' ? jsonResponse(ACCOUNTS) : undefined), ADMIN)
    renderAt('/admin/utilisateurs')

    const select = await screen.findByRole('combobox', { name: 'Rôle de Hugo Payet' })
    expect(within(select).getAllByRole('option').map((o) => o.getAttribute('value'))).toEqual(['CLIENT', 'MODERATEUR', 'GESTIONNAIRE'])
    expect(screen.queryByRole('combobox', { name: 'Rôle de Paul Grondin' })).not.toBeInTheDocument()
  })

  it('recherche par nom ou e-mail et affiche le refus de l’API', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/utilisateurs') && req.method === 'GET') return jsonResponse(ACCOUNTS)
      if (req.method === 'PUT') return jsonResponse({ message: 'Vous ne pouvez pas changer votre propre rôle.' }, 409)
      return undefined
    }, ADMIN)
    renderAt('/admin/utilisateurs')

    await screen.findByText('hugo@example.test')
    await user.type(screen.getByLabelText('Nom ou e-mail'), ' hugo ')
    await user.click(screen.getByRole('button', { name: 'Filtrer' }))
    await waitFor(() => expect(calls.some((c) => c.path === 'admin/utilisateurs?q=hugo')).toBe(true))

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Rôle de Inès Hoarau' }), 'CLIENT')
    await user.click(screen.getByRole('button', { name: /Enregistrer\s*Inès Hoarau/ }))
    expect(await screen.findByText('Vous ne pouvez pas changer votre propre rôle.')).toBeInTheDocument()
  })

  it('reste fermé à un gestionnaire', async () => {
    const { calls } = stubServer(() => undefined, MANAGER)
    renderAt('/admin/utilisateurs')

    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})
