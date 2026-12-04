import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { hasBackOffice } from '../../features/admin/backOffice'
import { useAuth } from '../../features/auth/useAuth'
import { useCart } from '../../features/panier/useCart'
import { LanguageSwitcher } from './LanguageSwitcher'
import { usePageTitle } from './usePageTitle'

/**
 * Gabarit commun (maquette C-02) : lien d'évitement, bandeau d'information, barre (logo, navigation, langue, compte,
 * panier), recherche pleine largeur, contenu principal, pied de page (RGAA 12 : landmarks header, nav, main, footer).
 * Le back-office a son propre gabarit : le bandeau et la recherche du catalogue n'y sont pas affichés.
 */
export function Layout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status, user, logout } = useAuth()
  const { cart } = useCart()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [query, setQuery] = useState('')
  const backOffice = pathname.startsWith('/admin')
  const premierRendu = useRef(true)

  usePageTitle()

  // Changement d'écran (la SPA ne recharge pas la page) : le focus passe au contenu pour que le clavier et le lecteur d'écran
  // reprennent en haut du nouvel écran (WCAG 2.4.3). Un écran qui place lui-même le focus (alerte, titre) est respecté.
  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false
      return
    }
    const contenu = document.getElementById('contenu')
    if (contenu !== null && !contenu.contains(document.activeElement)) contenu.focus()
  }, [pathname])

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = query.trim()
    navigate(q === '' ? '/catalogue' : `/catalogue?q=${encodeURIComponent(q)}`)
  }

  return (
    <>
      <a className="skip-link" href="#contenu">
        {t('skipLink')}
      </a>
      {backOffice ? null : (
        <aside className="top-strip" aria-label={t('header.stripLabel')}>
          <p>{t('header.strip')}</p>
        </aside>
      )}
      <header className="site-header">
        <div className="wrap header-bar">
          <Link to="/" className="logo" aria-label={t('header.home')}>
            <span className="logo-mark" aria-hidden="true" />
            <span aria-hidden="true">SideKey</span>
          </Link>
          <nav aria-label={t('header.mainNav')} className="main-nav">
            <Link to="/catalogue">{t('header.catalogue')}</Link>
            {status === 'authenticated' && hasBackOffice(user?.permissions) ? <Link to="/admin">{t('header.admin')}</Link> : null}
          </nav>
          <div className="header-actions">
            <LanguageSwitcher />
            <nav aria-label={t('header.nav')} className="account-nav">
              {status === 'authenticated' && user ? (
                <>
                  <Link to="/compte/cles" className="chip-link">
                    {t('header.greeting', { name: user.prenom })}
                  </Link>
                  <button type="button" className="link-button" onClick={() => void logout()}>
                    {t('header.logout')}
                  </button>
                </>
              ) : null}
              {status === 'anonymous' ? (
                <Link to="/connexion" className="chip-link">
                  {t('header.login')}
                </Link>
              ) : null}
              <Link to="/panier" className="chip-link">
                {t('header.cart')}
                <span className="cart-count" aria-hidden="true">
                  {cart.nombreArticles}
                </span>
                <span className="visually-hidden">{t('header.cartCount', { count: cart.nombreArticles })}</span>
              </Link>
            </nav>
          </div>
        </div>
        {backOffice ? null : (
          <form className="wrap header-search" role="search" onSubmit={search}>
            <label htmlFor="recherche-entete" className="visually-hidden">
              {t('header.search')}
            </label>
            <input
              id="recherche-entete"
              type="search"
              placeholder={t('header.search')}
              value={query}
              maxLength={100}
              onChange={(event) => setQuery(event.target.value)}
            />
            <button type="submit" aria-label={t('header.searchSubmit')}>
              ⌕
            </button>
          </form>
        )}
      </header>
      <main id="contenu" tabIndex={-1}>
        {children}
      </main>
      <footer className="site-footer">
        <div className="wrap">
          <p>{t('footer.copyright')}</p>
          <ul>
            <li>{t('footer.securePayment')}</li>
            <li>{t('footer.euHosting')}</li>
            <li>{t('footer.legal')}</li>
            <li>{t('footer.privacy')}</li>
            <li>{t('footer.a11y')}</li>
          </ul>
        </div>
      </footer>
    </>
  )
}
