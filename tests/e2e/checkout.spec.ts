import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

/*
 * Parcours de bout en bout : invité → connexion → fusion du panier → commande.
 * Produits de la fausse API (tests/e2e/mock-api.mjs) :
 *   A = « Mascara Test A » (n° 1), B = « Palette Test B » (n° 2), C = « Pommes Test E » (n° 5).
 */
const A = 'Mascara Test A'
const B = 'Palette Test B'
const C = 'Pommes Test E'

/** Panier du compte simulé : A × 3 et C × 1 (GET /carts/user/{id} est intercepté par page.route). */
async function mockAccountCart(page: Page): Promise<void> {
  await page.route('**/carts/user/*', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: JSON.stringify({
        carts: [{ id: 1, products: [{ id: 1, quantity: 3 }, { id: 5, quantity: 1 }], userId: 1 }],
        total: 1,
        skip: 0,
        limit: 1,
      }),
    })
  })
}

/** Ajoute un produit depuis le catalogue. */
async function addFromCatalog(page: Page, title: string, times = 1): Promise<void> {
  const button = page.getByRole('button', { name: `Ajouter au panier : ${title}` })
  for (let index = 0; index < times; index++) {
    await button.click()
  }
}

/** Tab jusqu'à ce que le focus arrive sur le champ portant ce libellé (aucune souris). */
async function tabToField(page: Page, label: string): Promise<void> {
  for (let attempt = 0; attempt < 20; attempt++) {
    const focusedLabel = await page.evaluate(() => {
      const element = document.activeElement
      return element instanceof HTMLInputElement ? (element.labels?.[0]?.textContent ?? '') : ''
    })
    if (focusedLabel.includes(label)) {
      return
    }
    await page.keyboard.press('Tab')
  }
  throw new Error(`Le champ « ${label} » n'a pas été atteint au clavier`)
}

/** Remplace le contenu du champ qui a le focus (clavier uniquement). */
async function typeInFocusedField(page: Page, value: string): Promise<void> {
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type(value)
}

async function login(page: Page, username: string, password: string): Promise<void> {
  await page.getByLabel('Identifiant').fill(username)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

test.describe('parcours de commande', () => {
  test('invité → connexion → fusion du panier → commande, au clavier', async ({ page }) => {
    await mockAccountCart(page)

    // 1. En invité : produit A × 2 et produit B × 1 depuis le catalogue.
    await page.goto('/produits')
    await addFromCatalog(page, A, 2)
    await addFromCatalog(page, B)
    await expect(page.getByRole('link', { name: 'Panier, 3 articles' })).toBeVisible()

    // 2. /commande renvoie un invité vers la connexion, avec retour prévu.
    await page.goto('/commande')
    await expect(page).toHaveURL(/\/connexion\?redirect=(%2F|\/)commande$/)
    await expect(page).toHaveTitle('Étape 2 sur 5 – Connexion · ChampaShop')
    await expect(page.getByRole('navigation', { name: 'Étapes de la commande' }).getByRole('listitem').nth(1)).toHaveAttribute('aria-current', 'step')

    // 3. Connexion avec le compte de démonstration.
    await login(page, 'emilys', 'emilyspass')

    // 4. Retour automatique au tunnel, panier fusionné : A × 3, B × 1, C × 1.
    await expect(page).toHaveURL(/\/commande$/)
    await expect(page.getByText('2 articles de votre compte ont été ajoutés à votre panier.').first()).toBeVisible()
    const lines = page.getByRole('complementary', { name: 'Récapitulatif de la commande' }).getByRole('listitem')
    await expect(lines).toHaveCount(3)
    await expect(lines.filter({ hasText: A })).toContainText('× 3')
    await expect(lines.filter({ hasText: B })).toContainText('× 1')
    await expect(lines.filter({ hasText: C })).toContainText('× 1')

    // 5. Étape 3 : le focus arrive sur le titre, titre de page mis à jour.
    await expect(page).toHaveTitle('Étape 3 sur 5 – Coordonnées · ChampaShop')
    await expect(page.getByRole('heading', { level: 1, name: 'Coordonnées' })).toBeFocused()
    // Pré-rempli depuis /auth/me.
    await expect(page.getByLabel('Prénom')).toHaveValue('Emily')

    // Saisie au clavier uniquement (Tab, saisie, Entrée).
    await tabToField(page, 'Prénom')
    await tabToField(page, 'Nom')
    await typeInFocusedField(page, 'Johnson')
    await page.keyboard.press('Tab')
    await typeInFocusedField(page, '12 rue de la République')
    await page.keyboard.press('Tab')
    await typeInFocusedField(page, '10000')
    await page.keyboard.press('Tab')
    await typeInFocusedField(page, 'Troyes')
    await page.keyboard.press('Tab')
    await typeInFocusedField(page, '06 12 34 56 78')
    await page.keyboard.press('Enter')

    // Étape 4 : focus sur le nouveau titre.
    await expect(page).toHaveURL(/etape=4$/)
    await expect(page).toHaveTitle('Étape 4 sur 5 – Livraison et paiement · ChampaShop')
    await expect(page.getByRole('heading', { level: 1, name: 'Livraison et paiement' })).toBeFocused()
    await expect(page.getByText('Livraison standard')).toBeVisible()

    // « Retour » conserve les données saisies.
    await page.getByRole('button', { name: 'Retour' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Coordonnées' })).toBeFocused()
    await expect(page.getByLabel('Ville')).toHaveValue('Troyes')
    await page.getByRole('button', { name: 'Continuer' }).click()
    await expect(page).toHaveURL(/etape=4$/)

    // 6. Paiement (fictif, sans aucune saisie de numéro), confirmation.
    await expect(page.getByRole('textbox')).toHaveCount(0)
    await page.getByRole('radio', { name: /Virement/ }).check()
    await page.getByRole('button', { name: /Confirmer la commande/ }).click()

    await expect(page).toHaveURL(/etape=5$/)
    await expect(page).toHaveTitle('Étape 5 sur 5 – Confirmation · ChampaShop')
    await expect(page.getByRole('heading', { level: 1, name: 'Commande confirmée' })).toBeFocused()
    await expect(page.getByText(/Numéro de commande : CS-\d{4}-000051/)).toBeVisible()
    await expect(page.getByText('paiement fictif par virement')).toBeVisible()

    // Panier vidé.
    await expect(page.getByRole('link', { name: 'Panier, 0 article' })).toBeVisible()
    await page.goto('/panier')
    await expect(page.getByText('Votre panier est vide.')).toBeVisible()
  })

  test('erreur : identifiants invalides annoncés', async ({ page }) => {
    await page.goto('/connexion')
    await login(page, 'emilys', 'mauvais-mot-de-passe')
    const alert = page.getByRole('alert').filter({ hasText: 'Identifiant ou mot de passe incorrect.' })
    await expect(alert).toBeVisible()
    // Les champs pointent vers le message d'erreur.
    await expect(page.getByLabel('Identifiant')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Identifiant')).toHaveAttribute('aria-describedby', 'login-error')
  })

  test('erreur : récapitulatif des erreurs focalisé, liens vers les champs', async ({ page }) => {
    await mockAccountCart(page)
    await page.goto('/produits')
    await addFromCatalog(page, A)
    await page.goto('/commande')
    await login(page, 'emilys', 'emilyspass')
    await expect(page.getByRole('heading', { level: 1, name: 'Coordonnées' })).toBeFocused()

    // Code postal à 4 chiffres, téléphone vidé : deux erreurs.
    await page.getByLabel('Code postal').fill('1000')
    await page.getByLabel('Téléphone').fill('')
    await page.getByRole('button', { name: 'Continuer' }).click()

    const summary = page.getByRole('region', { name: '2 erreurs dans le formulaire' })
    await expect(summary).toBeFocused()
    await expect(summary.getByRole('link')).toHaveCount(2)
    await expect(page.getByLabel('Code postal')).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByLabel('Code postal')).toHaveAccessibleDescription(/5 chiffres/)

    // Un lien du récapitulatif place le focus sur le champ concerné.
    await summary.getByRole('link', { name: /code postal/i }).click()
    await expect(page.getByLabel('Code postal')).toBeFocused()
    await expect(page).toHaveURL(/\/commande$/)
  })

  test('une étape avancée est inaccessible sans coordonnées valides', async ({ page }) => {
    await page.goto('/produits')
    await addFromCatalog(page, A)
    await page.goto('/connexion?redirect=/commande')
    await login(page, 'emilys', 'emilyspass')
    await expect(page).toHaveURL(/\/commande$/)
    // Le téléphone pré-rempli (+81…) n'est pas français : l'étape 4 est refusée.
    await page.goto('/commande?etape=4')
    await expect(page).toHaveURL(/etape=3$/)
    await page.goto('/commande?etape=5')
    await expect(page).toHaveURL(/etape=3$/)
  })
})
