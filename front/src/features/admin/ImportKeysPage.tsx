import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError } from '../../api/client'
import { useRequest } from '../../hooks/useRequest'
import { fetchAdminGame, fetchAdminGames, importKeys } from './adminApi'
import type { ImportReport } from './types'

/** 1 Mo : au-delà, l'API refuse (1 000 clés au plus). Le contrôle côté navigateur évite un envoi inutile. */
const MAX_BYTES = 1024 * 1024

/**
 * Écran E13 : import de clés (US-52, F-08). Choix du jeu puis de l'offre, dépôt du CSV par le bouton « Parcourir »
 * (utilisable au clavier), puis rapport : acceptées, doublons, erreurs, et lignes refusées désignées par leur numéro.
 * Aucune clé n'est jamais affichée : l'écran ne lit pas le fichier, l'API le chiffre ligne à ligne.
 */
export function ImportKeysPage() {
  const { t } = useTranslation()
  const [q, setQ] = useState('')
  const [search, setSearch] = useState('')
  const [gameId, setGameId] = useState('')
  const [offerId, setOfferId] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [report, setReport] = useState<ImportReport | null>(null)
  const reportRef = useRef<HTMLHeadingElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)

  const [games] = useRequest((signal) => fetchAdminGames({ q: search, statut: 'actifs', page: 1 }, { signal }), [search])
  const [game] = useRequest((signal) => (gameId === '' ? Promise.resolve(null) : fetchAdminGame(gameId, { signal })), [gameId])

  function fail(message: string) {
    setError(message)
    requestAnimationFrame(() => alertRef.current?.focus())
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setReport(null)
    if (offerId === '') return fail(t('admin.import.needOffer'))
    if (file === null) return fail(t('admin.import.needFile'))
    if (file.size > MAX_BYTES) return fail(t('admin.import.tooBig'))
    setPending(true)
    setError('')
    try {
      setReport(await importKeys(offerId, file))
      requestAnimationFrame(() => reportRef.current?.focus())
    } catch (e) {
      fail(e instanceof ApiError && e.body.message ? e.body.message : t('admin.import.error'))
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="import-title">
      <h1 id="import-title">{t('admin.import.title')}</h1>
      <p className="muted">{t('admin.import.lead')}</p>
      {error ? (
        <div className="alert alert-danger" role="alert" tabIndex={-1} ref={alertRef}>
          <strong>{error}</strong>
        </div>
      ) : null}
      <form className="card" style={{ maxWidth: '48rem' }} onSubmit={(event) => void submit(event)} noValidate>
        <div className="inline-form">
          <div className="field">
            <label htmlFor="import-q">{t('admin.import.searchGame')}</label>
            <input id="import-q" type="search" value={q} maxLength={100} onChange={(event) => setQ(event.target.value)} />
          </div>
          <button type="button" className="btn btn-secondary" onClick={() => setSearch(q)}>
            {t('admin.import.searchSubmit')}
          </button>
        </div>
        <div className="form-pair">
          <div className="field">
            <label htmlFor="import-game">{t('admin.import.game')}</label>
            <select
              id="import-game"
              value={gameId}
              onChange={(event) => {
                setGameId(event.target.value)
                setOfferId('')
              }}
            >
              <option value="">{t('admin.import.chooseGame')}</option>
              {games.status === 'success' ? games.data.jeux.map((g) => <option key={g.id} value={g.id}>{g.titre}</option>) : null}
            </select>
          </div>
          <div className="field">
            <label htmlFor="import-offer">{t('admin.import.offer')}</label>
            <select id="import-offer" value={offerId} disabled={game.status !== 'success' || game.data === null} onChange={(event) => setOfferId(event.target.value)}>
              <option value="">{t('admin.import.chooseOffer')}</option>
              {game.status === 'success' && game.data !== null
                ? game.data.offres.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.plateforme.libelle} · {t('admin.import.inStock', { count: o.stock })}
                    </option>
                  ))
                : null}
            </select>
          </div>
        </div>
        <div className="field">
          <span className="label" id="import-file-label" style={{ fontWeight: 600, fontSize: '0.92rem' }}>
            {t('admin.import.file')}
          </span>
          <div className="drop-zone">
            <p style={{ margin: 0 }}>{t('admin.import.fileHint')}</p>
            <label className="btn btn-secondary btn-small" htmlFor="import-file">
              {t('admin.import.browse')}
            </label>
            <input id="import-file" type="file" accept=".csv,text/csv" className="visually-hidden" aria-labelledby="import-file-label" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            <p className="hint mono" aria-live="polite" style={{ margin: 0 }}>
              {file ? file.name : t('admin.import.noFile')}
            </p>
          </div>
        </div>
        <button type="submit" className="btn" disabled={pending}>
          {pending ? t('admin.import.sending') : t('admin.import.submit')}
        </button>
      </form>

      {report ? (
        <section aria-labelledby="report-title" className="stack" style={{ marginTop: '1.75rem', maxWidth: '48rem' }}>
          <h2 id="report-title" ref={reportRef} tabIndex={-1}>
            {t('admin.import.report')}
          </h2>
          <ul className="kpis">
            <li className="kpi">
              <span className="kpi-label">{t('admin.import.accepted')}</span>
              <span className="kpi-value stock-ok">{report.acceptees}</span>
            </li>
            <li className="kpi">
              <span className="kpi-label">{t('admin.import.duplicates')}</span>
              <span className="kpi-value stock-low">{report.doublons}</span>
            </li>
            <li className="kpi">
              <span className="kpi-label">{t('admin.import.errors')}</span>
              <span className="kpi-value stock-out">{report.erreurs}</span>
            </li>
          </ul>
          {report.refus.length > 0 ? (
            <div className="table-wrap">
              <table className="admin-table">
                <caption>{t('admin.import.rejected')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('admin.import.line')}</th>
                    <th scope="col">{t('admin.import.reason')}</th>
                  </tr>
                </thead>
                <tbody>
                  {report.refus.map((r) => (
                    <tr key={`${r.ligne}-${r.motif}`}>
                      <td className="mono">{r.ligne}</td>
                      <td>{t(`admin.import.motif.${r.motif}`)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}
          <p className="hint">{t('admin.import.privacy')}</p>
        </section>
      ) : null}
    </section>
  )
}
