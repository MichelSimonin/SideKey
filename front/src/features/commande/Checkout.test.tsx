import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, USER } from '../../test/helpers'
import { renderAt, stubServer, type Request } from '../admin/adminTestKit'
import type { Cart } from '../panier/cartApi'
import type { Order } from './orderApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

const REF = 'f32e9895-d93d-4bd4-a23f-802caf0ddded'

const cart = (quantite = 1, extra: Partial<Cart> = {}): Cart => ({
  lignes: [
    { offreId: 'off-1', titre: 'Aube Écarlate', plateforme: 'Steam', prixUnitaire: '14.99', quantite, quantiteMax: 5, quantiteAjustee: false, sousTotal: (14.99 * quantite).toFixed(2) },
  ],
  nombreArticles: quantite,
  total: (14.99 * quantite).toFixed(2),
  offresRetirees: [],
  ...extra,
})

const order = (extra: Partial<Order> = {}): Order => ({
  reference: REF,
  statut: 'EN_ATTENTE_PAIEMENT',
  total: '14.99',
  creeeLe: '2026-12-01T09:00:00+00:00',
  expireLe: '2026-12-01T09:15:00+00:00',
  secondesRestantes: 899,
  payeeLe: null,
  lignes: [{ offreId: 'off-1', titre: 'Aube Écarlate', slug: 'aube-ecarlate', plateforme: 'Steam', quantite: 1, prixUnitaire: '14.99', sousTotal: '14.99', cles: [{ id: 'cle-1', revelee: false, reveleeLe: null }] }],
  ...extra,
})

describe('écran E04 — panier', () => {
  it('affiche les lignes et le total de l’API, change la quantité et met le compteur à jour', async () => {
    const user = userEvent.setup()
    let current = cart(1)
    const { calls } = stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(current)
      if (req.method === 'PATCH' && req.path === 'panier/lignes/off-1') {
        current = cart((req.body as { quantite: number }).quantite)
        return jsonResponse(current)
      }
      return undefined
    }, null)
    renderAt('/panier')

    expect(await screen.findByRole('heading', { level: 2, name: 'Aube Écarlate' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retirer une clé de Aube Écarlate' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Ajouter une clé de Aube Écarlate' }))

    expect(await screen.findByRole('link', { name: 'Panier, 2 clés' })).toBeInTheDocument()
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ quantite: 2 })
    expect(screen.getAllByText(/29,98/).length).toBeGreaterThan(0)
  })

  it('retire une ligne et propose le catalogue quand le panier est vide', async () => {
    const user = userEvent.setup()
    let current = cart(1)
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(current)
      if (req.method === 'DELETE') {
        current = cart(0, { lignes: [], nombreArticles: 0, total: '0.00' })
        return jsonResponse(current)
      }
      return undefined
    }, null)
    renderAt('/panier')

    await user.click(await screen.findByRole('button', { name: /Retirer\s*Aube Écarlate/ }))
    expect(await screen.findByText('Ton panier est vide.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Parcourir le catalogue' })).toHaveAttribute('href', '/catalogue')
  })

  it('signale une erreur de l’API sans perdre le panier', async () => {
    const user = userEvent.setup()
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(1))
      if (req.method === 'PATCH') return jsonResponse({ message: 'Stock insuffisant.' }, 409)
      return undefined
    }, null)
    renderAt('/panier')

    await user.click(await screen.findByRole('button', { name: 'Ajouter une clé de Aube Écarlate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Stock insuffisant.')
    expect(screen.getByRole('heading', { level: 2, name: 'Aube Écarlate' })).toBeInTheDocument()
  })
})

describe('tunnel E06 à E08', () => {
  it('envoie un visiteur vers la connexion avant le récapitulatif', async () => {
    stubServer((req) => (req.path === 'panier' ? jsonResponse(cart(1)) : undefined), null)
    renderAt('/commande')

    expect(await screen.findByRole('heading', { level: 1, name: 'Connexion' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/connexion')
  })

  it('demande la majorité quand l’API la réclame, puis réserve et ouvre le paiement', async () => {
    const user = userEvent.setup()
    const posts: Request[] = []
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(posts.length === 2 ? cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }) : cart(1))
      if (req.method === 'POST' && req.path === 'commandes') {
        posts.push(req)
        return (req.body as { confirmeMajeur: boolean }).confirmeMajeur
          ? jsonResponse(order(), 201)
          : jsonResponse({ message: 'Votre panier contient un jeu PEGI 18 : confirmez que vous êtes majeur pour commander.', raison: 'majorite_non_confirmee' }, 422)
      }
      if (req.path === `commandes/${REF}`) return jsonResponse(order())
      return undefined
    }, USER)
    renderAt('/commande')

    await user.click(await screen.findByRole('button', { name: 'Réserver et passer au paiement' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('PEGI 18')

    await user.click(screen.getByRole('button', { name: 'Réserver et passer au paiement' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Confirme ta majorité')
    expect(posts).toHaveLength(1)

    await user.click(screen.getByRole('checkbox', { name: 'Je confirme avoir 18 ans ou plus.' }))
    await user.click(screen.getByRole('button', { name: 'Réserver et passer au paiement' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Paiement' })).toBeInTheDocument()
    expect(posts[1].body).toEqual({ confirmeMajeur: true })
    expect(screen.getByText('Paiement fictif : projet de formation. Aucune carte réelle n’est débitée.'.replace('’', "'"))).toBeInTheDocument()
    expect(await screen.findByText(/^14:5\d$/)).toBeInTheDocument()
  })

  it('propose de reprendre une commande déjà en attente (409)', async () => {
    const user = userEvent.setup()
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(1))
      if (req.method === 'POST') return jsonResponse({ message: 'Vous avez déjà une commande en attente de paiement.', reference: REF }, 409)
      return undefined
    }, USER)
    renderAt('/commande')

    await user.click(await screen.findByRole('button', { name: 'Réserver et passer au paiement' }))
    expect(await screen.findByRole('link', { name: 'Reprendre la commande en attente' })).toHaveAttribute('href', `/commande/${REF}/paiement`)
  })

  it('paie : refus annoncé, puis carte de test acceptée avec une clé d’idempotence et confirmation', async () => {
    const user = userEvent.setup()
    const payments: Request[] = []
    let paid = false
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === `commandes/${REF}`) return jsonResponse(order(paid ? { statut: 'PAYEE', payeeLe: '2026-12-01T09:02:00+00:00', secondesRestantes: null } : {}))
      if (req.path === `commandes/${REF}/paiement`) {
        payments.push(req)
        const numero = (req.body as { numeroCarte: string }).numeroCarte
        if (numero.endsWith('0002')) return jsonResponse({ message: 'Paiement refusé par la banque. Essayez une autre carte.' }, 402)
        paid = true
        return jsonResponse({ commande: order({ statut: 'PAYEE' }), paiement: { statut: 'ACCEPTE', derniersChiffres: '4242', rejeu: false } })
      }
      return undefined
    }, USER)
    renderAt(`/commande/${REF}/paiement`)

    await user.click(await screen.findByRole('button', { name: /4000 0000 0000 0002/ }))
    await user.click(screen.getByRole('button', { name: /Payer 14,99/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Paiement refusé par la banque')
    expect(screen.getByLabelText('Numéro de carte')).toHaveValue('4000 0000 0000 0002')

    await user.click(screen.getByRole('button', { name: /4242 4242 4242 4242/ }))
    await user.click(screen.getByRole('button', { name: /Payer 14,99/ }))

    const merci = await screen.findByRole('heading', { level: 1, name: 'Merci, ta commande est payée' })
    await waitFor(() => expect(merci).toHaveFocus()) // le focus est posé par un effet, après le rendu
    const keys = payments.map((p) => (p.init.headers as Record<string, string>)['Idempotency-Key'])
    expect(keys.every((k) => /^[0-9a-f]{32}$/.test(k))).toBe(true)
    expect(new Set(keys).size).toBe(2)
    expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain('4242')
  })

  it('rattache les erreurs de champ du paiement à leur champ', async () => {
    const user = userEvent.setup()
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === `commandes/${REF}`) return jsonResponse(order())
      if (req.path === `commandes/${REF}/paiement`) return jsonResponse({ message: 'Données invalides.', erreurs: { numeroCarte: 'Numéro de carte invalide.' } }, 422)
      return undefined
    }, USER)
    renderAt(`/commande/${REF}/paiement`)

    await user.click(await screen.findByRole('button', { name: /Payer 14,99/ }))
    const field = await screen.findByLabelText('Numéro de carte')
    await waitFor(() => expect(field).toHaveAttribute('aria-invalid', 'true'))
    expect(field).toHaveAccessibleDescription(/Numéro de carte invalide/)
  })

  it('annonce une commande « à vérifier » sur la confirmation', async () => {
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === `commandes/${REF}`) return jsonResponse(order({ statut: 'A_VERIFIER', secondesRestantes: null }))
      return undefined
    }, USER)
    renderAt(`/commande/${REF}/confirmation`)

    expect(await screen.findByRole('heading', { level: 1, name: 'Paiement reçu, commande en vérification' })).toBeInTheDocument()
    expect(screen.getByText('À vérifier')).toBeInTheDocument()
  })
})

describe('écran E09 — mes clés', () => {
  it('révèle une clé à la demande, puis la masque à nouveau', async () => {
    const user = userEvent.setup()
    const { calls } = stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === 'commandes') return jsonResponse({ commandes: [{ reference: REF, statut: 'PAYEE', total: '14.99', articles: 1, creeeLe: '2026-12-01T09:00:00+00:00' }] })
      if (req.path === `commandes/${REF}`) return jsonResponse(order({ statut: 'PAYEE' }))
      if (req.method === 'POST' && req.path === 'cles/cle-1/revelation') return jsonResponse({ id: 'cle-1', cle: 'ABCDE-12345-FGHIJ', reveleeLe: '2026-12-01T09:05:00+00:00' })
      return undefined
    }, USER)
    renderAt('/compte/cles')

    const row = (await screen.findAllByText('Aube Écarlate · Steam'))[0].closest('.key-row') as HTMLElement
    expect(within(row).getByText('•••••-•••••-•••••')).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: /Révéler la clé/ }))

    expect(await within(row).findByText('ABCDE-12345-FGHIJ')).toBeInTheDocument()
    expect(calls.filter((c) => c.path === 'cles/cle-1/revelation')).toHaveLength(1)
    await user.click(within(row).getByRole('button', { name: 'Masquer' }))
    expect(within(row).queryByText('ABCDE-12345-FGHIJ')).not.toBeInTheDocument()
  })

  it('affiche l’erreur de l’API quand la clé n’est pas révélable', async () => {
    const user = userEvent.setup()
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === 'commandes') return jsonResponse({ commandes: [{ reference: REF, statut: 'PAYEE', total: '14.99', articles: 1, creeeLe: '2026-12-01T09:00:00+00:00' }] })
      if (req.path === `commandes/${REF}`) return jsonResponse(order({ statut: 'PAYEE' }))
      if (req.method === 'POST') return jsonResponse({ message: 'Erreur interne.' }, 500)
      return undefined
    }, USER)
    renderAt('/compte/cles')

    await user.click(await screen.findByRole('button', { name: /Révéler la clé/ }))
    expect(await screen.findByText('Erreur interne.')).toBeInTheDocument()
  })

  it('propose de payer une commande en attente et annonce une commande à vérifier', async () => {
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(cart(0, { lignes: [], nombreArticles: 0, total: '0.00' }))
      if (req.path === 'commandes')
        return jsonResponse({
          commandes: [
            { reference: REF, statut: 'EN_ATTENTE_PAIEMENT', total: '14.99', articles: 1, creeeLe: '2026-12-01T09:00:00+00:00' },
            { reference: 'a1b2c3d4-0000-4000-8000-000000000000', statut: 'A_VERIFIER', total: '250.00', articles: 5, creeeLe: '2026-11-30T09:00:00+00:00' },
          ],
        })
      return undefined
    }, USER)
    renderAt('/compte/cles')

    expect(await screen.findByRole('link', { name: 'Payer cette commande' })).toHaveAttribute('href', `/commande/${REF}/paiement`)
    expect(screen.getByText(/Commande en cours de vérification/)).toBeInTheDocument()
  })
})
