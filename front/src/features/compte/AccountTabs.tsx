import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router-dom'

/** Onglets de l'espace client (E09, E10) : la page active est signalée par aria-current (RGAA 12.6). */
export function AccountTabs() {
  const { t } = useTranslation()
  return (
    <nav className="subtabs" aria-label={t('account.tabs')}>
      <NavLink to="/compte/cles">{t('account.tabKeys')}</NavLink>
      <NavLink to="/compte/profil">{t('account.tabProfile')}</NavLink>
    </nav>
  )
}
