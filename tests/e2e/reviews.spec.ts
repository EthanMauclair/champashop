import { expect, test } from '@playwright/test'

/* F8 : avis du produit n° 1 de la fausse API (62 avis, jeu tests/fixtures/reviews.json). */

test.describe('avis produits', () => {
  test('aucune adresse e-mail dans le HTML (RGPD), même sans JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    const response = await page.goto('/produits/1')
    const html = await response?.text()
    expect(html).toContain('Avis clients')
    expect(html).not.toContain('@x.dummyjson.com')
    expect(html).not.toContain('reviewerEmail')
    await context.close()
  })

  test('tri et filtre dans l’URL, sans appel réseau, sans saut de page', async ({ page }) => {
    await page.goto('/produits/1', { waitUntil: 'networkidle' })
    // Les boutons de l'histogramme sont déjà visibles : Playwright n'a aucune raison de faire défiler la page.
    await page.locator('.reviews__summary').scrollIntoViewIfNeeded()
    const scrollBefore = await page.evaluate(() => window.scrollY)
    expect(scrollBefore).toBeGreaterThan(0)
    const requests: string[] = []
    page.on('request', request => {
      // Le fichier /_nuxt/builds/meta/*.json est la vérification de version du build que Nuxt fait
      // une fois, à la première navigation côté client : ce n'est pas un appel de données.
      const isBuildMeta = request.url().includes('/_nuxt/builds/')
      if (['fetch', 'xhr'].includes(request.resourceType()) && !isBuildMeta) {
        requests.push(request.url())
      }
    })

    await page.getByRole('button', { name: /^5 étoiles/ }).click()
    await expect(page).toHaveURL(/avis_notes=5$/)
    await page.getByRole('button', { name: /^4 étoiles/ }).click()
    await expect(page).toHaveURL(/avis_notes=4,5$/)
    await expect(page.getByRole('button', { name: /^5 étoiles/ })).toHaveAttribute('aria-pressed', 'true')
    await page.getByLabel('Trier par').selectOption('note_asc')
    await expect(page).toHaveURL(/avis_tri=note_asc&avis_notes=4,5$/)

    expect(requests).toEqual([])
    expect(await page.evaluate(() => window.scrollY)).toBe(scrollBefore)
    await expect(page.getByRole('status').filter({ hasText: 'avis affichés sur 62' })).toBeVisible()

    await page.getByRole('button', { name: 'Réinitialiser' }).click()
    await expect(page).toHaveURL(/\/produits\/1$/)
  })

  test('lien partagé : la même vue, rendue côté serveur', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false })
    const page = await context.newPage()
    await page.goto('/produits/1?avis_tri=note_desc&avis_notes=1')
    await expect(page.getByRole('button', { name: /^1 étoile/ })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('.reviews__list li')).toHaveCount(6)
    await context.close()
  })

  test('filtre sans résultat : message explicite', async ({ page }) => {
    await page.goto('/produits/2?avis_notes=1')
    await expect(page.getByText('Aucun avis ne correspond au filtre 1 étoile.')).toBeVisible()
  })
})
