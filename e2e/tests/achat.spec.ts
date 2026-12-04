import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { connecter, FICHIER_CLES, JEU, t, verifierAccessibilite, type Langue } from './outils'

/**
 * Parcours d'achat complet dans le navigateur (P-03) : catalogue → fiche → panier → connexion (retour au tunnel) →
 * récapitulatif → paiement refusé puis accepté → confirmation → révélation de la clé. En français et en anglais ;
 * chaque écran passe l'audit axe. Un compte client par langue et par navigateur : pas de commande en attente partagée.
 */
// La langue du compte s'applique à la connexion : les comptes « en » du jeu d'essai sont client01, 05, 09 et 13 (client09 a déjà une commande en attente).
const CLIENTS: Record<string, Record<Langue, string>> = {
  chromium: { fr: 'client02@sidekey.test', en: 'client05@sidekey.test' },
  firefox: { fr: 'client03@sidekey.test', en: 'client01@sidekey.test' },
  webkit: { fr: 'client04@sidekey.test', en: 'client13@sidekey.test' },
}

for (const langue of ['fr', 'en'] as const) {
  test(`achat d’une clé de bout en bout (${langue.toUpperCase()})`, async ({ page }, info) => {
    const email = CLIENTS[info.project.name][langue]

    await page.goto('/')
    if (langue === 'en') await page.getByRole('button', { name: 'English' }).click()
    await expect(page.locator('html')).toHaveAttribute('lang', langue)
    await verifierAccessibilite(page, 'E01 accueil')

    // Recherche depuis l'en-tête, puis ouverture de la fiche depuis les résultats du catalogue.
    const recherche = page.getByRole('searchbox', { name: t(langue, 'header.search') })
    await recherche.fill('Néon')
    await recherche.press('Enter')
    await expect(page).toHaveURL(/\/catalogue/)
    await page.getByRole('link', { name: new RegExp(JEU.titre) }).first().click()
    await expect(page.getByRole('heading', { level: 1, name: JEU.titre })).toBeVisible()
    await verifierAccessibilite(page, 'E03 fiche jeu')
    await page.getByRole('button', { name: t(langue, 'game.addToCartFor', { title: JEU.titre, platform: JEU.plateforme }) }).click()
    await page.getByRole('link', { name: t(langue, 'game.seeCart') }).click()

    await expect(page.getByRole('heading', { level: 1, name: t(langue, 'cart.title') })).toBeVisible()
    await verifierAccessibilite(page, 'E04 panier')
    await page.getByRole('link', { name: t(langue, 'cart.order') }).or(page.getByRole('button', { name: t(langue, 'cart.order') })).click()

    // Le tunnel exige une session : connexion, puis retour automatique au récapitulatif.
    await expect(page).toHaveURL(/\/connexion/)
    await connecter(page, langue, email)
    await expect(page).toHaveURL(/\/commande$/)
    await verifierAccessibilite(page, 'E06 récapitulatif')
    await page.getByRole('button', { name: t(langue, 'checkout.toPayment') }).click()

    await expect(page.getByRole('heading', { level: 1, name: t(langue, 'checkout.payTitle') })).toBeVisible()
    await verifierAccessibilite(page, 'E07 paiement')
    const carte = page.getByLabel(t(langue, 'checkout.cardNumber'))
    await carte.fill('4000 0000 0000 0002')
    await page.getByLabel(t(langue, 'checkout.cardExpiry')).fill('12/30')
    await page.getByLabel(t(langue, 'checkout.cardCvc')).fill('123')
    const payer = page.getByRole('button', { name: new RegExp(t(langue, 'checkout.pay', { total: '' }).trim()) })
    await payer.click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page).toHaveURL(/\/paiement$/)

    await carte.fill('4242 4242 4242 4242')
    await payer.click()
    await expect(page.getByRole('heading', { level: 1, name: t(langue, 'checkout.confTitle') })).toBeVisible()
    await verifierAccessibilite(page, 'E08 confirmation')

    await page.getByRole('link', { name: t(langue, 'checkout.seeKeys') }).click()
    // On cible la clé achetée (jeu + plateforme), pas « le premier bouton » : les blocs de commande se chargent chacun de leur côté et le
    // jeu d'essai contient d'anciennes commandes payées dont les clés ne se déchiffrent pas (« Erreur interne » si on les révèle).
    await page.getByRole('button', { name: `${t(langue, 'account.reveal')} ${JEU.titre} · ${JEU.plateforme}` }).click()
    const importees: string[] = JSON.parse(readFileSync(FICHIER_CLES, 'utf-8'))
    const affichee = page.getByText(/^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/).first()
    await expect(affichee).toBeVisible()
    expect(importees).toContain((await affichee.innerText()).trim())
    await verifierAccessibilite(page, 'E09 mes clés')
  })
}
