import { useTranslation } from 'react-i18next'
import type { OrderStatus } from './types'

/** Statut d'une commande en toutes lettres (la couleur n'est jamais la seule information, RGAA 3.1). */
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation()
  return <span className={`status-badge status-${status.toLowerCase().replaceAll('_', '-')}`}>{t(`admin.orders.statuses.${status}`)}</span>
}
