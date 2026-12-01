import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { useAuth } from '../auth/useAuth'
import { formatDate } from '../catalogue/format'
import { deleteReview, fetchMyReview, fetchReviews, saveReview, type MyReview } from './reviewApi'
import { Stars } from './Stars'

/**
 * Avis d'un jeu sur la fiche E03 (US-04, US-40, US-41) : avis publiés, puis le formulaire du client qui a acheté le jeu.
 * Les commentaires sortent échappés par React (aucun HTML interprété).
 */
export function ReviewsSection({ slug }: { slug: string }) {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { status, user } = useAuth()
  const [page, setPage] = useState(1)
  const [reviews] = useRequest((signal) => fetchReviews(slug, page, { signal }), [slug, page])
  const canReview = status === 'authenticated' && user !== null && user.permissions.includes('deposer_avis')
  const { hash } = useLocation()
  const ref = useRef<HTMLElement>(null)

  // Arrivée depuis « Donner un avis » (E09) : la section est amenée à l'écran.
  useEffect(() => {
    if (hash === '#avis') ref.current?.scrollIntoView?.({ block: 'start' })
  }, [hash])

  return (
    <section ref={ref} aria-labelledby="reviews-title" id="avis" className="stack">
      <h2 id="reviews-title">{t('reviews.title')}</h2>
      {canReview ? <MyReviewForm slug={slug} /> : null}
      {reviews.status === 'loading' ? <p role="status">{t('reviews.loading')}</p> : null}
      {reviews.status === 'error' ? <p role="alert">{t('reviews.error')}</p> : null}
      {reviews.status === 'success' ? (
        <>
          {(reviews.data.avis ?? []).length === 0 ? <p className="muted">{t('reviews.none')}</p> : null}
          <ul className="stack" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {(reviews.data.avis ?? []).map((r) => (
              <li key={r.id} className="review-card">
                <p style={{ margin: 0 }}>
                  <Stars note={r.note} /> <strong>{r.auteur}</strong>{' '}
                  <span className="hint">
                    · {formatDate(r.creeLe.slice(0, 10), language)}
                    {r.langue !== language ? ` · ${r.langue.toUpperCase()}` : ''}
                  </span>
                </p>
                <p className="review-text" lang={r.langue}>
                  {r.commentaire}
                </p>
              </li>
            ))}
          </ul>
          {(reviews.data.nombrePages ?? 1) > 1 ? (
            <nav aria-label={t('reviews.pages')} className="row-actions">
              <button type="button" className="btn btn-secondary btn-small" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                {t('reviews.previous')}
              </button>
              <span>{t('reviews.page', { page, total: reviews.data.nombrePages })}</span>
              <button type="button" className="btn btn-secondary btn-small" disabled={page >= reviews.data.nombrePages} onClick={() => setPage(page + 1)}>
                {t('reviews.next')}
              </button>
            </nav>
          ) : null}
        </>
      ) : null}
    </section>
  )
}

function MyReviewForm({ slug }: { slug: string }) {
  const { t } = useTranslation()
  const [mine, retry] = useRequest((signal) => fetchMyReview(slug, { signal }), [slug])

  if (mine.status === 'loading') return null
  if (mine.status === 'error') {
    return (
      <p role="alert">
        {t('reviews.myError')}{' '}
        <button type="button" className="link-button" onClick={retry}>
          {t('catalogue.retry')}
        </button>
      </p>
    )
  }
  if (!mine.data.peutDonnerAvis && mine.data.avis === null) {
    return <p className="hint">{t('reviews.purchaseRequired')}</p>
  }
  return <ReviewEditor slug={slug} initial={mine.data.avis} onDeleted={retry} />
}

function ReviewEditor({ slug, initial, onDeleted }: { slug: string; initial: MyReview | null; onDeleted: () => void }) {
  const { t } = useTranslation()
  const [review, setReview] = useState<MyReview | null>(initial)
  const [note, setNote] = useState(initial?.note ?? 0)
  const [text, setText] = useState(initial?.commentaire ?? '')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const length = text.trim().length

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const local: Record<string, string> = {}
    if (note < 1) local.note = t('reviews.noteRequired')
    if (length < 10 || length > 1000) local.commentaire = t('reviews.lengthError')
    setErrors(local)
    setMessage('')
    if (Object.keys(local).length > 0) return
    setPending(true)
    try {
      const saved = await saveReview(slug, { note, commentaire: text.trim() })
      setReview(saved.avis)
      setMessage(t('reviews.sent'))
    } catch (e) {
      if (e instanceof ApiError && e.body.erreurs) setErrors(e.body.erreurs)
      setMessage(e instanceof ApiError && e.body.message ? e.body.message : t('reviews.saveError'))
    } finally {
      setPending(false)
    }
  }

  async function remove() {
    setMessage('')
    try {
      await deleteReview(slug)
      onDeleted()
    } catch (e) {
      setMessage(e instanceof ApiError && e.body.message ? e.body.message : t('reviews.saveError'))
    }
  }

  return (
    <form className="card stack" onSubmit={(event) => void submit(event)} noValidate aria-labelledby="my-review-title">
      <h3 id="my-review-title">{review === null ? t('reviews.give') : t('reviews.mine')}</h3>
      {review !== null ? (
        <p style={{ margin: 0 }}>
          <span className={review.statut === 'PUBLIE' ? 'status-badge status-ok' : review.statut === 'REFUSE' ? 'status-badge status-annulee' : 'status-badge status-a-verifier'}>
            {t(`reviews.status.${review.statut}`)}
          </span>
          {review.statut === 'REFUSE' && review.motifRefus ? <span className="hint"> {t('reviews.reason', { reason: review.motifRefus })}</span> : null}
        </p>
      ) : null}
      <fieldset className="field" aria-describedby={errors.note ? 'review-note-error' : undefined}>
        <legend>{t('reviews.note')}</legend>
        <div className="row-actions">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n}>
              <input type="radio" name="note" value={n} checked={note === n} onChange={() => setNote(n)} /> {t('reviews.stars', { note: n })}
            </label>
          ))}
        </div>
        {errors.note ? (
          <p id="review-note-error" className="field-error">
            {errors.note}
          </p>
        ) : null}
      </fieldset>
      <div className="field">
        <label htmlFor="review-text">{t('reviews.comment')}</label>
        <textarea
          id="review-text"
          rows={4}
          maxLength={1000}
          value={text}
          aria-invalid={errors.commentaire ? true : undefined}
          aria-describedby={`review-text-hint${errors.commentaire ? ' review-text-error' : ''}`}
          onChange={(event) => setText(event.target.value)}
        />
        <p id="review-text-hint" className="field-hint">
          {t('reviews.counter', { count: length })}
        </p>
        {errors.commentaire ? (
          <p id="review-text-error" className="field-error">
            {errors.commentaire}
          </p>
        ) : null}
      </div>
      <p className="hint" style={{ margin: 0 }}>
        {t('reviews.moderationNotice')}
      </p>
      <div className="row-actions">
        <button type="submit" className="btn" disabled={pending}>
          {review === null ? t('reviews.submit') : t('reviews.update')}
        </button>
        {review !== null ? (
          <button type="button" className="btn btn-danger-outline" onClick={() => void remove()}>
            {t('reviews.delete')}
          </button>
        ) : null}
      </div>
      <p role="status" style={{ margin: 0 }}>
        {message}
      </p>
    </form>
  )
}
