/**
 * Logique des avis produits (F8) en fonctions pures : aucune dépendance à
 * Vue ou Nuxt, testées dans tests/unit/reviews.spec.ts.
 */
import type { PublicReview, Product, ProductDetail, Review } from '../types/dummyjson'
import type {
  RatingDistribution,
  RatingValue,
  ReviewLike,
  ReviewSort,
  ReviewSortOption,
} from '../types/reviews'

export const RATING_VALUES: readonly RatingValue[] = [5, 4, 3, 2, 1]

export const DEFAULT_REVIEW_SORT: ReviewSort = 'date_desc'

/** Paramètres d'URL de la section avis (`?avis_tri=note_desc&avis_notes=4,5`). */
export const REVIEW_SORT_QUERY_KEY = 'avis_tri'
export const REVIEW_RATINGS_QUERY_KEY = 'avis_notes'

export const REVIEW_SORT_OPTIONS: readonly ReviewSortOption[] = [
  { value: 'date_desc', label: 'Plus récents' },
  { value: 'date_asc', label: 'Plus anciens' },
  { value: 'note_desc', label: 'Meilleure note' },
  { value: 'note_asc', label: 'Moins bonne note' },
]

/* ---- Confidentialité ------------------------------------------------------ */

/** Retire l'adresse e-mail de l'auteur d'un avis (RGPD). */
export function toPublicReview(review: Review): PublicReview {
  return {
    rating: review.rating,
    comment: review.comment,
    date: review.date,
    reviewerName: review.reviewerName,
  }
}

/**
 * Produit de la fiche sans aucune adresse e-mail. À appliquer dès la réponse
 * de l'API : tout ce qui est récupéré côté serveur est sérialisé dans le HTML.
 */
export function toProductDetail(product: Product): ProductDetail {
  return { ...product, reviews: product.reviews.map(toPublicReview) }
}

/* ---- Statistiques --------------------------------------------------------- */

/** Une note valide est un entier de 1 à 5 (arrondi si l'API renvoie un décimal). */
function toRatingValue(rating: number): RatingValue | null {
  const rounded = Math.round(rating)
  return rounded >= 1 && rounded <= 5 ? (rounded as RatingValue) : null
}

/**
 * Répartition des avis par note, pour l'histogramme.
 *
 * Les pourcentages sont des entiers dont la somme fait toujours 100 % (ou 0
 * s'il n'y a aucun avis). Méthode : « plus fort reste » (Hamilton).
 *  1. chaque part reçoit la partie entière de count × 100 / total ;
 *  2. les points manquants pour atteindre 100 vont aux parts dont la partie
 *     décimale perdue est la plus grande (calcul en entiers, sans flottants) ;
 *  3. à égalité de reste, la note la plus haute passe en premier : le
 *     résultat est déterministe.
 * Un simple Math.round() sur chaque part peut donner 99 % ou 101 %.
 */
export function computeRatingDistribution(reviews: ReviewLike[]): RatingDistribution {
  const counts: Record<RatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  let total = 0
  for (const review of reviews) {
    const value = toRatingValue(review.rating)
    if (value !== null) {
      counts[value]++
      total++
    }
  }

  const percents: Record<RatingValue, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
  if (total > 0) {
    const remainders = RATING_VALUES.map((value) => {
      percents[value] = Math.floor((counts[value] * 100) / total)
      return { value, remainder: (counts[value] * 100) % total }
    })
    const missing = 100 - RATING_VALUES.reduce((sum, value) => sum + percents[value], 0)
    // Tri stable : à reste égal, l'ordre de RATING_VALUES (5 → 1) est conservé.
    remainders.sort((a, b) => b.remainder - a.remainder)
    for (const { value } of remainders.slice(0, missing)) {
      percents[value]++
    }
  }

  const bucket = (value: RatingValue): { count: number, percent: number } => ({
    count: counts[value],
    percent: percents[value],
  })
  return { 1: bucket(1), 2: bucket(2), 3: bucket(3), 4: bucket(4), 5: bucket(5) }
}

/** Note moyenne arrondie à 1 décimale ; 0 s'il n'y a aucun avis valide. */
export function averageRating(reviews: ReviewLike[]): number {
  const ratings = reviews.map(review => review.rating).filter(rating => Number.isFinite(rating))
  if (ratings.length === 0) {
    return 0
  }
  const mean = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length
  return Math.round(mean * 10) / 10
}

const averageFormatter = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/** « 4,3 » : la note moyenne avec une décimale, à la française. */
export function formatAverage(average: number): string {
  return averageFormatter.format(average)
}

/* ---- Tri et filtre -------------------------------------------------------- */

/** Date en millisecondes ; une date illisible est considérée comme la plus ancienne. */
function toTime(date: string): number {
  const time = Date.parse(date)
  return Number.isNaN(time) ? Number.NEGATIVE_INFINITY : time
}

/** Du plus récent au plus ancien (compare deux dates sans soustraire deux -Infinity). */
function compareByDateDesc(a: ReviewLike, b: ReviewLike): number {
  const timeA = toTime(a.date)
  const timeB = toTime(b.date)
  if (timeA === timeB) {
    return 0
  }
  return timeA > timeB ? -1 : 1
}

/**
 * Trie les avis. Ne modifie pas le tableau d'origine.
 * - date_desc / date_asc : par date (le tri est stable, l'ordre d'origine
 *   départage deux avis de la même date) ;
 * - note_desc / note_asc : par note ; à note égale, le plus récent d'abord.
 */
export function sortReviews<T extends ReviewLike>(reviews: T[], sort: ReviewSort): T[] {
  const sorted = [...reviews]
  switch (sort) {
    case 'date_asc':
      return sorted.sort((a, b) => compareByDateDesc(b, a))
    case 'note_desc':
      return sorted.sort((a, b) => b.rating - a.rating || compareByDateDesc(a, b))
    case 'note_asc':
      return sorted.sort((a, b) => a.rating - b.rating || compareByDateDesc(a, b))
    case 'date_desc':
    default:
      return sorted.sort(compareByDateDesc)
  }
}

/**
 * Ne garde que les avis dont la note est dans `ratings` (plusieurs notes
 * possibles, ex. [4, 5]). Aucune note choisie : tous les avis sont gardés.
 * Ne modifie pas le tableau d'origine.
 */
export function filterReviews<T extends ReviewLike>(reviews: T[], ratings: number[]): T[] {
  if (ratings.length === 0) {
    return [...reviews]
  }
  return reviews.filter((review) => {
    const value = toRatingValue(review.rating)
    return value !== null && ratings.includes(value)
  })
}

/* ---- URL ------------------------------------------------------------------ */

function firstValue(raw: unknown): unknown {
  return Array.isArray(raw) ? raw[0] : raw
}

/** Lit `?avis_tri=` ; toute valeur inconnue donne le tri par défaut. */
export function parseReviewSort(raw: unknown): ReviewSort {
  const value = firstValue(raw)
  return REVIEW_SORT_OPTIONS.find(option => option.value === value)?.value ?? DEFAULT_REVIEW_SORT
}

/**
 * Lit `?avis_notes=4,5` (ou `?avis_notes=4&avis_notes=5`) : entiers de 1 à 5,
 * sans doublon, du plus petit au plus grand. Le reste est ignoré.
 */
export function parseReviewRatings(raw: unknown): RatingValue[] {
  const parts = (Array.isArray(raw) ? raw : [raw])
    .flatMap(entry => (typeof entry === 'string' ? entry.split(',') : []))
    .map(part => part.trim())
    .filter(part => /^[1-5]$/.test(part))
    .map(part => Number(part) as RatingValue)
  return [...new Set(parts)].sort((a, b) => a - b)
}

/** Ajoute la note si elle est absente, la retire sinon (bouton bascule). */
export function toggleRating(ratings: RatingValue[], rating: RatingValue): RatingValue[] {
  const next = ratings.includes(rating) ? ratings.filter(value => value !== rating) : [...ratings, rating]
  return next.sort((a, b) => a - b)
}

/**
 * Paramètres d'URL après changement du tri ou du filtre : les autres paramètres
 * sont conservés, ceux qui valent la valeur par défaut sont retirés (URL propre).
 */
export type QueryValue = string | null | (string | null)[]

export function buildReviewQuery(
  query: Record<string, QueryValue>,
  sort: ReviewSort,
  ratings: RatingValue[],
): Record<string, QueryValue> {
  const next: Record<string, QueryValue> = Object.fromEntries(
    Object.entries(query).filter(([key]) => key !== REVIEW_SORT_QUERY_KEY && key !== REVIEW_RATINGS_QUERY_KEY),
  )
  if (sort !== DEFAULT_REVIEW_SORT) {
    next[REVIEW_SORT_QUERY_KEY] = sort
  }
  if (ratings.length > 0) {
    next[REVIEW_RATINGS_QUERY_KEY] = ratings.join(',')
  }
  return next
}

/* ---- Affichage ------------------------------------------------------------ */

// Fuseau UTC fixé : même rendu sur le serveur et dans le navigateur (pas d'erreur d'hydratation).
const dateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeZone: 'UTC' })

/** « 12 mars 2025 » ; chaîne vide si la date est illisible. */
export function formatReviewDate(isoDate: string): string {
  const date = new Date(isoDate)
  return Number.isNaN(date.getTime()) ? '' : dateFormatter.format(date)
}

/** « 3 avis affichés sur 12 » : annoncé aux lecteurs d'écran après un changement. */
export function describeReviewResults(shown: number, total: number): string {
  if (shown === 0) {
    return 'Aucun avis ne correspond à ce filtre.'
  }
  const plural = shown > 1 ? 'avis affichés' : 'avis affiché'
  return `${shown} ${plural} sur ${total}`
}
