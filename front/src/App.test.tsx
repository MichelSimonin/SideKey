import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import App from './App'

function renderApp(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('affiche le titre principal', () => {
    renderApp()
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
  })

  it('expose les repères de page et le lien d’évitement (RGAA 12)', () => {
    renderApp()

    expect(screen.getByRole('banner')).toBeInTheDocument()
    expect(screen.getByRole('main')).toHaveAttribute('id', 'contenu')
    expect(screen.getByRole('contentinfo')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Aller au contenu' })).toHaveAttribute('href', '#contenu')
  })

  it('affiche une page « introuvable » pour une adresse inconnue', () => {
    renderApp('/page-qui-n-existe-pas')

    expect(screen.getByRole('heading', { level: 1, name: 'Page introuvable' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "Retour à l'accueil" })).toHaveAttribute('href', '/')
  })

  it('donne à chaque écran un titre de page propre : titre de niveau 1 puis nom du site (RGAA 8.5)', async () => {
    renderApp('/page-qui-n-existe-pas')

    await waitFor(() => expect(document.title).toBe('Page introuvable — SideKey'))
  })

  it('met le titre de page à jour quand le contenu change de langue', async () => {
    const user = userEvent.setup()
    renderApp('/page-qui-n-existe-pas')
    await waitFor(() => expect(document.title).toBe('Page introuvable — SideKey'))

    await user.click(screen.getByRole('button', { name: /English/ }))

    await waitFor(() => expect(document.title).toBe('Page not found — SideKey'))
    await user.click(screen.getByRole('button', { name: /Français/ }))
  })

  it('déplace le focus sur le contenu au changement d’écran, pas au premier affichage (WCAG 2.4.3)', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/panier']}>
        <Link to="/page-qui-n-existe-pas">Aller ailleurs</Link>
        <App />
      </MemoryRouter>,
    )
    expect(screen.getByRole('main')).not.toHaveFocus()

    await user.click(screen.getByRole('link', { name: 'Aller ailleurs' }))

    await waitFor(() => expect(screen.getByRole('main')).toHaveFocus())
  })

  it('range le bandeau d’information dans un repère de page (aucun contenu hors repère)', () => {
    renderApp()

    expect(screen.getByRole('complementary', { name: 'Informations sur le site' })).toHaveTextContent('projet de formation')
  })

  it('n’affiche jamais le contenu d’une adresse dans la page (pas d’injection par l’URL)', () => {
    renderApp('/<script>alert(1)</script>')

    expect(document.body.innerHTML).not.toContain('<script>alert(1)')
  })
})
