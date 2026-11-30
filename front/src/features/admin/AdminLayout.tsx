import { useTranslation } from 'react-i18next'
import { Navigate, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'
import { hasBackOffice } from './backOffice'
import { RequireCatalogueAccess } from './RequireCatalogueAccess'
import { CATALOGUE_PERMISSION, ORDERS_PERMISSION } from './types'

/**
 * Gabarit du back-office : titre, navigation entre les sections permises (aria-current sur la section active), contenu.
 * Chaque section a sa propre garde (catalogue : F-09, commandes : F-10) ; la navigation ne montre que les sections permises.
 */
export function AdminLayout() {
  const { t } = useTranslation()
  const { user } = useAuth()
  const permissions = user?.permissions ?? []

  if (!hasBackOffice(permissions)) {
    return <Outlet />   // la garde de la section demandée répond (connexion ou accès refusé)
  }

  return (
    <div className="admin">
      <p className="admin-title">{t('admin.title')}</p>
      <nav aria-label={t('admin.nav.label')} className="tabs">
        {permissions.includes(CATALOGUE_PERMISSION) ? (
          <>
            <NavLink to="/admin/jeux">{t('admin.nav.games')}</NavLink>
            <NavLink to="/admin/editeurs">{t('admin.nav.publishers')}</NavLink>
            <NavLink to="/admin/plateformes">{t('admin.nav.platforms')}</NavLink>
          </>
        ) : null}
        {permissions.includes(ORDERS_PERMISSION) ? <NavLink to="/admin/commandes">{t('admin.nav.orders')}</NavLink> : null}
      </nav>
      <Outlet />
    </div>
  )
}

/** Accueil du back-office : première section permise. */
export function AdminHome() {
  const { status, user } = useAuth()
  if (status === 'authenticated' && user !== null && !user.permissions.includes(CATALOGUE_PERMISSION) && user.permissions.includes(ORDERS_PERMISSION)) {
    return <Navigate to="/admin/commandes" replace />
  }
  return (
    <RequireCatalogueAccess>
      <Navigate to="/admin/jeux" replace />
    </RequireCatalogueAccess>
  )
}
