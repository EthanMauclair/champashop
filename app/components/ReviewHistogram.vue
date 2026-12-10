<template>
  <!--
    Histogramme de répartition des notes, en SVG « fait main » (aucune librairie).
    Chaque ligne est un vrai <button> (focus clavier, aria-pressed) : un clic sur
    un <rect> ne serait ni focusable ni annoncé. Le texte du bouton (« 5 étoiles :
    12 avis, 24 % ») est l'équivalent textuel de la barre, masquée aux lecteurs d'écran.
  -->
  <div class="histogram" role="group" aria-label="Répartition des avis par note : chaque ligne filtre la liste">
    <ul class="histogram__list">
      <li v-for="rating in RATING_VALUES" :key="rating">
        <button
          type="button"
          class="histogram__row"
          :aria-pressed="selected.includes(rating)"
          @click="emit('toggle', rating)"
        >
          <span class="histogram__label" aria-hidden="true">{{ rating }} ★</span>
          <span class="visually-hidden">{{ rating }} étoile{{ rating > 1 ? 's' : '' }} :</span>

          <!-- viewBox sans largeur fixe : la barre s'adapte à son conteneur. -->
          <svg
            class="histogram__bar"
            :viewBox="`0 0 ${BAR_WIDTH} ${BAR_HEIGHT}`"
            preserveAspectRatio="none"
            aria-hidden="true"
            focusable="false"
          >
            <rect class="histogram__track" x="0" y="0" :width="BAR_WIDTH" :height="BAR_HEIGHT" />
            <rect
              class="histogram__fill"
              x="0"
              y="0"
              :width="(distribution[rating].percent * BAR_WIDTH) / 100"
              :height="BAR_HEIGHT"
            />
          </svg>

          <span class="histogram__value">
            {{ distribution[rating].count }} avis<span class="histogram__percent"> ({{ distribution[rating].percent }} %)</span>
          </span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import type { RatingDistribution, RatingValue } from '~/types/reviews'
import { RATING_VALUES } from '~/utils/reviews'

/** Repère de dessin du SVG : 100 unités de large = 100 %. */
const BAR_WIDTH = 100
const BAR_HEIGHT = 10

defineProps<{
  distribution: RatingDistribution
  /** Notes actuellement filtrées (boutons « enfoncés »). */
  selected: RatingValue[]
}>()

const emit = defineEmits<{
  toggle: [rating: RatingValue]
}>()
</script>

<style scoped>
.histogram__list {
  display: grid;
  gap: var(--space-1);
  margin: 0;
  padding: 0;
  list-style: none;
}

.histogram__row {
  display: grid;
  grid-template-columns: 2.5rem minmax(0, 1fr) 7.5rem;
  align-items: center;
  gap: var(--space-3);
  width: 100%;
  padding: var(--space-2) var(--space-3);
  background: transparent;
  border: 1px solid transparent;
  border-radius: var(--radius-sm);
  color: var(--color-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background var(--transition), border-color var(--transition);
}

.histogram__row:hover {
  background: var(--color-surface-muted);
}

.histogram__row[aria-pressed='true'] {
  background: var(--color-accent-soft);
  border-color: var(--color-accent-text);
  font-weight: 600;
}

.histogram__label {
  /* Couleur du texte (et non l'ocre des étoiles) : contraste suffisant aussi sur le fond d'une ligne sélectionnée. */
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.histogram__bar {
  display: block;
  width: 100%;
  height: 0.75rem;
}

.histogram__track {
  /* currentColor = couleur du texte : lisible sur fond clair comme sur fond sombre. */
  fill: currentColor;
  fill-opacity: 0.12;
  stroke: currentColor;
  stroke-opacity: 0.45;
  stroke-width: 1;
  vector-effect: non-scaling-stroke;
}

.histogram__fill {
  fill: currentColor;
  fill-opacity: 0.8;
}

.histogram__row[aria-pressed='true'] .histogram__fill {
  fill: var(--color-accent-text);
  fill-opacity: 1;
}

@media (forced-colors: active) {
  .histogram__fill {
    fill: Highlight;
    fill-opacity: 1;
  }
}

.histogram__value {
  font-size: var(--text-sm);
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}

.histogram__percent {
  color: var(--color-text-muted);
}

@media (max-width: 420px) {
  .histogram__row {
    grid-template-columns: 2.25rem minmax(0, 1fr) auto;
    gap: var(--space-2);
    padding-inline: var(--space-2);
  }

  /* Le pourcentage reste affiché (texte demandé par le sujet) ; il passe à la ligne si besoin. */
  .histogram__value {
    font-size: var(--text-xs);
    white-space: normal;
  }
}
</style>
