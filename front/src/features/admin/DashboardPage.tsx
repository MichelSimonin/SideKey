import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { formatPrice } from '../catalogue/format'
import { fetchDashboard } from './adminApi'

/**
 * Écran E11 : tableau de bord (US-58, P-12). Chiffres écrits en texte ; le graphique des ventes a son tableau
 * équivalent (RGAA 1.8, CDC E11). Les barres sont proportionnelles au maximum de la semaine.
 */
export function DashboardPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const [dash, retry] = useRequest((signal) => fetchDashboard({ signal }), [])

  if (dash.status === 'loading') return <p role="status">{t('admin.dashboard.loading')}</p>
  if (dash.status === 'error') {
    return (
      <div className="alert alert-danger" role="alert">
        <strong>{t('admin.dashboard.error')}</strong>
        <button type="button" className="link-button" onClick={retry}>
          {t('catalogue.retry')}
        </button>
      </div>
    )
  }

  const d = dash.data
  const max = Math.max(1, ...d.ventes.map((v) => Number(v.montant)))
  const day = (iso: string) => new Intl.DateTimeFormat(language, { weekday: 'short', day: 'numeric' }).format(new Date(`${iso}T12:00:00`))
  const today = Number(d.chiffreAffairesJour)
  const yesterday = Number(d.chiffreAffairesHier)
  const trend = yesterday > 0 ? Math.round(((today - yesterday) / yesterday) * 100) : null

  return (
    <section aria-labelledby="dash-title">
      <h1 id="dash-title">{t('admin.dashboard.title')}</h1>
      <ul className="kpis">
        <li className="kpi">
          <span className="kpi-label">{t('admin.dashboard.revenue')}</span>
          <span className="kpi-value">{formatPrice(d.chiffreAffairesJour, language)}</span>
          <span className="hint">{trend === null ? t('admin.dashboard.noTrend') : t('admin.dashboard.trend', { value: `${trend > 0 ? '+' : ''}${trend} %` })}</span>
        </li>
        <li className="kpi">
          <span className="kpi-label">{t('admin.dashboard.orders')}</span>
          <span className="kpi-value">{d.commandesJour}</span>
          <span className="hint">{t('admin.dashboard.pending', { count: d.commandesEnAttenteJour })}</span>
        </li>
        <li>
          <Link to="/admin/commandes?statut=A_VERIFIER" className={d.aVerifier > 0 ? 'kpi kpi-attention' : 'kpi'}>
            <span className="kpi-label">{t('admin.dashboard.review')}</span>
            <span className="kpi-value">{d.aVerifier}</span>
            <span className="hint">{t('admin.dashboard.reviewHint')}</span>
          </Link>
        </li>
        <li className="kpi">
          <span className="kpi-label">{t('admin.dashboard.lowStock')}</span>
          <span className="kpi-value">{d.offresStockBas}</span>
          <span className="hint">{t('admin.dashboard.lowStockHint')}</span>
        </li>
      </ul>

      <div className="two-col">
        <section className="card" aria-labelledby="sales-title">
          <h2 id="sales-title">{t('admin.dashboard.sales')}</h2>
          <ul className="bars" aria-hidden="true">
            {d.ventes.map((v, i) => (
              <li key={v.jour}>
                <span>{Math.round(Number(v.montant))}</span>
                <span className="bar" style={{ height: `${Math.max(2, (Number(v.montant) / max) * 100)}%`, background: i === d.ventes.length - 1 ? 'var(--ink)' : undefined }} />
                <span className="hint">{day(v.jour)}</span>
              </li>
            ))}
          </ul>
          <details>
            <summary>{t('admin.dashboard.salesData')}</summary>
            <table className="admin-table">
              <caption className="visually-hidden">{t('admin.dashboard.sales')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('admin.dashboard.day')}</th>
                  <th scope="col">{t('admin.dashboard.amount')}</th>
                </tr>
              </thead>
              <tbody>
                {d.ventes.map((v) => (
                  <tr key={v.jour}>
                    <td>{day(v.jour)}</td>
                    <td>{formatPrice(v.montant, language)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </section>
        <section className="card" aria-labelledby="low-title">
          <h2 id="low-title">{t('admin.dashboard.lowStock')}</h2>
          {d.stockBas.length === 0 ? <p className="muted">{t('admin.dashboard.noLowStock')}</p> : null}
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {d.stockBas.map((s) => (
              <li key={s.offreId} className="summary-row">
                <span>
                  {s.jeu} <span className="hint">· {s.plateforme}</span>
                </span>
                <span className={s.stock === 0 ? 'stock-out' : 'stock-low'}>{t('admin.dashboard.stockLeft', { count: s.stock })}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  )
}
