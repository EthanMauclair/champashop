import type { Review } from './dummyjson'

/** Critères de tri de la liste d'avis. */
export type ReviewSort = 'date_desc' | 'date_asc' | 'note_desc' | 'note_asc'

/** Note d'un avis : de 1 à 5 étoiles. */
export type RatingValue = 1 | 2 | 3 | 4 | 5

/** Une barre de l'histogramme : nombre d'avis et part, en pourcentage entier. */
export interface RatingBucket {
  count: number
  percent: number
}

export type RatingDistribution = Record<RatingValue, RatingBucket>

/**
 * Le strict nécessaire pour trier et compter : les fonctions de `utils/reviews.ts`
 * acceptent donc aussi bien un `Review` complet qu'un `PublicReview`.
 */
export type ReviewLike = Pick<Review, 'rating' | 'date'>

/** Option du sélecteur de tri. */
export interface ReviewSortOption {
  value: ReviewSort
  label: string
}
