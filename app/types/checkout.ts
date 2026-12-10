import type { CartSummary } from './promotions'

/**
 * Types du tunnel de commande (F9) : 5 étapes, paiement fictif.
 * Aucune donnée de paiement n'est saisie : le choix « Carte » ou « Virement »
 * est une simple préférence, sans numéro de carte ni IBAN.
 */

/** Numéro d'une étape du tunnel (1 à 5). */
export type CheckoutStepNumber = 1 | 2 | 3 | 4 | 5

export interface CheckoutStepDefinition {
  number: CheckoutStepNumber
  label: string
}

/** Coordonnées de livraison saisies à l'étape 3. */
export interface CheckoutContact {
  firstName: string
  lastName: string
  address: string
  postalCode: string
  city: string
  phone: string
}

export type CheckoutContactField = keyof CheckoutContact

/** Messages d'erreur par champ : un champ absent est valide. */
export type FieldErrors<Field extends string> = Partial<Record<Field, string>>

/** Une erreur du récapitulatif : le champ concerné et son message. */
export interface ErrorSummaryItem {
  /** Identifiant du champ (cible du lien du récapitulatif). */
  fieldId: string
  message: string
}

/** Résultat de la validation d'un formulaire. */
export type ValidationResult<Data, Field extends string> =
  | { ok: true, data: Data }
  | { ok: false, errors: FieldErrors<Field> }

/** Moyens de paiement fictifs proposés (aucune saisie de numéro). */
export type PaymentMethod = 'card' | 'transfer'

export interface PaymentOption {
  value: PaymentMethod
  label: string
  description: string
}

/** Une ligne de la commande, figée au moment de la confirmation. */
export interface OrderLine {
  productId: number
  title: string
  thumbnail: string
  quantity: number
  unitPriceCents: number
}

/** Commande confirmée, affichée à l'étape 5. */
export interface Order {
  number: string
  /** Date ISO de la commande. */
  createdAt: string
  contact: CheckoutContact
  lines: OrderLine[]
  summary: CartSummary
  paymentMethod: PaymentMethod
}

/** Corps de POST /carts/add (DummyJSON). */
export interface CartsAddPayload {
  userId: number
  products: Array<{ id: number, quantity: number }>
}
