import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CurrentUser } from '../../api/types'
import { jsonResponse, USER } from '../../test/helpers'
import { renderAt, stubServer, type Request } from '../admin/adminTestKit'

afterEach(() => {
  vi.unstubAllGlobals()
})

const EMPTY_CART = { lignes: [], nombreArticles: 0, total: '0.00', offresRetirees: [] }
const noContent = () => new Response(null, { status: 204 })

describe('écran E10 — profil, sécurité, données', () => {
  it('enregistre le profil et n’exige le mot de passe actuel que si l’e-mail change', async () => {
    const user = userEvent.setup()
    const patches: Request[] = []
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.method === 'PATCH' && req.path === 'moi') {
        patches.push(req)
        const body = req.body as Partial<CurrentUser> & { motDePasseActuel?: string }
        if (body.email !== USER.email && body.motDePasseActuel !== 'bon mot de passe') return jsonResponse({ message: 'Certaines données sont invalides.', erreurs: { motDePasseActuel: 'Mot de passe incorrect.' } }, 422)
        return jsonResponse({ utilisateur: { ...USER, ...body } })
      }
      return undefined
    }, USER)
    renderAt('/compte/profil')

    const nom = await screen.findByLabelText('Nom')
    await user.clear(nom)
    await user.type(nom, 'Durand')
    expect(screen.queryByLabelText('Mot de passe actuel')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument()
    expect(patches[0].body).toEqual({ prenom: USER.prenom, nom: 'Durand', email: USER.email, langue: USER.langue })

    const email = screen.getByLabelText('Adresse e-mail')
    await user.clear(email)
    await user.type(email, 'nouvelle@example.test')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    const password = await screen.findByLabelText('Mot de passe actuel')
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAccessibleDescription(/Mot de passe incorrect/)

    await user.type(password, 'bon mot de passe')
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }))
    expect(await screen.findByText('Profil enregistré.')).toBeInTheDocument()
    expect(patches.at(-1)?.body).toMatchObject({ email: 'nouvelle@example.test', motDePasseActuel: 'bon mot de passe' })
  })

  it('active l’A2F : QR code, premier code, puis les codes de secours montrés une seule fois', async () => {
    const user = userEvent.setup()
    let active = false
    stubServer((req) => {
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.path === 'moi/a2f/enrolement') return jsonResponse({ secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP', uri: 'otpauth://totp/x', qrCode: 'data:image/svg+xml;base64,PHN2Zy8+' })
      if (req.path === 'moi/a2f/activation') {
        active = true
        return jsonResponse({ codesSecours: Array.from({ length: 10 }, (_, i) => `ABCD${i}-EFGH${i}`) })
      }
      if (req.path === 'moi') return jsonResponse({ utilisateur: { ...USER, a2fActive: active } })
      return undefined
    }, USER)
    renderAt('/compte/profil')

    await user.click(await screen.findByRole('button', { name: "Activer l'A2F" }))
    expect(await screen.findByRole('img', { name: /QR code/ })).toBeInTheDocument()
    await user.type(screen.getByLabelText("Code d'authentification"), '123456')
    await user.click(screen.getByRole('button', { name: 'Activer la double authentification' }))

    expect(await screen.findAllByText(/ABCD\d-EFGH\d/)).toHaveLength(10)
    await user.click(screen.getByRole('button', { name: "J'ai conservé mes codes, continuer" }))
    expect(await screen.findByText('Active')).toBeInTheDocument()
    expect(screen.queryByText('ABCD0-EFGH0')).not.toBeInTheDocument()
    expect(JSON.stringify(localStorage) + JSON.stringify(sessionStorage)).not.toContain('JBSWY3DP')
  })

  it('retire l’A2F avec le mot de passe et un code, et la masque pour un rôle du back-office', async () => {
    const user = userEvent.setup()
    let active = true
    const calls: Request[] = []
    stubServer((req) => {
      calls.push(req)
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.path === 'moi/a2f/desactivation') {
        active = false
        return noContent()
      }
      if (req.path === 'moi') return jsonResponse({ utilisateur: { ...USER, a2fActive: active } })
      return undefined
    }, { ...USER, a2fActive: true })
    renderAt('/compte/profil')

    await user.click(await screen.findByRole('button', { name: "Retirer l'A2F" }))
    await user.type(screen.getByLabelText('Mot de passe'), 'phrase de passe')
    await user.type(screen.getByLabelText("Code d'authentification"), '654321')
    await user.click(screen.getAllByRole('button', { name: "Retirer l'A2F" }).at(-1) as HTMLElement)

    expect(await screen.findByText('Double authentification retirée.')).toBeInTheDocument()
    expect(calls.find((c) => c.path === 'moi/a2f/desactivation')?.body).toEqual({ motDePasse: 'phrase de passe', code: '654321' })
  })

  it('cache le retrait de l’A2F à un compte du back-office', async () => {
    stubServer((req) => (req.path === 'panier' ? jsonResponse(EMPTY_CART) : undefined), { ...USER, roles: ['GESTIONNAIRE'], permissions: ['gerer_catalogue'], a2fActive: true })
    renderAt('/compte/profil')

    expect(await screen.findByText('Obligatoire pour ton rôle : elle ne peut pas être retirée.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: "Retirer l'A2F" })).not.toBeInTheDocument()
  })

  it('exporte les données et supprime le compte après confirmation par mot de passe', async () => {
    const user = userEvent.setup()
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} }))
    const calls: Request[] = []
    let wrong = true
    stubServer((req) => {
      calls.push(req)
      if (req.path === 'panier') return jsonResponse(EMPTY_CART)
      if (req.path === 'moi/export') return jsonResponse({ profil: { email: USER.email }, commandes: [] })
      if (req.path === 'moi/suppression') {
        if (wrong) {
          wrong = false
          return jsonResponse({ message: 'Certaines données sont invalides.', erreurs: { motDePasse: 'Mot de passe incorrect.' } }, 422)
        }
        return noContent()
      }
      if (req.path === 'deconnexion') return noContent()
      return undefined
    }, USER)
    renderAt('/compte/profil')

    await user.click(await screen.findByRole('button', { name: 'Exporter mes données (JSON)' }))
    expect(await screen.findByText('Voir les données exportées')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Supprimer mon compte' }))
    const password = screen.getByLabelText('Mot de passe actuel, pour confirmer')
    await user.type(password, 'mauvais')
    await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
    await waitFor(() => expect(password).toHaveAttribute('aria-invalid', 'true'))

    await user.clear(password)
    await user.type(password, 'bon')
    await user.click(screen.getByRole('button', { name: 'Supprimer définitivement' }))
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/))
    expect(calls.filter((c) => c.path === 'moi/suppression').map((c) => c.body)).toEqual([{ motDePasse: 'mauvais' }, { motDePasse: 'bon' }])
  })
})
