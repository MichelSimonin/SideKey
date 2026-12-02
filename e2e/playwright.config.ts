import { defineConfig, devices } from '@playwright/test'

/**
 * Tests de bout en bout (P-03) contre la stack « type recette » (scripts/e2e.sh) : SPA compilée et API en prod derrière
 * Nginx, jeu d'essai frais. Le projet « mise-en-place » (gestionnaire : A2F puis import de clés) précède les parcours
 * d'achat, joués dans Chromium, Firefox et WebKit (ENF-04). Séquentiel : les achats consomment un stock commun.
 */
export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'rapport' }]] : [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://127.0.0.1:18000',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  outputDir: 'resultats',
  projects: [
    { name: 'mise-en-place', testMatch: /.*\.setup\.ts/, use: { ...devices['Desktop Chrome'] } },
    { name: 'chromium', dependencies: ['mise-en-place'], use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', dependencies: ['mise-en-place'], use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', dependencies: ['mise-en-place'], use: { ...devices['Desktop Safari'] } },
  ],
})
