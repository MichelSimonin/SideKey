import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { toSupportedLanguage } from '../../i18n/config'
import { formatPrice } from '../catalogue/format'
import { useCart } from '../panier/useCart'
import { CheckoutSteps } from './CheckoutSteps'
import { placeOrder } from './orderApi'

/**
 * Écran E06 (tunnel 1/3) : récapitulatif du panier avant réservation. La commande n'est créée — et les clés réservées
 * 15 minutes (RG-12) — qu'à la validation : le compte à rebours commence donc sur l'écran de paiement.
 * Si le panier contient un jeu PEGI 18, l'API le signale (raison « majorite_non_confirmee ») et la case de
 * confirmation de majorité apparaît (RG-13) ; aucune date de naissance n'est demandée (RGPD, minimisation).
 */
export function CheckoutSummaryPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { cart, loaded, refresh } = useCart()
  const navigate = useNavigate()
  const [adultRequired, setAdultRequired] = useState(false)
  const [adult, setAdult] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<{ message: string; reference?: string } | null>(null)
  const alertRef = useRef<HTMLDivElement>(null)

  if (!loaded) return <p role="status">{t('cart.loading')}</p>
  if (cart.lignes.length === 0 && !pending) return <Navigate to="/panier" replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (adultRequired && !adult) {
      setError({ message: t('checkout.adultRequired') })
      requestAnimationFrame(() => alertRef.current?.focus())
      return
    }
    setPending(true)
    setError(null)
    try {
      const order = await placeOrder(adult)
      await refresh()
      navigate(`/commande/${order.reference}/paiement`)
    } catch (e) {
      setPending(false)
      if (e instanceof ApiError && e.body.raison === 'majorite_non_confirmee') setAdultRequired(true)
      setError({
        message: e instanceof ApiError && e.body.message ? e.body.message : t('checkout.error'),
        reference: e instanceof ApiError && e.status === 409 ? e.body.reference : undefined,
      })
      requestAnimationFrame(() => alertRef.current?.focus())
    }
  }

  return (
    <section aria-labelledby="recap-title">
      <CheckoutSteps current={1} />
      <h1 id="recap-title">{t('checkout.recapTitle')}</h1>
      {error ? (
        <div className="alert alert-danger" role="alert" tabIndex={-1} ref={alertRef}>
          <strong>{error.message}</strong>
          {error.reference ? <Link to={`/commande/${error.reference}/paiement`}>{t('checkout.resume')}</Link> : null}
        </div>
      ) : null}
      <form className="two-col" onSubmit={(event) => void submit(event)} noValidate>
        <div className="stack">
          <p className="timer">
            <span>{t('checkout.reservationInfo')}</span>
          </p>
          <ul className="lines" aria-label={t('cart.linesLabel')}>
            {cart.lignes.map((line) => (
              <li key={line.offreId} className="line">
                <div>
                  <h2>{line.titre}</h2>
                  <p className="muted">
                    {line.plateforme} · {formatPrice(line.prixUnitaire, language)}
                  </p>
                </div>
                <p>× {line.quantite}</p>
                <p className="line-total">{formatPrice(line.sousTotal, language)}</p>
              </li>
            ))}
          </ul>
          {adultRequired ? (
            <fieldset className="card">
              <legend className="visually-hidden">{t('checkout.pegiTitle')}</legend>
              <p>
                <strong>{t('checkout.pegiTitle')}</strong>
              </p>
              <label className="checkbox">
                <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} />
                {t('checkout.adultLabel')}
              </label>
            </fieldset>
          ) : null}
        </div>
        <aside className="summary">
          <p className="summary-row summary-total">
            <span>{t('cart.total')}</span>
            <span>{formatPrice(cart.total, language)}</span>
          </p>
          <button type="submit" className="btn btn-block" disabled={pending}>
            {pending ? t('checkout.reserving') : t('checkout.toPayment')}
          </button>
          <Link to="/panier" className="btn btn-secondary btn-block">
            {t('checkout.editCart')}
          </Link>
        </aside>
      </form>
    </section>
  )
}
