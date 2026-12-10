<template>
  <!--
    Récapitulatif des erreurs : placé en haut du formulaire, il reçoit le focus
    à la soumission invalide (tabindex="-1"). Chaque erreur est un lien vers le
    champ concerné.
  -->
  <section
    v-if="items.length > 0"
    ref="root"
    class="error-summary"
    tabindex="-1"
    aria-labelledby="error-summary-title"
  >
    <h2 id="error-summary-title" class="error-summary__title">
      {{ items.length > 1 ? `${items.length} erreurs dans le formulaire` : '1 erreur dans le formulaire' }}
    </h2>
    <ul class="error-summary__list">
      <li v-for="item in items" :key="item.fieldId">
        <a :href="`#${item.fieldId}`" @click.prevent="focusField(item.fieldId)">{{ item.message }}</a>
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { nextTick, ref } from 'vue'
import type { ErrorSummaryItem } from '~/types/checkout'

defineProps<{
  items: ErrorSummaryItem[]
}>()

const root = ref<HTMLElement | null>(null)

/** Place le focus sur le récapitulatif (une fois affiché). */
async function focus(): Promise<void> {
  await nextTick()
  root.value?.focus()
}

function focusField(fieldId: string): void {
  document.getElementById(fieldId)?.focus()
}

defineExpose({ focus })
</script>

<style scoped>
.error-summary {
  margin-bottom: var(--space-5);
  padding: var(--space-4) var(--space-5);
  background: var(--color-danger-soft);
  border: 2px solid var(--color-danger);
  border-radius: var(--radius-md);
  color: var(--color-danger);
}

.error-summary__title {
  margin-bottom: var(--space-2);
  font-size: var(--text-lg);
}

.error-summary__list {
  margin: 0;
  padding-left: var(--space-5);
}

.error-summary a {
  color: var(--color-danger);
  font-weight: 600;
}
</style>
