/**
 * Logique du tunnel de commande (F9) en fonctions pures : étapes, validation
 * des coordonnées (Zod, messages en français), paiement fictif, numéro de
 * commande. Aucune dépendance à Vue ou Nuxt : testé dans tests/unit/checkout.spec.ts.
 */
import { z } from 'zod'
import type { CartEntry } from '../types/cart'
import type { User } from '../types/dummyjson'
import type {
  CartsAddPayload,
  CheckoutContact,
  CheckoutContactField,
  CheckoutStepDefinition,
  CheckoutStepNumber,
  ErrorSummaryItem,
  FieldErrors,
  OrderLine,
  PaymentMethod,
  PaymentOption,
  ValidationResult,
} from '../types/checkout'
import { eurosToCents } from './money'

/* ---- Étapes --------------------------------------------------------------- */

export const CHECKOUT_STEPS: readonly CheckoutStepDefinition[] = [
  { number: 1, label: 'Panier' },
  { number: 2, label: 'Connexion' },
  { number: 3, label: 'Coordonnées' },
  { number: 4, label: 'Livraison et paiement' },
  { number: 5, label: 'Confirmation' },
]

export const CHECKOUT_TOTAL_STEPS = CHECKOUT_STEPS.length

/** Page du tunnel (étapes 3 à 5) ; l'étape est dans `?etape=`. */
export const CHECKOUT_PATH = '/commande'

/** Première étape gérée par la page /commande (le panier et la connexion ont leur propre page). */
export const CHECKOUT_FIRST_PAGE_STEP: CheckoutStepNumber = 3

/** Nom d'une étape (« Coordonnées »). */
export function stepLabel(step: CheckoutStepNumber): string {
  return CHECKOUT_STEPS.find(definition => definition.number === step)?.label ?? ''
}

/** Titre de la page, mis à jour à chaque étape : « Étape 3 sur 5 – Coordonnées · ChampaShop ». */
export function stepTitle(step: CheckoutStepNumber): string {
  return `Étape ${step} sur ${CHECKOUT_TOTAL_STEPS} – ${stepLabel(step)} · ChampaShop`
}

/** Lit `?etape=` : 3, 4 ou 5 ; toute autre valeur donne l'étape 3. */
export function parseCheckoutStep(raw: unknown): CheckoutStepNumber {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (value === '4' || value === 4) {
    return 4
  }
  if (value === '5' || value === 5) {
    return 5
  }
  return CHECKOUT_FIRST_PAGE_STEP
}

/**
 * Étape réellement accessible : on ne peut pas passer à l'étape 4 sans
 * coordonnées valides, ni à l'étape 5 sans commande confirmée.
 */
export function resolveAccessibleStep(
  requested: CheckoutStepNumber,
  state: { hasValidContact: boolean, hasOrder: boolean },
): CheckoutStepNumber {
  if (requested === 5) {
    return state.hasOrder ? 5 : CHECKOUT_FIRST_PAGE_STEP
  }
  if (requested === 4 && !state.hasValidContact) {
    return CHECKOUT_FIRST_PAGE_STEP
  }
  return requested
}

/* ---- Coordonnées (Zod) ---------------------------------------------------- */

const PHONE_PATTERN = /^(?:\+33|0)[1-9]\d{8}$/
const POSTAL_CODE_PATTERN = /^\d{5}$/

/** Retire espaces, points et tirets d'un numéro de téléphone. */
export function normalizePhone(value: string): string {
  return value.replace(/[\s.-]/g, '')
}

export const contactSchema = z.object({
  firstName: z.string().trim().min(1, 'Indiquez votre prénom.'),
  lastName: z.string().trim().min(1, 'Indiquez votre nom.'),
  address: z.string().trim().min(1, 'Indiquez votre adresse.'),
  postalCode: z.string().trim()
    .min(1, 'Indiquez votre code postal.')
    .regex(POSTAL_CODE_PATTERN, 'Le code postal doit contenir exactement 5 chiffres (exemple : 10000).'),
  city: z.string().trim().min(1, 'Indiquez votre ville.'),
  phone: z.string().trim()
    .min(1, 'Indiquez votre numéro de téléphone.')
    .refine(value => PHONE_PATTERN.test(normalizePhone(value)), 'Numéro de téléphone invalide : 10 chiffres commençant par 0 (exemple : 06 12 34 56 78).'),
})

const CONTACT_FIELDS: readonly CheckoutContactField[] = ['firstName', 'lastName', 'address', 'postalCode', 'city', 'phone']

/** Coordonnées vides (formulaire de départ). */
export function emptyContact(): CheckoutContact {
  return { firstName: '', lastName: '', address: '', postalCode: '', city: '', phone: '' }
}

/** Vrai si aucun champ n'est rempli. */
export function isContactEmpty(contact: CheckoutContact): boolean {
  return CONTACT_FIELDS.every(field => contact[field].trim() === '')
}

/** Pré-remplit les coordonnées depuis GET /auth/me (champs absents : vides). */
export function contactFromUser(user: User): CheckoutContact {
  return {
    firstName: user.firstName ?? '',
    lastName: user.lastName ?? '',
    address: user.address?.address ?? '',
    postalCode: user.address?.postalCode ?? '',
    city: user.address?.city ?? '',
    phone: user.phone ?? '',
  }
}

/**
 * Valide les coordonnées. Succès : les données nettoyées (espaces retirés,
 * téléphone sans séparateurs). Échec : UN message par champ invalide, le
 * premier rencontré.
 */
export function validateContact(contact: CheckoutContact): ValidationResult<CheckoutContact, CheckoutContactField> {
  const result = contactSchema.safeParse(contact)
  if (result.success) {
    return { ok: true, data: { ...result.data, phone: normalizePhone(result.data.phone) } }
  }
  const errors: FieldErrors<CheckoutContactField> = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0]
    if (typeof field === 'string' && CONTACT_FIELDS.includes(field as CheckoutContactField) && !errors[field as CheckoutContactField]) {
      errors[field as CheckoutContactField] = issue.message
    }
  }
  return { ok: false, errors }
}

/** Vrai si l'objet d'erreurs contient au moins un message. */
export function hasErrors<Field extends string>(errors: FieldErrors<Field>): boolean {
  return Object.values(errors).some(message => Boolean(message))
}

/** Identifiant HTML d'un champ du tunnel (cible des liens du récapitulatif d'erreurs). */
export function fieldId(field: string): string {
  return `checkout-${field}`
}

/** Liste ordonnée des erreurs pour le récapitulatif : un lien par champ, dans l'ordre du formulaire. */
export function toErrorSummary<Field extends string>(errors: FieldErrors<Field>, order: readonly Field[]): ErrorSummaryItem[] {
  return order.flatMap((field) => {
    const message = errors[field]
    return message ? [{ fieldId: fieldId(field), message }] : []
  })
}

export { CONTACT_FIELDS }

/* ---- Paiement fictif ------------------------------------------------------ */

export const PAYMENT_OPTIONS: readonly PaymentOption[] = [
  { value: 'card', label: 'Carte bancaire', description: 'Paiement fictif : aucun numéro de carte n\'est demandé.' },
  { value: 'transfer', label: 'Virement', description: 'Paiement fictif : aucun IBAN n\'est demandé.' },
]

export const DEFAULT_PAYMENT_METHOD: PaymentMethod = 'card'

export function isPaymentMethod(value: unknown): value is PaymentMethod {
  return value === 'card' || value === 'transfer'
}

/** « Carte bancaire » / « Virement ». */
export function paymentLabel(method: PaymentMethod): string {
  return PAYMENT_OPTIONS.find(option => option.value === method)?.label ?? ''
}

/* ---- Commande ------------------------------------------------------------- */

/** Fige les lignes du panier dans la commande (prix en centimes). */
export function toOrderLines(entries: CartEntry[]): OrderLine[] {
  return entries.map(({ item, product }) => ({
    productId: product.id,
    title: product.title,
    thumbnail: product.thumbnail,
    quantity: item.quantity,
    unitPriceCents: eurosToCents(product.price),
  }))
}

/** Corps de `POST /carts/add` : l'utilisateur et ses lignes (identifiant + quantité). */
export function toCartsAddPayload(userId: number, entries: CartEntry[]): CartsAddPayload {
  return {
    userId,
    products: entries.map(({ item }) => ({ id: item.productId, quantity: item.quantity })),
  }
}

/**
 * Numéro de commande lisible. Si l'API renvoie l'identifiant du panier créé,
 * il fait foi (CS-2026-000051) ; sinon on en fabrique un à partir de la date
 * et de `random` (injecté pour garder la fonction pure).
 */
export function createOrderNumber(date: Date, apiCartId: unknown, random: number): string {
  const year = date.getFullYear()
  if (typeof apiCartId === 'number' && Number.isInteger(apiCartId) && apiCartId > 0) {
    return `CS-${year}-${String(apiCartId).padStart(6, '0')}`
  }
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const suffix = 1000 + Math.floor(Math.min(Math.max(random, 0), 0.9999) * 9000)
  return `CS-${year}${month}${day}-${suffix}`
}
