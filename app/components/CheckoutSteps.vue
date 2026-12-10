<template>
  <nav aria-label="Étapes de la commande" class="steps">
    <ol class="steps__list">
      <li
        v-for="definition in CHECKOUT_STEPS"
        :key="definition.number"
        class="steps__item"
        :class="{
          'steps__item--done': definition.number < current,
          'steps__item--current': definition.number === current,
        }"
        :aria-current="definition.number === current ? 'step' : undefined"
      >
        <span class="steps__number" aria-hidden="true">{{ definition.number < current ? '✓' : definition.number }}</span>
        <span class="steps__label">
          {{ definition.label }}
          <span v-if="definition.number < current" class="visually-hidden">(étape terminée)</span>
          <span v-else-if="definition.number === current" class="visually-hidden">(étape en cours)</span>
        </span>
      </li>
    </ol>
  </nav>
</template>

<script setup lang="ts">
import type { CheckoutStepNumber } from '~/types/checkout'
import { CHECKOUT_STEPS } from '~/utils/checkout'

/** Indicateur d'étapes : <nav> + <ol>, aria-current="step" sur l'étape en cours. */
defineProps<{
  current: CheckoutStepNumber
}>()
</script>

<style scoped>
.steps {
  margin-bottom: var(--space-5);
}

.steps__list {
  display: flex;
  flex-wrap: wrap;
  gap: var(--space-2) var(--space-5);
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps__item {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.steps__number {
  display: inline-grid;
  place-items: center;
  width: 1.75rem;
  height: 1.75rem;
  border: 2px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  font-weight: 700;
}

.steps__item--done .steps__number {
  background: var(--color-solid-success);
  border-color: var(--color-solid-success);
  color: #fff;
}

.steps__item--current {
  color: var(--color-text);
  font-weight: 700;
}

.steps__item--current .steps__number {
  background: var(--color-text);
  border-color: var(--color-text);
  color: var(--color-on-strong);
}

@media (max-width: 640px) {
  /* Sur petit écran, seule l'étape en cours garde son libellé visible. */
  .steps__item:not(.steps__item--current) .steps__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
    white-space: nowrap;
  }
}
</style>
