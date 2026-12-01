import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { OrderStatusBadge } from '../admin/OrderStatusBadge'
import { formatPrice } from '../catalogue/format'
import { CheckoutSteps } from './CheckoutSteps'
import { fetchOrder } from './orderApi'

/**
 * Écran E08 (tunnel 3/3) : confirmation (US-33). Le message de succès reçoit le focus. Une commande « à vérifier »
 * (anti-fraude RG-14) est annoncée comme telle : ses clés seront disponibles après la décision de l'administration.
 */
export function ConfirmationPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { reference = '' } = useParams()
  const [order] = useRequest((signal) => fetchOrder(reference, { signal }), [reference])
  const titleRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (order.status === 'success') titleRef.current?.focus()
  }, [order.status])

  if (order.status === 'loading') return <p role="status">{t('checkout.loadingOrder')}</p>
  if (order.status === 'error') return <p role="alert">{t('checkout.orderNotFound')}</p>

  const data = order.data
  const review = data.statut === 'A_VERIFIER'
  const paid = data.statut === 'PAYEE'

  return (
    <section className="narrow" aria-labelledby="conf-title">
      <CheckoutSteps current={3} />
      <div className="success">
        <span className="success-mark" aria-hidden="true">
          {paid ? '✓' : '…'}
        </span>
        <h1 id="conf-title" ref={titleRef} tabIndex={-1}>
          {paid ? t('checkout.confTitle') : review ? t('checkout.reviewTitle') : t('checkout.notPaidTitle')}
        </h1>
        <p className="muted">{paid ? t('checkout.confLead') : review ? t('checkout.reviewLead') : t('checkout.notPaidLead')}</p>
      </div>
      <div className="card stack">
        <p className="summary-row">
          <span className="muted">{t('checkout.orderRef')}</span>
          <span className="mono">{data.reference.slice(0, 8).toUpperCase()}</span>
        </p>
        <p className="summary-row">
          <span className="muted">{t('checkout.status')}</span>
          <OrderStatusBadge status={data.statut} />
        </p>
        <p className="summary-row">
          <span className="muted">{t('cart.total')}</span>
          <strong>{formatPrice(data.total, language)}</strong>
        </p>
        <p className="filter-actions">
          <Link to="/compte/cles" className="btn">
            {t('checkout.seeKeys')}
          </Link>
          <Link to="/catalogue" className="btn btn-secondary">
            {t('checkout.continue')}
          </Link>
        </p>
      </div>
    </section>
  )
}
