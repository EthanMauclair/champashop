<template>
  <div class="field checkout-field" :class="{ 'checkout-field--invalid': error }">
    <label :for="id" class="field__label">
      {{ label }}
      <!-- Le caractère obligatoire est écrit en toutes lettres : pas seulement un astérisque rouge. -->
      <span class="checkout-field__required">{{ required ? '(obligatoire)' : '(facultatif)' }}</span>
    </label>
    <p v-if="hint" :id="`${id}-hint`" class="checkout-field__hint">{{ hint }}</p>
    <input
      :id="id"
      :value="modelValue"
      :type="type"
      :name="id"
      class="input"
      :autocomplete="autocomplete"
      :inputmode="inputmode"
      :required="required"
      :aria-required="required ? 'true' : undefined"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="onInput"
    >
    <p v-if="error" :id="`${id}-error`" class="checkout-field__error">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'

/**
 * Champ de formulaire du tunnel de commande : libellé associé, attribut
 * autocomplete adapté, aide, message d'erreur relié au champ (aria-describedby)
 * et état aria-invalid.
 */
const props = withDefaults(
  defineProps<{
    id: string
    label: string
    modelValue: string
    error?: string
    hint?: string
    type?: 'text' | 'email' | 'tel'
    autocomplete?: string
    inputmode?: 'text' | 'email' | 'tel' | 'numeric'
    required?: boolean
  }>(),
  {
    error: undefined,
    hint: undefined,
    type: 'text',
    autocomplete: undefined,
    inputmode: undefined,
    required: true,
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

const describedBy = computed<string | undefined>(() => {
  const ids = [props.hint ? `${props.id}-hint` : null, props.error ? `${props.id}-error` : null].filter(Boolean)
  return ids.length > 0 ? ids.join(' ') : undefined
})

function onInput(event: Event): void {
  if (event.target instanceof HTMLInputElement) {
    emit('update:modelValue', event.target.value)
  }
}
</script>

<style scoped>
.checkout-field__required {
  color: var(--color-text-muted);
  font-weight: 400;
}

.checkout-field__hint {
  margin: 0;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}

.checkout-field__error {
  margin: var(--space-1) 0 0;
  color: var(--color-danger);
  font-size: var(--text-sm);
  font-weight: 600;
}

.checkout-field--invalid .input {
  border-color: var(--color-danger);
}
</style>
