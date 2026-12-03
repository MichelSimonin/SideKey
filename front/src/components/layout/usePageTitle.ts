import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation } from 'react-router-dom'

const SITE = 'SideKey'

/**
 * Titre de l'onglet = titre de niveau 1 de l'écran, suivi du nom du site (RGAA 8.5, WCAG 2.4.2). Sans cela, tous les écrans
 * s'appelaient « SideKey » : un lecteur d'écran n'annonce rien d'utile au changement de page et l'historique du navigateur est illisible.
 * Le titre suit le contenu : un jeu dont le nom arrive après le chargement, ou un changement de langue, mettent l'onglet à jour.
 */
export function usePageTitle(): void {
  const { pathname } = useLocation()
  const { i18n } = useTranslation()

  useEffect(() => {
    const main = document.getElementById('contenu')
    if (main === null) return undefined
    const update = () => {
      const titre = main.querySelector('h1')?.textContent?.trim()
      document.title = titre ? `${titre} — ${SITE}` : SITE
    }
    update()
    const observer = new MutationObserver(update)
    observer.observe(main, { childList: true, subtree: true, characterData: true })
    return () => observer.disconnect()
  }, [pathname, i18n.resolvedLanguage])
}
