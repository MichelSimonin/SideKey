import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RequirePermission } from './RequirePermission'
import { AUDIT_PERMISSION, CATALOGUE_PERMISSION, MODERATION_PERMISSION, ORDERS_PERMISSION } from './types'

/** Garde des sections du catalogue (F-09) : voir RequirePermission. */
export function RequireCatalogueAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={CATALOGUE_PERMISSION} denied={t('admin.access.denied')}>
      {children}
    </RequirePermission>
  )
}

/** Garde du back-office des commandes (F-10). */
export function RequireOrdersAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={ORDERS_PERMISSION} denied={t('admin.access.deniedOrders')}>
      {children}
    </RequirePermission>
  )
}

/** Garde du journal d'audit et de la gestion des comptes (US-55, US-57) : ADMIN seul. */
export function RequireAuditAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={AUDIT_PERMISSION} denied={t('admin.access.deniedAudit')}>
      {children}
    </RequirePermission>
  )
}

/** Garde de la modération des avis (US-42) : MODERATEUR et ADMIN. */
export function RequireModerationAccess({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <RequirePermission permission={MODERATION_PERMISSION} denied={t('admin.access.deniedModeration')}>
      {children}
    </RequirePermission>
  )
}
