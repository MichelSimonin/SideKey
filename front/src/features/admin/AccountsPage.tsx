import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { useAuth } from '../auth/useAuth'
import { changeRole, fetchAccounts } from './adminApi'
import { formatDateTime } from './orderFormat'
import { ASSIGNABLE_ROLES, type AdminAccount, type Role } from './types'

/** Onglets de la section sécurité (E16) : comptes et journal d'audit. */
export function SecurityTabs() {
  const { t } = useTranslation()
  return (
    <nav className="subtabs" aria-label={t('admin.accounts.tabs')}>
      <NavLink to="/admin/utilisateurs">{t('admin.nav.users')}</NavLink>
      <NavLink to="/admin/journal">{t('admin.nav.audit')}</NavLink>
    </nav>
  )
}

/**
 * Écran E16 : comptes et rôles (US-55). Le rôle se change par une liste, puis « Enregistrer » ; son propre rôle n'est pas
 * modifiable (l'API le refuse aussi). Un rôle du back-office devra activer l'A2F à sa prochaine connexion.
 */
export function AccountsPage() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [criteria, setCriteria] = useState({ q: '', page: 1 })
  const [accounts, retry] = useRequest((signal) => fetchAccounts(criteria, { signal }), [criteria])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCriteria({ q, page: 1 })
  }

  return (
    <section aria-labelledby="accounts-title">
      <h1 id="accounts-title">{t('admin.accounts.title')}</h1>
      <p className="muted">{t('admin.accounts.lead')}</p>
      <SecurityTabs />
      <form className="inline-form" role="search" onSubmit={submit}>
        <div className="field" style={{ flex: 1, minWidth: '14rem' }}>
          <label htmlFor="accounts-q">{t('admin.accounts.search')}</label>
          <input id="accounts-q" type="search" maxLength={100} value={q} onChange={(event) => setQ(event.target.value)} />
        </div>
        <button type="submit" className="btn btn-secondary">
          {t('admin.audit.filter')}
        </button>
      </form>
      {accounts.status === 'loading' ? <p role="status">{t('admin.accounts.loading')}</p> : null}
      {accounts.status === 'error' ? (
        <div className="alert alert-danger" role="alert">
          <strong>{t('admin.accounts.error')}</strong>
          <button type="button" className="link-button" onClick={retry}>
            {t('catalogue.retry')}
          </button>
        </div>
      ) : null}
      {accounts.status === 'success' ? (
        <div className="table-wrap">
          <table className="admin-table">
            <caption aria-live="polite">{t('admin.audit.count', { count: accounts.data.total })}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin.accounts.name')}</th>
                <th scope="col">{t('admin.accounts.email')}</th>
                <th scope="col">{t('admin.accounts.role')}</th>
                <th scope="col">{t('admin.accounts.a2f')}</th>
                <th scope="col">{t('admin.accounts.lastLogin')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.data.comptes.map((a) => (
                <AccountRow key={a.id} account={a} />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  )
}

function AccountRow({ account }: { account: AdminAccount }) {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { user } = useAuth()
  const [role, setRole] = useState<Role>(account.roles[0] ?? 'CLIENT')
  const [saved, setSaved] = useState<Role>(account.roles[0] ?? 'CLIENT')
  const [message, setMessage] = useState('')
  const self = user?.id === account.id
  // Un compte administrateur (le sien ou un autre) n'a pas de sélecteur : on ne le rétrograde pas d'ici.
  const locked = self || account.roles.includes('ADMIN')
  const name = `${account.prenom} ${account.nom}`
  const backOffice = role !== 'CLIENT'

  async function save() {
    setMessage('')
    try {
      await changeRole(account.id, role)
      setSaved(role)
      setMessage(t('admin.accounts.saved', { name, role: t(`admin.accounts.roles.${role}`) }))
    } catch (e) {
      setMessage(e instanceof ApiError && e.body.message ? e.body.message : t('admin.accounts.saveError'))
    }
  }

  return (
    <tr>
      <th scope="row" style={{ fontWeight: 600 }}>
        {name}
        {self ? <span className="hint"> ({t('admin.accounts.you')})</span> : null}
        {account.actif ? null : <span className="status-badge"> {t('admin.accounts.disabled')}</span>}
      </th>
      <td>{account.email}</td>
      <td>
        {locked ? (
          t(`admin.accounts.roles.${saved}`)
        ) : (
          <div className="row-actions">
            <label className="visually-hidden" htmlFor={`role-${account.id}`}>
              {t('admin.accounts.roleOf', { name })}
            </label>
            <select id={`role-${account.id}`} value={role} onChange={(event) => setRole(event.target.value as Role)} style={{ minHeight: '2.4rem', borderRadius: 8, border: '1px solid var(--field-line)', padding: '0 0.5rem' }}>
              {ASSIGNABLE_ROLES.map((r) => (
                <option key={r} value={r}>
                  {t(`admin.accounts.roles.${r}`)}
                </option>
              ))}
            </select>
            {role !== saved ? (
              <button type="button" className="btn btn-small" onClick={() => void save()}>
                {t('admin.accounts.save')}
                <span className="visually-hidden"> {name}</span>
              </button>
            ) : null}
          </div>
        )}
        <p className="hint" role="status" style={{ margin: 0 }}>
          {message}
        </p>
      </td>
      <td>
        {account.a2fActive ? (
          <span className="status-badge status-ok">{t('admin.accounts.a2fOn')}</span>
        ) : backOffice ? (
          <span className="status-badge status-a-verifier">{t('admin.accounts.a2fRequired')}</span>
        ) : (
          <span className="status-badge">{t('admin.accounts.a2fOff')}</span>
        )}
      </td>
      <td style={{ whiteSpace: 'nowrap' }}>{account.derniereConnexion ? formatDateTime(account.derniereConnexion, language) : '—'}</td>
    </tr>
  )
}
