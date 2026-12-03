import { defineConfig, devices } from '@playwright/test'

/**
 * Captures d'écran du dossier de projet (L-03), prises dans l'application réelle par scripts/captures.sh : même stack
 * « type recette » que les tests de bout en bout, jeu d'essai frais, aucune retouche. Ce n'est pas une suite de tests.
 */
export default defineConfig({
  testDir: './captures',
  workers: 1,
  timeout: 180_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  outputDir: 'resultats-captures',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: process.env.E2E_BASE_URL ?? 'https://127.0.0.1:18443',
    ignoreHTTPSErrors: true,
    locale: 'fr-FR',
    viewport: { width: 1280, height: 800 },
  },
})
