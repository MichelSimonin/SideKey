import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { fetchModeration, publishReview, refuseReview, REVIEW_STATUSES, type ModeratedReview, type ReviewStatus } from '../avis/reviewApi'
import { Stars } from '../avis/Stars'
import { formatDateTime } from './orderFormat'

/**
 * Écran E15 : modération des avis (US-42). File par statut, plus anciens d'abord ; publier, ou refuser / masquer avec un
 * motif obligatoire. Le commentaire est affiché échappé : un HTML éventuel apparaît en texte, jamais interprété.
 */
export function ModerationPage() {
  const { t } = useTranslation()
  const [statut, setStatut] = useState<ReviewStatus>('EN_ATTENTE')
  const [page, setPage] = useState(1)
  const [version, setVersion] = useState(0)
  const [list, retry] = useRequest((signal) => fetchModeration(statut, page, { signal }), [statut, page, version])

  return (
    <section aria-labelledby="moderation-title">
      <h1 id="moderation-title">{t('admin.moderation.title')}</h1>
      <p className="muted">{t('admin.moderation.lead')}</p>
      <div className="subtabs" role="group" aria-label={t('admin.moderation.filter')}>
        {REVIEW_STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            className="btn btn-secondary btn-small"
            aria-pressed={statut === s}
            onClick={() => {
              setStatut(s)
              setPage(1)
            }}
          >
            {t(`reviews.status.${s}`)}
            {list.status === 'success' ? ` (${list.data.compteurs[s] ?? 0})` : ''}
          </button>
        ))}
      </div>
      {list.status === 'loading' ? <p role="status">{t('admin.moderation.loading')}</p> : null}
      {list.status === 'error' ? (
        <div className="alert alert-danger" role="alert">
          <strong>{t('admin.moderation.error')}</strong>
          <button type="button" className="link-button" onClick={retry}>
            {t('catalogue.retry')}
          </button>
        </div>
      ) : null}
      {list.status === 'success' ? (
        <>
          {list.data.avis.length === 0 ? <p className="muted">{t('admin.moderation.empty')}</p> : null}
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {list.data.avis.map((r) => (
              <li key={r.id}>
                <ReviewCard review={r} onDone={() => setVersion((v) => v + 1)} />
              </li>
            ))}
          </ul>
          {list.data.nombrePages > 1 ? (
            <nav aria-label={t('reviews.pages')} className="row-actions">
              <button type="button" className="btn btn-secondary btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {t('reviews.previous')}
              </button>
              <span>{t('reviews.page', { page, total: list.data.nombrePages })}</span>
              <button type="button" className="btn btn-secondary btn-small" disabled={page >= list.data.nombrePages} onClick={() => setPage(page + 1)}>
                {t('reviews.next')}
              </button>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

function ReviewCard({ review, onDone }: { review: ModeratedReview; onDone: () => void }) {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const [refusing, setRefusing] = useState(false)
  const [motif, setMotif] = useState('')
  const [error, setError] = useState('')
  const titleId = `review-${review.id}`
  const motifId = `motif-${review.id}`

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
      onDone()
    } catch (e) {
      setError(e instanceof ApiError && e.body.message ? e.body.message : t('admin.moderation.actionError'))
    }
  }

  function refuse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (motif.trim() === '') {
      setError(t('admin.moderation.motifRequired'))
      return
    }
    void run(() => refuseReview(review.id, motif.trim()))
  }

  return (
    <article className="review-card" aria-labelledby={titleId}>
      <h2 id={titleId} style={{ fontSize: '1rem', margin: 0 }}>
        <Link to={`/jeux/${review.jeu.slug}`}>{review.jeu.titre}</Link> <Stars note={review.note} />
      </h2>
      <p className="hint" style={{ margin: 0 }}>
        {t('admin.moderation.meta', { author: review.auteur, date: formatDateTime(review.modifieLe ?? review.creeLe, language), lang: review.langue.toUpperCase() })}
      </p>
      <p className="review-text" lang={review.langue}>
        {review.commentaire}
      </p>
      {review.motifRefus ? <p className="hint">{t('reviews.reason', { reason: review.motifRefus })}</p> : null}
      <div className="review-actions row-actions">
        {review.statut !== 'PUBLIE' ? (
          <button type="button" className="btn btn-ok btn-small" onClick={() => void run(() => publishReview(review.id))}>
            {t('admin.moderation.publish')}
            <span className="visually-hidden"> {t('admin.moderation.reviewOf', { author: review.auteur, game: review.jeu.titre })}</span>
          </button>
        ) : null}
        {review.statut !== 'REFUSE' && !refusing ? (
          <button type="button" className="btn btn-danger-outline btn-small" onClick={() => setRefusing(true)}>
            {review.statut === 'PUBLIE' ? t('admin.moderation.hide') : t('admin.moderation.refuse')}
            <span className="visually-hidden"> {t('admin.moderation.reviewOf', { author: review.auteur, game: review.jeu.titre })}</span>
          </button>
        ) : null}
      </div>
      {refusing ? (
        <form className="inline-form" onSubmit={refuse} noValidate>
          <div className="field" style={{ flex: 1, minWidth: '14rem' }}>
            <label htmlFor={motifId}>{t('admin.moderation.motif')}</label>
            <input id={motifId} maxLength={255} value={motif} onChange={(event) => setMotif(event.target.value)} aria-describedby={error ? `${motifId}-error` : undefined} aria-invalid={error ? true : undefined} />
          </div>
          <button type="submit" className="btn btn-danger btn-small">
            {t('admin.moderation.confirmRefuse')}
          </button>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setRefusing(false)}>
            {t('admin.moderation.cancel')}
          </button>
        </form>
      ) : null}
      {error ? (
        <p id={`${motifId}-error`} role="alert" className="field-error" style={{ margin: 0 }}>
          {error}
        </p>
      ) : null}
    </article>
  )
}
