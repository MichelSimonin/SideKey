import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { ConfirmButton } from '../../components/ui/ConfirmButton'
import { useRequest } from '../../hooks/useRequest'
import { useAuth } from '../auth/useAuth'
import { formatPrice } from '../catalogue/format'
import { approveOrder, fetchAdminOrder, rejectOrder } from './adminApi'
import { adminFeedback } from './adminFeedback'
import { OrderStatusBadge } from './OrderStatusBadge'
import { accountAgeHours, formatDateTime, shortReference } from './orderFormat'
import { REVIEW_PERMISSION, type AdminOrder } from './types'

/**
 * Détail d'une commande (écran E14) et décision sur la file « à vérifier » (US-56) : valider (clés vendues, révélables par le
 * client) ou refuser (remboursement, clés remises en stock). Les critères de RG-14 sont affichés pour décider : ancienneté du
 * compte, première commande, montant. Les boutons n'apparaissent qu'à qui a la permission ; l'API la vérifie de toute façon.
 */
export function OrderAdminPage() {
  const { t, i18n } = useTranslation()
  const { reference = '' } = useParams()
  const { user } = useAuth()
  const [order, reload] = useRequest((signal) => fetchAdminOrder(reference, { signal }), [reference])
  const [decided, setDecided] = useState<AdminOrder | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const current = decided ?? (order.status === 'success' ? order.data : null)
  const canDecide = user?.permissions.includes(REVIEW_PERMISSION) === true && current?.statut === 'A_VERIFIER'

  async function decide(action: 'approve' | 'reject') {
    setNotice('')
    setError('')
    try {
      const result = action === 'approve' ? await approveOrder(reference) : await rejectOrder(reference)
      setDecided(result)
      setNotice(t(action === 'approve' ? 'admin.order.approved' : 'admin.order.rejected'))
    } catch (failure) {
      setError(adminFeedback(failure, t).form ?? t('auth.errors.generic'))
      setDecided(null)
      reload()   // 409 : un collègue a décidé avant, on montre l'état réel
    }
  }

  return (
    <section aria-labelledby="order-title" aria-busy={order.status === 'loading'}>
      <p>
        <Link to="/admin/commandes">{t('admin.order.back')}</Link>
      </p>
      <h1 id="order-title">{t('admin.order.title', { reference: shortReference(reference) })}</h1>

      <p role="status" aria-live="polite">
        {notice}
      </p>
      {error !== '' ? (
        <p role="alert" className="error-summary">
          {error}
        </p>
      ) : null}

      {order.status === 'loading' ? <p>{t('admin.common.loading')}</p> : null}
      {order.status === 'error' ? (
        <div role="alert" className="error-summary">
          <p>{adminFeedback(order.error, t).form ?? t('admin.errors.load')}</p>
          <button type="button" className="btn" onClick={reload}>
            {t('admin.errors.retry')}
          </button>
        </div>
      ) : null}

      {current !== null ? (
        <>
          <dl className="summary-list">
            <dt>{t('admin.order.reference')}</dt>
            <dd>
              <code>{current.reference}</code>
            </dd>
            <dt>{t('admin.common.state')}</dt>
            <dd>
              <OrderStatusBadge status={current.statut} />
            </dd>
            <dt>{t('admin.order.createdAt')}</dt>
            <dd>{formatDateTime(current.creeeLe, i18n.language)}</dd>
            {current.payeeLe !== null ? (
              <>
                <dt>{t('admin.order.paidAt')}</dt>
                <dd>{formatDateTime(current.payeeLe, i18n.language)}</dd>
              </>
            ) : null}
            <dt>{t('admin.order.total')}</dt>
            <dd>{formatPrice(current.total, i18n.language)}</dd>
          </dl>

          <h2>{t('admin.order.client')}</h2>
          <dl className="summary-list">
            <dt>{t('admin.order.email')}</dt>
            <dd>{current.client.email}</dd>
            <dt>{t('admin.order.accountAge')}</dt>
            <dd>{t('admin.order.hours', { count: accountAgeHours(current.client.compteCreeLe, current.creeeLe) ?? 0 })}</dd>
            <dt>{t('admin.order.previousOrders')}</dt>
            <dd>{current.client.commandesPrecedentes === 0 ? t('admin.order.firstOrder') : current.client.commandesPrecedentes}</dd>
          </dl>

          {canDecide ? (
            <div className="review-actions" role="group" aria-label={t('admin.order.decision')}>
              <h2>{t('admin.order.decision')}</h2>
              <p>{t('admin.order.decisionHint')}</p>
              <div className="row-actions">
                <ConfirmButton
                  tone="primary"
                  label={t('admin.order.approve')}
                  visibleLabel={t('admin.order.approve')}
                  prompt={t('admin.order.approveConfirm')}
                  onConfirm={() => decide('approve')}
                />
                <ConfirmButton
                  label={t('admin.order.reject')}
                  visibleLabel={t('admin.order.reject')}
                  prompt={t('admin.order.rejectConfirm')}
                  onConfirm={() => decide('reject')}
                />
              </div>
            </div>
          ) : null}

          <div className="table-wrap">
            <table className="admin-table">
              <caption>{t('admin.order.lines')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('admin.order.columns.game')}</th>
                  <th scope="col">{t('admin.order.columns.platform')}</th>
                  <th scope="col">{t('admin.order.columns.quantity')}</th>
                  <th scope="col">{t('admin.order.columns.unitPrice')}</th>
                  <th scope="col">{t('admin.order.columns.subtotal')}</th>
                  <th scope="col">{t('admin.order.columns.keys')}</th>
                </tr>
              </thead>
              <tbody>
                {current.lignes.map((line) => (
                  <tr key={`${line.titre}-${line.plateforme}`}>
                    <th scope="row">{line.titre}</th>
                    <td>{line.plateforme}</td>
                    <td>{line.quantite}</td>
                    <td>{formatPrice(line.prixUnitaire, i18n.language)}</td>
                    <td>{formatPrice(line.sousTotal, i18n.language)}</td>
                    <td>{t('admin.order.keys', { reserved: line.clesReservees, sold: line.clesVendues })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-wrap">
            <table className="admin-table">
              <caption>{t('admin.order.payments')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('admin.order.columns.date')}</th>
                  <th scope="col">{t('admin.common.state')}</th>
                  <th scope="col">{t('admin.order.columns.card')}</th>
                  <th scope="col">{t('admin.order.columns.code')}</th>
                </tr>
              </thead>
              <tbody>
                {current.paiements.map((payment) => (
                  <tr key={payment.creeLe}>
                    <th scope="row">{formatDateTime(payment.creeLe, i18n.language)}</th>
                    <td>{t(`admin.order.paymentStatuses.${payment.statut}`, { defaultValue: payment.statut })}</td>
                    <td>{payment.derniersChiffres === null ? '—' : t('admin.order.cardEnding', { digits: payment.derniersChiffres })}</td>
                    <td>{payment.codeRetour ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <h2>{t('admin.order.history')}</h2>
          <ol className="history">
            {current.historique.map((step) => (
              <li key={`${step.le}-${step.nouveauStatut}`}>
                {formatDateTime(step.le, i18n.language)} — <OrderStatusBadge status={step.nouveauStatut} />{' '}
                {step.auteur === null ? t('admin.order.bySystem') : t('admin.order.by', { author: step.auteur })}
              </li>
            ))}
          </ol>
        </>
      ) : null}
    </section>
  )
}
