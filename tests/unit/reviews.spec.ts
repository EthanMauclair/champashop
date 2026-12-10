import { describe, expect, it } from 'vitest'
import reviewsFixture from '../fixtures/reviews.json'
import type { Product, Review } from '../../app/types/dummyjson'
import type { RatingValue } from '../../app/types/reviews'
import {
  averageRating,
  buildReviewQuery,
  computeRatingDistribution,
  describeReviewResults,
  filterReviews,
  formatAverage,
  formatReviewDate,
  parseReviewRatings,
  parseReviewSort,
  sortReviews,
  toProductDetail,
  toggleRating,
} from '../../app/utils/reviews'

const reviews: Review[] = reviewsFixture

function review(rating: number, date: string, name = 'Anonyme'): Review {
  return { rating, date, comment: 'x', reviewerName: name, reviewerEmail: `${name}@exemple.fr` }
}

describe('jeu de données de test', () => {
  it('contient au moins 50 avis variés', () => {
    expect(reviews.length).toBeGreaterThanOrEqual(50)
    expect(new Set(reviews.map(item => item.rating)).size).toBe(5)
  })
})

describe('computeRatingDistribution', () => {
  it('compte les avis par note', () => {
    const distribution = computeRatingDistribution([review(5, '2025-01-01'), review(5, '2025-01-02'), review(3, '2025-01-03')])
    expect(distribution[5].count).toBe(2)
    expect(distribution[3].count).toBe(1)
    expect(distribution[1].count).toBe(0)
  })

  it('aucun avis : tout à 0 (pas de division par zéro)', () => {
    const distribution = computeRatingDistribution([])
    for (const value of [1, 2, 3, 4, 5] as const) {
      expect(distribution[value]).toEqual({ count: 0, percent: 0 })
    }
  })

  it('un seul avis : 100 % sur sa note', () => {
    expect(computeRatingDistribution([review(4, '2025-01-01')])[4]).toEqual({ count: 1, percent: 100 })
  })

  it('les pourcentages arrondis totalisent toujours 100 % (tiers : 33 + 33 + 34)', () => {
    const distribution = computeRatingDistribution([review(5, '2025-01-01'), review(3, '2025-01-01'), review(1, '2025-01-01')])
    const sum = [1, 2, 3, 4, 5].reduce((total, value) => total + distribution[value as RatingValue].percent, 0)
    expect(sum).toBe(100)
    // À reste égal, la note la plus haute reçoit le point en plus.
    expect(distribution[5].percent).toBe(34)
    expect(distribution[3].percent).toBe(33)
    expect(distribution[1].percent).toBe(33)
  })

  it('sur le jeu de test, la somme fait 100 % et chaque part est proche de sa valeur exacte', () => {
    const distribution = computeRatingDistribution(reviews)
    let sum = 0
    for (const value of [1, 2, 3, 4, 5] as const) {
      sum += distribution[value].percent
      const exact = (distribution[value].count * 100) / reviews.length
      expect(Math.abs(distribution[value].percent - exact)).toBeLessThan(1)
    }
    expect(sum).toBe(100)
  })

  it('totalise 100 % pour toutes les tailles de 1 à 200 avis (propriété)', () => {
    for (let size = 1; size <= 200; size++) {
      const sample = Array.from({ length: size }, (_, index) => review((index * 7) % 5 + 1, '2025-01-01'))
      const distribution = computeRatingDistribution(sample)
      const sum = [1, 2, 3, 4, 5].reduce((total, value) => total + distribution[value as RatingValue].percent, 0)
      expect(sum).toBe(100)
    }
  })

  it('arrondit une note décimale et ignore une note hors 1-5', () => {
    const distribution = computeRatingDistribution([review(4.6, '2025-01-01'), review(0, '2025-01-01'), review(9, '2025-01-01')])
    expect(distribution[5].count).toBe(1)
    expect(distribution[5].percent).toBe(100)
  })
})

describe('averageRating et formatAverage', () => {
  it('moyenne arrondie à 1 décimale', () => {
    expect(averageRating([review(5, 'a'), review(4, 'a'), review(4, 'a')])).toBe(4.3)
  })

  it('aucun avis : 0', () => {
    expect(averageRating([])).toBe(0)
  })

  it('ignore une note qui n’est pas un nombre', () => {
    expect(averageRating([review(Number.NaN, 'a'), review(4, 'a')])).toBe(4)
  })

  it('affiche toujours une décimale, à la française', () => {
    expect(formatAverage(4)).toBe('4,0')
    expect(formatAverage(4.3)).toBe('4,3')
  })
})

describe('sortReviews', () => {
  const sample = [
    review(3, '2025-03-01T10:00:00.000Z', 'c'),
    review(5, '2025-01-01T10:00:00.000Z', 'a'),
    review(5, '2025-02-01T10:00:00.000Z', 'b'),
    review(1, '2025-04-01T10:00:00.000Z', 'd'),
  ]
  const names = (list: Review[]): string[] => list.map(item => item.reviewerName)

  it('plus récents (par défaut) : du plus récent au plus ancien', () => {
    expect(names(sortReviews(sample, 'date_desc'))).toEqual(['d', 'c', 'b', 'a'])
  })

  it('plus anciens : du plus ancien au plus récent', () => {
    expect(names(sortReviews(sample, 'date_asc'))).toEqual(['a', 'b', 'c', 'd'])
  })

  it('meilleure note : à note égale, le plus récent passe en premier', () => {
    expect(names(sortReviews(sample, 'note_desc'))).toEqual(['b', 'a', 'c', 'd'])
  })

  it('moins bonne note : à note égale, le plus récent passe en premier', () => {
    expect(names(sortReviews(sample, 'note_asc'))).toEqual(['d', 'c', 'b', 'a'])
  })

  it('ne modifie pas le tableau d’origine', () => {
    const before = names(sample)
    sortReviews(sample, 'note_desc')
    expect(names(sample)).toEqual(before)
  })

  it('une date illisible est considérée comme la plus ancienne', () => {
    const withBadDate = [review(4, 'pas une date', 'x'), review(4, '2025-01-01', 'y')]
    expect(names(sortReviews(withBadDate, 'date_desc'))).toEqual(['y', 'x'])
    expect(names(sortReviews(withBadDate, 'date_asc'))).toEqual(['x', 'y'])
  })

  it('deux avis de même date gardent leur ordre d’origine (tri stable)', () => {
    const tied = [review(4, '2025-01-01', 'premier'), review(2, '2025-01-01', 'second')]
    expect(names(sortReviews(tied, 'date_desc'))).toEqual(['premier', 'second'])
    expect(names(sortReviews(tied, 'date_asc'))).toEqual(['premier', 'second'])
  })

  it('sur le jeu de test : l’avis le plus récent est premier, le plus ancien dernier', () => {
    const sorted = sortReviews(reviews, 'date_desc')
    expect(sorted[0]?.reviewerName).toBe('Test Récent')
    expect(sorted.at(-1)?.reviewerName).toBe('Test Ancien')
    expect(sorted).toHaveLength(reviews.length)
  })
})

describe('filterReviews', () => {
  it('aucune note choisie : tous les avis (copie)', () => {
    const result = filterReviews(reviews, [])
    expect(result).toHaveLength(reviews.length)
    expect(result).not.toBe(reviews)
  })

  it('plusieurs notes : 4 et 5 étoiles', () => {
    const result = filterReviews(reviews, [4, 5])
    expect(result.length).toBeGreaterThan(0)
    expect(result.every(item => item.rating === 4 || item.rating === 5)).toBe(true)
    expect(result).toHaveLength(reviews.filter(item => item.rating >= 4).length)
  })

  it('note sans avis : liste vide', () => {
    expect(filterReviews([review(5, 'a')], [1])).toEqual([])
  })

  it('ne modifie pas le tableau d’origine', () => {
    const source = [review(5, 'a'), review(1, 'b')]
    filterReviews(source, [5])
    expect(source).toHaveLength(2)
  })
})

describe('lecture de l’URL', () => {
  it('parseReviewSort : valeur connue, inconnue, absente, répétée', () => {
    expect(parseReviewSort('note_desc')).toBe('note_desc')
    expect(parseReviewSort('n’importe quoi')).toBe('date_desc')
    expect(parseReviewSort(undefined)).toBe('date_desc')
    expect(parseReviewSort(['note_asc', 'date_asc'])).toBe('note_asc')
    expect(parseReviewSort(42)).toBe('date_desc')
  })

  it('parseReviewRatings : ignore l’invalide, les doublons, et trie', () => {
    expect(parseReviewRatings('4,5')).toEqual([4, 5])
    expect(parseReviewRatings('5,4,5')).toEqual([4, 5])
    expect(parseReviewRatings('0,6,abc,3,,2.5')).toEqual([3])
    expect(parseReviewRatings(['2', '1,3'])).toEqual([1, 2, 3])
    expect(parseReviewRatings(null)).toEqual([])
    expect(parseReviewRatings(undefined)).toEqual([])
  })

  it('toggleRating : ajoute puis retire, toujours trié', () => {
    expect(toggleRating([5], 3)).toEqual([3, 5])
    expect(toggleRating([3, 5], 5)).toEqual([3])
    expect(toggleRating([], 1)).toEqual([1])
  })

  it('buildReviewQuery : garde les autres paramètres et retire les valeurs par défaut', () => {
    expect(buildReviewQuery({ x: '1' }, 'note_desc', [4, 5])).toEqual({ x: '1', avis_tri: 'note_desc', avis_notes: '4,5' })
    expect(buildReviewQuery({ avis_tri: 'note_desc', avis_notes: '4', x: '1' }, 'date_desc', [])).toEqual({ x: '1' })
  })
})

describe('affichage', () => {
  it('formatReviewDate : date longue en français', () => {
    expect(formatReviewDate('2025-03-12T08:30:00.000Z')).toBe('12 mars 2025')
    expect(formatReviewDate('2025-01-01T00:00:00.000Z')).toBe('1 janvier 2025')
  })

  it('formatReviewDate : date illisible → chaîne vide', () => {
    expect(formatReviewDate('pas une date')).toBe('')
  })

  it('describeReviewResults : singulier, pluriel et aucun résultat', () => {
    expect(describeReviewResults(1, 10)).toBe('1 avis affiché sur 10')
    expect(describeReviewResults(3, 10)).toBe('3 avis affichés sur 10')
    expect(describeReviewResults(0, 10)).toBe('Aucun avis ne correspond à ce filtre.')
  })
})

describe('RGPD : adresse e-mail', () => {
  it('toProductDetail retire reviewerEmail de chaque avis', () => {
    const product = { id: 1, title: 'x', reviews: [review(5, '2025-01-01', 'a')] } as unknown as Product
    const detail = toProductDetail(product)
    expect(JSON.stringify(detail)).not.toContain('@')
    expect(detail.reviews[0]).toEqual({ rating: 5, comment: 'x', date: '2025-01-01', reviewerName: 'a' })
    expect(detail.title).toBe('x')
  })
})
