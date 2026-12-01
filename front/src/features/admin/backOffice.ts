import { AUDIT_PERMISSION, CATALOGUE_PERMISSION, MODERATION_PERMISSION, ORDERS_PERMISSION } from './types'

/** Permissions qui ouvrent au moins une section du back-office (lien « Administration » de l'en-tête). */
export const BACK_OFFICE_PERMISSIONS = [CATALOGUE_PERMISSION, ORDERS_PERMISSION, MODERATION_PERMISSION, AUDIT_PERMISSION]

/** Masque ou montre l'accès au back-office : jamais une autorisation (l'API vérifie permission et A2F à chaque appel). */
export function hasBackOffice(permissions: readonly string[] | undefined): boolean {
  return BACK_OFFICE_PERMISSIONS.some((permission) => permissions?.includes(permission) === true)
}
