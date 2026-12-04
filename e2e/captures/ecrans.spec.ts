import { expect, test, type Page } from '@playwright/test'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as OTPAuth from 'otpauth'
import { connecter, JEU, t } from '../tests/outils'

/** Parcourt les écrans E01 à E16 et enregistre une capture de chacun dans docs/dossier-projet/captures/. */
const DOSSIER = join(dirname(fileURLToPath(import.meta.url)), '../../docs/dossier-projet/captures')

async function capturer(page: Page, nom: string) {
  await page.waitForLoadState('networkidle')
  await page.screenshot({ path: join(DOSSIER, `${nom}.png`), fullPage: true, animations: 'disabled' })
}

test('écrans du back-office (administrateur)', async ({ page }) => {
  await page.goto('/connexion')
  await capturer(page, 'E05-connexion')
  await connecter(page, 'fr', 'admin@sidekey.test')
  const secret = (await page.getByLabel(t('fr', 'auth.a2f.secretLabel')).innerText()).replace(/\s/g, '')
  await capturer(page, 'E05-enrolement-a2f')
  const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30, algorithm: 'SHA1' }).generate()
  await page.getByLabel(t('fr', 'auth.a2f.codeLabel')).fill(code)
  await page.getByRole('button', { name: t('fr', 'auth.a2f.activate') }).click()
  await page.getByRole('button', { name: t('fr', 'auth.a2f.codesDone') }).click()

  await page.goto('/admin/import')
  await page.getByLabel(t('fr', 'admin.import.searchGame')).fill(JEU.titre)
  await page.getByRole('button', { name: t('fr', 'admin.import.searchSubmit') }).click()
  await page.getByLabel(t('fr', 'admin.import.game'), { exact: true }).selectOption({ label: JEU.titre })
  const offre = page.getByLabel(t('fr', 'admin.import.offer'))
  const option = offre.getByRole('option', { name: new RegExp(JEU.plateforme) })
  await expect(option).toBeAttached()
  await offre.selectOption({ label: (await option.innerText()).trim() })
  const cles = ['K7PQX-4M2ZD-9HTRW', 'B3NVF-8YJ6K-2QLMC', 'R9DWT-5HXA3-7PKZE']
  await page.getByLabel(t('fr', 'admin.import.file')).setInputFiles({ name: 'cles.csv', mimeType: 'text/csv', buffer: Buffer.from(cles.join('\n') + '\n') })
  await page.getByRole('button', { name: t('fr', 'admin.import.submit') }).click()
  await expect(page.getByRole('region', { name: t('fr', 'admin.import.report') })).toBeVisible()
  await capturer(page, 'E13-import-cles')

  for (const [chemin, nom] of [
    ['/admin/tableau-de-bord', 'E11-tableau-de-bord'],
    ['/admin/jeux', 'E12-jeux'],
    ['/admin/commandes?statut=A_VERIFIER', 'E14-commandes-a-verifier'],
    ['/admin/avis', 'E15-moderation-avis'],
    ['/admin/utilisateurs', 'E16-comptes-roles'],
    ['/admin/journal', 'E16-journal-audit'],
  ]) {
    await page.goto(chemin)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await capturer(page, nom)
  }
})

test('parcours client et vitrine', async ({ page }) => {
  await page.goto('/')
  await capturer(page, 'E01-accueil')
  await page.goto('/catalogue')
  await capturer(page, 'E02-catalogue')
  await page.setViewportSize({ width: 390, height: 844 })
  await capturer(page, 'E02-catalogue-mobile')
  await page.setViewportSize({ width: 1280, height: 800 })

  await page.goto(`/jeux/${JEU.slug}`)
  await expect(page.getByRole('heading', { level: 1, name: JEU.titre })).toBeVisible()
  await capturer(page, 'E03-fiche-jeu')
  await page.getByRole('button', { name: t('fr', 'game.addToCartFor', { title: JEU.titre, platform: JEU.plateforme }) }).click()
  await page.getByRole('link', { name: t('fr', 'game.seeCart') }).click()
  await expect(page.getByRole('heading', { level: 1, name: t('fr', 'cart.title') })).toBeVisible()
  await capturer(page, 'E04-panier')
  await page.getByRole('link', { name: t('fr', 'cart.order') }).or(page.getByRole('button', { name: t('fr', 'cart.order') })).click()
  await connecter(page, 'fr', 'client02@sidekey.test')
  await expect(page).toHaveURL(/\/commande$/)
  await capturer(page, 'E06-recapitulatif')
  await page.getByRole('button', { name: t('fr', 'checkout.toPayment') }).click()
  await expect(page.getByRole('heading', { level: 1, name: t('fr', 'checkout.payTitle') })).toBeVisible()
  await page.getByLabel(t('fr', 'checkout.cardNumber')).fill('4242 4242 4242 4242')
  await page.getByLabel(t('fr', 'checkout.cardExpiry')).fill('12/30')
  await page.getByLabel(t('fr', 'checkout.cardCvc')).fill('123')
  await capturer(page, 'E07-paiement')
  await page.getByRole('button', { name: new RegExp(t('fr', 'checkout.pay', { total: '' }).trim()) }).click()
  await expect(page.getByRole('heading', { level: 1, name: t('fr', 'checkout.confTitle') })).toBeVisible()
  await capturer(page, 'E08-confirmation')
  await page.getByRole('link', { name: t('fr', 'checkout.seeKeys') }).click()
  await page.getByRole('button', { name: new RegExp(t('fr', 'account.reveal')) }).first().click()
  await expect(page.getByText(/^[A-Z0-9]{5}-[A-Z0-9]{5}-[A-Z0-9]{5}$/).first()).toBeVisible()
  await capturer(page, 'E09-mes-cles')
  await page.goto('/compte/profil')
  await capturer(page, 'E10-profil')

  await page.getByRole('button', { name: 'English' }).click()
  await page.goto(`/jeux/${JEU.slug}`)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await capturer(page, 'E03-fiche-jeu-en')
})
