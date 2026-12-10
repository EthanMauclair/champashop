/**
 * URL de base de l'API DummyJSON, lue dans la configuration d'exécution.
 *
 * Par défaut `https://dummyjson.com` ; surchargée par la variable
 * d'environnement `NUXT_PUBLIC_API_BASE` (utile pour les tests de bout en bout,
 * qui pointent vers une API simulée et déterministe).
 */
export function useApiBase(): string {
  return useRuntimeConfig().public.apiBase.replace(/\/+$/, '')
}
