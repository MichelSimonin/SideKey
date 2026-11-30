import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../auth/useAuth'

/**
 * Garde d'une section du back-office. Elle MASQUE l'interface à qui n'y a pas droit ; elle n'autorise rien : chaque route de
 * l'API vérifie elle-même la permission et le second facteur (403 sinon). Contourner ce composant n'ouvre donc aucune donnée.
 * `denied` : le message propre à la section (« … gérer le catalogue », « … consulter les commandes »).
 */
export function RequirePermission({ permission, denied, children }: { permission: string; denied: string; children: ReactNode }) {
  const { t } = useTranslation()
  const { status, user } = useAuth()

  if (status === 'loading') {
    return <p role="status">{t('admin.access.checking')}</p>
  }
  if (status === 'anonymous') {
    return <Navigate to="/connexion" replace />
  }
  if (user === null || !user.permissions.includes(permission)) {
    return (
      <div role="alert" className="error-summary">
        <h1>{t('admin.access.deniedTitle')}</h1>
        <p>{denied}</p>
      </div>
    )
  }
  return <>{children}</>
}
