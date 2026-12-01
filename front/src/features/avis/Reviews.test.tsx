import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '../../api/types'
import { jsonResponse, USER } from '../../test/helpers'
import { noContent, renderAt, stubServer } from '../admin/adminTestKit'
import type { GameDetail } from '../catalogue/types'
import type { Order, OrderSummary } from '../commande/orderApi'
import { EMPTY_CART } from '../panier/cartApi'
import type { ModerationPage, MyReview, PublicReviewPage } from './reviewApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

const GAME: GameDetail = {
  slug: 'aube-ecarlate',
  titre: 'Aube Écarlate',
  description: 'Une aventure.',
  pegi: 12,
  jaquette: null,
  dateSortie: null,
  editeur: 'Studio Aube',
  genres: [],
  offres: [],
  noteMoyenne: 4,
  nombreAvis: 1,
}

const PUBLISHED: PublicReviewPage = {
  avis: [{ id: 'a-1', note: 4, commentaire: '<b>Superbe</b> monde ouvert.', auteur: 'Hugo P.', langue: 'fr', creeLe: '2026-11-30T10:00:00+00:00' }],
  total: 1,
  page: 1,
  nombrePages: 1,
}

const MINE: MyReview = { id: 'a-2', note: 3, commentaire: 'Correct sans plus.', statut: 'REFUSE', motifRefus: 'Hors sujet', creeLe: '2026-11-30T10:00:00+00:00', modifieLe: null }

const MODERATOR: CurrentUser = { ...USER, roles: ['MODERATEUR'], permissions: ['moderer'], a2fActive: true }

const QUEUE: ModerationPage = {
  avis: [
    {
      id: 'a-9',
      note: 2,
      commentaire: 'Super jeu <b>10/10</b> !!! Achetez sur mon site.',
      statut: 'EN_ATTENTE',
      motifRefus: null,
      langue: 'fr',
      auteur: 'Zoé C.',
      jeu: { titre: 'Aube Écarlate', slug: 'aube-ecarlate' },
      creeLe: '2026-11-30T10:00:00+00:00',
      modifieLe: null,
    },
  ],
  total: 1,
  page: 1,
  nombrePages: 1,
  compteurs: { EN_ATTENTE: 1, PUBLIE: 15, REFUSE: 4 },
}

function gameServer(mine: { peutDonnerAvis: boolean; avis: MyReview | null }, extra: (path: string, method: string, body: unknown) => Response | undefined = () => undefined) {
  return stubServer((req) => {
    if (req.path === 'panier') return jsonResponse(EMPTY_CART)
    if (req.path === 'jeux/aube-ecarlate') return jsonResponse(GAME)
    if (req.path === 'jeux/aube-ecarlate/avis') return jsonResponse(PUBLISHED)
    if (req.path === 'moi/avis/aube-ecarlate' && req.method === 'GET') return jsonResponse(mine)
    return extra(req.path, req.method, req.body)
  }, USER)
}

describe('avis sur la fiche jeu (E03)', () => {
  it('affiche les avis publiés sans interpréter le HTML et demande un achat avant tout avis', async () => {
    gameServer({ peutDonnerAvis: false, avis: null })
    renderAt('/jeux/aube-ecarlate')

    expect(await screen.findByText('<b>Superbe</b> monde ouvert.')).toBeInTheDocument()
    expect(document.querySelector('.review-text b')).toBeNull()
    expect(screen.getByText('Hugo P.')).toBeInTheDocument()
    expect(screen.getAllByText('4 sur 5').length).toBeGreaterThan(0)
    expect(await screen.findByText('Vous pourrez donner votre avis sur ce jeu après l’avoir acheté.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Envoyer mon avis' })).not.toBeInTheDocument()
  })

  it('valide puis envoie l’avis d’un acheteur, qui part en modération', async () => {
    const user = userEvent.setup()
    const { calls } = gameServer({ peutDonnerAvis: true, avis: null }, (path, method, body) =>
      path === 'moi/avis/aube-ecarlate' && method === 'PUT'
        ? jsonResponse({ avis: { ...MINE, statut: 'EN_ATTENTE', motifRefus: null, ...(body as object) } })
        : undefined,
    )
    renderAt('/jeux/aube-ecarlate')

    await user.click(await screen.findByRole('button', { name: 'Envoyer mon avis' }))
    expect(screen.getByText('Choisissez une note de 1 à 5.')).toBeInTheDocument()
    expect(screen.getByText('Le commentaire doit faire entre 10 et 1 000 caractères.')).toBeInTheDocument()
    expect(calls.some((c) => c.method === 'PUT')).toBe(false)

    await user.click(screen.getByRole('radio', { name: '5 sur 5' }))
    await user.type(screen.getByLabelText(/Commentaire/), '  Excellent, je recommande.  ')
    expect(screen.getByText('25 caractères sur 1 000')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Envoyer mon avis' }))

    expect(await screen.findByText('Avis envoyé : il sera publié après modération.')).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PUT')?.body).toEqual({ note: 5, commentaire: 'Excellent, je recommande.' })
    expect(screen.getByText('En attente')).toBeInTheDocument()
  })

  it('montre le motif d’un refus et supprime l’avis', async () => {
    const user = userEvent.setup()
    let deleted = false
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.path === 'jeux/aube-ecarlate') return jsonResponse(GAME)
      if (req.path === 'jeux/aube-ecarlate/avis') return jsonResponse(PUBLISHED)
      if (req.path === 'moi/avis/aube-ecarlate' && req.method === 'GET') return jsonResponse(deleted ? { peutDonnerAvis: true, avis: null } : { peutDonnerAvis: true, avis: MINE })
      if (req.method === 'DELETE') {
        deleted = true
        return noContent()
      }
      return undefined
    }, USER)
    renderAt('/jeux/aube-ecarlate')

    expect(await screen.findByText('Refusé')).toBeInTheDocument()
    expect(screen.getByText('Motif : Hors sujet')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Supprimer mon avis' }))
    expect(await screen.findByRole('button', { name: 'Envoyer mon avis' })).toBeInTheDocument()
  })

  it('affiche le message de l’API quand l’avis est refusé à l’enregistrement', async () => {
    const user = userEvent.setup()
    gameServer({ peutDonnerAvis: true, avis: null }, (_path, method) =>
      method === 'PUT' ? jsonResponse({ message: 'Achat requis.', erreurs: { commentaire: 'Trop court.' } }, 422) : undefined,
    )
    renderAt('/jeux/aube-ecarlate')

    await user.click(await screen.findByRole('radio', { name: '2 sur 5' }))
    await user.type(screen.getByLabelText(/Commentaire/), 'Un avis assez long.')
    await user.click(screen.getByRole('button', { name: 'Envoyer mon avis' }))
    expect(await screen.findByText('Achat requis.')).toBeInTheDocument()
    expect(screen.getByText('Trop court.')).toBeInTheDocument()
  })
})

describe('lien « Donner un avis » (E09)', () => {
  it('mène de chaque jeu acheté vers le formulaire de sa fiche', async () => {
    const summary: OrderSummary = { reference: 'ref-1', statut: 'PAYEE', total: '14.99', articles: 1, creeeLe: '2026-11-30T10:00:00+00:00' }
    const order: Order = {
      reference: 'ref-1',
      statut: 'PAYEE',
      total: '14.99',
      creeeLe: '2026-11-30T10:00:00+00:00',
      expireLe: null,
      secondesRestantes: null,
      payeeLe: '2026-11-30T10:01:00+00:00',
      lignes: [{ offreId: 'o-1', titre: 'Aube Écarlate', slug: 'aube-ecarlate', plateforme: 'Steam', quantite: 1, prixUnitaire: '14.99', sousTotal: '14.99', cles: [{ id: 'k-1', revelee: false, reveleeLe: null }] }],
    }
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.path.startsWith('commandes?') || req.path === 'commandes') return jsonResponse({ commandes: [summary], total: 1, page: 1, nombrePages: 1 })
      if (req.path === 'commandes/ref-1') return jsonResponse(order)
      return undefined
    }, USER)
    renderAt('/compte/cles')

    expect(await screen.findByRole('link', { name: 'Donner un avis sur Aube Écarlate' })).toHaveAttribute('href', '/jeux/aube-ecarlate#avis')
  })
})

describe('écran E15 — modération des avis', () => {
  it('liste la file en attente, affiche le HTML en texte et publie un avis', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/avis?')) return jsonResponse(QUEUE)
      if (req.method === 'POST' && req.path === 'admin/avis/a-9/publication') return noContent()
      return undefined
    }, MODERATOR)
    renderAt('/admin/avis')

    const card = await screen.findByRole('article', { name: /Aube Écarlate/ })
    expect(within(card).getByText('Super jeu <b>10/10</b> !!! Achetez sur mon site.')).toBeInTheDocument()
    expect(card.querySelector('.review-text b')).toBeNull()
    expect(screen.getByRole('button', { name: 'Publié (15)' })).toHaveAttribute('aria-pressed', 'false')
    await user.click(within(card).getByRole('button', { name: /Publier/ }))

    await waitFor(() => expect(calls.filter((c) => c.path.startsWith('admin/avis?'))).toHaveLength(2))
    expect(calls.some((c) => c.path === 'admin/avis/a-9/publication')).toBe(true)
  })

  it('exige un motif pour refuser, puis l’envoie', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/avis?')) return jsonResponse(QUEUE)
      if (req.method === 'POST' && req.path === 'admin/avis/a-9/refus') return noContent()
      return undefined
    }, MODERATOR)
    renderAt('/admin/avis')

    await user.click(await screen.findByRole('button', { name: /Refuser/ }))
    await user.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Le motif du refus est obligatoire.')

    await user.type(screen.getByLabelText(/Motif du refus/), ' Publicité ')
    await user.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    await waitFor(() => expect(calls.find((c) => c.path === 'admin/avis/a-9/refus')?.body).toEqual({ motif: 'Publicité' }))
  })

  it('change de file par statut et signale une erreur d’action', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path.startsWith('admin/avis?')) return jsonResponse(req.path.includes('PUBLIE') ? { ...QUEUE, avis: [{ ...QUEUE.avis[0], statut: 'PUBLIE' }] } : QUEUE)
      if (req.method === 'POST') return jsonResponse({ message: 'Cet avis n’existe pas.' }, 404)
      return undefined
    }, MODERATOR)
    renderAt('/admin/avis')

    await user.click(await screen.findByRole('button', { name: 'Publié (15)' }))
    await waitFor(() => expect(calls.some((c) => c.path === 'admin/avis?statut=PUBLIE')).toBe(true))
    await user.click(await screen.findByRole('button', { name: /Masquer/ }))
    await user.type(screen.getByLabelText(/Motif du refus/), 'Spam')
    await user.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(await screen.findByText('Cet avis n’existe pas.')).toBeInTheDocument()
  })

  it('reste fermé à un gestionnaire', async () => {
    const { calls } = stubServer(() => undefined)
    renderAt('/admin/avis')
    expect(await screen.findByRole('heading', { name: 'Accès refusé' })).toBeInTheDocument()
    expect(calls).toHaveLength(0)
  })
})
