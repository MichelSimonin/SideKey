import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { ApiError } from '../../api/client'
import type { EnrolmentPayload, UserLanguage } from '../../api/types'
import { useAuth } from '../auth/useAuth'
import { AccountTabs } from './AccountTabs'
import { activateClientA2f, deactivateClientA2f, deleteAccount, exportData, fetchMe, startClientA2f, updateProfile } from './accountApi'

type Feedback = { kind: 'ok' | 'error'; text: string; fields?: Record<string, string> } | null

const message = (e: unknown, fallback: string) => (e instanceof ApiError && e.body.message ? e.body.message : fallback)
const fields = (e: unknown) => (e instanceof ApiError ? e.body.erreurs : undefined)

/**
 * Écran E10 : profil, langue, sécurité et données personnelles (US-22, US-24, US-25 ; P-05, P-06).
 * Les actions sensibles demandent le mot de passe actuel (changer d'e-mail, supprimer le compte) ou le mot de passe et
 * un code (retirer l'A2F). Le secret d'enrôlement et les codes de secours ne vivent que dans l'état du composant.
 */
export function ProfilePage() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="profile-title">
      <h1 id="profile-title">{t('account.profileTitle')}</h1>
      <p className="muted">{t('account.profileLead')}</p>
      <AccountTabs />
      <div className="stack" style={{ maxWidth: '48rem' }}>
        <ProfileForm />
        <SecurityCard />
        <DataCard />
      </div>
    </section>
  )
}

function Message({ feedback }: { feedback: Feedback }) {
  if (feedback === null) return null
  return (
    <div className={feedback.kind === 'ok' ? 'alert alert-ok' : 'alert alert-danger'} role={feedback.kind === 'ok' ? 'status' : 'alert'}>
      <strong>{feedback.text}</strong>
    </div>
  )
}

function ProfileForm() {
  const { t, i18n } = useTranslation()
  const { user, updateUser } = useAuth()
  const [form, setForm] = useState({ prenom: user?.prenom ?? '', nom: user?.nom ?? '', email: user?.email ?? '', langue: (user?.langue ?? 'fr') as UserLanguage, motDePasseActuel: '' })
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [pending, setPending] = useState(false)
  const emailChanged = user !== null && form.email.trim().toLowerCase() !== user.email.toLowerCase()

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setFeedback(null)
    try {
      const updated = await updateProfile({
        prenom: form.prenom,
        nom: form.nom,
        email: form.email,
        langue: form.langue,
        ...(emailChanged ? { motDePasseActuel: form.motDePasseActuel } : {}),
      })
      updateUser(updated)
      void i18n.changeLanguage(updated.langue)
      setForm({ ...form, motDePasseActuel: '' })
      setFeedback({ kind: 'ok', text: t('account.saved') })
    } catch (e) {
      setFeedback({ kind: 'error', text: message(e, t('account.saveError')), fields: fields(e) })
    } finally {
      setPending(false)
    }
  }

  const error = (name: string) => feedback?.fields?.[name]
  const field = (name: 'prenom' | 'nom' | 'email' | 'motDePasseActuel', label: string, type: string, autoComplete: string, hint?: string) => (
    <div className="field">
      <label htmlFor={`profile-${name}`}>{label}</label>
      {hint ? (
        <p className="field-hint" id={`profile-${name}-hint`}>
          {hint}
        </p>
      ) : null}
      <input
        id={`profile-${name}`}
        type={type}
        autoComplete={autoComplete}
        value={form[name]}
        onChange={(event) => setForm({ ...form, [name]: event.target.value })}
        aria-invalid={error(name) ? true : undefined}
        aria-describedby={[hint ? `profile-${name}-hint` : '', error(name) ? `profile-${name}-error` : ''].filter(Boolean).join(' ') || undefined}
      />
      {error(name) ? (
        <p className="field-error" id={`profile-${name}-error`}>
          {error(name)}
        </p>
      ) : null}
    </div>
  )

  return (
    <form className="card" onSubmit={(event) => void submit(event)} noValidate aria-labelledby="profile-info">
      <h2 id="profile-info">{t('account.info')}</h2>
      <Message feedback={feedback} />
      <div className="form-pair">
        {field('prenom', t('account.firstName'), 'text', 'given-name')}
        {field('nom', t('account.lastName'), 'text', 'family-name')}
      </div>
      {field('email', t('account.email'), 'email', 'email')}
      {emailChanged ? field('motDePasseActuel', t('account.currentPassword'), 'password', 'current-password', t('account.currentPasswordHint')) : null}
      <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
        <legend style={{ fontWeight: 700 }}>{t('account.language')}</legend>
        <p className="field-hint">{t('account.languageHint')}</p>
        <div className="filter-actions">
          {(['fr', 'en'] as const).map((l) => (
            <label key={l} className="checkbox" lang={l} style={{ marginBottom: 0 }}>
              <input type="radio" name="langue" value={l} checked={form.langue === l} onChange={() => setForm({ ...form, langue: l })} />
              {l === 'fr' ? 'Français' : 'English'}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn" disabled={pending}>
        {t('account.save')}
      </button>
    </form>
  )
}

function SecurityCard() {
  const { t } = useTranslation()
  const { user, updateUser } = useAuth()
  const [step, setStep] = useState<'idle' | 'setup' | 'codes' | 'disabling'>('idle')
  const [enrolment, setEnrolment] = useState<EnrolmentPayload | null>(null)
  const [codes, setCodes] = useState<string[]>([])
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [pending, setPending] = useState(false)
  const active = user?.a2fActive === true
  const backOffice = (user?.roles ?? []).some((r) => r !== 'CLIENT')

  async function run(action: () => Promise<void>) {
    setPending(true)
    setFeedback(null)
    try {
      await action()
    } catch (e) {
      setFeedback({ kind: 'error', text: message(e, t('account.saveError')), fields: fields(e) })
    } finally {
      setPending(false)
    }
  }

  const start = () =>
    run(async () => {
      setEnrolment(await startClientA2f())
      setStep('setup')
    })

  const confirm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      setCodes(await activateClientA2f(code.trim()))
      setCode('')
      setEnrolment(null)
      setStep('codes')
    })
  }

  const finish = () =>
    run(async () => {
      updateUser(await fetchMe())
      setCodes([])
      setStep('idle')
    })

  const disable = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      await deactivateClientA2f(password, code.trim())
      updateUser(await fetchMe())
      setPassword('')
      setCode('')
      setStep('idle')
      setFeedback({ kind: 'ok', text: t('account.a2fOff') })
    })
  }

  return (
    <section className="card" aria-labelledby="security-title">
      <div className="order-head" style={{ margin: 0 }}>
        <h2 id="security-title">{t('account.security')}</h2>
        <span className={active ? 'status-badge status-ok' : 'status-badge'}>{active ? t('account.a2fActive') : t('account.a2fInactive')}</span>
      </div>
      <Message feedback={feedback} />
      {step === 'idle' && !active ? (
        <>
          <p className="muted">{t('account.a2fOptional')}</p>
          <button type="button" className="btn" disabled={pending} onClick={() => void start()}>
            {t('account.a2fEnable')}
          </button>
        </>
      ) : null}
      {step === 'setup' && enrolment !== null ? (
        <form onSubmit={confirm} noValidate className="stack">
          <ol className="a2f-steps">
            <li>{t('auth.a2f.step1')}</li>
            <li>{t('auth.a2f.step2')}</li>
            <li>{t('auth.a2f.step3')}</li>
          </ol>
          <div className="a2f-qr">
            <img src={enrolment.qrCode} alt={t('auth.a2f.qrAlt')} width={200} height={200} />
            <p>
              {t('auth.a2f.manual')}{' '}
              <code className="a2f-secret" aria-label={t('auth.a2f.secretLabel')}>
                {enrolment.secret.replace(/(.{4})/g, '$1 ').trim()}
              </code>
            </p>
          </div>
          <div className="field" style={{ maxWidth: '18rem' }}>
            <label htmlFor="a2f-first-code">{t('auth.a2f.codeLabel')}</label>
            <input id="a2f-first-code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(event) => setCode(event.target.value)} />
          </div>
          <div className="filter-actions">
            <button type="submit" className="btn" disabled={pending}>
              {t('auth.a2f.activate')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('idle')}>
              {t('account.cancel')}
            </button>
          </div>
        </form>
      ) : null}
      {step === 'codes' ? (
        <div className="stack">
          <p role="alert">{t('auth.a2f.codesWarning')}</p>
          <ol className="backup-codes">
            {codes.map((c) => (
              <li key={c}>
                <code>{c}</code>
              </li>
            ))}
          </ol>
          <button type="button" className="btn" onClick={() => void finish()}>
            {t('auth.a2f.codesDone')}
          </button>
        </div>
      ) : null}
      {step === 'idle' && active ? (
        <>
          <p className="muted">{backOffice ? t('account.a2fMandatory') : t('account.a2fOnText')}</p>
          {backOffice ? null : (
            <button type="button" className="btn btn-secondary" onClick={() => setStep('disabling')}>
              {t('account.a2fDisable')}
            </button>
          )}
        </>
      ) : null}
      {step === 'disabling' ? (
        <form onSubmit={disable} noValidate className="confirm" style={{ display: 'grid' }}>
          <p>{t('account.a2fDisableQuestion')}</p>
          <div className="form-pair">
            <div className="field">
              <label htmlFor="a2f-off-password">{t('account.password')}</label>
              <input id="a2f-off-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} aria-invalid={feedback?.fields?.motDePasse ? true : undefined} />
            </div>
            <div className="field">
              <label htmlFor="a2f-off-code">{t('auth.a2f.codeLabel')}</label>
              <input id="a2f-off-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => setCode(event.target.value)} />
            </div>
          </div>
          <div className="filter-actions">
            <button type="submit" className="btn btn-danger" disabled={pending}>
              {t('account.a2fDisable')}
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setStep('idle')}>
              {t('account.cancel')}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  )
}

function DataCard() {
  const { t } = useTranslation()
  const { logout } = useAuth()
  const navigate = useNavigate()
  const [exported, setExported] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [password, setPassword] = useState('')
  const [feedback, setFeedback] = useState<Feedback>(null)
  const passwordRef = useRef<HTMLInputElement>(null)

  async function doExport() {
    setFeedback(null)
    try {
      const json = JSON.stringify(await exportData(), null, 2)
      setExported(json)
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'sidekey-mes-donnees.json'
      link.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      setFeedback({ kind: 'error', text: message(e, t('account.saveError')) })
    }
  }

  async function doDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFeedback(null)
    try {
      await deleteAccount(password)
      // Accueil d'abord : sinon la garde de l'espace client renverrait vers la connexion dès la fin de session.
      navigate('/', { replace: true })
      setTimeout(() => void logout(), 0)
    } catch (e) {
      setFeedback({ kind: 'error', text: message(e, t('account.saveError')), fields: fields(e) })
      passwordRef.current?.focus()
    }
  }

  return (
    <section className="card stack" aria-labelledby="data-title">
      <h2 id="data-title">{t('account.data')}</h2>
      <p className="muted">{t('account.dataLead')}</p>
      <Message feedback={feedback} />
      <div>
        <button type="button" className="btn btn-secondary" onClick={() => void doExport()}>
          {t('account.export')}
        </button>
        <p className="hint">{t('account.exportHint')}</p>
        {exported ? (
          <details>
            <summary>{t('account.exportPreview')}</summary>
            <pre className="key-value" style={{ maxHeight: '14rem', overflow: 'auto', whiteSpace: 'pre' }}>
              {exported}
            </pre>
          </details>
        ) : null}
      </div>
      <div>
        <h3>{t('account.delete')}</h3>
        <p className="muted">{t('account.deleteLead')}</p>
        {deleting ? (
          <form className="confirm" style={{ display: 'grid' }} onSubmit={(event) => void doDelete(event)} noValidate>
            <div className="field">
              <label htmlFor="delete-password">{t('account.deletePassword')}</label>
              <input
                ref={passwordRef}
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                aria-invalid={feedback?.fields?.motDePasse ? true : undefined}
                aria-describedby={feedback?.fields?.motDePasse ? 'delete-password-error' : undefined}
              />
              {feedback?.fields?.motDePasse ? (
                <p className="field-error" id="delete-password-error">
                  {feedback.fields.motDePasse}
                </p>
              ) : null}
            </div>
            <div className="filter-actions">
              <button type="submit" className="btn btn-danger">
                {t('account.deleteConfirm')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setDeleting(false)}>
                {t('account.cancel')}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn-danger-outline" onClick={() => setDeleting(true)}>
            {t('account.delete')}
          </button>
        )}
      </div>
    </section>
  )
}
