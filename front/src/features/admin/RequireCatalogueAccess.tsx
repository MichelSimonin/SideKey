import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { RequirePermission } from './RequirePermission'
import { CATALOGUE_PERMISSION, ORDERS_PERMISSION } from './types'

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
