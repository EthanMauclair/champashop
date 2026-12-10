<template>
  <main class="container checkout">
    <CheckoutSteps :current="step" />

    <!-- Le titre de chaque étape reçoit le focus au changement d'étape (tabindex="-1"). -->
    <h1 ref="titleRef" class="checkout__title" tabindex="-1">{{ heading }}</h1>

    <p v-if="cart.mergeMessage" class="notice">
      {{ cart.mergeMessage }}
      <button type="button" class="btn btn--secondary btn--sm" @click="cart.dismissMergeMessage()">Fermer</button>
    </p>
    <ul v-if="cart.notices.length" class="notice checkout__notices">
      <li v-for="notice in cart.notices" :key="notice">{{ notice }}</li>
    </ul>

    <!-- Étape 5 : la commande est passée, le panier est vide. -->
    <section v-if="step === 5 && order" class="checkout__confirmation" aria-labelledby="confirmation-number">
      <p id="confirmation-number" class="checkout__number">
        Numéro de commande : <strong>{{ order.number }}</strong>
      </p>
      <p>
        Merci {{ order.contact.firstName }} ! Votre commande du {{ formatOrderDate(order.createdAt) }} est enregistrée
        (paiement fictif par {{ paymentLabel(order.paymentMethod).toLowerCase() }} : aucun montant n'a été débité).
      </p>

      <div class="checkout__grid">
        <section class="card checkout__card" aria-labelledby="order-lines-title">
          <h2 id="order-lines-title">Articles commandés</h2>
          <ul class="order-lines">
            <li v-for="line in order.lines" :key="line.productId" class="order-lines__item">
              <span>{{ line.title }} × {{ line.quantity }}</span>
              <span>{{ formatCents(line.unitPriceCents * line.quantity) }}</span>
            </li>
          </ul>
        </section>
        <div>
          <CartSummaryPanel :summary="order.summary" />
          <section class="card checkout__card" aria-labelledby="order-address-title">
            <h2 id="order-address-title">Livraison à</h2>
            <p class="checkout__address">
              {{ order.contact.firstName }} {{ order.contact.lastName }}<br>
              {{ order.contact.address }}<br>
              {{ order.contact.postalCode }} {{ order.contact.city }}<br>
              {{ order.contact.phone }}
            </p>
          </section>
        </div>
      </div>

      <NuxtLink to="/produits" class="btn btn--primary">Continuer mes achats</NuxtLink>
    </section>

    <div v-else-if="status === 'pending'" class="state" aria-busy="true">
      <p>Chargement de votre panier…</p>
    </div>

    <div v-else-if="loadError" class="state state--error" role="alert">
      <p>Impossible de charger les produits de votre panier (erreur réseau).</p>
      <button type="button" class="btn btn--primary" @click="refresh()">Réessayer</button>
    </div>

    <div v-else-if="cart.entries.length === 0" class="state">
      <p>Votre panier est vide : il n'y a rien à commander.</p>
      <NuxtLink to="/produits" class="btn btn--primary">Découvrir le catalogue</NuxtLink>
    </div>

    <div v-else class="checkout__grid">
      <div>
        <!-- Étape 3 : coordonnées -->
        <form v-if="step === 3" class="card checkout__card" novalidate @submit.prevent="onSubmitContact">
          <FormErrorSummary ref="summaryRef" :items="summaryItems" />
          <p class="checkout__hint">Tous les champs sont obligatoires.</p>

          <CheckoutField
            :id="fieldId('firstName')"
            v-model="checkout.contact.firstName"
            label="Prénom"
            autocomplete="given-name"
            :error="errors.firstName"
            @update:model-value="clearError('firstName')"
          />
          <CheckoutField
            :id="fieldId('lastName')"
            v-model="checkout.contact.lastName"
            label="Nom"
            autocomplete="family-name"
            :error="errors.lastName"
            @update:model-value="clearError('lastName')"
          />
          <CheckoutField
            :id="fieldId('address')"
            v-model="checkout.contact.address"
            label="Adresse"
            autocomplete="street-address"
            :error="errors.address"
            @update:model-value="clearError('address')"
          />
          <CheckoutField
            :id="fieldId('postalCode')"
            v-model="checkout.contact.postalCode"
            label="Code postal"
            hint="5 chiffres"
            autocomplete="postal-code"
            inputmode="numeric"
            :error="errors.postalCode"
            @update:model-value="clearError('postalCode')"
          />
          <CheckoutField
            :id="fieldId('city')"
            v-model="checkout.contact.city"
            label="Ville"
            autocomplete="address-level2"
            :error="errors.city"
            @update:model-value="clearError('city')"
          />
          <CheckoutField
            :id="fieldId('phone')"
            v-model="checkout.contact.phone"
            label="Téléphone"
            hint="Exemple : 06 12 34 56 78"
            type="tel"
            autocomplete="tel"
            inputmode="tel"
            :error="errors.phone"
            @update:model-value="clearError('phone')"
          />

          <div class="checkout__actions">
            <button type="button" class="btn btn--secondary" @click="navigateTo('/panier')">Retour</button>
            <button type="submit" class="btn btn--primary">Continuer</button>
          </div>
        </form>

        <!-- Étape 4 : livraison et paiement -->
        <form v-else-if="step === 4" class="card checkout__card" novalidate @submit.prevent="onConfirm">
          <section aria-labelledby="shipping-title">
            <h2 id="shipping-title">Livraison</h2>
            <p>
              Livraison standard :
              <strong>{{ cart.summary.shippingCents === 0 ? 'offerte' : formatCents(cart.summary.shippingCents) }}</strong>
              à l'adresse {{ checkout.contact.address }}, {{ checkout.contact.postalCode }} {{ checkout.contact.city }}.
              <button type="button" class="checkout__link-button" @click="goToStep(3)">Modifier mes coordonnées</button>
            </p>
          </section>

          <fieldset class="payment">
            <legend>Moyen de paiement (fictif)</legend>
            <label v-for="option in PAYMENT_OPTIONS" :key="option.value" class="payment__option">
              <input v-model="checkout.paymentMethod" type="radio" name="payment" :value="option.value">
              <span>
                <strong>{{ option.label }}</strong>
                <span class="payment__description">{{ option.description }}</span>
              </span>
            </label>
          </fieldset>

          <!-- Erreurs asynchrones (réseau, session expirée) : région aria-live toujours présente. -->
          <div class="checkout__live" aria-live="assertive" aria-atomic="true">
            <p v-if="asyncError" class="checkout__error" role="alert">{{ asyncError }}</p>
          </div>

          <div class="checkout__actions">
            <button type="button" class="btn btn--secondary" :disabled="pending" @click="goToStep(3)">Retour</button>
            <button type="submit" class="btn btn--accent" :disabled="pending">
              {{ pending ? 'Confirmation…' : `Confirmer la commande (${formatCents(cart.summary.totalCents)})` }}
            </button>
          </div>
        </form>
      </div>

      <aside aria-label="Récapitulatif de la commande">
        <section class="card checkout__card" aria-labelledby="checkout-lines-title">
          <h2 id="checkout-lines-title">Votre commande</h2>
          <ul class="order-lines">
            <li v-for="entry in cart.entries" :key="entry.product.id" class="order-lines__item">
              <span>{{ entry.product.title }} × {{ entry.item.quantity }}</span>
              <span>{{ formatCents(eurosToCents(entry.product.price) * entry.item.quantity) }}</span>
            </li>
          </ul>
          <NuxtLink to="/panier" class="checkout__link-button">Modifier le panier</NuxtLink>
        </section>
        <CartSummaryPanel :summary="cart.summary" />
      </aside>
    </div>

    <p class="visually-hidden" role="status" aria-live="polite">{{ announcement }}</p>
  </main>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { CheckoutContactField, CheckoutStepNumber, ErrorSummaryItem, FieldErrors, Order } from '~/types/checkout'
import { useAuthStore } from '~/stores/auth'
import { useCartStore } from '~/stores/cart'
import { useCheckoutStore } from '~/stores/checkout'
import {
  CHECKOUT_PATH,
  CONTACT_FIELDS,
  PAYMENT_OPTIONS,
  contactFromUser,
  createOrderNumber,
  fieldId,
  parseCheckoutStep,
  paymentLabel,
  resolveAccessibleStep,
  stepLabel,
  stepTitle,
  toCartsAddPayload,
  toErrorSummary,
  toOrderLines,
  validateContact,
} from '~/utils/checkout'
import { eurosToCents, formatCents } from '~/utils/money'

/*
 * Tunnel de commande, étapes 3 à 5 (le panier est l'étape 1, /connexion l'étape 2).
 * L'étape est dans l'URL (?etape=) : le bouton précédent du navigateur revient
 * à l'étape d'avant. Les données saisies vivent dans le store `checkout` (lié
 * au champ à chaque frappe) : elles sont conservées en revenant en arrière.
 */
definePageMeta({ middleware: 'checkout' })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const cart = useCartStore()
const checkout = useCheckoutStore()
const nuxtApp = useNuxtApp()

// Coordonnées pré-remplies depuis /auth/me (sans écraser une saisie existante).
if (auth.user) {
  checkout.prefillContact(contactFromUser(auth.user))
}

// Les produits du panier (titre, prix, stock, catégorie) sont rechargés côté serveur.
const { status, error: loadError, refresh } = await useAsyncData('checkout-products', async () => {
  if (checkout.lastOrder === null || cart.items.length > 0) {
    await cart.loadProducts()
  }
  return true
})

/* ---- Étape courante ---------------------------------------------------- */

const order = computed<Order | null>(() => checkout.lastOrder)
const hasValidContact = computed<boolean>(() => validateContact(checkout.contact).ok)

const step = computed<CheckoutStepNumber>(() =>
  resolveAccessibleStep(parseCheckoutStep(route.query.etape), {
    hasValidContact: hasValidContact.value,
    hasOrder: order.value !== null,
  }),
)

/** URL propre : une étape inaccessible ou invalide est remplacée par l'étape réellement affichée. */
async function normalizeUrl(): Promise<void> {
  if (route.query.etape !== undefined && route.query.etape !== String(step.value)) {
    await navigateTo({ path: CHECKOUT_PATH, query: { etape: String(step.value) } }, { replace: true })
  }
}
await normalizeUrl()

async function goToStep(target: CheckoutStepNumber): Promise<void> {
  await router.push({ path: CHECKOUT_PATH, query: { etape: String(target) } })
}

const heading = computed<string>(() => (step.value === 5 ? 'Commande confirmée' : stepLabel(step.value)))

useHead({ title: () => stepTitle(step.value) })
useSeoMeta({ robots: 'noindex, nofollow' })

/* ---- Focus et annonces ---------------------------------------------------- */

const titleRef = ref<HTMLHeadingElement | null>(null)
const summaryRef = ref<{ focus: () => Promise<void> } | null>(null)
const announcement = ref<string>('')

async function focusTitle(): Promise<void> {
  await nextTick()
  titleRef.value?.focus()
}

// À chaque changement d'étape, le focus va sur le titre <h1> de la nouvelle étape.
watch(step, () => {
  announcement.value = stepTitle(step.value)
  void focusTitle()
})

// Arrivée depuis une autre page (panier, connexion) : on ne vole pas le focus au premier chargement serveur.
onMounted(() => {
  if (!nuxtApp.isHydrating) {
    void focusTitle()
  }
})

/* ---- Étape 3 : coordonnées -------------------------------------------------- */

const errors = ref<FieldErrors<CheckoutContactField>>({})

const summaryItems = computed<ErrorSummaryItem[]>(() => toErrorSummary(errors.value, CONTACT_FIELDS))

function clearError(field: CheckoutContactField): void {
  if (errors.value[field]) {
    const { [field]: _removed, ...rest } = errors.value
    errors.value = rest
  }
}

async function onSubmitContact(): Promise<void> {
  const result = validateContact(checkout.contact)
  if (!result.ok) {
    errors.value = result.errors
    // Le récapitulatif apparaît en haut du formulaire et reçoit le focus.
    await nextTick()
    await summaryRef.value?.focus()
    return
  }
  errors.value = {}
  checkout.contact = result.data
  await goToStep(4)
}

/* ---- Étape 4 : confirmation ---------------------------------------------------- */

const pending = ref<boolean>(false)
const asyncError = ref<string>('')

async function onConfirm(): Promise<void> {
  const user = auth.user
  const contact = validateContact(checkout.contact)
  if (!user || !contact.ok) {
    asyncError.value = 'Votre session a expiré ou vos coordonnées sont incomplètes. Reconnectez-vous puis recommencez.'
    return
  }

  pending.value = true
  asyncError.value = ''
  try {
    // L'envoi passe par authFetch : en cas de 401, le jeton est rafraîchi puis la requête rejouée.
    const response = await auth.authFetch<{ id?: unknown }>('/carts/add', {
      method: 'POST',
      body: { ...toCartsAddPayload(user.id, cart.entries) },
    })
    const now = new Date()
    checkout.confirmOrder({
      number: createOrderNumber(now, response.id, Math.random()),
      createdAt: now.toISOString(),
      contact: contact.data,
      lines: toOrderLines(cart.entries),
      summary: cart.summary,
      paymentMethod: checkout.paymentMethod,
    })
    cart.clear()
    // « replace » : le bouton précédent ne ramène pas sur une commande déjà passée.
    await router.replace({ path: CHECKOUT_PATH, query: { etape: '5' } })
  }
  catch {
    asyncError.value = 'La commande n\'a pas pu être envoyée (erreur réseau). Votre panier est conservé : réessayez dans quelques instants.'
  }
  finally {
    pending.value = false
  }
}

/* ---- Affichage ------------------------------------------------------------------ */

const orderDateFormatter = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' })

function formatOrderDate(isoDate: string): string {
  return orderDateFormatter.format(new Date(isoDate))
}
</script>

<style scoped>
.checkout__title {
  margin-bottom: var(--space-5);
}

.checkout__grid {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr);
  gap: var(--space-6);
  align-items: start;
  margin-bottom: var(--space-5);
}

@media (max-width: 860px) {
  .checkout__grid {
    grid-template-columns: 1fr;
  }
}

.checkout__card {
  display: grid;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
  padding: var(--space-5);
}

.checkout__card h2 {
  margin-bottom: var(--space-2);
}

.checkout__hint {
  margin: 0;
  color: var(--color-text-muted);
}

.checkout__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: var(--space-3);
}

.checkout__number {
  font-size: var(--text-xl);
}

.checkout__address {
  margin: 0;
}

.checkout__notices {
  margin-bottom: var(--space-4);
  padding-left: var(--space-5);
}

.checkout__link-button {
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-accent-text);
  font: inherit;
  text-decoration: underline;
  cursor: pointer;
}

.checkout__error {
  margin: 0;
  padding: var(--space-3) var(--space-4);
  background: var(--color-danger-soft);
  border: 1px solid var(--color-danger);
  border-radius: var(--radius-sm);
  color: var(--color-danger);
  font-weight: 600;
}

.order-lines {
  display: grid;
  gap: var(--space-2);
  margin: 0;
  padding: 0;
  list-style: none;
}

.order-lines__item {
  display: flex;
  justify-content: space-between;
  gap: var(--space-4);
}

.payment {
  display: grid;
  gap: var(--space-3);
  margin: 0;
  padding: var(--space-4);
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-md);
}

.payment legend {
  padding: 0 var(--space-2);
  font-weight: 700;
}

.payment__option {
  display: flex;
  align-items: flex-start;
  gap: var(--space-3);
  cursor: pointer;
}

.payment__option input {
  margin-top: 0.3rem;
  accent-color: var(--color-accent-text);
}

.payment__description {
  display: block;
  color: var(--color-text-muted);
  font-size: var(--text-sm);
}
</style>
