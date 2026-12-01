import { SecurityTabs } from './AccountsPage'
import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { fetchAuditLog } from './adminApi'
import { formatDateTime } from './orderFormat'
import { AUDIT_ACTIONS, type AuditCriteria } from './types'

const EMPTY: AuditCriteria = { action: '', auteur: '', du: '', au: '', page: 1 }

/**
 * Écran du journal d'audit (P-11, US-57) : lecture seule, filtres étiquetés, plus récentes d'abord. L'API n'expose ni
 * adresse IP (même hachée), ni clé, ni mot de passe : l'écran affiche action, ressource, auteur et date.
 */
export function AuditLogPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const [draft, setDraft] = useState<AuditCriteria>(EMPTY)
  const [criteria, setCriteria] = useState<AuditCriteria>(EMPTY)
  const [log, retry] = useRequest((signal) => fetchAuditLog(criteria, { signal }), [criteria])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCriteria({ ...draft, page: 1 })
  }

  return (
    <section aria-labelledby="audit-title">
      <h1 id="audit-title">{t('admin.audit.title')}</h1>
      <p className="muted">{t('admin.audit.lead')}</p>
      <SecurityTabs />
      <form className="inline-form" role="search" onSubmit={submit}>
        <div className="field">
          <label htmlFor="audit-action">{t('admin.audit.action')}</label>
          <select id="audit-action" value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value })}>
            <option value="">{t('admin.audit.allActions')}</option>
            {AUDIT_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
        <div className="field" style={{ flex: 1, minWidth: '12rem' }}>
          <label htmlFor="audit-author">{t('admin.audit.author')}</label>
          <input id="audit-author" type="search" maxLength={100} value={draft.auteur} onChange={(event) => setDraft({ ...draft, auteur: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="audit-from">{t('admin.audit.from')}</label>
          <input id="audit-from" type="date" value={draft.du} onChange={(event) => setDraft({ ...draft, du: event.target.value })} />
        </div>
        <div className="field">
          <label htmlFor="audit-to">{t('admin.audit.to')}</label>
          <input id="audit-to" type="date" value={draft.au} onChange={(event) => setDraft({ ...draft, au: event.target.value })} />
        </div>
        <button type="submit" className="btn btn-secondary">
          {t('admin.audit.filter')}
        </button>
      </form>

      {log.status === 'loading' ? <p role="status">{t('admin.audit.loading')}</p> : null}
      {log.status === 'error' ? (
        <div className="alert alert-danger" role="alert">
          <strong>{t('admin.audit.error')}</strong>
          <button type="button" className="link-button" onClick={retry}>
            {t('catalogue.retry')}
          </button>
        </div>
      ) : null}
      {log.status === 'success' ? (
        <>
          <div className="table-wrap">
            <table className="admin-table">
              <caption aria-live="polite">{t('admin.audit.count', { count: log.data.total })}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('admin.audit.date')}</th>
                  <th scope="col">{t('admin.audit.action')}</th>
                  <th scope="col">{t('admin.audit.resource')}</th>
                  <th scope="col">{t('admin.audit.author')}</th>
                </tr>
              </thead>
              <tbody>
                {log.data.entrees.map((e) => (
                  <tr key={e.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(e.le, language)}</td>
                    <td className="mono" style={{ fontSize: '0.82rem', fontWeight: 700 }}>
                      {e.action}
                    </td>
                    <td>
                      {e.ressource}
                      {e.ressourceId ? <span className="mono hint"> · {e.ressourceId.slice(0, 8)}</span> : null}
                    </td>
                    <td>{e.auteur ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {log.data.nombrePages > 1 ? (
            <p className="filter-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="btn btn-secondary btn-small" disabled={criteria.page <= 1} onClick={() => setCriteria({ ...criteria, page: criteria.page - 1 })}>
                {t('admin.audit.previous')}
              </button>
              <span>{t('admin.audit.page', { page: log.data.page, total: log.data.nombrePages })}</span>
              <button type="button" className="btn btn-secondary btn-small" disabled={criteria.page >= log.data.nombrePages} onClick={() => setCriteria({ ...criteria, page: criteria.page + 1 })}>
                {t('admin.audit.next')}
              </button>
            </p>
          ) : null}
        </>
      ) : null}
    </section>
  )
}
