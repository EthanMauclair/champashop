<template>
  <section class="reviews" aria-labelledby="reviews-title">
    <h2 id="reviews-title">Avis clients</h2>

    <p v-if="reviews.length === 0" class="reviews__empty">Aucun avis pour le moment.</p>

    <template v-else>
      <div class="reviews__summary">
        <p class="reviews__average">
          <span class="reviews__average-value">{{ formatAverage(average) }}</span>
          <span class="reviews__average-max"> / 5</span>
          <span class="reviews__count">{{ reviews.length }} avis</span>
        </p>
        <ReviewHistogram :distribution="distribution" :selected="ratings" @toggle="onToggleRating" />
      </div>

      <div class="reviews__controls">
        <div class="field reviews__sort">
          <label for="reviews-sort" class="field__label">Trier par</label>
          <select id="reviews-sort" class="select" :value="sort" @change="onSort">
            <option v-for="option in REVIEW_SORT_OPTIONS" :key="option.value" :value="option.value">
              {{ option.label }}
            </option>
          </select>
        </div>
        <button type="button" class="btn btn--secondary btn--sm" :disabled="!isCustomized" @click="reset">
          Réinitialiser
        </button>
      </div>

      <!-- Annonce aux lecteurs d'écran après un changement de tri ou de filtre. -->
      <p class="reviews__status" role="status" aria-live="polite">{{ resultMessage }}</p>

      <p v-if="visibleReviews.length === 0" class="notice reviews__no-result">
        Aucun avis ne correspond au filtre
        {{ ratings.map(rating => `${rating} étoile${rating > 1 ? 's' : ''}`).join(', ') }}.
        <button type="button" class="reviews__link-button" @click="reset">Réinitialiser le filtre</button>
      </p>

      <ul v-else class="reviews__list">
        <li v-for="(review, index) in visibleReviews" :key="`${review.date}-${review.reviewerName}-${index}`" class="reviews__item">
          <p class="reviews__header">
            <strong>{{ review.reviewerName }}</strong>
            <span class="reviews__rating">
              <span aria-hidden="true">{{ stars(review.rating) }}</span>
              <span class="visually-hidden">Note : {{ review.rating }} sur 5</span>
            </span>
          </p>
          <p class="reviews__comment">{{ review.comment }}</p>
          <p class="reviews__date">
            <time :datetime="review.date">{{ formatReviewDate(review.date) }}</time>
          </p>
        </li>
      </ul>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { PublicReview } from '~/types/dummyjson'
import type { RatingDistribution, RatingValue, ReviewSort } from '~/types/reviews'
import {
  DEFAULT_REVIEW_SORT,
  REVIEW_SORT_OPTIONS,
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
  toggleRating,
} from '~/utils/reviews'

/*
 * Tri et filtre sont dans l'URL (?avis_tri=note_desc&avis_notes=4,5) : un
 * rechargement, le bouton retour ou un lien partagé donnent la même vue, rendue
 * côté serveur. Tout est calculé à partir des avis déjà chargés : changer le
 * tri ou le filtre ne fait AUCUN appel réseau. L'URL est remplacée (replace)
 * sur la même page : la page ne remonte pas et l'historique n'est pas pollué.
 */
const props = defineProps<{
  reviews: PublicReview[]
}>()

const route = useRoute()
const router = useRouter()

const sort = computed<ReviewSort>(() => parseReviewSort(route.query.avis_tri))
const ratings = computed<RatingValue[]>(() => parseReviewRatings(route.query.avis_notes))

const average = computed<number>(() => averageRating(props.reviews))
const distribution = computed<RatingDistribution>(() => computeRatingDistribution(props.reviews))

const visibleReviews = computed<PublicReview[]>(() =>
  sortReviews(filterReviews(props.reviews, ratings.value), sort.value),
)

const isCustomized = computed<boolean>(() => sort.value !== DEFAULT_REVIEW_SORT || ratings.value.length > 0)

const resultMessage = computed<string>(() =>
  isCustomized.value ? describeReviewResults(visibleReviews.value.length, props.reviews.length) : '',
)

async function updateQuery(nextSort: ReviewSort, nextRatings: RatingValue[]): Promise<void> {
  await router.replace({ query: buildReviewQuery(route.query, nextSort, nextRatings) })
}

async function onSort(event: Event): Promise<void> {
  if (event.target instanceof HTMLSelectElement) {
    await updateQuery(parseReviewSort(event.target.value), ratings.value)
  }
}

async function onToggleRating(rating: RatingValue): Promise<void> {
  await updateQuery(sort.value, toggleRating(ratings.value, rating))
}

async function reset(): Promise<void> {
  await updateQuery(DEFAULT_REVIEW_SORT, [])
}

/** « ★★★★☆ » ; la note est bornée entre 0 et 5 (repeat() refuse un nombre négatif). */
function stars(rating: number): string {
  const full = Math.round(Math.min(5, Math.max(0, rating)))
  return '★'.repeat(full) + '☆'.repeat(5 - full)
}
</script>

<style scoped>
.reviews h2 {
  margin-bottom: var(--space-4);
}

.reviews__summary {
  display: grid;
  gap: var(--space-5);
  align-items: center;
  margin-bottom: var(--space-5);
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

@media (min-width: 720px) {
  .reviews__summary {
    grid-template-columns: minmax(10rem, 1fr) minmax(0, 2fr);
  }
}

.reviews__average {
  display: grid;
  margin: 0;
}

.reviews__average-value {
  font-size: var(--text-4xl);
  font-weight: 800;
  line-height: 1;
}

.reviews__average-max {
  color: var(--color-text-muted);
}

.reviews__count {
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.reviews__controls {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: var(--space-4);
  margin-bottom: var(--space-3);
}

.reviews__sort {
  margin: 0;
}

.reviews__status {
  min-height: 1.5em;
  margin-bottom: var(--space-3);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.reviews__link-button {
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-accent-text);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.reviews__list {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: 0;
  list-style: none;
}

.reviews__item {
  padding: var(--space-4) var(--space-5);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
}

.reviews__header {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-2);
}

.reviews__rating {
  color: var(--color-star);
  letter-spacing: 0.1em;
}

.reviews__comment {
  margin-bottom: var(--space-1);
}

.reviews__date {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
</style>
