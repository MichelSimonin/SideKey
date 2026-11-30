/** Date et heure d'un instant ISO 8601 renvoyé par l'API, dans le fuseau du navigateur. Affichage seulement. */
export function formatDateTime(iso: string, language: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

/** Ancienneté d'un compte au moment de la commande, en heures entières (critère « compte de moins de 24 h » de RG-14). */
export function accountAgeHours(accountCreatedAt: string, orderCreatedAt: string): number | null {
  const ms = new Date(orderCreatedAt).getTime() - new Date(accountCreatedAt).getTime()
  return Number.isFinite(ms) ? Math.max(0, Math.floor(ms / 3_600_000)) : null
}

/** Les 8 premiers caractères suffisent à reconnaître une commande ; la recherche de l'API accepte ce début de référence. */
export function shortReference(reference: string): string {
  return reference.slice(0, 8).toUpperCase()
}
