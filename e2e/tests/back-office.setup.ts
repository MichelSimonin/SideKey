import { expect, test } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import * as OTPAuth from 'otpauth'
import { connecter, FICHIER_CLES, FICHIER_SESSION_GESTIONNAIRE, GESTIONNAIRE, JEU, t, verifierAccessibilite } from './outils'

/**
 * Mise en place, par l'interface uniquement (CDC §14.3) : le gestionnaire se connecte, s'enrôle à l'A2F (code TOTP calculé
 * depuis la clé de configuration affichée), puis importe de vraies clés sur l'offre sans stock. Les valeurs importées sont
 * gardées pour vérifier, à la fin de l'achat, que la clé révélée en fait partie.
 */
test('le gestionnaire active l’A2F puis importe des clés', async ({ page }) => {
  await page.goto('/connexion')
  await connecter(page, 'fr', GESTIONNAIRE)

  const secret = (await page.getByLabel(t('fr', 'auth.a2f.secretLabel')).innerText()).replace(/\s/g, '')
  await verifierAccessibilite(page, 'E05 enrôlement A2F')
  const code = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret), digits: 6, period: 30, algorithm: 'SHA1' }).generate()
  await page.getByLabel(t('fr', 'auth.a2f.codeLabel')).fill(code)
  await page.getByRole('button', { name: t('fr', 'auth.a2f.activate') }).click()
  await page.getByRole('button', { name: t('fr', 'auth.a2f.codesDone') }).click()

  await page.goto('/admin/import')
  await page.getByLabel(t('fr', 'admin.import.searchGame')).fill(JEU.titre)
  await page.getByRole('button', { name: t('fr', 'admin.import.searchSubmit') }).click()
  await page.getByLabel(t('fr', 'admin.import.game'), { exact: true }).selectOption({ label: JEU.titre })
  const offre = page.getByLabel(t('fr', 'admin.import.offer'))
  await expect(offre.getByRole('option', { name: new RegExp(JEU.plateforme) })).toBeAttached()
  await offre.selectOption({ label: (await offre.getByRole('option', { name: new RegExp(JEU.plateforme) }).innerText()).trim() })

  const lettres = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')
  const cles = Array.from({ length: 10 }, () => `${lettres()}-${lettres()}-${lettres()}`)
  await page.getByLabel(t('fr', 'admin.import.file')).setInputFiles({ name: 'cles.csv', mimeType: 'text/csv', buffer: Buffer.from(cles.join('\n') + '\n') })
  await verifierAccessibilite(page, 'E13 import de clés')
  await page.getByRole('button', { name: t('fr', 'admin.import.submit') }).click()

  const rapport = page.getByRole('region', { name: t('fr', 'admin.import.report') })
  await expect(rapport).toContainText(t('fr', 'admin.import.accepted'))
  await expect(rapport).toContainText('10')
  for (const cle of cles) await expect(page.locator('body')).not.toContainText(cle)

  mkdirSync(dirname(FICHIER_CLES), { recursive: true })
  writeFileSync(FICHIER_CLES, JSON.stringify(cles))
  await page.context().storageState({ path: FICHIER_SESSION_GESTIONNAIRE })   // session réutilisée par audit-rgaa.spec.ts
})
