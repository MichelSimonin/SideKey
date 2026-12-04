import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { connecter, FICHIER_SESSION_GESTIONNAIRE, FICHIER_RAPPORT_RGAA, JEU, type Langue } from './outils'

/**
 * Audit RGAA des écrans principaux (L-01), au-delà du parcours d'achat que achat.spec.ts audite déjà : catalogue, connexion,
 * inscription, panier vide, espace client et back-office du gestionnaire, plus la page introuvable.
 *
 * Deux familles de contrôles par écran :
 *  1. axe-core (WCAG 2.1 A et AA, bonnes pratiques, RGAA 4) : aucune violation « critique », « grave » ou « modérée » ; toutes les
 *     violations, « mineures » comprises, sont écrites dans resultats/audit-rgaa.json pour le rapport ;
 *  2. ce qu'axe ne vérifie pas : langue de la page, un seul titre de niveau 1, zone « main », titre de page propre à l'écran
 *     (RGAA 8.5), focus clavier visible (RGAA 10.7), absence de piège au clavier sur le premier tour de tabulation (RGAA 12.8 et 12.9)
 *     et réaffichage à 320 px sans défilement horizontal (RGAA 10.11, WCAG 1.4.10).
 *
 * Chromium seul : le DOM audité est le même d'un moteur à l'autre (voir verifierAccessibilite dans outils.ts).
 */
test.skip(({ browserName }) => browserName !== 'chromium', 'audit joué sous Chromium')

type Constat = { ecran: string; langue: Langue; regle: string; impact: string; noeuds: number; aide: string }
const constats: Constat[] = []
const titres = new Map<string, string>()

async function auditer(page: Page, ecran: string, langue: Langue = 'fr') {
  await expect(page.locator('h1').first()).toBeVisible()
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze()
  for (const v of resultat.violations) {
    constats.push({ ecran, langue, regle: v.id, impact: String(v.impact), noeuds: v.nodes.length, aide: v.helpUrl })
  }
  const graves = resultat.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical' || v.impact === 'moderate')
  expect(graves.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe sur ${ecran}`).toEqual([])

  await expect(page.locator('html')).toHaveAttribute('lang', langue)
  expect(await page.locator('h1').count(), `${ecran} : un seul titre de niveau 1`).toBe(1)
  expect(await page.locator('main').count(), `${ecran} : une zone principale`).toBe(1)
  const titre = await page.title()
  expect(titre.trim(), `${ecran} : titre de page`).not.toBe('')
  titres.set(ecran, titre)
}

/** RGAA 10.7 : l'élément qui reçoit le focus au clavier est visible. RGAA 12.8 et 12.9 : le focus avance, il ne reste pas bloqué. */
async function verifierFocusClavier(page: Page, ecran: string) {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  const vus = new Set<string>()
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab')
    const etat = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null
      if (el === null || el === document.body) return null
      const style = getComputedStyle(el)
      const contour = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      const ombre = style.boxShadow !== 'none'
      return { id: `${el.tagName}:${el.getAttribute('href') ?? el.textContent?.trim().slice(0, 30) ?? ''}`, visible: contour || ombre }
    })
    if (etat === null) continue
    expect(etat.visible, `${ecran} : focus visible sur ${etat.id}`).toBe(true)
    vus.add(etat.id)
  }
  expect(vus.size, `${ecran} : le focus avance au clavier`).toBeGreaterThan(1)
}

/** RGAA 10.11, WCAG 1.4.10 : à 320 px de large (zoom 400 %), le contenu se réorganise sans défilement horizontal de la page. */
async function verifierReaffichage(page: Page, ecran: string) {
  const initiale = page.viewportSize()
  await page.setViewportSize({ width: 320, height: 640 })
  const { debordement, fautifs } = await page.evaluate(() => {
    const largeur = document.documentElement.clientWidth
    const fautifs = [...document.body.querySelectorAll('*')]
      .filter((el) => el.getBoundingClientRect().right > largeur + 0.5 && getComputedStyle(el).position !== 'fixed')
      .slice(0, 5)
      .map((el) => `${el.tagName.toLowerCase()}${el.className ? `.${String(el.className).split(' ').join('.')}` : ''}`)
    return { debordement: document.documentElement.scrollWidth - largeur, fautifs }
  })
  // Les éléments qui dépassent sont nommés dans le message : le défaut se trouve sans rejouer le test à la main.
  expect(debordement, `${ecran} : défilement horizontal à 320 px (${fautifs.join(', ')})`).toBeLessThanOrEqual(0)
  if (initiale !== null) await page.setViewportSize(initiale)
}

async function ecran(page: Page, chemin: string, nom: string, langue: Langue = 'fr') {
  await page.goto(chemin)
  await auditer(page, nom, langue)
  await verifierFocusClavier(page, nom)
  await verifierReaffichage(page, nom)
}

test.describe('écrans publics', () => {
  test('catalogue, fiche, connexion, inscription, panier vide, page introuvable (FR)', async ({ page }) => {
    await ecran(page, '/catalogue', 'E02 catalogue')
    await ecran(page, `/jeux/${JEU.slug}`, 'E03 fiche jeu')
    await ecran(page, '/connexion', 'E05 connexion')
    await ecran(page, '/inscription', 'E05 inscription')
    await ecran(page, '/panier', 'E04 panier vide')
    await ecran(page, '/page-qui-n-existe-pas', 'Page introuvable')
  })

  test('mêmes écrans en anglais : langue de la page et audit axe', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: 'English' }).click()
    await ecran(page, '/catalogue', 'E02 catalogue', 'en')
    await ecran(page, '/connexion', 'E05 connexion', 'en')
    await ecran(page, '/inscription', 'E05 inscription', 'en')
  })
})

test.describe('espace client', () => {
  test('profil et mes clés', async ({ page }) => {
    await page.goto('/connexion')
    await connecter(page, 'fr', 'client06@sidekey.test')
    await page.waitForURL((adresse) => !adresse.pathname.startsWith('/connexion'))   // connecté : sinon on auditerait l'écran de connexion
    await ecran(page, '/compte/profil', 'E10 profil')
    await ecran(page, '/compte/cles', 'E09 mes clés')
  })
})

test.describe('back-office du gestionnaire', () => {
  test.use({ storageState: FICHIER_SESSION_GESTIONNAIRE })

  test('tableau de bord, jeux, éditeurs, plateformes, import, commandes', async ({ page }) => {
    // Une seule navigation par écran dans un même contexte : le jeton de rafraîchissement tourne à chaque chargement de page.
    await ecran(page, '/admin/tableau-de-bord', 'E11 tableau de bord')
    await ecran(page, '/admin/jeux', 'E12 jeux')
    await ecran(page, '/admin/jeux/nouveau', 'E12 nouveau jeu')
    await ecran(page, '/admin/editeurs', 'E12 éditeurs')
    await ecran(page, '/admin/plateformes', 'E12 plateformes')
    await ecran(page, '/admin/import', 'E13 import de clés')
    await ecran(page, '/admin/commandes', 'E14 commandes')
  })
})

test('chaque écran audité a un titre de page propre (RGAA 8.5)', () => {
  const parTitre = new Map<string, string[]>()
  for (const [nom, titre] of titres) parTitre.set(titre, [...(parTitre.get(titre) ?? []), nom])
  const doublons = [...parTitre.entries()].filter(([, noms]) => noms.length > 1).map(([titre, noms]) => `« ${titre} » : ${noms.join(', ')}`)
  expect(doublons, 'titres de page répétés d’un écran à l’autre').toEqual([])
})

test.afterAll(() => {
  // Titres de page distincts d'un écran à l'autre (RGAA 8.5) : un titre répété ne dit pas où l'on se trouve
  const parTitre = new Map<string, string[]>()
  for (const [nom, titre] of titres) parTitre.set(titre, [...(parTitre.get(titre) ?? []), nom])
  const doublons = [...parTitre.entries()].filter(([, noms]) => noms.length > 1)
  mkdirSync(dirname(FICHIER_RAPPORT_RGAA), { recursive: true })
  writeFileSync(FICHIER_RAPPORT_RGAA, JSON.stringify({ constats, titres: [...titres.entries()], titresEnDouble: doublons }, null, 2))
})
