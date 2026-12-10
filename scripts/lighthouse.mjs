/**
 * Rapports Lighthouse (accessibilité) des pages principales et des étapes du
 * tunnel de commande, en émulation mobile.
 *
 *   npm run build
 *   node tests/e2e/mock-api.mjs &                                  # API simulée (port 4010)
 *   NUXT_PUBLIC_API_BASE=http://localhost:4010 PORT=3100 node .output/server/index.mjs &
 *   CHROME_PATH=/usr/bin/google-chrome node scripts/lighthouse.mjs
 *
 * Pour mesurer le site déployé : LH_BASE_URL=https://champashop.vercel.app (le tunnel
 * demande alors le compte de démonstration emilys / emilyspass, déjà utilisé ici).
 *
 * Les pages sont auditées en mode « navigation ». Les étapes 3 à 5 du tunnel vivent
 * dans l'état de l'application (coordonnées saisies, commande passée) : un
 * rechargement les perdrait. Elles sont donc auditées en mode « instantané »
 * (snapshot) sur la page telle que l'utilisateur la voit.
 * Sortie : docs/lighthouse/rapport-accessibilite.html + résumé JSON.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import puppeteer from 'puppeteer-core'
import { startFlow } from 'lighthouse'

const BASE_URL = (process.env.LH_BASE_URL ?? 'http://localhost:3100').replace(/\/$/, '')
const OUT_DIR = new URL('../docs/lighthouse/', import.meta.url)
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome'
const MIN_SCORE = 95
// LH_THEME=dark : mesure le thème sombre (cookie `theme`) ; rapports suffixés « -sombre ».
const THEME = process.env.LH_THEME === 'dark' ? 'dark' : 'light'
const SUFFIX = THEME === 'dark' ? '-sombre' : ''

mkdirSync(OUT_DIR, { recursive: true })

const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-sandbox'] })
const page = await browser.newPage()
await page.setCookie({ name: 'theme', value: THEME, url: BASE_URL })

const flow = await startFlow(page, {
  name: `ChampaShop - accessibilité (mobile, thème ${THEME === 'dark' ? 'sombre' : 'clair'})`,
  config: {
    extends: 'lighthouse:default',
    settings: {
      formFactor: 'mobile',
      screenEmulation: { mobile: true, width: 412, height: 823, deviceScaleFactor: 1.75, disabled: false },
      onlyCategories: ['accessibility'],
      locale: 'fr',
      throttlingMethod: 'simulate',
    },
  },
})

const flagged = []

/** Remplace le contenu d'un champ (focus, tout sélectionner, saisie). */
async function replaceValue(selector, value) {
  await page.focus(selector)
  await page.keyboard.down('Control')
  await page.keyboard.press('KeyA')
  await page.keyboard.up('Control')
  await page.keyboard.type(value)
}

// ---- Pages publiques (mode navigation) -----------------------------------------
const PAGES = [
  ['Accueil', '/'],
  ['Catalogue', '/produits'],
  ['Fiche produit (62 avis)', '/produits/1'],
  ['Fiche produit, avis filtrés', '/produits/1?avis_notes=4,5&avis_tri=note_desc'],
  ['Comparateur', '/comparer?ids=1,2,3'],
  ['Connexion', '/connexion'],
]
for (const [name, path] of PAGES) {
  await flow.navigate(`${BASE_URL}${path}`, { name })
}

// ---- Panier et tunnel -----------------------------------------------------------
await page.goto(`${BASE_URL}/produits`, { waitUntil: 'networkidle0' })
for (const label of ['Mascara Test A', 'Mascara Test A', 'Palette Test B']) {
  await page.locator(`::-p-aria([name="Ajouter au panier : ${label}"])`).click()
}
await flow.navigate(`${BASE_URL}/panier`, { name: 'Étape 1 - Panier' })

// Étape 2 : /commande renvoie vers la connexion.
await flow.navigate(`${BASE_URL}/commande`, { name: 'Étape 2 - Connexion (depuis le tunnel)' })
await page.locator('#username').fill('emilys')
await page.locator('#password').fill('emilyspass')
await page.locator('button[type=submit]').click()
await page.waitForFunction(() => location.pathname === '/commande')
await page.waitForSelector('h1')

await flow.snapshot({ name: 'Étape 3 - Coordonnées' })

// Étape 3 avec erreurs : le récapitulatif d'erreurs doit lui aussi être accessible.
await replaceValue('#checkout-postalCode', '1000')
await page.locator('form button[type=submit]').click()
await page.waitForSelector('.error-summary')
await flow.snapshot({ name: 'Étape 3 - Coordonnées (erreurs)' })

await replaceValue('#checkout-postalCode', '10000')
await replaceValue('#checkout-phone', '0612345678')
await page.locator('form button[type=submit]').click()
await page.waitForFunction(() => location.search.includes('etape=4'))
await flow.snapshot({ name: 'Étape 4 - Livraison et paiement' })

await page.locator('form button[type=submit]').click()
await page.waitForFunction(() => location.search.includes('etape=5'))
await flow.snapshot({ name: 'Étape 5 - Confirmation' })

// ---- Rapports --------------------------------------------------------------------
const result = await flow.createFlowResult()
const summary = result.steps.map((step) => {
  const score = Math.round((step.lhr.categories.accessibility?.score ?? 0) * 100)
  const failed = Object.values(step.lhr.audits)
    .filter(audit => audit.score !== null && audit.score < 1 && audit.scoreDisplayMode === 'binary')
    .map(audit => audit.id)
  if (score < MIN_SCORE) {
    flagged.push(step.name)
  }
  // Éléments fautifs (extrait de HTML) pour chaque audit en échec : de quoi corriger sans rouvrir le rapport.
  const failedElements = Object.fromEntries(
    failed.map(id => [id, (step.lhr.audits[id].details?.items ?? []).map(item => item.node?.snippet ?? item.node?.selector ?? '').filter(Boolean).slice(0, 5)]),
  )
  return { name: step.name, mode: step.lhr.gatherMode, url: step.lhr.finalDisplayedUrl, accessibilityScore: score, failedAudits: failed, failedElements }
})

writeFileSync(new URL(`rapport-accessibilite${SUFFIX}.html`, OUT_DIR), await flow.generateReport())
writeFileSync(new URL(`resume${SUFFIX}.json`, OUT_DIR), `${JSON.stringify({ base: BASE_URL, formFactor: 'mobile', theme: THEME, minScore: MIN_SCORE, steps: summary }, null, 2)}\n`)

console.table(summary.map(({ name, mode, accessibilityScore, failedAudits }) => ({ name, mode, accessibilityScore, failedAudits: failedAudits.join(', ') })))
await browser.close()

if (flagged.length > 0) {
  console.error(`Score inférieur à ${MIN_SCORE} : ${flagged.join(', ')}`)
  process.exit(1)
}
