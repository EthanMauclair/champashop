import { defineConfig, devices } from '@playwright/test'

/*
 * Tests de bout en bout, exécutés sur le BUILD DE PRODUCTION
 * (`npm run build` puis `node .output/server/index.mjs`).
 *
 * L'application pointe vers une fausse API DummyJSON locale
 * (tests/e2e/mock-api.mjs, port 4010) : mêmes produits et mêmes stocks à chaque
 * exécution, sans dépendre d'un service externe. Le panier du compte est en plus
 * simulé dans le test avec `page.route()`.
 */
const API_PORT = 4010
const APP_PORT = 3100

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${APP_PORT}`,
    trace: 'retain-on-failure',
    locale: 'fr-FR',
    // PW_CHROME_PATH : utiliser un Chrome déjà installé au lieu du Chromium de Playwright.
    launchOptions: process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH, args: ['--no-sandbox'] } : {},
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node tests/e2e/mock-api.mjs',
      url: `http://localhost:${API_PORT}/products/1`,
      env: { MOCK_API_PORT: String(API_PORT) },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: 'node .output/server/index.mjs',
      url: `http://localhost:${APP_PORT}/`,
      env: { PORT: String(APP_PORT), NUXT_PUBLIC_API_BASE: `http://localhost:${API_PORT}` },
      reuseExistingServer: !process.env.CI,
    },
  ],
})
