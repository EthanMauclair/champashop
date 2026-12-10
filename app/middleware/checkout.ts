import { useAuthStore } from '~/stores/auth'
import { CHECKOUT_PATH } from '~/utils/checkout'

/**
 * Middleware de la page /commande : un visiteur invité est envoyé vers
 * /connexion?redirect=/commande (étape 2 du tunnel) et revient automatiquement
 * au tunnel après connexion. Le paramètre `redirect` vaut toujours `/commande`,
 * sans `?etape=` : on ne reprend jamais une étape avancée sans y avoir saisi les données.
 */
export default defineNuxtRouteMiddleware(async () => {
  const auth = useAuthStore()

  // Cas rare côté navigateur : jeton présent mais utilisateur pas encore chargé.
  if (!auth.isAuthenticated && auth.hasSession) {
    await auth.fetchUser()
  }

  if (!auth.isAuthenticated) {
    return navigateTo({ path: '/connexion', query: { redirect: CHECKOUT_PATH } })
  }
})
