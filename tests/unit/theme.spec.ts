import { describe, expect, it } from 'vitest'
import { nextTheme, parseTheme, themeAttribute, themeLabel } from '../../app/utils/theme'

describe('parseTheme', () => {
  it('accepte les trois choix', () => {
    expect(parseTheme('light')).toBe('light')
    expect(parseTheme('dark')).toBe('dark')
    expect(parseTheme('auto')).toBe('auto')
  })
  it.each([null, undefined, '', 'Dark', 'bleu', 42, {}])('retombe sur auto pour %j', (value) => {
    expect(parseTheme(value)).toBe('auto')
  })
})

describe('nextTheme', () => {
  it('parcourt auto → clair → sombre → auto', () => {
    expect(nextTheme('auto')).toBe('light')
    expect(nextTheme('light')).toBe('dark')
    expect(nextTheme('dark')).toBe('auto')
  })
})

describe('themeAttribute / themeLabel', () => {
  it('ne pose aucun attribut en mode automatique', () => {
    expect(themeAttribute('auto')).toBeUndefined()
    expect(themeAttribute('dark')).toBe('dark')
    expect(themeAttribute('light')).toBe('light')
  })
  it('donne un libellé distinct à chaque choix', () => {
    const labels = new Set((['auto', 'light', 'dark'] as const).map(themeLabel))
    expect(labels.size).toBe(3)
  })
})
