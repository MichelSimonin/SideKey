import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Outils partagés : textes de l'interface lus dans les vraies traductions du front, comptes du jeu d'essai, audit axe. */

const ici = dirname(fileURLToPath(import.meta.url))
export type Langue = 'fr' | 'en'
const traductions: Record<Langue, Record<string, unknown>> = {
  fr: JSON.parse(readFileSync(join(ici, '../../front/src/i18n/locales/fr/common.json'), 'utf-8')),
  en: JSON.parse(readFileSync(join(ici, '../../front/src/i18n/locales/en/common.json'), 'utf-8')),
}

/** Texte d'une clé de traduction (« checkout.pay »), variables {{x}} remplacées. */
export function t(langue: Langue, cle: string, vars: Record<string, string | number> = {}): string {
  const valeur = cle.split('.').reduce<unknown>((noeud, k) => (noeud as Record<string, unknown>)[k], traductions[langue])
  if (typeof valeur !== 'string') throw new Error(`Traduction absente : ${langue} ${cle}`)
  return valeur.replace(/\{\{(\w+)\}\}/g, (_, nom: string) => String(vars[nom] ?? ''))
}

export const MOT_DE_PASSE = 'SideKey-Dev-2026!' // mot de passe de tous les comptes du jeu d'essai (non secret)
export const GESTIONNAIRE = 'gestionnaire@sidekey.test'

/** Offre du jeu d'essai sans aucune clé : le stock vient uniquement de l'import de la mise en place. */
export const JEU = { slug: 'jeu-essai-05', titre: 'Néon Mirage', plateforme: 'Xbox Store' }
export const FICHIER_CLES = join(ici, '../resultats/cles-importees.json')
/** Session du gestionnaire (cookies) gardée par la mise en place pour auditer le back-office sans refaire l'A2F (L-01). */
export const FICHIER_SESSION_GESTIONNAIRE = join(ici, '../resultats/session-gestionnaire.json')
export const FICHIER_RAPPORT_RGAA = join(ici, '../resultats/audit-rgaa.json')

export async function connecter(page: Page, langue: Langue, email: string) {
  await page.getByLabel(t(langue, 'auth.fields.email')).fill(email)
  await page.getByLabel(t(langue, 'auth.fields.password'), { exact: true }).fill(MOT_DE_PASSE)
  await page.getByRole('button', { name: t(langue, 'auth.login.submit'), exact: true }).click()
}

/**
 * Aucune violation axe « grave » ou « critique » (RGAA, WCAG 2.1 A et AA) sur la page affichée. L'audit porte sur le DOM,
 * identique d'un moteur à l'autre : il est joué sous Chromium et WebKit, pas sous Firefox, dont la page plante à l'injection
 * d'axe dans le pilote Playwright sous Linux (le parcours y reste vérifié de bout en bout).
 */
export async function verifierAccessibilite(page: Page, ecran: string) {
  if (page.context().browser()?.browserType().name() === 'firefox') return
  const resultat = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze()
  const graves = resultat.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(graves.map((v) => `${v.id} (${v.impact}) : ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`), `axe sur ${ecran}`).toEqual([])
}
