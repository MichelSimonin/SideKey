import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { SelectField } from '../../components/ui/SelectField'
import { TextField } from '../../components/ui/TextField'
import { useRequest } from '../../hooks/useRequest'
import { formatPrice } from '../catalogue/format'
import { Pagination } from '../catalogue/Pagination'
import { fetchAdminOrders } from './adminApi'
import { OrderStatusBadge } from './OrderStatusBadge'
import { formatDateTime, shortReference } from './orderFormat'
import { ORDER_STATUSES, type OrderStatusFilter } from './types'

const FILTERS: OrderStatusFilter[] = ['tous', ...ORDER_STATUSES]

function parsePage(value: string | null): number {
  const page = Number.parseInt(value ?? '', 10)
  return Number.isInteger(page) && page >= 1 && page <= 10_000 ? page : 1
}

/**
 * Écran E14 « Commandes » (US-54, US-56) : liste paginée de toutes les commandes, filtrée par statut et par recherche
 * (début de référence ou e-mail du client), critères reflétés dans l'URL. La file « à vérifier » a son raccourci et son
 * compteur ; elle se lit dans l'ordre d'arrivée (l'API trie les plus anciennes d'abord).
 */
export function OrdersAdminPage() {
  const { t, i18n } = useTranslation()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const rawStatus = params.get('statut')
  const status: OrderStatusFilter = FILTERS.includes(rawStatus as OrderStatusFilter) ? (rawStatus as OrderStatusFilter) : 'tous'
  const page = parsePage(params.get('page'))

  const [orders, reload] = useRequest((signal) => fetchAdminOrders({ q, statut: status, page }, { signal }), [q, status, page])
  const [search, setSearch] = useState(q)
  const [statusChoice, setStatusChoice] = useState<OrderStatusFilter>(status)

  function onSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams()
    if (search.trim() !== '') next.set('q', search.trim())
    if (statusChoice !== 'tous') next.set('statut', statusChoice)
    setParams(next)
  }

  const hrefFor = (target: number) => {
    const next = new URLSearchParams(params)
    if (target > 1) next.set('page', String(target))
    else next.delete('page')
    const query = next.toString()
    return `/admin/commandes${query === '' ? '' : `?${query}`}`
  }

  let count = ''
  if (orders.status === 'success') {
    count = orders.data.total === 0 ? t('admin.orders.none') : t('admin.orders.results', { count: orders.data.total })
  }

  return (
    <section aria-labelledby="orders-title" aria-busy={orders.status === 'loading'}>
      <div className="admin-head">
        <h1 id="orders-title">{t('admin.orders.title')}</h1>
        {orders.status === 'success' ? (
          <Link to="/admin/commandes?statut=A_VERIFIER" className="btn btn-link" onClick={() => setStatusChoice('A_VERIFIER')}>
            {t('admin.orders.reviewQueue', { count: orders.data.aVerifier })}
          </Link>
        ) : null}
      </div>

      <form onSubmit={onSearch} role="search" className="inline-form" aria-label={t('admin.orders.searchForm')}>
        <TextField
          id="admin-orders-q"
          name="q"
          type="search"
          label={t('admin.orders.search')}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          maxLength={100}
          autoComplete="off"
        />
        <SelectField
          id="admin-orders-status"
          name="statut"
          label={t('admin.orders.status')}
          value={statusChoice}
          onChange={(event) => setStatusChoice(event.target.value as OrderStatusFilter)}
          options={FILTERS.map((value) => ({ value, label: value === 'tous' ? t('admin.orders.allStatuses') : t(`admin.orders.statuses.${value}`) }))}
        />
        <button type="submit" className="btn">
          {t('admin.orders.apply')}
        </button>
      </form>

      <p role="status" aria-live="polite" className="result-count">
        {count}
      </p>

      {orders.status === 'loading' ? <p>{t('admin.common.loading')}</p> : null}
      {orders.status === 'error' ? (
        <div role="alert" className="error-summary">
          <p>{t('admin.errors.load')}</p>
          <button type="button" className="btn" onClick={reload}>
            {t('admin.errors.retry')}
          </button>
        </div>
      ) : null}

      {orders.status === 'success' && orders.data.commandes.length > 0 ? (
        <>
          <div className="table-wrap">
            <table className="admin-table">
              <caption>{t('admin.orders.caption')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('admin.orders.columns.reference')}</th>
                  <th scope="col">{t('admin.orders.columns.date')}</th>
                  <th scope="col">{t('admin.orders.columns.client')}</th>
                  <th scope="col">{t('admin.orders.columns.items')}</th>
                  <th scope="col">{t('admin.orders.columns.total')}</th>
                  <th scope="col">{t('admin.common.state')}</th>
                </tr>
              </thead>
              <tbody>
                {orders.data.commandes.map((order) => (
                  <tr key={order.reference}>
                    <th scope="row">
                      <Link to={`/admin/commandes/${encodeURIComponent(order.reference)}`} aria-label={t('admin.orders.open', { reference: shortReference(order.reference) })}>
                        <code>{shortReference(order.reference)}</code>
                      </Link>
                    </th>
                    <td>{formatDateTime(order.creeeLe, i18n.language)}</td>
                    <td>{order.client}</td>
                    <td>{order.articles}</td>
                    <td>{formatPrice(order.total, i18n.language)}</td>
                    <td>
                      <OrderStatusBadge status={order.statut} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={orders.data.page} pageCount={orders.data.nombrePages} hrefFor={hrefFor} />
        </>
      ) : null}
    </section>
  )
}
