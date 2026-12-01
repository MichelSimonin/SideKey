import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { fetchGames } from '../features/catalogue/catalogueApi'
import { DEFAULT_FILTERS } from '../features/catalogue/filtersUrl'
import { GameCard } from '../features/catalogue/GameCard'
import type { Sort } from '../features/catalogue/types'
import { useRequest } from '../hooks/useRequest'
import { toSupportedLanguage } from '../i18n/config'

const PLATFORMS = [
  { code: 'STEAM', key: 'steam' },
  { code: 'PSN', key: 'psn' },
  { code: 'XBOX', key: 'xbox' },
  { code: 'ESHOP', key: 'eshop' },
] as const

/**
 * Écran E01 (maquette C-02) : accroche et recherche, accès par plateforme, réassurance (clé immédiate, jamais vendue
 * deux fois, données en Europe), puis deux sélections tirées du catalogue. Aucune donnée inventée : les sélections
 * sont des tris que l'API propose déjà (nouveauté, note).
 */
export function HomePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const q = query.trim()
    navigate(q === '' ? '/catalogue' : `/catalogue?q=${encodeURIComponent(q)}`)
  }

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div>
          <p className="eyebrow">{t('home.eyebrow')}</p>
          <h1 id="hero-title">
            {t('home.titleStart')} <em>{t('home.titleEmphasis')}</em> {t('home.titleEnd')}
          </h1>
          <p className="lead">{t('home.subtitle')}</p>
          <form className="hero-search" role="search" onSubmit={search}>
            <label htmlFor="recherche-accueil" className="visually-hidden">
              {t('home.searchLabel')}
            </label>
            <input id="recherche-accueil" type="search" maxLength={100} placeholder={t('home.searchPlaceholder')} value={query} onChange={(event) => setQuery(event.target.value)} />
            <button type="submit" className="btn">
              {t('home.searchSubmit')}
            </button>
          </form>
          <ul className="chips" aria-label={t('home.platforms')}>
            {PLATFORMS.map((p) => (
              <li key={p.code}>
                <Link to={`/catalogue?plateforme=${p.code}`}>{t(`home.platform.${p.key}`)}</Link>
              </li>
            ))}
          </ul>
        </div>
        <div className="ticket" aria-hidden="true">
          <div className="ticket-top">
            <div>
              <div className="ticket-label">{t('home.ticket.label')}</div>
              <div className="ticket-game">{t('home.ticket.game')}</div>
              <div className="ticket-label">PC · Steam</div>
            </div>
            <span className="ticket-stamp">{t('home.ticket.unique')}</span>
          </div>
          <div className="ticket-key">AX7Q2-K9MPT-4RW8D</div>
          <div className="ticket-foot">
            <span>{t('home.ticket.held')} · 14:59</span>
            <span className="mono">#3F9A2C1E</span>
          </div>
        </div>
      </section>

      <ul className="assure">
        {(['instant', 'unique', 'europe'] as const).map((k) => (
          <li key={k}>
            <h2>{t(`home.assure.${k}.title`)}</h2>
            <p>{t(`home.assure.${k}.text`)}</p>
          </li>
        ))}
      </ul>

      <Selection id="nouveautes" title={t('home.newest')} sort="nouveaute" />
      <Selection id="mieux-notes" title={t('home.topRated')} sort="note" />
    </>
  )
}

function Selection({ id, title, sort }: { id: string; title: string; sort: Sort }) {
  const { t, i18n } = useTranslation()
  const language = toSupportedLanguage(i18n.resolvedLanguage)
  const [games] = useRequest((signal) => fetchGames({ ...DEFAULT_FILTERS, tri: sort }, { signal }), [sort, language])

  return (
    <section className="home-section" aria-labelledby={id}>
      <div className="section-head">
        <h2 id={id}>{title}</h2>
        <Link to={`/catalogue?tri=${sort}`}>{t('home.cta')}</Link>
      </div>
      {games.status === 'loading' ? <p role="status">{t('catalogue.loading')}</p> : null}
      {games.status === 'error' ? <p role="alert">{t('catalogue.error')}</p> : null}
      {games.status === 'success' ? (
        <ul className="game-grid">
          {(games.data.jeux ?? []).slice(0, 4).map((game) => (
            <GameCard key={game.slug} game={game} />
          ))}
        </ul>
      ) : null}
    </section>
  )
}
