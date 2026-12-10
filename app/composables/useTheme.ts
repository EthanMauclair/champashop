import { nextTheme, parseTheme, THEME_COOKIE, themeAttribute, type ThemeChoice } from '~/utils/theme'

/**
 * Choix de thème, mémorisé dans un cookie : lu côté serveur, l'attribut
 * `data-theme` est déjà dans le HTML (pas de flash de thème au chargement).
 */
export function useTheme() {
  const cookie = useCookie<string | null>(THEME_COOKIE, {
    default: () => null,
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    path: '/',
  })
  const choice = computed<ThemeChoice>(() => parseTheme(cookie.value))

  useHead({ htmlAttrs: { 'data-theme': computed(() => themeAttribute(choice.value)) } })

  function cycle(): void {
    cookie.value = nextTheme(choice.value)
  }

  return { choice, cycle }
}
