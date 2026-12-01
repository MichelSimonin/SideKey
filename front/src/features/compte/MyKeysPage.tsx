import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { OrderStatusBadge } from '../admin/OrderStatusBadge'
import { formatPrice } from '../catalogue/format'
import { fetchOrder, fetchOrders, revealKey, type OrderKey, type OrderSummary } from '../commande/orderApi'
import { AccountTabs } from './AccountTabs'

/**
 * Écran E09 : mes commandes et mes clés (US-34, US-35). Une clé reste masquée tant qu'elle n'est pas révélée ; chaque
 * révélation est journalisée par l'API (F-08). La valeur révélée ne vit que dans l'état du composant.
 */
export function MyKeysPage() {
  const { t } = useTranslation()
  const [orders, retry] = useRequest((signal) => fetchOrders({ signal }), [])

  return (
    <section aria-labelledby="keys-title">
      <h1 id="keys-title">{t('account.keysTitle')}</h1>
      <p className="muted">{t('account.keysLead')}</p>
      <AccountTabs />
      {orders.status === 'loading' ? <p role="status">{t('account.loading')}</p> : null}
      {orders.status === 'error' ? (
        <div className="alert alert-danger" role="alert">
          <strong>{t('account.error')}</strong>
          <button type="button" className="link-button" onClick={retry}>
            {t('catalogue.retry')}
          </button>
        </div>
      ) : null}
      {orders.status === 'success' && orders.data.commandes.length === 0 ? (
        <div className="card">
          <p>{t('account.noOrders')}</p>
          <Link to="/catalogue" className="btn">
            {t('cart.browse')}
          </Link>
        </div>
      ) : null}
      {orders.status === 'success'
        ? orders.data.commandes.map((order) => <OrderBlock key={order.reference} order={order} />)
        : null}
    </section>
  )
}

function OrderBlock({ order }: { order: OrderSummary }) {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const ref = order.reference.slice(0, 8).toUpperCase()
  const date = new Intl.DateTimeFormat(language, { dateStyle: 'long' }).format(new Date(order.creeeLe))

  return (
    <section aria-labelledby={`order-${order.reference}`}>
      <div className="order-head">
        <h2 id={`order-${order.reference}`}>
          <span className="mono">{ref}</span> · {t('account.orderedOn', { date })} · {formatPrice(order.total, language)}
        </h2>
        <OrderStatusBadge status={order.statut} />
      </div>
      {order.statut === 'PAYEE' ? <OrderKeys reference={order.reference} /> : null}
      {order.statut === 'EN_ATTENTE_PAIEMENT' ? (
        <p>
          <Link to={`/commande/${order.reference}/paiement`} className="btn btn-small">
            {t('account.payNow')}
          </Link>
        </p>
      ) : null}
      {order.statut === 'A_VERIFIER' ? <p className="muted">{t('account.underReview')}</p> : null}
    </section>
  )
}

function OrderKeys({ reference }: { reference: string }) {
  const { t } = useTranslation()
  const [order] = useRequest((signal) => fetchOrder(reference, { signal }), [reference])

  if (order.status === 'loading') return <p role="status">{t('account.loading')}</p>
  if (order.status === 'error') return <p role="alert">{t('account.error')}</p>

  return (
    <ul className="stack" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
      {order.data.lignes.flatMap((line) => [
        ...line.cles.map((key, i) => (
          <li key={key.id}>
            <KeyRow keyRef={key} title={line.titre} platform={line.plateforme} index={i + 1} count={line.cles.length} />
          </li>
        )),
        line.slug ? (
          <li key={`avis-${line.offreId}`}>
            <Link to={`/jeux/${line.slug}#avis`} className="btn-link">
              {t('account.review', { title: line.titre })}
            </Link>
          </li>
        ) : null,
      ])}
    </ul>
  )
}

function KeyRow({ keyRef, title, platform, index, count }: { keyRef: OrderKey; title: string; platform: string; index: number; count: number }) {
  const { t } = useTranslation()
  const [value, setValue] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const label = count > 1 ? `${title} · ${platform} (${index}/${count})` : `${title} · ${platform}`
  const valueId = `cle-${keyRef.id}`

  async function reveal() {
    setMessage('')
    try {
      setValue((await revealKey(keyRef.id)).cle)
      setMessage(t('account.revealed', { title }))
    } catch (e) {
      setMessage(e instanceof ApiError && e.body.message ? e.body.message : t('account.revealError'))
    }
  }

  async function copy() {
    if (value === null) return
    try {
      await navigator.clipboard.writeText(value)
      setMessage(t('account.copied'))
    } catch {
      setMessage(t('account.copyFailed'))
    }
  }

  return (
    <div className="key-row">
      <div>
        <strong>{label}</strong>
        <br />
        <span id={valueId} className={value === null ? 'key-value key-masked' : 'key-value'}>
          {value ?? '•••••-•••••-•••••'}
        </span>
        <p className="hint" role="status">
          {message}
        </p>
      </div>
      <div className="row-actions">
        {value === null ? (
          <button type="button" className="btn btn-small" onClick={() => void reveal()}>
            {t('account.reveal')}
            <span className="visually-hidden"> {label}</span>
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-small btn-secondary" onClick={() => setValue(null)}>
              {t('account.hide')}
            </button>
            <button type="button" className="btn btn-small btn-secondary" onClick={() => void copy()} aria-describedby={valueId}>
              {t('account.copy')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
