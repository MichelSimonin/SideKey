import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'

/**
 * Garde des écrans du compte et du tunnel : un visiteur est envoyé vers la connexion, puis ramené à la page demandée.
 * Elle ne fait que masquer l'écran : l'API exige de toute façon le jeton à chaque appel.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { status } = useAuth()
  const { pathname } = useLocation()

  if (status === 'loading') return <p role="status">{t('auth.loading')}</p>
  if (status !== 'authenticated') return <Navigate to="/connexion" replace state={{ from: pathname }} />
  return <>{children}</>
}
