/**
 * Store Pinia du tunnel de commande (F9).
 *
 * - Garde les coordonnées et le moyen de paiement entre les étapes : le bouton
 *   « Retour » et le bouton précédent du navigateur retrouvent donc les données
 *   saisies (le champ est lié directement à ce store, à chaque frappe).
 * - Volontairement NON persisté (ni cookie, ni localStorage) : des coordonnées
 *   n'ont rien à faire dans un cookie. L'état est transmis au navigateur par le
 *   payload Nuxt pendant la session.
 * - Les règles (validation, numéro de commande…) sont dans utils/checkout.ts.
 */
import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Ref } from 'vue'
import type { CheckoutContact, Order, PaymentMethod } from '../types/checkout'
import { DEFAULT_PAYMENT_METHOD, emptyContact } from '../utils/checkout'

/** Type de retour explicite du store (exigé par les consignes). */
export interface CheckoutStore {
  // état
  contact: Ref<CheckoutContact>
  paymentMethod: Ref<PaymentMethod>
  lastOrder: Ref<Order | null>
  // actions
  prefillContact: (initial: CheckoutContact) => void
  confirmOrder: (order: Order) => void
  reset: () => void
}

export const useCheckoutStore = defineStore('checkout', (): CheckoutStore => {
  const contact = ref<CheckoutContact>(emptyContact())
  const paymentMethod = ref<PaymentMethod>(DEFAULT_PAYMENT_METHOD)
  const lastOrder = ref<Order | null>(null)

  /** Pré-remplissage depuis le compte : sans effet si l'utilisateur a déjà saisi quelque chose. */
  function prefillContact(initial: CheckoutContact): void {
    const alreadyFilled = Object.values(contact.value).some(value => value.trim() !== '')
    if (!alreadyFilled) {
      contact.value = { ...initial }
    }
  }

  /** Commande confirmée : on la garde pour l'étape 5. */
  function confirmOrder(order: Order): void {
    lastOrder.value = order
  }

  function reset(): void {
    contact.value = emptyContact()
    paymentMethod.value = DEFAULT_PAYMENT_METHOD
    lastOrder.value = null
  }

  return { contact, paymentMethod, lastOrder, prefillContact, confirmOrder, reset }
})
