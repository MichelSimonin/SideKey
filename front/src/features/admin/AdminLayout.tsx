import { useTranslation } from 'react-i18next'
import { Navigate, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { hasBackOffice } from './backOffice'
import { RequireCatalogueAccess } from './RequireCatalogueAccess'
import { AUDIT_PERMISSION, CATALOGUE_PERMISSION, MODERATION_PERMISSION, ORDERS_PERMISSION } from './types'

/**
 * Gabarit du back-office (maquette C-02) : menu latéral groupé par domaine, filtré selon les permissions du compte
 * (aria-current sur la section active), puis le contenu. Chaque section garde sa propre garde : le menu ne fait que
 * masquer ce qui n'est pas permis, l'API refuse de toute façon (403).
 */
export function AdminLayout() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const permissions = user?.permissions ?? []
  const can = (permission: string) => permissions.includes(permission)

  if (!hasBackOffice(permissions)) {
    return <Outlet /> // la garde de la section demandée répond (connexion ou accès refusé)
  }

  return (
    <div className="admin admin-shell">
      <nav aria-label={t('admin.nav.label')} className="admin-nav">
        <p className="admin-title">{t('admin.title')}</p>
        {can(ORDERS_PERMISSION) ? <NavLink to="/admin/tableau-de-bord">{t('admin.nav.dashboard')}</NavLink> : null}
        {can(CATALOGUE_PERMISSION) ? (
          <>
            <NavLink to="/admin/jeux">{t('admin.nav.games')}</NavLink>
            <NavLink to="/admin/editeurs">{t('admin.nav.publishers')}</NavLink>
            <NavLink to="/admin/plateformes">{t('admin.nav.platforms')}</NavLink>
            <NavLink to="/admin/import">{t('admin.nav.import')}</NavLink>
          </>
        ) : null}
        {can(ORDERS_PERMISSION) ? <NavLink to="/admin/commandes">{t('admin.nav.orders')}</NavLink> : null}
        {can(MODERATION_PERMISSION) ? <NavLink to="/admin/avis">{t('admin.nav.reviews')}</NavLink> : null}
        {can(AUDIT_PERMISSION) ? (
          <>
            <NavLink to="/admin/utilisateurs">{t('admin.nav.users')}</NavLink>
            <NavLink to="/admin/journal">{t('admin.nav.audit')}</NavLink>
          </>
        ) : null}
      </nav>
      <div className="admin-content">
        <Outlet />
      </div>
    </div>
  )
}

/** Accueil du back-office : le tableau de bord (E11) si permis, sinon la première section permise. */
export function AdminHome() {
  const { status, user } = useAuth()
  const permissions = status === 'authenticated' && user !== null ? user.permissions : []
  if (permissions.includes(ORDERS_PERMISSION)) return <Navigate to="/admin/tableau-de-bord" replace />
  if (!permissions.includes(CATALOGUE_PERMISSION) && permissions.includes(MODERATION_PERMISSION)) {
    return <Navigate to="/admin/avis" replace />
  }
  return (
    <RequireCatalogueAccess>
      <Navigate to="/admin/jeux" replace />
    </RequireCatalogueAccess>
  )
}
