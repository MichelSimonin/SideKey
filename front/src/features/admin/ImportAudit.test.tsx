import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '../../api/types'
import { jsonResponse, USER } from '../../test/helpers'
import { GAME, MANAGER, renderAt, stubServer } from './adminTestKit'
import type { AdminGamePage, AuditPage, ImportReport } from './types'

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

const GAMES: AdminGamePage = {
  jeux: [{ id: GAME.id, slug: GAME.slug, titre: GAME.titre, editeur: 'Studio Aube', pegi: 16, actif: true, jaquette: null, nombreOffres: 1 }],
  page: 1,
  nombrePages: 1,
  total: 1,
}

const REPORT: ImportReport = {
  id: 'imp-1',
  fichier: 'cles.csv',
  statut: 'TERMINE',
  lignes: 5,
  acceptees: 3,
  doublons: 1,
  erreurs: 1,
  refus: [
    { ligne: 2, motif: 'doublon_fichier' },
    { ligne: 4, motif: 'format' },
  ],
}

describe('écran E13 — import de clés', () => {
  it('importe le fichier vers l’offre choisie et affiche le rapport sans aucune valeur de clé', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/jeux?')) return jsonResponse(GAMES)
      if (req.path === `admin/jeux/${GAME.id}`) return jsonResponse(GAME)
      if (req.method === 'POST' && req.path === 'admin/offres/offre-1/cles') return jsonResponse(REPORT, 201)
      return undefined
    })
    renderAt('/admin/import')

    await screen.findByRole('option', { name: GAME.titre })
    await user.selectOptions(screen.getByLabelText('Jeu'), GAME.id)
    await screen.findByRole('option', { name: /Steam/ })
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Offre de destination' }), 'offre-1')
    const file = new File(['ABCDE-12345-FGHIJ\nABCDE-12345-FGHIJ\n'], 'cles.csv', { type: 'text/csv' })
    await user.upload(screen.getByLabelText('Fichier CSV'), file)
    await user.click(screen.getByRole('button', { name: 'Importer les clés' }))

    const heading = await screen.findByRole('heading', { level: 2, name: "Rapport d'import" })
    await waitFor(() => expect(heading).toHaveFocus())
    const table = screen.getByRole('table', { name: 'Lignes refusées' })
    expect(within(table).getByText('Doublon dans le fichier')).toBeInTheDocument()
    expect(within(table).getByText('Format invalide')).toBeInTheDocument()
    expect(document.body.textContent).not.toContain('ABCDE-12345')
    const post = calls.find((c) => c.method === 'POST')
    expect(post?.body).toBeInstanceOf(FormData)
    const form = post?.body as FormData
    expect(form.get('fichier')).toBeInstanceOf(File)
  })

  it('exige une offre et un fichier avant tout envoi', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => (req.path.startsWith('admin/jeux?') ? jsonResponse(GAMES) : undefined))
    renderAt('/admin/import')

    await user.click(await screen.findByRole('button', { name: 'Importer les clés' }))
    expect(await screen.findByRole('alert')).toHaveTextContent("Choisis l'offre de destination.")
    expect(calls.filter((c) => c.method === 'POST')).toHaveLength(0)
  })

  it('affiche le message de l’API quand l’import est refusé', async () => {
    const user = userEvent.setup()
    stubServer((req) => {
      if (req.path.startsWith('admin/jeux?')) return jsonResponse(GAMES)
      if (req.path === `admin/jeux/${GAME.id}`) return jsonResponse(GAME)
      if (req.method === 'POST') return jsonResponse({ message: 'Le fichier dépasse 1 000 lignes.' }, 422)
      return undefined
    })
    renderAt('/admin/import')

    await screen.findByRole('option', { name: GAME.titre })
    await user.selectOptions(screen.getByLabelText('Jeu'), GAME.id)
    await screen.findByRole('option', { name: /Steam/ })
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Offre de destination' }), 'offre-1')
    await user.upload(screen.getByLabelText('Fichier CSV'), new File(['x'], 'cles.csv', { type: 'text/csv' }))
    await user.click(screen.getByRole('button', { name: 'Importer les clés' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Le fichier dépasse 1 000 lignes.')
  })
})

describe('journal d’audit (P-11)', () => {
  const page: AuditPage = {
    entrees: [{ id: 'e1', action: 'COMMANDE_VALIDEE', ressource: 'commande', ressourceId: '3f2504e0-4f89-41d3-9a0c-0305e82c3301', auteur: 'admin@sidekey.test', le: '2026-11-30T10:00:00+00:00' }],
    total: 1,
    page: 1,
    nombrePages: 1,
  }

  it('liste les entrées et filtre par action et auteur', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => (req.path.startsWith('admin/journal-audit') ? jsonResponse(page) : undefined), ADMIN)
    renderAt('/admin/journal')

    const table = await screen.findByRole('table', { name: '1 entrée' })
    expect(within(table).getByText('COMMANDE_VALIDEE')).toBeInTheDocument()
    expect(within(table).queryByText(/ip/i)).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Action'), 'COMMANDE_VALIDEE')
    await user.type(screen.getByLabelText('Auteur'), 'admin@')
    await user.click(screen.getByRole('button', { name: 'Filtrer' }))

    expect(calls.at(-1)?.path).toBe('admin/journal-audit?action=COMMANDE_VALIDEE&auteur=admin%40')
    for (const link of screen.getAllByRole('link', { name: "Journal d'audit" })) expect(link).toHaveAttribute('aria-current', 'page')
  })

  it('reste fermé à un gestionnaire, sans aucune requête du journal', async () => {
    const { calls } = stubServer(() => undefined, MANAGER)
    renderAt('/admin/journal')

    expect(await screen.findByRole('heading', { level: 1, name: 'Accès refusé' })).toBeInTheDocument()
    expect(calls.filter((c) => c.path.startsWith('admin/journal-audit'))).toHaveLength(0)
    expect(screen.queryByRole('link', { name: "Journal d'audit" })).not.toBeInTheDocument()
  })
})
