import { useTranslation } from 'react-i18next'

/** Note sur 5 : étoiles décoratives, valeur lue en texte par les lecteurs d'écran (RGAA 1.2). */
export function Stars({ note }: { note: number }) {
  const { t } = useTranslation()
  return (
    <span className="stars">
      <span aria-hidden="true">{'★'.repeat(note) + '☆'.repeat(5 - note)}</span>
      <span className="visually-hidden">{t('reviews.stars', { note })}</span>
    </span>
  )
}
