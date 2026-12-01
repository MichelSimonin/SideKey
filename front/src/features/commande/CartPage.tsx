import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { toSupportedLanguage } from '../../i18n/config'
import { formatPrice } from '../catalogue/format'
import { removeCartLine, updateCartLine, type CartLine } from '../panier/cartApi'
import { useCart } from '../panier/useCart'

/**
 * Écran E04 : panier (US-10 à US-13). Quantités, sous-totaux et total viennent de l'API (RG-11) ; le plafond de
 * 5 clés par offre et le stock sont revérifiés à chaque changement. Le nouveau total est annoncé poliment.
 */
export function CartPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { cart, loaded, refresh, replace } = useCart()
  const [error, setError] = useState('')
  const [announce, setAnnounce] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)

  // Le panier est relu en arrivant sur l'écran : stock et prix ont pu changer depuis l'ajout.
  useEffect(() => {
    void refresh()
  }, [refresh])

  async function change(line: CartLine, quantity: number) {
    setError('')
    try {
      const next = quantity === 0 ? await removeCartLine(line.offreId) : await updateCartLine(line.offreId, quantity)
      replace(next)
      setAnnounce(t('cart.totalNow', { total: formatPrice(next.total, language) }))
      if (next.lignes.length === 0) titleRef.current?.focus()
    } catch (e) {
      setError(e instanceof ApiError && e.body.message ? e.body.message : t('cart.error'))
    }
  }

  return (
    <section aria-labelledby="cart-title">
      <nav aria-label={t('game.breadcrumb')}>
        <ol className="crumbs">
          <li>
            <Link to="/">{t('game.home')}</Link>
          </li>
          <li aria-current="page">{t('cart.title')}</li>
        </ol>
      </nav>
      <h1 id="cart-title" ref={titleRef} tabIndex={-1}>
        {t('cart.title')}
      </h1>
      <p className="visually-hidden" role="status">
        {announce}
      </p>
      {error ? (
        <div className="alert alert-danger" role="alert">
          <strong>{error}</strong>
        </div>
      ) : null}
      {cart.offresRetirees.length > 0 ? (
        <div className="alert alert-warn" role="status">
          {t('cart.removed', { list: cart.offresRetirees.join(', ') })}
        </div>
      ) : null}

      {!loaded && cart.lignes.length === 0 ? <p role="status">{t('cart.loading')}</p> : null}
      {loaded && cart.lignes.length === 0 ? (
        <div className="card">
          <p>{t('cart.empty')}</p>
          <Link to="/catalogue" className="btn">
            {t('cart.browse')}
          </Link>
        </div>
      ) : null}

      {cart.lignes.length > 0 ? (
        <div className="two-col">
          <ul className="lines" aria-label={t('cart.linesLabel')}>
            {cart.lignes.map((line) => (
              <li key={line.offreId} className="line">
                <div>
                  <h2>{line.titre}</h2>
                  <p className="muted">
                    {line.plateforme} · {formatPrice(line.prixUnitaire, language)}
                  </p>
                  {line.quantiteAjustee ? <p className="stock-low">{t('cart.adjusted', { max: line.quantiteMax })}</p> : null}
                  <button type="button" className="link-button" onClick={() => void change(line, 0)}>
                    {t('cart.remove')}
                    <span className="visually-hidden"> {line.titre}</span>
                  </button>
                </div>
                <div className="stepper" role="group" aria-label={t('cart.quantityOf', { title: line.titre })}>
                  <button type="button" aria-label={t('cart.less', { title: line.titre })} disabled={line.quantite <= 1} onClick={() => void change(line, line.quantite - 1)}>
                    −
                  </button>
                  <output aria-live="polite">{line.quantite}</output>
                  <button type="button" aria-label={t('cart.more', { title: line.titre })} disabled={line.quantite >= line.quantiteMax} onClick={() => void change(line, line.quantite + 1)}>
                    +
                  </button>
                </div>
                <p className="line-total">
                  <span className="visually-hidden">{t('cart.lineTotal')} : </span>
                  {formatPrice(line.sousTotal, language)}
                </p>
              </li>
            ))}
          </ul>
          <aside className="summary" aria-labelledby="cart-summary">
            <h2 id="cart-summary">{t('cart.summary')}</h2>
            <p className="summary-row">
              <span>{t('cart.subtotal', { count: cart.nombreArticles })}</span>
              <span>{formatPrice(cart.total, language)}</span>
            </p>
            <p className="summary-row summary-total">
              <span>{t('cart.total')}</span>
              <span>{formatPrice(cart.total, language)}</span>
            </p>
            <Link to="/commande" className="btn btn-block">
              {t('cart.order')}
            </Link>
            <p className="hint">{t('cart.limitNote')}</p>
            <p className="hint">{t('cart.priceNote')}</p>
          </aside>
        </div>
      ) : null}
    </section>
  )
}
