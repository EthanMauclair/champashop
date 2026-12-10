/**
 * Thème d'affichage. `auto` : on suit le réglage du système (aucun attribut
 * `data-theme`) ; `light` / `dark` : choix explicite de la personne.
 */
export type ThemeChoice = 'auto' | 'light' | 'dark'

export const THEME_COOKIE = 'theme'

const CHOICES: readonly ThemeChoice[] = ['auto', 'light', 'dark']

/** Valeur lue dans un cookie (donnée externe) : tout ce qui est inconnu devient `auto`. */
export function parseTheme(value: unknown): ThemeChoice {
  return CHOICES.find((choice) => choice === value) ?? 'auto'
}

/** Choix suivant dans le cycle Auto → Clair → Sombre → Auto. */
export function nextTheme(current: ThemeChoice): ThemeChoice {
  const index = CHOICES.indexOf(current)
  return CHOICES[(index + 1) % CHOICES.length] ?? 'auto'
}

/** Libellé visible du bouton. */
export function themeLabel(choice: ThemeChoice): string {
  if (choice === 'light') return 'Thème clair'
  if (choice === 'dark') return 'Thème sombre'
  return 'Thème automatique'
}

/** Valeur de l'attribut `data-theme` (absent en mode automatique). */
export function themeAttribute(choice: ThemeChoice): 'light' | 'dark' | undefined {
  return choice === 'auto' ? undefined : choice
}
