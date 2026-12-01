import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { toSupportedLanguage } from '../../i18n/config'
import { formatPrice } from '../catalogue/format'
import { CheckoutSteps } from './CheckoutSteps'
import { cancelOrder, fetchOrder, newIdempotencyKey, payOrder } from './orderApi'

/** Cartes de test du prestataire simulé (ADR-0008) : un clic les saisit. */
const TEST_CARDS = [
  { number: '4242 4242 4242 4242', key: 'ok', tone: 'status-payee' },
  { number: '4000 0000 0000 0002', key: 'refused', tone: 'status-annulee' },
  { number: '4000 0000 0000 9995', key: 'funds', tone: 'status-a-verifier' },
  { number: '4000 0000 0000 0119', key: 'timeout', tone: 'status-expiree' },
] as const

type Fields = { numeroCarte: string; expiration: string; cryptogramme: string }

/**
 * Écran E07 (tunnel 2/3) : paiement simulé (US-32, F-07). Bandeau « paiement fictif », compte à rebours de la
 * réservation (annoncé avec parcimonie : à 5 et 1 minute), erreurs par champ reliées aux champs, refus de la banque
 * en alerte. Les données de carte restent dans l'état du composant : jamais stockées, jamais journalisées.
 */
export function PaymentPage() {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const { reference = '' } = useParams()
  const navigate = useNavigate()
  const [order] = useRequest((signal) => fetchOrder(reference, { signal }), [reference])
  const [fields, setFields] = useState<Fields>({ numeroCarte: '', expiration: '', cryptogramme: '' })
  const [fieldErrors, setFieldErrors] = useState<Partial<Fields>>({})
  const [alert, setAlert] = useState('')
  const [pending, setPending] = useState(false)
  const [left, setLeft] = useState<number | null>(null)
  const [announce, setAnnounce] = useState('')
  const alertRef = useRef<HTMLDivElement>(null)

  const seconds = order.status === 'success' ? order.data.secondesRestantes : null
  useEffect(() => {
    if (seconds === null) return
    const end = Date.now() + seconds * 1000
    const tick = () => {
      const s = Math.max(0, Math.round((end - Date.now()) / 1000))
      setLeft(s)
      if (s === 300 || s === 60) setAnnounce(t('checkout.timerAnnounce', { count: s / 60 }))
    }
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [seconds, t])

  if (order.status === 'loading') return <p role="status">{t('checkout.loadingOrder')}</p>
  if (order.status === 'error') {
    return (
      <section>
        <h1>{t('checkout.payTitle')}</h1>
        <p role="alert">{t('checkout.orderNotFound')}</p>
        <Link to="/compte/cles">{t('checkout.myOrders')}</Link>
      </section>
    )
  }
  if (order.data.statut !== 'EN_ATTENTE_PAIEMENT') return <Navigate to={`/commande/${reference}/confirmation`} replace />

  const expired = left === 0

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setAlert('')
    setFieldErrors({})
    try {
      await payOrder(reference, fields, newIdempotencyKey())
      navigate(`/commande/${reference}/confirmation`)
    } catch (e) {
      setPending(false)
      if (e instanceof ApiError && e.body.erreurs) setFieldErrors(e.body.erreurs as Partial<Fields>)
      setAlert(e instanceof ApiError && e.body.message ? e.body.message : t('checkout.payError'))
      requestAnimationFrame(() => alertRef.current?.focus())
    }
  }

  async function cancel() {
    try {
      await cancelOrder(reference)
    } finally {
      navigate('/panier')
    }
  }

  const input = (name: keyof Fields, label: string, props: Record<string, string>, hint?: string) => (
    <div className="field">
      <label htmlFor={`card-${name}`}>{label}</label>
      {hint ? (
        <p className="field-hint" id={`card-${name}-hint`}>
          {hint}
        </p>
      ) : null}
      <input
        id={`card-${name}`}
        name={name}
        value={fields[name]}
        onChange={(event) => setFields({ ...fields, [name]: event.target.value })}
        aria-invalid={fieldErrors[name] ? true : undefined}
        aria-describedby={[hint ? `card-${name}-hint` : '', fieldErrors[name] ? `card-${name}-error` : ''].filter(Boolean).join(' ') || undefined}
        {...props}
      />
      {fieldErrors[name] ? (
        <p className="field-error" id={`card-${name}-error`}>
          {fieldErrors[name]}
        </p>
      ) : null}
    </div>
  )

  return (
    <section aria-labelledby="pay-title">
      <p className="banner-fake">{t('checkout.fakeBanner')}</p>
      <CheckoutSteps current={2} />
      <h1 id="pay-title">{t('checkout.payTitle')}</h1>
      <p className="visually-hidden" role="status">
        {announce}
      </p>
      {left !== null ? (
        <p className="timer">
          <span className="timer-clock" aria-hidden="true">
            {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
          </span>
          <span>{expired ? t('checkout.expired') : t('checkout.timerText')}</span>
        </p>
      ) : null}
      {alert ? (
        <div className="alert alert-danger" role="alert" tabIndex={-1} ref={alertRef}>
          <strong>{alert}</strong>
        </div>
      ) : null}
      <div className="two-col">
        <form className="card" onSubmit={(event) => void submit(event)} noValidate aria-labelledby="card-title">
          <h2 id="card-title">{t('checkout.cardTitle')}</h2>
          {input('numeroCarte', t('checkout.cardNumber'), { autoComplete: 'cc-number', inputMode: 'numeric', className: 'mono' }, t('checkout.cardNumberHint'))}
          <div className="form-pair">
            {input('expiration', t('checkout.cardExpiry'), { autoComplete: 'cc-exp', inputMode: 'numeric', placeholder: 'MM/AA' })}
            {input('cryptogramme', t('checkout.cardCvc'), { autoComplete: 'cc-csc', inputMode: 'numeric' })}
          </div>
          <button type="submit" className="btn btn-block" disabled={pending || expired}>
            {pending ? t('checkout.paying') : t('checkout.pay', { total: formatPrice(order.data.total, language) })}
          </button>
          <p>
            <button type="button" className="link-button" onClick={() => void cancel()}>
              {t('checkout.cancel')}
            </button>
          </p>
        </form>
        <aside className="summary" aria-labelledby="test-cards">
          <h2 id="test-cards">{t('checkout.testCards')}</h2>
          <div className="test-cards">
            {TEST_CARDS.map((card) => (
              <button key={card.number} type="button" onClick={() => setFields({ numeroCarte: card.number, expiration: '12/30', cryptogramme: '123' })}>
                <span className="mono">{card.number}</span>
                <span className={`status-badge ${card.tone}`}>{t(`checkout.card.${card.key}`)}</span>
              </button>
            ))}
          </div>
          <p className="hint">{t('checkout.testCardsHint')}</p>
        </aside>
      </div>
    </section>
  )
}
