import { useTranslation } from 'react-i18next'
import { SUPPORTED_LANGUAGES, toSupportedLanguage } from '../../i18n/config'

/**
 * Sélecteur FR / EN présent dans l'en-tête de chaque page (BX-05, BX-06). Le nom accessible commence par le texte visible
 * (« FR Français ») : WCAG 2.5.3, relevé par axe dans les tests de bout en bout.
 */
export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  const current = toSupportedLanguage(i18n.resolvedLanguage)

  return (
    <div role="group" aria-label={t('header.language.label')} className="language-switcher">
      {SUPPORTED_LANGUAGES.map((language) => (
        <button
          key={language}
          type="button"
          lang={language}
          aria-pressed={current === language}
          onClick={() => void i18n.changeLanguage(language)}
        >
          {language.toUpperCase()}
          <span className="visually-hidden"> {t(`header.language.${language}`)}</span>
        </button>
      ))}
    </div>
  )
}
